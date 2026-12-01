import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { z } from 'zod'
import { audit } from '@/cms/lib/audit'
import { db } from '@/cms/lib/db'
import { HttpError } from '@/cms/lib/http'
import type { SessionUser } from '@/cms/lib/session'

// The contact form's messages (ContactMessage, written by the site: src/lib/contact). Personal data, so the routes and the page
// that use this file are ADMIN only and session only (permission message:manage, never reachable through API tokens or Claude).
// Reading and unreading are not audited; archiving and deleting are, without the message's text or address.

export const MESSAGE_VIEWS = ['inbox', 'unread', 'archived'] as const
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
}).strict().refine((value) => Object.keys(value).length > 0, 'Choose a field to update')

export const emptyBodySchema = z.object({}).strict()

const PAGE_SIZE = 25
const messageSelect = {
  id: true, name: true, email: true, topic: true, message: true, readAt: true, archivedAt: true, createdAt: true,
} satisfies Prisma.ContactMessageSelect

type Row = Prisma.ContactMessageGetPayload<{ select: typeof messageSelect }>
const toJson = (m: Row) => ({
  ...m, readAt: m.readAt?.toISOString() ?? null, archivedAt: m.archivedAt?.toISOString() ?? null, createdAt: m.createdAt.toISOString(),
})

function viewWhere(view: MessageView): Prisma.ContactMessageWhereInput {
  if (view === 'archived') return { archivedAt: { not: null } }
  if (view === 'unread') return { archivedAt: null, readAt: null }
  return { archivedAt: null }
}

export async function listMessages(query: MessagesQuery) {
  const search: Prisma.ContactMessageWhereInput = query.q ? {
    OR: [
      { name: { contains: query.q, mode: 'insensitive' } },
      { email: { contains: query.q, mode: 'insensitive' } },
      { message: { contains: query.q, mode: 'insensitive' } },
    ],
  } : {}
  const where: Prisma.ContactMessageWhereInput = { AND: [viewWhere(query.view), search] }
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
  const current = await db.contactMessage.findUnique({ where: { id }, select: { id: true, topic: true, readAt: true, archivedAt: true } })
  if (!current) throw new HttpError(404, NOT_FOUND)
  const now = new Date()
  const data: Prisma.ContactMessageUpdateInput = {}
  if (change.read !== undefined && change.read !== !!current.readAt) data.readAt = change.read ? now : null
  if (change.archived !== undefined && change.archived !== !!current.archivedAt) data.archivedAt = change.archived ? now : null
  const saved = Object.keys(data).length
    ? await db.contactMessage.update({ where: { id }, data, select: messageSelect }).catch((error: { code?: string }) => {
      if (error?.code === 'P2025') throw new HttpError(404, NOT_FOUND)
      throw error
    })
    : await db.contactMessage.findUniqueOrThrow({ where: { id }, select: messageSelect })
  if ('archivedAt' in data) {
    await audit(user, { action: data.archivedAt ? 'MESSAGE_ARCHIVE' : 'MESSAGE_UNARCHIVE', entityType: 'MESSAGE', entityId: id, entityTitle: current.topic }, req)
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
