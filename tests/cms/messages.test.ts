import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/cms/lib/db'
import { getSession, type SessionUser } from '@/cms/lib/session'
import { can, canActor, TOKEN_CAP } from '@/cms/lib/permissions'
import { GET } from '@/app/(cms)/api/admin/messages/route'
import { PATCH, DELETE } from '@/app/(cms)/api/admin/messages/[id]/route'
import { POST as EXPORT } from '@/app/(cms)/api/admin/messages/export/route'
import { exportMessages } from '@/cms/lib/messages'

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
  { name: 'POST export', call: (h?: Record<string, string>) => EXPORT(request('messages/export', 'POST', { view: 'inbox' }, h), undefined) },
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
      () => EXPORT(request('messages/export', 'POST', { view: 'inbox' }, { origin: 'https://evil.example' }), undefined),
    ]) expect((await call()).status).toBe(403)
  })

  it('validates filters and changes', async () => {
    signIn(actor)
    expect((await GET(request('messages?view=junk'), undefined)).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { spam: 'yes' }), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { spamReason: 'links' }), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', {}), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { read: 'yes' }), context())).status).toBe(400)
    expect((await PATCH(request('messages/target', 'PATCH', { message: 'rewritten' }), context())).status).toBe(400)
    expect((await DELETE(request('messages/target', 'DELETE', { force: true }), context())).status).toBe(400)
    expect((await EXPORT(request('messages/export', 'POST', { view: 'all' }), undefined)).status).toBe(400)
    expect((await EXPORT(request('messages/export', 'POST', { view: 'inbox', format: 'xlsx' }), undefined)).status).toBe(400)
    expect((await EXPORT(request('messages/export', 'POST', { q: 'x'.repeat(201) }), undefined)).status).toBe(400)
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('messages: database', () => {
  const prefix = `msg-test-${randomUUID()}`
  let admin: SessionUser
  let ids: string[] = []

  const make = async (name: string, data: { readAt?: Date; archivedAt?: Date; message?: string; createdAt?: Date; spam?: boolean; spamReason?: string } = {}) => {
    const row = await db.contactMessage.create({ data: { name: `${prefix} ${name}`, email: `${name.toLowerCase()}@example.com`, topic: 'Press', message: data.message ?? `Hello from ${name}`, ...data }, select: { id: true } })
    ids.push(row.id)
    return row.id
  }
  const list = async (query = '') => {
    const response = await GET(request(`messages?${query}`), undefined)
    expect(response.status).toBe(200)
    return response.json() as Promise<{ messages: { id: string; name: string; readAt: string | null; spam: boolean; spamReason: string | null }[]; total: number; unread: number }>
  }
  const mine = (body: { messages: { name: string }[] }) => body.messages.filter((m) => m.name.startsWith(prefix)).map((m) => m.name.slice(prefix.length + 1))

  beforeEach(async () => {
    const user = await db.user.create({ data: { email: `${prefix}@near.org`, name: 'Admin', role: 'ADMIN', passwordHash: 'test-only-hash' }, select: { id: true, email: true, name: true, role: true } })
    admin = user
    signIn(admin)
  })
  afterEach(async () => {
    await db.auditLog.deleteMany({ where: { userId: admin.id } })
    await db.rateLimit.deleteMany({ where: { key: `messages:export:${admin.id}` } })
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

  it('exports the view and search as a CSV, formulas neutralized, audited without the content', async () => {
    await make('Kept', { message: 'Line one\nLine two, "quoted"' })
    await make('Evil', { message: '=HYPERLINK("http://evil.example","click")' })
    await make('Archived', { archivedAt: new Date() })

    const response = await EXPORT(request('messages/export', 'POST', { view: 'inbox', q: prefix }), undefined)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="contact-messages-inbox-\d{4}-\d{2}-\d{2}\.csv"$/)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('x-export-count')).toBe('2')
    // the bytes as saved (Response.text() would drop the byte order mark while decoding)
    const bytes = new Uint8Array(await response.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const csv = new TextDecoder().decode(bytes)
    expect(csv.split('\r\n')[0]).toBe('"Received (UTC)","Name","Email","Topic","Message","Read","Archived","Spam"')
    expect(csv).toContain('"Line one\nLine two, ""quoted"""')
    expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"",""click"")"`)
    expect(csv).not.toContain(`${prefix} Archived`)

    const logs = await db.auditLog.findMany({ where: { userId: admin.id, action: 'MESSAGE_EXPORT' } })
    expect(logs).toHaveLength(1)
    expect(logs[0].diff).toEqual({ view: 'inbox', searched: true, count: 2, total: 2 })
    // what the entry says (not who made it: the admin's own address is the user column)
    const said = JSON.stringify([logs[0].entityId, logs[0].entityTitle, logs[0].diff])
    expect(said).not.toContain(prefix)
    expect(said).not.toContain('example.com')
    expect(said).not.toContain('HYPERLINK')
  })

  it('keeps spam in its own view, out of Inbox, Unread, Archived and the unread count', async () => {
    const before = (await list()).unread
    await make('Real')
    await make('Junk', { spam: true, spamReason: 'honeypot,links' })
    await make('OldJunk', { spam: true, spamReason: 'burst', archivedAt: new Date() })
    const q = `q=${encodeURIComponent(prefix)}`
    expect(mine(await list(q))).toEqual(['Real'])
    expect(mine(await list(`view=unread&${q}`))).toEqual(['Real'])
    expect(mine(await list(`view=archived&${q}`))).toEqual([])
    const spam = await list(`view=spam&${q}`)
    expect(mine(spam).sort()).toEqual(['Junk', 'OldJunk'])
    expect(spam.messages.find((m) => m.name.endsWith('Junk') && !m.name.endsWith('OldJunk'))).toMatchObject({ spam: true, spamReason: 'honeypot,links' })
    expect((await list()).unread).toBe(before + 1)
  })

  it('marks as spam and not spam, audited like archiving, without the message or address', async () => {
    const id = await make('Flip', { message: 'secret flip text' })
    let response = await PATCH(request(`messages/${id}`, 'PATCH', { spam: true }), context(id))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ spam: true, spamReason: 'manual' })
    expect(mine(await list(`view=spam&q=${encodeURIComponent(prefix)}`))).toEqual(['Flip'])
    // the same again changes nothing and logs nothing
    await PATCH(request(`messages/${id}`, 'PATCH', { spam: true }), context(id))
    response = await PATCH(request(`messages/${id}`, 'PATCH', { spam: false }), context(id))
    expect(await response.json()).toMatchObject({ spam: false, spamReason: null })
    expect(mine(await list(`q=${encodeURIComponent(prefix)}`))).toEqual(['Flip'])

    const logs = await db.auditLog.findMany({ where: { userId: admin.id }, orderBy: { createdAt: 'asc' } })
    expect(logs.map((l) => [l.action, l.entityType, l.entityId, l.entityTitle])).toEqual([['MESSAGE_SPAM', 'MESSAGE', id, 'Press'], ['MESSAGE_NOT_SPAM', 'MESSAGE', id, 'Press']])
    expect(JSON.stringify(logs)).not.toMatch(/secret flip text|flip@example\.com/)
  })

  it('exports the spam view, with the reason', async () => {
    await make('Real')
    await make('Junk', { spam: true, spamReason: 'links' })
    const response = await EXPORT(request('messages/export', 'POST', { view: 'spam', q: prefix }), undefined)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-disposition')).toMatch(/filename="contact-messages-spam-/)
    expect(response.headers.get('x-export-count')).toBe('1')
    const csv = await response.text()
    expect(csv).toContain(`${prefix} Junk`)
    expect(csv).toContain('"yes (links)"')
    expect(csv).not.toContain(`${prefix} Real`)
    const logs = await db.auditLog.findMany({ where: { userId: admin.id, action: 'MESSAGE_EXPORT' } })
    expect(logs[0].diff).toEqual({ view: 'spam', searched: true, count: 1, total: 1 })
  })

  it('cuts a big export to the newest rows and says so', async () => {
    await make('First', { createdAt: new Date(Date.now() - 120_000) })
    await make('Second', { createdAt: new Date(Date.now() - 60_000) })
    await make('Third')
    const result = await exportMessages(admin, { view: 'inbox', q: prefix }, request('messages/export', 'POST', {}), 2)
    expect(result).toMatchObject({ count: 2, total: 3 })
    expect(result.csv).toContain(`${prefix} Third`)
    expect(result.csv).not.toContain(`${prefix} First`)
  })

  it('limits exports to 10 a minute per admin', async () => {
    const key = `messages:export:${admin.id}`
    await db.rateLimit.deleteMany({ where: { key } })
    for (let i = 0; i < 10; i++) expect((await EXPORT(request('messages/export', 'POST', { q: prefix }), undefined)).status).toBe(200)
    expect((await EXPORT(request('messages/export', 'POST', { q: prefix }), undefined)).status).toBe(429)
    await db.rateLimit.deleteMany({ where: { key } })
  })
})
