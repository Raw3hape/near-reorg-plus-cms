import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { z } from 'zod'
import { audit } from '@/cms/lib/audit'
import { randomToken } from '@/cms/lib/crypto'
import { db } from '@/cms/lib/db'
import { HttpError } from '@/cms/lib/http'
import type { SessionUser } from '@/cms/lib/session'
import { REVIEW_PROJECT } from './config'

// Comments for the API (/api/admin/comments) and so for Claude through the CMS's MCP: read every comment with what it carries,
// set its status, reply in its thread. SitePing's own endpoint (/api/review) stays the widget's and the inbox's; this reads and
// writes the same three tables (prisma/schema.prisma, SitePing's models) the way SitePing does, so the inbox shows the same thing:
// - a status change sets resolvedAt when it closes (resolved, wont_fix) and clears it when it reopens (SitePing's toFeedbackUpdate);
// - a reply from a CMS user is a "team" comment signed with their CMS name and address (access.ts stampStaffAuthor).
// The values below are SitePing's (FEEDBACK_STATUSES, FEEDBACK_TYPES, COMMENT_BODY_MAX_LENGTH, MAX_COMMENTS_PER_FEEDBACK).

export const COMMENT_STATUSES = ['open', 'in_progress', 'resolved', 'wont_fix'] as const
export const COMMENT_TYPES = ['question', 'change', 'bug', 'other'] as const
const CLOSED: ReadonlySet<string> = new Set(['resolved', 'wont_fix'])
const OPEN = ['open', 'in_progress']
const REPLY_MAX = 5000
const REPLIES_MAX = 100

export const listCommentsQuery = z.object({
  status: z.enum([...COMMENT_STATUSES, 'unresolved', 'all']).default('unresolved'),
  type: z.enum(COMMENT_TYPES).optional(),
  url: z.string().trim().min(1).max(500).optional(),
  q: z.string().trim().min(1).max(200).optional(),
  since: z.string().trim().max(40).refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date').optional(), // a date or a date-time
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
export type ListCommentsQuery = z.infer<typeof listCommentsQuery>

export const updateCommentSchema = z.object({ status: z.enum(COMMENT_STATUSES) }).strict()
export const replySchema = z.object({ body: z.string().trim().min(1).max(REPLY_MAX) }).strict()

const iso = (d: Date | null) => (d ? d.toISOString() : null)

export async function listComments(query: ListCommentsQuery) {
  const where: Prisma.SitepingFeedbackWhereInput = { projectName: REVIEW_PROJECT }
  if (query.status === 'unresolved') where.status = { in: OPEN }
  else if (query.status !== 'all') where.status = query.status
  if (query.type) where.type = query.type
  if (query.url) where.url = { contains: query.url, mode: 'insensitive' }
  if (query.since) where.createdAt = { gte: new Date(query.since) }
  if (query.q) {
    where.OR = [
      { message: { contains: query.q, mode: 'insensitive' } },
      { comments: { some: { body: { contains: query.q, mode: 'insensitive' } } } },
    ]
  }
  const [rows, total] = await Promise.all([
    db.sitepingFeedback.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
      include: { _count: { select: { comments: true } }, annotations: { select: { textSnippet: true, elementTag: true }, take: 1 } },
    }),
    db.sitepingFeedback.count({ where }),
  ])
  return {
    total, page: query.page, limit: query.limit,
    comments: rows.map((f) => ({
      id: f.id, type: f.type, status: f.status, message: f.message, url: f.url, urlPattern: f.urlPattern,
      author: { name: f.authorName, email: f.authorEmail },
      pinnedTo: f.annotations[0] ? { element: f.annotations[0].elementTag, text: f.annotations[0].textSnippet } : null,
      replies: f._count.comments, hasScreenshot: !!f.screenshotUrl, viewport: f.viewport,
      createdAt: iso(f.createdAt), updatedAt: iso(f.updatedAt), resolvedAt: iso(f.resolvedAt),
    })),
  }
}

async function findFeedback(id: string) {
  const f = await db.sitepingFeedback.findFirst({
    where: { id, projectName: REVIEW_PROJECT },
    include: { annotations: { orderBy: { createdAt: 'asc' } }, comments: { orderBy: { createdAt: 'asc' } } },
  })
  if (!f) throw new HttpError(404, 'Comment not found')
  return f
}

export async function getComment(id: string) {
  const f = await findFeedback(id)
  return {
    id: f.id, type: f.type, status: f.status, message: f.message, url: f.url, urlPattern: f.urlPattern,
    author: { name: f.authorName, email: f.authorEmail },
    createdAt: iso(f.createdAt), updatedAt: iso(f.updatedAt), resolvedAt: iso(f.resolvedAt),
    viewport: f.viewport, userAgent: f.userAgent,
    screenshotUrl: f.screenshotUrl, screenshotRegion: f.screenshotRegion, diagnostics: f.diagnostics,
    annotations: f.annotations.map((a) => ({
      element: { tag: a.elementTag, id: a.elementId, cssSelector: a.cssSelector, xpath: a.xpath, anchorKey: a.anchorKey },
      text: { snippet: a.textSnippet, before: a.textPrefix, after: a.textSuffix, nearby: a.neighborText },
      box: { xPct: a.xPct, yPct: a.yPct, wPct: a.wPct, hPct: a.hPct },
      scroll: { x: a.scrollX, y: a.scrollY },
      viewport: { width: a.viewportW, height: a.viewportH, devicePixelRatio: a.devicePixelRatio },
    })),
    thread: f.comments.map((c) => ({
      id: c.id, body: c.body, author: { name: c.authorName, email: c.authorEmail, role: c.authorRole }, createdAt: iso(c.createdAt),
    })),
  }
}

export async function setCommentStatus(id: string, status: (typeof COMMENT_STATUSES)[number], user: SessionUser, req: Request) {
  const before = await findFeedback(id)
  if (before.status !== status) {
    await db.sitepingFeedback.update({ where: { id }, data: { status, resolvedAt: CLOSED.has(status) ? new Date() : null } })
    await audit(user, {
      action: 'REVIEW_COMMENT_STATUS', entityType: 'REVIEW_COMMENT', entityId: id, entityTitle: before.message.slice(0, 120),
      diff: { status: [before.status, status] },
    }, req)
  }
  return getComment(id)
}

export async function replyToComment(id: string, body: string, user: SessionUser, req: Request) {
  const feedback = await findFeedback(id)
  if (feedback.comments.length >= REPLIES_MAX) throw new HttpError(409, 'This comment has reached its reply limit')
  await db.sitepingComment.create({
    data: { feedbackId: id, body, authorName: user.name, authorEmail: user.email, authorRole: 'team', clientId: randomToken(16) },
  })
  await audit(user, { action: 'REVIEW_COMMENT_REPLY', entityType: 'REVIEW_COMMENT', entityId: id, entityTitle: feedback.message.slice(0, 120) }, req)
  return getComment(id)
}
