import { z } from 'zod'
import { ok, type Ctx, type Def, type Result } from './shared'

// The site's comments (left through review links, triaged in the CMS under Comments): read them with everything they carry,
// set their status, reply in their thread. Backed by /api/admin/comments (src/cms/lib/review/inbox.ts).

const STATUS = z.enum(['open', 'in_progress', 'resolved', 'wont_fix'])
const ID = z.string().min(1).max(100)

/** The screenshot as an image Claude can see: only one the CMS itself stored (its origin, /cms/review/<name>.webp), at most 2 MB. */
const SHOT_PATH = /^\/cms\/review\/[A-Za-z0-9_-]+\.webp$/
const SHOT_MAX_BYTES = 2 * 1024 * 1024

export function ownScreenshot(origin: string, url: unknown): URL | null {
  if (typeof url !== 'string' || !url) return null
  let parsed: URL
  try { parsed = new URL(url) } catch { return null }
  if (parsed.origin !== new URL(origin).origin || !SHOT_PATH.test(parsed.pathname) || parsed.search || parsed.hash) return null
  return parsed
}

export async function fetchScreenshot(origin: string, url: unknown, fetchImpl: typeof fetch = fetch): Promise<{ data: string; mimeType: string } | null> {
  const target = ownScreenshot(origin, url)
  if (!target) return null
  try {
    const res = await fetchImpl(target, { redirect: 'error', signal: AbortSignal.timeout(15_000), credentials: 'omit' })
    if (!res.ok) return null
    const type = res.headers.get('content-type')?.split(';')[0].trim()
    if (type !== 'image/webp') return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (!buf.length || buf.length > SHOT_MAX_BYTES) return null
    return { data: buf.toString('base64'), mimeType: 'image/webp' }
  } catch {
    return null
  }
}

const RO = { readOnlyHint: true }

export const commentTools: Def[] = [
  {
    name: 'list_comments', title: 'List site comments', annotations: RO, requires: ['review:read'],
    description: 'List the comments reviewers left on the site\'s pages through review links (newest first): type, status, message, page, author and a hint of what it is pinned to. Default: the unresolved ones (open and in progress).',
    shape: {
      status: z.enum(['unresolved', 'all', 'open', 'in_progress', 'resolved', 'wont_fix']).optional().describe('Default "unresolved" (open and in progress)'),
      type: z.enum(['question', 'change', 'bug', 'other']).optional(),
      url: z.string().max(500).optional().describe('Only comments on pages whose path contains this, e.g. "/protocol"'),
      q: z.string().max(200).optional().describe('Text in the comment or its replies'),
      since: z.string().max(40).optional().describe('ISO date or date-time, e.g. "2026-12-01": only comments left since then'),
      page: z.number().int().min(1).max(100000).optional(),
      limit: z.number().int().min(1).max(50).optional(),
    },
    run: async (a: { status?: string; type?: string; url?: string; q?: string; since?: string; page?: number; limit?: number }, { api }: Ctx) =>
      ok(await api.request('GET', '/api/admin/comments', { query: { ...a, limit: a.limit ?? 20 } })),
  },
  {
    name: 'get_comment', title: 'Get a site comment', annotations: RO, requires: ['review:read'],
    description: 'Get one comment with everything it carries: message, status, page, author, viewport and browser, diagnostics (console errors and the like), where it is pinned on the page (element, selector, text around it, position), its reply thread, and its screenshot as an image when it has one.',
    shape: { id: ID, screenshot: z.boolean().optional().describe('Include the screenshot as an image (default true)') },
    run: async (a: { id: string; screenshot?: boolean }, { api }: Ctx): Promise<Result> => {
      const comment = await api.request<{ screenshotUrl?: string | null }>('GET', `/api/admin/comments/${encodeURIComponent(a.id)}`)
      const result = ok(comment)
      if (a.screenshot === false || !comment.screenshotUrl) return result
      const shot = await fetchScreenshot(api.origin, comment.screenshotUrl)
      if (shot) result.content.push({ type: 'image', ...shot })
      else result.content.push({ type: 'text', text: `The screenshot could not be loaded here; it is at screenshotUrl.` })
      return result
    },
  },
  {
    name: 'resolve_comment', title: 'Set a comment\'s status', annotations: { idempotentHint: true }, requires: ['review:write'],
    description: 'Set a comment\'s status: "resolved" or "wont_fix" closes it, "open" or "in_progress" reopens it. Confirm with the person first. Returns the comment.',
    shape: { id: ID, status: STATUS },
    run: async (a: { id: string; status: string }, { api }: Ctx) =>
      ok(await api.request('PATCH', `/api/admin/comments/${encodeURIComponent(a.id)}`, { body: { status: a.status } })),
  },
  {
    name: 'reply_comment', title: 'Reply to a comment', annotations: {}, requires: ['review:write'],
    description: 'Reply in a comment\'s thread as the person (the team), signed with their CMS name. The reviewer sees it. Show the person the exact text and wait for their yes first. Returns the comment with its thread.',
    shape: { id: ID, body: z.string().min(1).max(5000) },
    run: async (a: { id: string; body: string }, { api }: Ctx) =>
      ok(await api.request('POST', `/api/admin/comments/${encodeURIComponent(a.id)}/replies`, { body: { body: a.body } })),
  },
]
