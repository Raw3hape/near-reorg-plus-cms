import 'server-only'
import { randomBytes } from 'node:crypto'
import type { Prisma } from '@/generated/prisma/client'
import { z } from 'zod'
import { audit } from '@/cms/lib/audit'
import { db } from '@/cms/lib/db'
import { cmsOrigin } from '@/cms/lib/email'
import { HttpError } from '@/cms/lib/http'
import type { SessionUser } from '@/cms/lib/session'
import { LINK_CODE_LENGTH, LINK_CODE_RE, REVIEW_COOKIE_MAX_DAYS } from './config'

// Review links (ReviewLink): whoever opens /r/<code> may comment on the site until the link expires or is revoked.
// Created and revoked in Comments (permission review:manage); both are audited by the row's id and label, never the code.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const DAY_MS = 24 * 60 * 60 * 1000

/** A random code from ALPHABET without modulo bias (bytes ≥ 248 are drawn again). */
export function newLinkCode() {
  let code = ''
  while (code.length < LINK_CODE_LENGTH) {
    for (const byte of randomBytes(LINK_CODE_LENGTH * 2)) {
      if (byte < 248 && code.length < LINK_CODE_LENGTH) code += ALPHABET[byte % 62]
    }
  }
  return code
}

export const createLinkSchema = z.object({
  label: z.string().trim().min(1, 'Name the link').max(120),
  // config.ts LINK_EXPIRY_DAYS (tests/cms/review.test.ts checks they agree); null: until revoked
  expiresInDays: z.union([z.literal(7), z.literal(30), z.literal(90), z.null()]),
}).strict()
export const emptyBodySchema = z.object({}).strict()

const linkSelect = {
  id: true, code: true, label: true, expiresAt: true, revokedAt: true, lastUsedAt: true, createdAt: true,
  createdBy: { select: { name: true, email: true } },
} satisfies Prisma.ReviewLinkSelect
type Row = Prisma.ReviewLinkGetPayload<{ select: typeof linkSelect }>

export type LinkStatus = 'active' | 'expired' | 'revoked'
const statusOf = (link: { expiresAt: Date | null; revokedAt: Date | null }, now = Date.now()): LinkStatus =>
  link.revokedAt ? 'revoked' : link.expiresAt && link.expiresAt.getTime() <= now ? 'expired' : 'active'

/** The address to share: the CMS's public origin (CMS_ORIGIN), never one taken from request headers. */
export const reviewUrl = (code: string) => `${cmsOrigin()}/r/${code}`

const toJson = (link: Row) => ({
  id: link.id,
  label: link.label,
  url: reviewUrl(link.code),
  status: statusOf(link),
  expiresAt: link.expiresAt?.toISOString() ?? null,
  revokedAt: link.revokedAt?.toISOString() ?? null,
  lastUsedAt: link.lastUsedAt?.toISOString() ?? null,
  createdAt: link.createdAt.toISOString(),
  createdBy: link.createdBy?.name ?? null,
})
export type ReviewLinkItem = ReturnType<typeof toJson>

/** Newest first; the dashboard shows the active ones and folds the rest. */
export async function listLinks() {
  const rows = await db.reviewLink.findMany({ select: linkSelect, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 200 })
  return rows.map(toJson)
}

export async function createLink(user: SessionUser, input: z.infer<typeof createLinkSchema>, req: Request) {
  const expiresAt = input.expiresInDays === null ? null : new Date(Date.now() + input.expiresInDays * DAY_MS)
  for (let attempt = 0; ; attempt++) {
    try {
      const link = await db.reviewLink.create({
        data: { code: newLinkCode(), label: input.label, expiresAt, createdById: user.id },
        select: linkSelect,
      })
      await audit(user, {
        action: 'REVIEW_LINK_CREATE', entityType: 'REVIEW_LINK', entityId: link.id, entityTitle: link.label,
        diff: { expiresAt: expiresAt?.toISOString() ?? null },
      }, req)
      return toJson(link)
    } catch (error) {
      // a code already taken (about 1 in 10^17 per pair): draw another
      if ((error as { code?: string })?.code === 'P2002' && attempt < 3) continue
      throw error
    }
  }
}

export async function revokeLink(user: SessionUser, id: string, req: Request) {
  const current = await db.reviewLink.findUnique({ where: { id }, select: { id: true, label: true, revokedAt: true } })
  if (!current) throw new HttpError(404, 'This link no longer exists')
  if (current.revokedAt) return { ok: true }
  // updateMany: revoked by someone else in between is not an error, and is audited once
  const { count } = await db.reviewLink.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } })
  if (count) await audit(user, { action: 'REVIEW_LINK_REVOKE', entityType: 'REVIEW_LINK', entityId: id, entityTitle: current.label }, req)
  return { ok: true }
}

export type ActiveLink = { id: string; expiresAt: Date | null; lastUsedAt: Date | null }

/** The link behind a code, if it may still be used. A malformed code never reaches the database. */
export async function findActiveLink(code: string | null | undefined): Promise<ActiveLink | null> {
  if (!code || !LINK_CODE_RE.test(code)) return null
  const link = await db.reviewLink.findUnique({ where: { code }, select: { id: true, expiresAt: true, revokedAt: true, lastUsedAt: true } })
  if (!link || statusOf(link) !== 'active') return null
  return { id: link.id, expiresAt: link.expiresAt, lastUsedAt: link.lastUsedAt }
}

/** Seconds the review cookies should live: what the link has left, never more than REVIEW_COOKIE_MAX_DAYS. */
export function cookieSeconds(link: ActiveLink, now = Date.now()) {
  const max = REVIEW_COOKIE_MAX_DAYS * 24 * 60 * 60
  if (!link.expiresAt) return max
  return Math.max(1, Math.min(max, Math.floor((link.expiresAt.getTime() - now) / 1000)))
}

/** Marks the link as used, at most once an hour (the dashboard's "Last used"). Never fails the request. */
export async function touchLink(link: ActiveLink, now = new Date()) {
  if (link.lastUsedAt && now.getTime() - link.lastUsedAt.getTime() < 60 * 60 * 1000) return
  await db.reviewLink.update({ where: { id: link.id }, data: { lastUsedAt: now } }).catch(() => {})
}
