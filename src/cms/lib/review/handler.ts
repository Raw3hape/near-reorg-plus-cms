import 'server-only'
import { createSitepingHandler, type SitepingHandler, type SitepingLogger } from '@siteping/adapter-prisma'
import { hashIp } from '@/cms/lib/crypto'
import { db } from '@/cms/lib/db'
import { HttpError, assertSameOrigin, clientIp, json } from '@/cms/lib/http'
import { rateLimit } from '@/cms/lib/rate-limit'
import { prepareFeedback, principalOf, reviewAccess, stampStaffAuthor, type ReviewPrincipal } from './access'
import { screenshotStorage } from './screenshots'

// /api/review: SitePing's handler (@siteping/adapter-prisma) behind our own gate. The widget (reviewers, through /r/<code>) and
// the inbox (CMS) both call it; src/cms/lib/review/access.ts decides who may do what.
// - Built on the first request, never at import: `next build` and a missing variable never reach it.
// - The gate: same-origin mutations (src/cms/lib/http.ts assertSameOrigin, which knows CMS_ORIGIN behind the proxy; SitePing's own
//   origin check is left off, as it compares with request.url), a body cap, and a rate limit on reviewers' writes. No CORS headers
//   are sent, so no other site's page can call it.
// - Every answer: private, no-store and noindex.

const MAX_BODY_BYTES = 3 * 1024 * 1024
/** Reviewers' writes (comments and replies): per link, and per address behind it. Staff are not limited. */
const WRITES_PER_LINK = 60
const WRITES_PER_IP = 120
const WRITE_WINDOW_SECONDS = 600

/** One line, never the content: SitePing's context may carry a submission. */
const describe = (context: Record<string, unknown> | undefined) => {
  const error = context?.error as { name?: string; code?: string } | undefined
  return error ? `${error.name ?? 'Error'}${error.code ? ` ${error.code}` : ''}` : ''
}
const logger: Required<SitepingLogger> = {
  error: (message, context) => console.error(`[review] ${message}`, describe(context)),
  warn: (message, context) => console.warn(`[review] ${message}`, describe(context)),
}

let handler: SitepingHandler | undefined
export function getReviewHandler() {
  return (handler ??= createSitepingHandler<ReviewPrincipal>({
    prisma: db,
    access: reviewAccess,
    screenshotStorage,
    maxBodyBytes: MAX_BODY_BYTES,
    logger,
    beforeCreate: prepareFeedback,
    beforeComment: stampStaffAuthor,
  }))
}

export type ReviewMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'OPTIONS'

function finish(res: Response) {
  const headers = new Headers(res.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Robots-Tag', 'noindex, nofollow')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
}

async function limitReviewerWrite(req: Request) {
  const principal = await principalOf(req)
  if (principal?.kind !== 'reviewer') return null // staff are not limited; anyone else gets SitePing's 401
  const ip = hashIp(clientIp(req)) ?? 'unknown'
  const [byLink, byIp] = await Promise.all([
    rateLimit(`review:write:link:${principal.linkId}`, WRITES_PER_LINK, WRITE_WINDOW_SECONDS),
    rateLimit(`review:write:ip:${ip}`, WRITES_PER_IP, WRITE_WINDOW_SECONDS),
  ])
  if (byLink.ok && byIp.ok) return null
  const reset = Math.max(byLink.ok ? 0 : byLink.resetAt.getTime(), byIp.ok ? 0 : byIp.resetAt.getTime())
  const retryAfter = Math.max(1, Math.ceil((reset - Date.now()) / 1000))
  return json({ error: 'Too many comments, try again in a few minutes' }, { status: 429, headers: { 'Retry-After': String(retryAfter) } })
}

export async function serveReview(req: Request, method: ReviewMethod): Promise<Response> {
  try {
    assertSameOrigin(req) // POST, PATCH, DELETE only
    const length = Number(req.headers.get('content-length') ?? 0)
    if (length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large')
    if (method === 'POST') {
      const limited = await limitReviewerWrite(req)
      if (limited) return finish(limited)
    }
    return finish(await getReviewHandler()[method](req))
  } catch (error) {
    if (error instanceof HttpError) return finish(json({ error: error.message }, error.status))
    console.error(`[review] ${method} failed`, describe({ error }))
    return finish(json({ error: 'Internal error' }, 500))
  }
}
