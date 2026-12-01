import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { z } from 'zod'
import { audit } from '@/cms/lib/audit'
import { toCsv } from '@/cms/lib/csv'
import { db } from '@/cms/lib/db'
import { HttpError } from '@/cms/lib/http'
import type { SessionUser } from '@/cms/lib/session'

// The contact form's messages (ContactMessage, written by the site: src/lib/contact). Personal data, so the routes and the page
// that use this file are ADMIN only and session only (permission message:manage, never reachable through API tokens or Claude).
// Reading and unreading are not audited; archiving, spam / not spam and deleting are, without the message's text or address.
// Spam is saved by the site, never refused (src/lib/contact/store.ts): it lives in its own view, out of Inbox, Unread, Archived and
// the unread count.

export const MESSAGE_VIEWS = ['inbox', 'unread', 'archived', 'spam'] as const
export type MessageView = (typeof MESSAGE_VIEWS)[number]

export const messagesQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  view: z.enum(MESSAGE_VIEWS).default('inbox'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
})
export type MessagesQuery = z.infer<typeof messagesQuerySchema>

export const updateMessageSchema = z.object({
  read: z.boolean().optional(),
  archived: z.boolean().optional(),
  spam: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Choose a field to update')

export const emptyBodySchema = z.object({}).strict()

const PAGE_SIZE = 25
const messageSelect = {
  id: true, name: true, email: true, topic: true, message: true, readAt: true, archivedAt: true, spam: true, spamReason: true, createdAt: true,
} satisfies Prisma.ContactMessageSelect

type Row = Prisma.ContactMessageGetPayload<{ select: typeof messageSelect }>
const toJson = (m: Row) => ({
  ...m, readAt: m.readAt?.toISOString() ?? null, archivedAt: m.archivedAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString(),
})

function viewWhere(view: MessageView): Prisma.ContactMessageWhereInput {
  if (view === 'spam') return { spam: true }
  if (view === 'archived') return { spam: false, archivedAt: { not: null } }
  if (view === 'unread') return { spam: false, archivedAt: null, readAt: null }
  return { spam: false, archivedAt: null }
}

/** a view and a search: the list and the export use the same filter, so the file holds what the screen shows */
function messagesWhere(query: { view: MessageView; q: string }): Prisma.ContactMessageWhereInput {
  const search: Prisma.ContactMessageWhereInput = query.q ? {
    OR: [
      { name: { contains: query.q, mode: 'insensitive' } },
      { email: { contains: query.q, mode: 'insensitive' } },
      { message: { contains: query.q, mode: 'insensitive' } },
    ],
  } : {}
  return { AND: [viewWhere(query.view), search] }
}

export async function listMessages(query: MessagesQuery) {
  const where = messagesWhere(query)
  const [total, unread] = await Promise.all([
    db.contactMessage.count({ where }),
    db.contactMessage.count({ where: viewWhere('unread') }),
  ])
  const page = Math.min(query.page, Math.max(1, Math.ceil(total / PAGE_SIZE)))
  const messages = await db.contactMessage.findMany({
    where, select: messageSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
  })
  return { messages: messages.map(toJson), total, unread, pageSize: PAGE_SIZE, query: { ...query, page } }
}
export type MessagesData = Awaited<ReturnType<typeof listMessages>>
export type MessageItem = MessagesData['messages'][number]

const NOT_FOUND = 'This message no longer exists'

export async function updateMessage(user: SessionUser, id: string, change: z.infer<typeof updateMessageSchema>, req: Request) {
  const current = await db.contactMessage.findUnique({ where: { id }, select: { id: true, topic: true, readAt: true, archivedAt: true, spam: true } })
  if (!current) throw new HttpError(404, NOT_FOUND)
  const now = new Date()
  const data: Prisma.ContactMessageUpdateInput = {}
  if (change.read !== undefined && change.read !== !!current.readAt) data.readAt = change.read ? now : null
  if (change.archived !== undefined && change.archived !== !!current.archivedAt) data.archivedAt = change.archived ? now : null
  // by hand: 'manual' as the reason; not spam clears it
  if (change.spam !== undefined && change.spam !== current.spam) Object.assign(data, { spam: change.spam, spamReason: change.spam ? 'manual' : null })
  const saved = Object.keys(data).length
    ? await db.contactMessage.update({ where: { id }, data, select: messageSelect }).catch((error: { code?: string }) => {
      if (error?.code === 'P2025') throw new HttpError(404, NOT_FOUND)
      throw error
    })
    : await db.contactMessage.findUniqueOrThrow({ where: { id }, select: messageSelect })
  if ('archivedAt' in data) {
    await audit(user, { action: data.archivedAt ? 'MESSAGE_ARCHIVE' : 'MESSAGE_UNARCHIVE', entityType: 'MESSAGE', entityId: id, entityTitle: current.topic }, req)
  }
  if ('spam' in data) {
    await audit(user, { action: data.spam ? 'MESSAGE_SPAM' : 'MESSAGE_NOT_SPAM', entityType: 'MESSAGE', entityId: id, entityTitle: current.topic }, req)
  }
  return toJson(saved)
}

export async function deleteMessage(user: SessionUser, id: string, req: Request) {
  const current = await db.contactMessage.findUnique({ where: { id }, select: { topic: true } })
  // deleteMany: a message deleted by someone else in between is a 404, not an error
  const { count } = current ? await db.contactMessage.deleteMany({ where: { id } }) : { count: 0 }
  if (!current || !count) throw new HttpError(404, NOT_FOUND)
  await audit(user, { action: 'MESSAGE_DELETE', entityType: 'MESSAGE', entityId: id, entityTitle: current.topic }, req)
}

// ---------------------------------------------------------------- export (CSV)

export const exportQuerySchema = z.object({
  q: z.string().trim().max(200).default(''),
  view: z.enum(MESSAGE_VIEWS).default('inbox'),
}).strict()

/** the most rows one file holds (newest first); a bigger set is cut and the answer says so */
export const EXPORT_MAX = 5_000

const EXPORT_HEADER = ['Received (UTC)', 'Name', 'Email', 'Topic', 'Message', 'Read', 'Archived', 'Spam']

/**
 * The current view and search as a CSV (src/cms/lib/csv.ts: quoted cells, formulas neutralized). Audited as MESSAGE_EXPORT with the
 * view, whether a search was used and the number of rows; never the search text, the addresses or the messages.
 */
export async function exportMessages(user: SessionUser, query: z.infer<typeof exportQuerySchema>, req: Request, max = EXPORT_MAX) {
  const where = messagesWhere(query)
  const [total, rows] = await Promise.all([
    db.contactMessage.count({ where }),
    db.contactMessage.findMany({ where, select: messageSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: max }),
  ])
  const csv = toCsv(EXPORT_HEADER, rows.map((m) => [
    m.createdAt.toISOString().replace('T', ' ').slice(0, 19), m.name, m.email, m.topic, m.message, m.readAt ? 'yes' : 'no', m.archivedAt ? 'yes' : 'no',
    m.spam ? `yes (${m.spamReason ?? 'unknown'})` : 'no',
  ]))
  await audit(user, {
    action: 'MESSAGE_EXPORT', entityType: 'MESSAGE', entityTitle: `${rows.length} ${rows.length === 1 ? 'message' : 'messages'}`,
    diff: { view: query.view, searched: !!query.q, count: rows.length, total },
  }, req)
  return { csv, count: rows.length, total }
}
