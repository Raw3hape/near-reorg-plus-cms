import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/cms/lib/db'
import { getSession, type SessionUser } from '@/cms/lib/session'
import { can, canActor, TOKEN_CAP } from '@/cms/lib/permissions'
import { GET } from '@/app/(cms)/api/admin/messages/route'
import { PATCH, DELETE } from '@/app/(cms)/api/admin/messages/[id]/route'

vi.mock('@/cms/lib/session', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/cms/lib/session')>()
  return { ...original, getSession: vi.fn() }
})

const origin = 'http://localhost:3054'
function request(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
  return new Request(`${origin}/api/admin/${path}`, {
    method, headers: { host: 'localhost:3054', origin, 'content-type': 'application/json', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}
const context = (id = 'target') => ({ params: Promise.resolve({ id }) })
const actor: SessionUser = { id: 'actor', email: 'actor@near.org', name: 'Actor', role: 'ADMIN' }
function signIn(user: SessionUser | null) {
  vi.mocked(getSession).mockResolvedValue(user ? { id: 'current-session', user } : null)
}
const endpoints = [
  { name: 'GET messages', call: (h?: Record<string, string>) => GET(request('messages', 'GET', undefined, h), undefined) },
  { name: 'PATCH message', call: (h?: Record<string, string>) => PATCH(request('messages/target', 'PATCH', { read: true }, h), context()) },
  { name: 'DELETE message', call: (h?: Record<string, string>) => DELETE(request('messages/target', 'DELETE', {}, h), context()) },
]

describe('messages: who may read them', () => {
  beforeEach(() => vi.clearAllMocks())

  it('is an ADMIN permission that no token or Claude connection can ever hold', () => {
    expect(can('ADMIN', 'message:manage')).toBe(true)
    expect(can('PUBLISHER', 'message:manage')).toBe(false)
    expect(TOKEN_CAP.has('message:manage')).toBe(false)
    expect(canActor({ role: 'ADMIN', via: 'token' }, 'message:manage')).toBe(false)
  })

  for (const endpoint of endpoints) {
    it.each([null, 'PUBLISHER'] as const)(`${endpoint.name} rejects %s`, async (role) => {
      signIn(role ? { ...actor, role } : null)
      expect((await endpoint.call()).status).toBe(role ? 403 : 401)
    })
    it(`${endpoint.name} rejects an API token, even an admin's`, async () => {
      signIn(actor)
      const response = await endpoint.call({ authorization: `Bearer ncms_${'a'.repeat(43)}` })
      expect(response.status).toBe(401)
    })
  }

  it('rejects cross-site changes', async () => {
    signIn(actor)
    for (const call of [
      () => PATCH(request('messages/target', 'PATCH', { read: true }, { origin: 'https://evil.example' }), context()),
      () => DELETE(request('messages/target', 'DELETE', {}, { origin: 'https://evil.example' }), context()),
    ]) expect((await call()).status).toBe(403)
  })

  it('validates filters and changes', async () => {
    signIn(actor)
    expect((await GET(request('messages?view=spam'), undefined)).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', {}), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { read: 'yes' }), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { message: 'rewritten' }), context())).status).toBe(400)
    expect((await DELETE(request('messages/target', 'DELETE', { force: true }), context())).status).toBe(400)
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('messages: database', () => {
  const prefix = `msg-test-${randomUUID()}`
  let admin: SessionUser
  let ids: string[] = []

  const make = async (name: string, data: { readAt?: Date; archivedAt?: Date; message?: string; createdAt?: Date } = {}) => {
    const row = await db.contactMessage.create({ data: { name: `${prefix} ${name}`, email: `${name.toLowerCase()}@example.com`, topic: 'Press', message: data.message ?? `Hello from ${name}`, ...data }, select: { id: true } })
    ids.push(row.id)
    return row.id
  }
  const list = async (query = '') => {
    const response = await GET(request(`messages?${query}`), undefined)
    expect(response.status).toBe(200)
    return response.json() as Promise<{ messages: { id: string; name: string; readAt: string | null }[]; total: number; unread: number }>
  }
  const mine = (body: { messages: { name: string }[] }) => body.messages.filter((m) => m.name.startsWith(prefix)).map((m) => m.name.slice(prefix.length + 1))

  beforeEach(async () => {
    const user = await db.user.create({ data: { email: `${prefix}@near.org`, name: 'Admin', role: 'ADMIN', passwordHash: 'test-only-hash' }, select: { id: true, email: true, name: true, role: true } })
    admin = user
    signIn(admin)
  })
  afterEach(async () => {
    await db.auditLog.deleteMany({ where: { userId: admin.id } })
    await db.contactMessage.deleteMany({ where: { id: { in: ids } } })
    ids = []
    await db.user.deleteMany({ where: { id: admin.id } })
  })

  it('lists the inbox, unread and archived views, newest first, with search', async () => {
    await make('Old', { readAt: new Date(), createdAt: new Date(Date.now() - 60_000) })
    await make('New', { message: 'A question about staking' })
    await make('Gone', { archivedAt: new Date() })

    expect(mine(await list(`q=${encodeURIComponent(prefix)}`))).toEqual(['New', 'Old'])
    expect(mine(await list(`view=unread&q=${encodeURIComponent(prefix)}`))).toEqual(['New'])
    expect(mine(await list(`view=archived&q=${encodeURIComponent(prefix)}`))).toEqual(['Gone'])
    expect(mine(await list('q=question%20about%20staking'))).toEqual(['New'])
    expect((await list()).unread).toBeGreaterThanOrEqual(1)
  })

  it('marks read and unread without auditing it, and archives with an audit entry that has no message or address', async () => {
    const id = await make('Reader', { message: 'secret text' })
    let response = await PATCH(request(`messages/${id}`, 'PATCH', { read: true }), context(id))
    expect(response.status).toBe(200)
    expect((await response.json()).readAt).not.toBeNull()
    response = await PATCH(request(`messages/${id}`, 'PATCH', { read: false }), context(id))
    expect((await response.json()).readAt).toBeNull()
    expect(await db.auditLog.count({ where: { userId: admin.id } })).toBe(0)

    response = await PATCH(request(`messages/${id}`, 'PATCH', { archived: true }), context(id))
    expect((await response.json()).archivedAt).not.toBeNull()
    response = await PATCH(request(`messages/${id}`, 'PATCH', { archived: false }), context(id))
    expect((await response.json()).archivedAt).toBeNull()

    const logs = await db.auditLog.findMany({ where: { userId: admin.id }, orderBy: { createdAt: 'asc' } })
    expect(logs.map((l) => l.action)).toEqual(['MESSAGE_ARCHIVE', 'MESSAGE_UNARCHIVE'])
    expect(JSON.stringify(logs)).not.toMatch(/secret text|reader@example\.com/)
  })

  it('deletes a message for good, and a second delete or a change is a 404', async () => {
    const id = await make('Deleted')
    expect((await DELETE(request(`messages/${id}`, 'DELETE', {}), context(id))).status).toBe(200)
    expect(await db.contactMessage.count({ where: { id } })).toBe(0)
    expect((await DELETE(request(`messages/${id}`, 'DELETE', {}), context(id))).status).toBe(404)
    expect((await PATCH(request(`messages/${id}`, 'PATCH', { read: true }), context(id))).status).toBe(404)
    const logs = await db.auditLog.findMany({ where: { userId: admin.id } })
    expect(logs.map((l) => [l.action, l.entityType, l.entityTitle])).toEqual([['MESSAGE_DELETE', 'MESSAGE', 'Press']])
  })
})
