import 'server-only'
import type { CommentPayload, FeedbackCreateInput, SitepingAccessControl, SitepingAction, SitepingRequestContext } from '@siteping/adapter-prisma'
import type { Role } from '@/generated/prisma/client'
import { can } from '@/cms/lib/permissions'
import { getSession } from '@/cms/lib/session'
import { REVIEW_COOKIE, REVIEW_PROJECT } from './config'
import { findActiveLink, touchLink } from './links'
import { safeDestination } from './redeem'

// Who may do what on /api/review (SitePing's endpoint), decided from the request alone:
// - staff: a CMS session with review:manage (ADMIN, PUBLISHER) — the inbox, and the widget for them: everything, reads reviewers'
//   emails, replies as the team. Deleting every comment at once (deleteAll) is ADMIN only.
// - reviewer: the near_review cookie (set by /r/<code>) naming an active link — the widget: create comments, list them (emails
//   blanked), reply. Never change a status or delete.
// - anyone else: 401.
// API tokens never count: the session cookie is the only CMS credential read here.

export type ReviewPrincipal =
  | { kind: 'staff'; id: string; name: string; email: string; role: Role }
  | { kind: 'reviewer'; linkId: string }

const REVIEWER_ACTIONS: ReadonlySet<SitepingAction> = new Set(['create', 'list', 'createComment'])

/** One cookie's value from a request's Cookie header. */
export function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=')
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim() || null
  }
  return null
}

const resolved = new WeakMap<Request, Promise<ReviewPrincipal | null>>()

async function resolve(req: Request): Promise<ReviewPrincipal | null> {
  const session = await getSession()
  if (session && can(session.user.role, 'review:manage')) {
    const { id, name, email, role } = session.user
    return { kind: 'staff', id, name, email, role }
  }
  const link = await findActiveLink(readCookie(req, REVIEW_COOKIE))
  if (link) await touchLink(link) // "Last used": at most one write an hour, never throws
  return link ? { kind: 'reviewer', linkId: link.id } : null
}

/** Who sent this request; looked up once per request (the route's rate limit and SitePing's authenticate share it). */
export function principalOf(req: Request) {
  let found = resolved.get(req)
  if (!found) {
    found = resolve(req)
    resolved.set(req, found)
  }
  return found
}

export const reviewAccess: SitepingAccessControl<ReviewPrincipal> = {
  authenticate: (req) => principalOf(req),
  // decided by action, never by method: dry runs ask about actions under the response's request
  authorize: ({ principal, action, projectName }) => {
    if (projectName !== REVIEW_PROJECT) return false
    if (principal.kind === 'staff') return action === 'deleteAll' ? principal.role === 'ADMIN' : true
    return REVIEWER_ACTIONS.has(action)
  },
  canReadAuthorEmail: (principal) => principal.kind === 'staff',
  canCommentAsTeam: (principal) => principal.kind === 'staff',
}

/** A new comment: its page is a path on this site (the widget sends location.pathname; anything else — another site's URL a
 *  link holder typed in — would become an "Open on page" link out of the CMS), and staff sign with their CMS name and address. */
export function prepareFeedback(input: FeedbackCreateInput, context: SitepingRequestContext<ReviewPrincipal>): FeedbackCreateInput {
  const url = safeDestination(input.url)
  const urlPattern = input.urlPattern && safeDestination(input.urlPattern) === input.urlPattern ? input.urlPattern : null
  return stampStaffAuthor({ ...input, url, urlPattern }, context)
}

/** A comment left by a CMS user carries their CMS name and address, whatever the widget sent. */
export function stampStaffAuthor<T extends FeedbackCreateInput | CommentPayload>(input: T, { principal }: SitepingRequestContext<ReviewPrincipal>): T {
  return principal.kind === 'staff' ? { ...input, authorName: principal.name, authorEmail: principal.email } : input
}
