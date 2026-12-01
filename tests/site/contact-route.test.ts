import { randomUUID } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '@/app/(site)/api/contact/route'

const origin = 'http://localhost:3000'
const good = { name: 'Route Test', email: 'route-test@example.com', topic: 'General', message: 'A message from the route test.' }

function request(body: unknown, headers: Record<string, string | null> = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  const h: Record<string, string> = {}
  const all = { host: 'localhost:3000', origin, 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)), ...headers }
  for (const [k, v] of Object.entries(all)) if (v !== null) h[k] = v
  return new Request(`${origin}/api/contact`, { method: 'POST', body: text, headers: h })
}

describe('POST /api/contact: refused before the database', () => {
  it('needs the same origin', async () => {
    for (const o of [null, 'null', 'https://evil.example', 'not a url']) {
      const res = await POST(request(good, { origin: o }))
      expect(res.status, String(o)).toBe(403)
    }
  })

  it('accepts the site address behind a proxy (another Host header)', async () => {
    // fails later (validation), not at the origin check
    const res = await POST(request({ ...good, name: '' }, { host: 'internal:8080' }))
    expect(res.status).toBe(400)
  })

  it('needs JSON, a declared length and at most 10 KB', async () => {
    expect((await POST(request(good, { 'content-type': 'text/plain' }))).status).toBe(415)
    expect((await POST(request(good, { 'content-length': null }))).status).toBe(411)
    expect((await POST(request(good, { 'content-length': '20000' }))).status).toBe(413)
    expect((await POST(request('{"name":', {}))).status).toBe(400)
    expect((await POST(request({ ...good, name: 'x'.repeat(11_000) }))).status).toBe(413)
  })

  it('accepts a charset on the content type', async () => {
    const res = await POST(request({ ...good, email: 'bad' }, { 'content-type': 'application/json; charset=utf-8' }))
    expect(res.status).toBe(400)
  })

  it('answers the honeypot like a real send', async () => {
    const res = await POST(request({ ...good, ct_extra: 'https://spam.example' }))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ ok: true })
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  it('returns the field errors and never echoes the message', async () => {
    const res = await POST(request({ ...good, email: 'a@b.co?bcc=x@evil.com', message: 'short' }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body).toEqual({ errors: { email: 'Enter a valid email address.', message: 'Add a little more detail: 10 characters or more.' } })
    expect(JSON.stringify(body)).not.toContain('evil')
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('POST /api/contact: saved in the database', async () => {
  const { db } = await import('@/lib/blog/db')
  const { ipKey } = await import('@/lib/contact/store')
  const tag = `contact-test-${randomUUID()}`
  const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`

  const clean = () => Promise.all([
    db.contactMessage.deleteMany({ where: { name: { startsWith: tag } } }),
    db.rateLimit.deleteMany({ where: { key: { in: [ipKey(ip), 'contact:all'] } } }),
  ])
  beforeEach(clean)
  afterAll(clean)

  it('saves the message, line breaks included', async () => {
    const res = await POST(request({ ...good, name: `${tag} one`, message: 'First line\nSecond line' }, { 'x-real-ip': ip }))
    expect(res.status).toBe(201)
    const rows = await db.contactMessage.findMany({ where: { name: { startsWith: tag } } })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ email: good.email, topic: 'General', message: 'First line\nSecond line', readAt: null, archivedAt: null })
  })

  it('does not save the honeypot', async () => {
    await POST(request({ ...good, name: `${tag} bot`, ct_extra: 'x' }, { 'x-real-ip': ip }))
    expect(await db.contactMessage.count({ where: { name: { startsWith: tag } } })).toBe(0)
  })

  it('limits each address to 5 messages in 10 minutes', async () => {
    for (let i = 0; i < 5; i++) expect((await POST(request({ ...good, name: `${tag} ${i}` }, { 'x-real-ip': ip }))).status).toBe(201)
    const res = await POST(request({ ...good, name: `${tag} 6` }, { 'x-real-ip': ip }))
    expect(res.status).toBe(429)
    expect(Number(res.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(await db.contactMessage.count({ where: { name: { startsWith: tag } } })).toBe(5)
    // the hashed key, never the address itself
    expect(await db.rateLimit.count({ where: { key: { contains: ip } } })).toBe(0)
  })

  it('answers 500 without logging what was sent', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const create = vi.spyOn(db.contactMessage, 'create').mockRejectedValueOnce(Object.assign(new Error(`boom ${good.email}`), { code: 'P9999' }))
    const res = await POST(request({ ...good, name: `${tag} err` }, { 'x-real-ip': ip }))
    expect(res.status).toBe(500)
    expect(JSON.stringify(spy.mock.calls)).not.toContain(good.email)
    create.mockRestore(); spy.mockRestore()
  })
})
