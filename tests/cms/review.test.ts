import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/cms/lib/db'
import { getSession, type SessionUser } from '@/cms/lib/session'
import { can, canActor, TOKEN_CAP } from '@/cms/lib/permissions'
import { LINK_EXPIRY_DAYS, REVIEW_COOKIE, REVIEW_PROJECT, REVIEW_UI_COOKIE } from '@/cms/lib/review/config'
import { createLinkSchema, newLinkCode } from '@/cms/lib/review/links'
import { readCookie, reviewAccess, type ReviewPrincipal } from '@/cms/lib/review/access'
import { safeDestination } from '@/cms/lib/review/redeem'
import * as linksRoute from '@/app/(cms)/api/admin/review-links/route'
import * as linkRoute from '@/app/(cms)/api/admin/review-links/[id]/route'
import * as sessionRoute from '@/app/(cms)/api/admin/review-session/route'
import * as reviewRoute from '@/app/(cms)/api/review/route'
import * as openRoute from '@/app/(cms)/r/[code]/route'
import * as offRoute from '@/app/(cms)/r/off/route'

// Route handlers run outside Next here: connection() (wait for the request) has nothing to wait for (as in oauth-flow.test.ts).
vi.mock('next/server', async (original) => ({ ...(await original<object>()), connection: async () => {} }))
vi.mock('@/cms/lib/session', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/cms/lib/session')>()
  return { ...original, getSession: vi.fn() }
})

const origin = 'http://localhost:3057'
function request(url: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`${origin}${url}`, {
    method, headers: { host: 'localhost:3057', origin, 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}
const idContext = (id = 'target') => ({ params: Promise.resolve({ id }) })
const codeContext = (code: string) => ({ params: Promise.resolve({ code }) }) as unknown as RouteContext<'/r/[code]'>
const admin: SessionUser = { id: 'actor', email: 'actor@near.org', name: 'Actor', role: 'ADMIN' }
function signIn(user: SessionUser | null) {
  vi.mocked(getSession).mockResolvedValue(user ? { id: 'current-session', user } : null)
}

const staff = (role: 'ADMIN' | 'PUBLISHER'): ReviewPrincipal => ({ kind: 'staff', id: 'u', name: 'U', email: 'u@near.org', role })
const reviewer: ReviewPrincipal = { kind: 'reviewer', linkId: 'l' }
const ask = (principal: ReviewPrincipal, action: Parameters<NonNullable<typeof reviewAccess.authorize>>[0]['action'], projectName = REVIEW_PROJECT) =>
  reviewAccess.authorize!({ principal, action, projectName, request: new Request(origin) })

describe('comments: rules without a database', () => {
  beforeEach(() => vi.clearAllMocks())

  it('is a permission for ADMIN and PUBLISHER that no token or Claude connection holds', () => {
    expect(can('ADMIN', 'review:manage')).toBe(true)
    expect(can('PUBLISHER', 'review:manage')).toBe(true)
    expect(TOKEN_CAP.has('review:manage')).toBe(false)
    expect(canActor({ role: 'ADMIN', via: 'token' }, 'review:manage')).toBe(false)
    // The comments themselves (not the links) reach tokens and Claude, only through their own scopes.
    expect(TOKEN_CAP.has('review:read') && TOKEN_CAP.has('review:write')).toBe(true)
    expect(canActor({ role: 'PUBLISHER', via: 'token', scopes: ['cms:read'] }, 'review:read')).toBe(false)
    expect(canActor({ role: 'PUBLISHER', via: 'token', scopes: ['cms:read', 'review:read'] }, 'review:read')).toBe(true)
    expect(canActor({ role: 'PUBLISHER', via: 'token', scopes: ['cms:read', 'review:read'] }, 'review:write')).toBe(false)
  })

  it('draws 10-character codes from A–Z a–z 0–9', () => {
    const codes = new Set(Array.from({ length: 500 }, newLinkCode))
    expect(codes.size).toBe(500)
    for (const code of codes) expect(code).toMatch(/^[A-Za-z0-9]{10}$/)
  })

  it('offers the expiries the API accepts', () => {
    for (const days of LINK_EXPIRY_DAYS) expect(createLinkSchema.parse({ label: 'x', expiresInDays: days }).expiresInDays).toBe(days)
    expect(createLinkSchema.safeParse({ label: 'x', expiresInDays: 365 }).success).toBe(false)
    expect(createLinkSchema.safeParse({ label: '  ', expiresInDays: 30 }).success).toBe(false)
    expect(createLinkSchema.safeParse({ label: 'x', expiresInDays: 30, code: 'chosen' }).success).toBe(false)
  })

  it('lets reviewers create, list and reply only; staff everything but deleteAll, which is ADMIN only', async () => {
    for (const action of ['create', 'list', 'createComment'] as const) expect(await ask(reviewer, action)).toBe(true)
    for (const action of ['update', 'delete', 'deleteAll', 'deleteComment'] as const) expect(await ask(reviewer, action)).toBe(false)
    for (const action of ['create', 'list', 'update', 'delete', 'createComment', 'deleteComment'] as const) expect(await ask(staff('PUBLISHER'), action)).toBe(true)
    expect(await ask(staff('PUBLISHER'), 'deleteAll')).toBe(false)
    expect(await ask(staff('ADMIN'), 'deleteAll')).toBe(true)
    expect(await ask(staff('ADMIN'), 'list', 'another-project')).toBe(false)
    expect(await ask(reviewer, 'create', 'another-project')).toBe(false)
    expect(await reviewAccess.canReadAuthorEmail!(reviewer, { projectName: REVIEW_PROJECT, request: new Request(origin) })).toBe(false)
    expect(await reviewAccess.canReadAuthorEmail!(staff('PUBLISHER'), { projectName: REVIEW_PROJECT, request: new Request(origin) })).toBe(true)
    expect(await reviewAccess.canCommentAsTeam!(reviewer, { projectName: REVIEW_PROJECT, request: new Request(origin) })).toBe(false)
  })

  it('reads one cookie from the header', () => {
    const req = new Request(origin, { headers: { cookie: `a=1; ${REVIEW_COOKIE}=AbCdEfGhIj; ${REVIEW_UI_COOKIE}=1` } })
    expect(readCookie(req, REVIEW_COOKIE)).toBe('AbCdEfGhIj')
    expect(readCookie(req, 'missing')).toBeNull()
  })

  it.each([
    [null, '/'], ['', '/'], ['/protocol', '/protocol'], ['/blog?x=1#y', '/blog?x=1#y'],
    ['https://evil.example', '/'], ['//evil.example', '/'], ['/\\evil.example', '/'], ['/\t/evil.example', '/'], ['/\n/evil.example', '/'],
    ['/ /evil.example', '/'], ['relative', '/'],
    ['/.//evil.example', '/'], ['/..//evil.example', '/'], ['/a/..//evil.example', '/'], ['/%2e//evil.example', '/'], ['/a/../protocol', '/protocol'],
  ])('sends %j on to %s', (to, expected) => {
    expect(safeDestination(to)).toBe(expected)
  })

  it('refuses anyone without a session or a link, before the database', async () => {
    signIn(null)
    const res = await reviewRoute.GET(request(`/api/review?projectName=${REVIEW_PROJECT}`))
    expect(res.status).toBe(401)
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    // a malformed code never reaches the database either
    expect((await reviewRoute.GET(request(`/api/review?projectName=${REVIEW_PROJECT}`, 'GET', undefined, { cookie: `${REVIEW_COOKIE}=../x` }))).status).toBe(401)
  })

  it('refuses cross-site writes and oversized bodies on /api/review', async () => {
    signIn(admin)
    for (const method of ['POST', 'PATCH', 'DELETE'] as const) {
      expect((await reviewRoute[method](request('/api/review', method, {}, { origin: 'https://evil.example' }))).status).toBe(403)
    }
    expect((await reviewRoute.POST(request('/api/review', 'POST', {}, { 'content-length': String(4 * 1024 * 1024) }))).status).toBe(413)
  })

  const adminEndpoints = [
    { name: 'POST link', call: (h?: Record<string, string>) => linksRoute.POST(request('/api/admin/review-links', 'POST', { label: 'x', expiresInDays: 30 }, h), undefined) },
    { name: 'GET links', call: (h?: Record<string, string>) => linksRoute.GET(request('/api/admin/review-links', 'GET', undefined, h), undefined) },
    { name: 'DELETE link', call: (h?: Record<string, string>) => linkRoute.DELETE(request('/api/admin/review-links/target', 'DELETE', {}, h), idContext()) },
    { name: 'POST review session', call: (h?: Record<string, string>) => sessionRoute.POST(request('/api/admin/review-session', 'POST', undefined, h), undefined) },
  ]
  for (const endpoint of adminEndpoints) {
    it(`${endpoint.name} needs a session`, async () => {
      signIn(null)
      expect((await endpoint.call()).status).toBe(401)
    })
    it(`${endpoint.name} rejects an API token, even an admin's`, async () => {
      signIn(admin)
      expect((await endpoint.call({ authorization: `Bearer ncms_${'a'.repeat(43)}` })).status).toBe(401)
    })
  }

  it('rejects cross-site link changes and validates them', async () => {
    signIn({ ...admin, role: 'PUBLISHER' })
    expect((await linksRoute.POST(request('/api/admin/review-links', 'POST', { label: 'x', expiresInDays: 30 }, { origin: 'https://evil.example' }), undefined)).status).toBe(403)
    expect((await linkRoute.DELETE(request('/api/admin/review-links/target', 'DELETE', {}, { origin: 'https://evil.example' }), idContext())).status).toBe(403)
    expect((await linksRoute.POST(request('/api/admin/review-links', 'POST', { label: '', expiresInDays: 30 }), undefined)).status).toBe(400)
    expect((await linksRoute.POST(request('/api/admin/review-links', 'POST', { label: 'x', expiresInDays: 1000 }), undefined)).status).toBe(400)
    expect((await linkRoute.DELETE(request('/api/admin/review-links/target', 'DELETE', { force: true }), idContext())).status).toBe(400)
  })

  it('sets only the readable widget cookie for a CMS user', async () => {
    signIn({ ...admin, role: 'PUBLISHER' })
    const res = await sessionRoute.POST(request('/api/admin/review-session', 'POST'), undefined)
    expect(res.status).toBe(200)
    const cookie = res.headers.get('set-cookie') ?? ''
    expect(cookie).toContain(`${REVIEW_UI_COOKIE}=1`)
    expect(cookie).not.toContain(`${REVIEW_COOKIE}=`)
    expect(cookie).not.toMatch(/HttpOnly/i)
  })

  it('/r/off clears both cookies and goes home', async () => {
    const res = await offRoute.GET()
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/')
    const cookies = res.headers.getSetCookie()
    expect(cookies.some((c) => c.startsWith(`${REVIEW_COOKIE}=;`) && c.includes('Max-Age=0'))).toBe(true)
    expect(cookies.some((c) => c.startsWith(`${REVIEW_UI_COOKIE}=;`) && c.includes('Max-Age=0'))).toBe(true)
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('comments: database', () => {
  const prefix = `review-test-${randomUUID()}`
  let user: SessionUser
  const feedbackIds: string[] = []

  const createLink = async (body: { label: string; expiresInDays: number | null } = { label: `${prefix} link`, expiresInDays: 30 }) => {
    const res = await linksRoute.POST(request('/api/admin/review-links', 'POST', body), undefined)
    expect(res.status).toBe(201)
    const link = await res.json() as { id: string; url: string; status: string; label: string }
    return { ...link, code: link.url.split('/r/')[1] }
  }
  const asReviewer = (code: string) => ({ cookie: `${REVIEW_COOKIE}=${code}; ${REVIEW_UI_COOKIE}=1` })
  const feedback = (extra: Record<string, unknown> = {}) => ({
    projectName: REVIEW_PROJECT, type: 'change', message: `${prefix} the heading wraps badly`, url: '/protocol', viewport: '1440x900',
    userAgent: 'vitest', authorName: 'Reviewer', authorEmail: 'reviewer@example.com', clientId: `c${randomUUID().replace(/-/g, '')}`,
    annotations: [{
      anchor: { cssSelector: 'h1', xpath: '/html/body/h1', textSnippet: 'Protocol', elementTag: 'H1', textPrefix: '', textSuffix: '', fingerprint: 'f', neighborText: '', anchorKey: null },
      rect: { xPct: 0.1, yPct: 0.1, wPct: 0.5, hPct: 0.2 }, scrollX: 0, scrollY: 0, viewportW: 1440, viewportH: 900, devicePixelRatio: 1,
    }],
    ...extra,
  })
  const post = async (body: unknown, headers: Record<string, string> = {}) => {
    const res = await reviewRoute.POST(request('/api/review', 'POST', body, headers))
    const json = await res.json().catch(() => null) as { id?: string; authorEmail?: string; screenshotUrl?: string | null } | null
    if (json?.id) feedbackIds.push(json.id)
    return { res, json }
  }
  const list = async (headers: Record<string, string> = {}) => {
    const res = await reviewRoute.GET(request(`/api/review?projectName=${REVIEW_PROJECT}&search=${encodeURIComponent(prefix)}`, 'GET', undefined, headers))
    return { res, json: await res.json() as { feedbacks: { id: string; authorEmail: string; status: string }[]; total: number } }
  }

  beforeEach(async () => {
    user = await db.user.create({ data: { email: `${prefix}@near.org`, name: 'Publisher', role: 'PUBLISHER', passwordHash: 'test-only-hash' }, select: { id: true, email: true, name: true, role: true } })
    signIn(user)
  })
  afterEach(async () => {
    await db.sitepingFeedback.deleteMany({ where: { OR: [{ id: { in: feedbackIds } }, { message: { startsWith: prefix } }] } })
    feedbackIds.length = 0
    const links = await db.reviewLink.findMany({ where: { createdById: user.id }, select: { id: true } })
    await db.rateLimit.deleteMany({ where: { OR: [{ key: `review:link:${user.id}` }, ...links.map((l) => ({ key: `review:write:link:${l.id}` })), { key: { startsWith: 'review:open:ip:' } }, { key: { startsWith: 'review:write:ip:' } }] } })
    await db.reviewLink.deleteMany({ where: { createdById: user.id } })
    await db.auditLog.deleteMany({ where: { userId: user.id } })
    await db.user.deleteMany({ where: { id: user.id } })
  })

  it('creates and revokes links (a PUBLISHER may), audited by id and label, never the code', async () => {
    const link = await createLink()
    expect(link.status).toBe('active')
    expect(link.code).toMatch(/^[A-Za-z0-9]{10}$/)
    const listed = await (await linksRoute.GET(request('/api/admin/review-links'), undefined)).json() as { links: { id: string }[] }
    expect(listed.links.some((l) => l.id === link.id)).toBe(true)

    expect((await linkRoute.DELETE(request(`/api/admin/review-links/${link.id}`, 'DELETE', {}), idContext(link.id))).status).toBe(200)
    expect((await linkRoute.DELETE(request(`/api/admin/review-links/${link.id}`, 'DELETE', {}), idContext(link.id))).status).toBe(200) // twice: no error
    expect((await linkRoute.DELETE(request('/api/admin/review-links/missing', 'DELETE', {}), idContext('missing'))).status).toBe(404)

    const logs = await db.auditLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'asc' } })
    expect(logs.map((l) => l.action)).toEqual(['REVIEW_LINK_CREATE', 'REVIEW_LINK_REVOKE'])
    expect(logs.every((l) => l.entityId === link.id)).toBe(true)
    expect(JSON.stringify(logs)).not.toContain(link.code)
  })

  it('opens a link: cookies for as long as it lasts, then on to a safe page; unknown, revoked and expired codes get a page', async () => {
    const link = await createLink()
    const res = await openRoute.GET(request(`/r/${link.code}?to=${encodeURIComponent('/protocol')}`), codeContext(link.code))
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/protocol')
    const cookies = res.headers.getSetCookie()
    const real = cookies.find((c) => c.startsWith(`${REVIEW_COOKIE}=`))!
    expect(real).toContain(`${REVIEW_COOKIE}=${link.code}`)
    expect(real).toMatch(/HttpOnly/)
    expect(real).toMatch(/SameSite=Lax/)
    expect(Number(/Max-Age=(\d+)/.exec(real)![1])).toBeGreaterThan(29 * 24 * 3600)
    expect(cookies.find((c) => c.startsWith(`${REVIEW_UI_COOKIE}=1`))).not.toMatch(/HttpOnly/)
    expect((await db.reviewLink.findUnique({ where: { id: link.id } }))?.lastUsedAt).not.toBeNull()

    const evil = await openRoute.GET(request(`/r/${link.code}?to=${encodeURIComponent('//evil.example')}`), codeContext(link.code))
    expect(evil.headers.get('location')).toBe('/')

    expect((await openRoute.GET(request('/r/ZZZZZZZZZZ'), codeContext('ZZZZZZZZZZ'))).status).toBe(404)
    await db.reviewLink.update({ where: { id: link.id }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await openRoute.GET(request(`/r/${link.code}`), codeContext(link.code))).status).toBe(404)
    const revoked = await createLink()
    await linkRoute.DELETE(request(`/api/admin/review-links/${revoked.id}`, 'DELETE', {}), idContext(revoked.id))
    const page = await openRoute.GET(request(`/r/${revoked.code}`), codeContext(revoked.code))
    expect(page.status).toBe(404)
    expect(page.headers.get('set-cookie')).toBeNull()
  })

  it('reviewers comment and read without emails, and cannot triage; staff read emails and triage; a revoked link stops at once', async () => {
    const link = await createLink()
    signIn(null) // the reviewer has no CMS session

    const created = await post(feedback(), asReviewer(link.code))
    expect(created.res.status).toBe(201)
    expect(created.json?.authorEmail).toBe('')
    const id = created.json!.id!

    const seen = await list(asReviewer(link.code))
    expect(seen.res.status).toBe(200)
    expect(seen.json.feedbacks.map((f) => f.id)).toContain(id)
    expect(seen.json.feedbacks.every((f) => f.authorEmail === '')).toBe(true)

    expect((await reviewRoute.PATCH(request('/api/review', 'PATCH', { id, projectName: REVIEW_PROJECT, status: 'resolved' }, asReviewer(link.code)))).status).toBe(403)
    expect((await reviewRoute.DELETE(request('/api/review', 'DELETE', { id, projectName: REVIEW_PROJECT }, asReviewer(link.code)))).status).toBe(403)
    expect((await reviewRoute.DELETE(request('/api/review', 'DELETE', { projectName: REVIEW_PROJECT, deleteAll: true }, asReviewer(link.code)))).status).toBe(403)

    signIn(user) // staff: a PUBLISHER
    const staffView = await list()
    expect(staffView.json.feedbacks.find((f) => f.id === id)?.authorEmail).toBe('reviewer@example.com')
    const patched = await reviewRoute.PATCH(request('/api/review', 'PATCH', { id, projectName: REVIEW_PROJECT, status: 'resolved' }))
    expect(patched.status).toBe(200)
    expect((await db.sitepingFeedback.findUnique({ where: { id } }))?.status).toBe('resolved')
    expect((await reviewRoute.DELETE(request('/api/review', 'DELETE', { projectName: REVIEW_PROJECT, deleteAll: true }))).status).toBe(403) // ADMIN only

    await linkRoute.DELETE(request(`/api/admin/review-links/${link.id}`, 'DELETE', {}), idContext(link.id))
    signIn(null)
    expect((await list(asReviewer(link.code))).res.status).toBe(401)
    expect((await post(feedback(), asReviewer(link.code))).res.status).toBe(401)
  })

  it('a comment by staff carries their CMS name and address', async () => {
    const { res, json } = await post(feedback({ authorName: 'Someone else', authorEmail: 'else@example.com' }))
    expect(res.status).toBe(201)
    const row = await db.sitepingFeedback.findUnique({ where: { id: json!.id! } })
    expect(row?.authorName).toBe(user.name)
    expect(row?.authorEmail).toBe(user.email)
  })

  it('keeps a comment\'s page on this site', async () => {
    const link = await createLink()
    signIn(null)
    const outside = await post(feedback({ url: 'https://evil.example/login', urlPattern: '//evil.example' }), asReviewer(link.code))
    expect(outside.res.status).toBe(201)
    const row = await db.sitepingFeedback.findUnique({ where: { id: outside.json!.id! } })
    expect(row?.url).toBe('/')
    expect(row?.urlPattern).toBeNull()
    const inside = await post(feedback({ url: '/blog/some-post', urlPattern: '/blog/:slug' }), asReviewer(link.code))
    const kept = await db.sitepingFeedback.findUnique({ where: { id: inside.json!.id! } })
    expect([kept?.url, kept?.urlPattern]).toEqual(['/blog/some-post', '/blog/:slug'])
  })

  it('counts using a link as its last use, not only opening it', async () => {
    const link = await createLink()
    signIn(null)
    expect((await db.reviewLink.findUnique({ where: { id: link.id } }))?.lastUsedAt).toBeNull()
    expect((await list(asReviewer(link.code))).res.status).toBe(200)
    expect((await db.reviewLink.findUnique({ where: { id: link.id } }))?.lastUsedAt).not.toBeNull()
  })

  it('limits a reviewer\'s writes per link', async () => {
    const link = await createLink()
    signIn(null)
    await db.rateLimit.create({ data: { key: `review:write:link:${link.id}`, count: 60, resetAt: new Date(Date.now() + 600_000) } })
    const { res } = await post(feedback(), asReviewer(link.code))
    expect(res.status).toBe(429)
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('re-encodes a screenshot to WebP under cms/review/, and removes it with the comment', async () => {
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#43f0af' } }).png().toBuffer()
    const { res, json } = await post(feedback({ screenshotDataUrl: `data:image/png;base64,${png.toString('base64')}` }))
    expect(res.status).toBe(201)
    const url = (await db.sitepingFeedback.findUnique({ where: { id: json!.id! } }))?.screenshotUrl ?? ''
    // absolute, or SitePing's widget and inbox would not show it
    expect(url).toMatch(/^https?:\/\/[^/]+\/cms\/review\/[A-Za-z0-9_-]+\.webp$/)
    const file = path.join(process.cwd(), 'public', new URL(url).pathname)
    expect(existsSync(file)).toBe(true)
    expect((await sharp(file).metadata()).format).toBe('webp')

    expect((await reviewRoute.DELETE(request('/api/review', 'DELETE', { id: json!.id, projectName: REVIEW_PROJECT }))).status).toBe(200)
    expect(existsSync(file)).toBe(false)
  })
})
