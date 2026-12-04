import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import nextConfig from '../../next.config'
import { config as proxyConfig, proxy } from '@/proxy'
import { isRetiredSlug, MOVED_POSTS, REMOVED_POSTS } from '@/cms/lib/posts/removed'
import { db } from '@/cms/lib/db'
import { hashPassword } from '@/cms/lib/password'
import { POST as createRoute } from '@/app/(cms)/api/admin/posts/route'
import { PATCH as patchRoute } from '@/app/(cms)/api/admin/posts/[id]/route'
import { GET as reportRoute, POST as retireRoute } from '@/app/(cms)/api/admin/posts/removed/route'
import type { RetireReport } from '@/cms/lib/posts/retire'

const mocks = vi.hoisted(() => ({ getSession: vi.fn(), revalidatePost: vi.fn() }))
vi.mock('@/cms/lib/session', () => ({ getSession: mocks.getSession }))
vi.mock('@/cms/lib/cache-tags', () => ({ revalidatePost: mocks.revalidatePost }))

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const removed = [...REMOVED_POSTS]
const [movedFrom, movedTo] = Object.entries(MOVED_POSTS)[0]

function request(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://localhost${path}`, {
    method, headers: { host: 'localhost', origin: 'http://localhost', 'content-type': 'application/json', ...headers },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
}

describe('posts removed in the rebuild: the list', () => {
  it('has the 288 posts that answer 410 and the one that answers 301 (near-org_blog-removal-list_2026-12-04.xlsx)', () => {
    expect(REMOVED_POSTS.size).toBe(288)
    expect(MOVED_POSTS).toEqual({ 'legends-of-near-expansion-from-4-to-6-shards': 'phase-2-of-near-sharding-launches' })
  })

  it('holds only valid slugs (they go into a SQL pattern and a URL), each in one list only', () => {
    for (const slug of [...removed, movedFrom, movedTo]) expect(slug).toMatch(SLUG)
    expect(REMOVED_POSTS.has(movedFrom)).toBe(false)
    expect(isRetiredSlug(movedTo)).toBe(false) // the post the 301 leads to stays
    expect(isRetiredSlug(removed[0])).toBe(true)
    expect(isRetiredSlug(movedFrom)).toBe(true)
    expect(isRetiredSlug('constructor')).toBe(false) // own keys only
  })
})

describe('posts removed in the rebuild: the site', () => {
  const run = (path: string, headers: Record<string, string> = {}) => proxy(new NextRequest(`http://localhost${path}`, { headers }))

  it('answers 410 Gone for a removed post, not indexed, with a way back', async () => {
    const res = run(`/blog/${removed[0]}`)
    expect(res.status).toBe(410)
    expect(res.headers.get('content-type')).toMatch(/^text\/html/)
    expect(res.headers.get('x-robots-tag')).toBe('noindex')
    const html = await res.text()
    expect(html).toContain('This post was removed')
    expect(html).toContain('href="/blog"')
  })

  it('lets every other blog address through untouched', () => {
    for (const path of ['/blog/phase-2-of-near-sharding-launches', '/blog/some-new-post', `/blog/${removed[0]}-2`]) {
      const res = run(path)
      expect(res.status).toBe(200)
      expect(res.headers.get('x-middleware-next')).toBe('1')
    }
  })

  it('still guards the CMS as before', () => {
    expect(run('/admin/posts').status).toBe(307)
    expect(run('/api/admin/posts').status).toBe(401)
    expect(proxyConfig.matcher).toEqual(['/admin', '/admin/:path*', '/api/admin/:path*', '/blog/:slug'])
  })

  it('sends the moved post with one 301 to its equivalent, also from its old .html address, before the generic .html rule', async () => {
    const rules = await nextConfig.redirects!()
    const moved = rules.filter((r) => r.source.startsWith(`/blog/${movedFrom}`))
    expect(moved).toEqual([
      { source: `/blog/${movedFrom}`, destination: `/blog/${movedTo}`, statusCode: 301 },
      { source: `/blog/${movedFrom}.html`, destination: `/blog/${movedTo}`, statusCode: 301 },
    ])
    const html = rules.findIndex((r) => r.source === '/blog/:slug([^/.]+)\\.html')
    expect(html).toBeGreaterThan(rules.indexOf(moved[1]))
  })
})

describe('posts removed in the rebuild: the CMS endpoint', () => {
  beforeEach(() => vi.clearAllMocks())

  it('needs a person signed in (Admin or Publisher: both may unpublish); API tokens are refused', async () => {
    mocks.getSession.mockResolvedValue(null)
    expect((await reportRoute(request('GET', '/api/admin/posts/removed'), undefined)).status).toBe(401)
    const token = { authorization: `Bearer ncms_${'a'.repeat(43)}` }
    expect((await retireRoute(request('POST', '/api/admin/posts/removed', {}, token), undefined)).status).toBe(401)
  })

  it('refuses another site posting to it (same origin only)', async () => {
    mocks.getSession.mockResolvedValue({ id: 's', user: { id: 'u', email: 'a@near.org', name: 'A', role: 'ADMIN' } })
    expect((await retireRoute(request('POST', '/api/admin/posts/removed', {}, { origin: 'https://evil.example' }), undefined)).status).toBe(403)
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('posts removed in the rebuild: database', () => {
  const prefix = `removed-test-${randomUUID()}`
  const ids: string[] = []
  let admin: { id: string; email: string; name: string; role: 'ADMIN' }
  const [liveGone, draftGone, archivedGone] = removed
  const asAdmin = () => mocks.getSession.mockResolvedValue({ id: 'test-session', user: admin })
  const post = async (slug: string, data: Record<string, unknown> = {}) => {
    const row = await db.post.create({ data: { title: slug, slug, body: '<p>Body</p>', authorId: admin.id, ...data } })
    ids.push(row.id)
    return row
  }

  beforeAll(async () => {
    // the list's slugs are real ones: the throwaway test database must not hold them already
    expect(await db.post.count({ where: { slug: { in: [...removed, movedFrom, movedTo] } } })).toBe(0)
    admin = await db.user.create({
      data: { email: `${prefix}@near.org`, name: 'Admin', role: 'ADMIN', passwordHash: await hashPassword('test-password-123') },
      select: { id: true, email: true, name: true, role: true },
    }) as typeof admin
    const published = { status: 'PUBLISHED' as const, publishedAt: new Date('2022-01-01') }
    await post(liveGone, published)
    await post(draftGone)
    await post(archivedGone, { status: 'ARCHIVED' })
    await post(movedFrom, published)
    await post(movedTo, published)
    await post(`${prefix}-linker`, { ...published, title: 'Linker', body: `<p><a href="/blog/${liveGone}">one</a> <a href="https://near.org/blog/${movedFrom}.html#x">two</a> <a href="/blog/${liveGone}-and-more">not one</a></p>` })
    await post(`${prefix}-draft-linker`, { body: `<p><a href="/blog/${liveGone}">draft</a></p>` })
  })
  beforeEach(() => {
    vi.clearAllMocks()
    asAdmin()
  })
  afterAll(async () => {
    await db.revision.deleteMany({ where: { entityId: { in: ids } } })
    await db.auditLog.deleteMany({ where: { userId: admin.id } })
    await db.post.deleteMany({ where: { id: { in: ids } } })
    await db.post.deleteMany({ where: { slug: { startsWith: prefix } } })
    await db.user.deleteMany({ where: { id: admin.id } })
  })

  it('never gives a new post a removed slug: typed, it is refused; following the title, it takes the next free one', async () => {
    const gone = removed[10]
    const typed = await createRoute(request('POST', '/api/admin/posts', { title: 'New', slug: gone }), undefined)
    expect(typed.status).toBe(409)
    expect((await typed.json()).error).toMatch(/removed from the site/)
    const auto = await createRoute(request('POST', '/api/admin/posts', { title: 'New', slug: gone, autoSlug: true }), undefined)
    expect(auto.status).toBe(201)
    const created = await auto.json()
    ids.push(created.id)
    expect(created.slug).toBe(`${gone}-2`)
  })

  it('refuses to publish a removed post again', async () => {
    const archived = await db.post.findUniqueOrThrow({ where: { slug: archivedGone } })
    const res = await patchRoute(request('PATCH', `/api/admin/posts/${archived.id}`, { status: 'PUBLISHED' }), { params: Promise.resolve({ id: archived.id }) })
    expect(res.status).toBe(409)
    expect((await db.post.findUniqueOrThrow({ where: { id: archived.id } })).status).toBe('ARCHIVED')
  })

  it('reports what is left: to archive, archived, missing, the 301 target and the live posts that link to removed ones', async () => {
    const res = await reportRoute(request('GET', '/api/admin/posts/removed'), undefined)
    expect(res.status).toBe(200)
    const report: RetireReport = await res.json()
    expect(report.total).toBe(289)
    expect(report.toArchive.map((p) => p.slug).sort()).toEqual([draftGone, movedFrom, liveGone].sort())
    expect(report.alreadyArchived).toBe(1)
    expect(report.missing).toHaveLength(289 - 4)
    expect(report.moved).toEqual([{ from: movedFrom, to: movedTo, targetLive: true }])
    expect(report.linking).toEqual([{ id: expect.any(String), slug: `${prefix}-linker`, title: 'Linker', targets: [liveGone, movedFrom].sort() }])
  })

  it('archives them all with a revision and an audit entry each, and leaves every other post alone', async () => {
    const res = await retireRoute(request('POST', '/api/admin/posts/removed', {}), undefined)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ archived: 3, left: 0, failures: [] })
    const rows = await db.post.findMany({ where: { id: { in: ids } }, select: { id: true, slug: true, status: true } })
    const status = Object.fromEntries(rows.map((r) => [r.slug, r.status]))
    expect([status[liveGone], status[draftGone], status[archivedGone], status[movedFrom]]).toEqual(['ARCHIVED', 'ARCHIVED', 'ARCHIVED', 'ARCHIVED'])
    expect(status[movedTo]).toBe('PUBLISHED')
    expect(status[`${prefix}-linker`]).toBe('PUBLISHED')
    const live = rows.find((r) => r.slug === liveGone)!
    expect(await db.revision.count({ where: { entityId: live.id } })).toBeGreaterThan(0)
    expect(await db.auditLog.count({ where: { entityId: live.id, action: 'STATUS_CHANGE' } })).toBe(1)
    expect(mocks.revalidatePost).toHaveBeenCalledWith(liveGone, liveGone)
    // nothing left: the notice on Posts goes away
    const again: RetireReport = await (await reportRoute(request('GET', '/api/admin/posts/removed'), undefined)).json()
    expect(again.toArchive).toEqual([])
  })
})
