import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/blog/db'
import { contentSignals } from '@/lib/contact/spam'
import { BODY_DEADLINE_MS, readBody } from '@/lib/contact/body'
import { MIN_FILL_MS, TOKEN_TTL_MS, checkContactToken, issueContactToken } from '@/lib/contact/token'
import { TOKEN_REFRESH_MS, retryable } from '@/lib/contact/form'

type Route = typeof import('@/app/(site)/api/contact/route')
type Store = typeof import('@/lib/contact/store')

const origin = 'http://localhost:3000'
const good = { name: 'Route Test', email: 'route-test@example.com', topic: 'General', message: 'A message from the route test.' }

// the page token every object body gets unless it names its own (set per test; empty: none)
let pageToken = ''
function request(body: unknown, headers: Record<string, string | null> = {}) {
  const withToken = body && typeof body === 'object' && !('ct_token' in body) && pageToken ? { ...body, ct_token: pageToken } : body
  const text = typeof withToken === 'string' ? withToken : JSON.stringify(withToken)
  const h: Record<string, string> = {}
  const all = { host: 'localhost:3000', origin, 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(text)), ...headers }
  for (const [k, v] of Object.entries(all)) if (v !== null) h[k] = v
  return new Request(`${origin}/api/contact`, { method: 'POST', body: text, headers: h })
}

// The counters live in the store module's memory: a fresh copy of the route and the store for every test.
let POST: Route['POST']
let store: Store
async function fresh() {
  vi.resetModules()
  ;({ POST } = await import('@/app/(site)/api/contact/route'))
  store = await import('@/lib/contact/store')
}
const ipOf = (n: number) => `198.51.${Math.floor(n / 250)}.${(n % 250) + 1}`

describe('POST /api/contact: refused before the database', () => {
  beforeEach(async () => { pageToken = ''; await fresh() })

  it('answers 408 when the body has not arrived after 5 seconds, without touching the database', async () => {
    vi.useFakeTimers()
    const create = vi.spyOn(db.contactMessage, 'create')
    // a slow client: it declares 120 bytes, sends 10 and then nothing
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode('{"name":"x')) } })
    const req = new Request(`${origin}/api/contact`, {
      method: 'POST', body, duplex: 'half',
      headers: { host: 'localhost:3000', origin, 'content-type': 'application/json', 'content-length': '120' },
    } as RequestInit)
    const pending = POST(req)
    await vi.advanceTimersByTimeAsync(BODY_DEADLINE_MS + 10)
    const res = await pending
    expect(res.status).toBe(408)
    expect(create).not.toHaveBeenCalled()
    create.mockRestore()
    vi.useRealTimers()
  })

  it('reads a whole body in time, and stops at the size cap', async () => {
    const stream = (parts: string[]) => new Request(`${origin}/x`, {
      method: 'POST', duplex: 'half',
      body: new ReadableStream<Uint8Array>({ start(c) { for (const p of parts) c.enqueue(new TextEncoder().encode(p)); c.close() } }),
    } as RequestInit)
    expect(await readBody(stream(['{"a":', '1}']), 100, 50)).toBe('{"a":1}')
    expect(await readBody(stream(['x'.repeat(60), 'x'.repeat(60)]), 100, 50)).toBe('too-large')
  })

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

  it('needs JSON, a declared length and at most 10 KB, whatever the declared length says', async () => {
    expect((await POST(request(good, { 'content-type': 'text/plain' }))).status).toBe(415)
    expect((await POST(request(good, { 'content-length': null }))).status).toBe(411)
    expect((await POST(request(good, { 'content-length': '20000' }))).status).toBe(413)
    expect((await POST(request('{"name":', {}))).status).toBe(400)
    expect((await POST(request({ ...good, name: 'x'.repeat(11_000) }))).status).toBe(413)
    expect((await POST(request({ ...good, name: 'x'.repeat(11_000) }, { 'content-length': '500' }))).status).toBe(413)
  })

  it('accepts a charset on the content type', async () => {
    const res = await POST(request({ ...good, email: 'bad' }, { 'content-type': 'application/json; charset=utf-8' }))
    expect(res.status).toBe(400)
  })

  it('answers a honeypot with invalid fields like a real send, and saves nothing', async () => {
    const create = vi.spyOn(db.contactMessage, 'create')
    const res = await POST(request({ ...good, email: 'nope', ct_extra: 'https://spam.example' }))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ ok: true })
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(create).not.toHaveBeenCalled()
    create.mockRestore()
  })

  it('returns the field errors and never echoes the message', async () => {
    const res = await POST(request({ ...good, email: 'a@b.co?bcc=x@evil.com', message: 'short' }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body).toEqual({ errors: { email: 'Enter a valid email address.', message: 'Add a little more detail: 10 characters or more.' } })
    expect(JSON.stringify(body)).not.toContain('evil')
  })
})

describe('POST /api/contact: no limits for people, spam sorted, floods shed (database mocked)', () => {
  let create: ReturnType<typeof vi.spyOn>
  let purge: ReturnType<typeof vi.spyOn>
  let warn: ReturnType<typeof vi.spyOn>
  const saved = (): Record<string, unknown>[] => create.mock.calls.map((c: unknown[]) => (c[0] as { data: Record<string, unknown> }).data)

  beforeEach(async () => {
    await fresh()
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'))
    pageToken = issueContactToken(Date.now() - 10_000)
    create = vi.spyOn(db.contactMessage, 'create').mockResolvedValue({ id: 'x' } as never)
    purge = vi.spyOn(db, '$executeRaw').mockResolvedValue(0 as never)
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('never answers 429: 40 messages from one address in a minute are all saved', async () => {
    for (let i = 0; i < 40; i++) {
      const res = await POST(request({ ...good, message: `Message number ${i} from one office.` }, { 'x-real-ip': ipOf(1) }))
      expect(res.status).toBe(201)
    }
    expect(create).toHaveBeenCalledTimes(40)
  })

  it('saves a normal message as not spam', async () => {
    expect((await POST(request(good, { 'x-real-ip': ipOf(2) }))).status).toBe(201)
    expect(saved()[0]).toMatchObject({ name: good.name, email: good.email, topic: 'General', message: good.message, spam: false, spamReason: null })
  })

  it('saves the honeypot as spam', async () => {
    expect((await POST(request({ ...good, ct_extra: 'filled' }, { 'x-real-ip': ipOf(3) }))).status).toBe(201)
    expect(saved()[0]).toMatchObject({ spam: true, spamReason: 'honeypot' })
  })

  it('marks a burst from one address (the 6th in 10 minutes) as spam, and forgets it after the window', async () => {
    for (let i = 0; i < 6; i++) await POST(request({ ...good, message: `Burst message number ${i}.` }, { 'x-real-ip': ipOf(4) }))
    expect(saved().map((d) => d.spamReason)).toEqual([null, null, null, null, null, 'burst'])
    // another address is not affected
    await POST(request({ ...good, message: 'From somewhere else.' }, { 'x-real-ip': ipOf(5) }))
    expect(saved()[6]).toMatchObject({ spam: false })
    vi.setSystemTime(Date.now() + 10 * 60_000 + 1)
    await POST(request({ ...good, message: 'Later, a fresh window.' }, { 'x-real-ip': ipOf(4) }))
    expect(saved()[7]).toMatchObject({ spam: false })
  })

  it('marks a surge (more than 100 an hour on the instance) as spam', async () => {
    for (let i = 0; i < 101; i++) await POST(request({ ...good, message: `Surge message number ${i}.` }, { 'x-real-ip': ipOf(100 + i) }))
    expect(saved()[99].spam).toBe(false)
    expect(saved()[100]).toMatchObject({ spam: true, spamReason: 'surge' })
  })

  it('marks many links as spam, with every reason that applies', async () => {
    const links = 'See https://a.example https://b.example www.c.example http://d.example now'
    await POST(request({ ...good, message: links, ct_extra: 'x' }, { 'x-real-ip': ipOf(6) }))
    expect(saved()[0]).toMatchObject({ spam: true, spamReason: 'honeypot,links' })
  })

  it('sheds a rate no person produces (more than 60 a minute from one address): 201, not written, logged once without content', async () => {
    for (let i = 0; i < 70; i++) {
      const res = await POST(request({ ...good, message: `Flood message number ${i}.` }, { 'x-real-ip': ipOf(7) }))
      expect(res.status).toBe(201)
      expect(await res.json()).toEqual({ ok: true })
    }
    expect(create).toHaveBeenCalledTimes(60)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toMatch(/shedding \(ip-rate\)/)
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Flood|example\.com|198\.51/)
    // the next minute, the address is heard again (as spam: a burst)
    vi.setSystemTime(Date.now() + 60_000)
    await POST(request({ ...good, message: 'After the flood.' }, { 'x-real-ip': ipOf(7) }))
    expect(create).toHaveBeenCalledTimes(61)
  })

  it('drops the same email and message again within an hour (201, not written), but only once the first was saved', async () => {
    create.mockRejectedValueOnce(Object.assign(new Error('down'), { code: 'P1001' }))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await POST(request(good, { 'x-real-ip': ipOf(8) }))).status).toBe(500)
    // the form's retry: not a duplicate, the first was never saved
    expect((await POST(request(good, { 'x-real-ip': ipOf(8) }))).status).toBe(201)
    expect((await POST(request({ ...good, email: 'ROUTE-TEST@example.com' }, { 'x-real-ip': ipOf(9) }))).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(2)
    // another topic, same text: still the same message
    expect((await POST(request({ ...good, topic: 'Press' }, { 'x-real-ip': ipOf(8) }))).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(2)
    vi.setSystemTime(Date.now() + 60 * 60_000 + 1)
    expect((await POST(request(good, { 'x-real-ip': ipOf(8) }))).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(3)
  })

  it('past 600 writes a minute, writes only priority messages; past 1,800, answers a priority message 503, the rest 201', async () => {
    const human = (i: number, extra: object = {}) => POST(request({ ...good, message: `Breaker message number ${i}.`, ...extra }, { 'x-real-ip': ipOf(1000 + i) }))
    // 600 writes from messages that look like people (each from its own address)
    for (let i = 0; i < 600; i++) expect((await human(i)).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(600)
    // the breaker is open: no page token, a repeat from one address, a spam signal: 201, not written
    expect((await human(600, { ct_token: '' })).status).toBe(201)
    expect((await POST(request({ ...good, message: 'A second one from the same address.' }, { 'x-real-ip': ipOf(1000) }))).status).toBe(201)
    expect((await human(601, { ct_extra: 'bot' })).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(600)
    // a person (first from the address, good token, no spam signal) is still written, though a surge is on
    expect((await human(602)).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(601)
    expect(saved()[600]).toMatchObject({ spam: true, spamReason: 'surge' })
    // up to the hard cap
    for (let i = 603; i < 1802; i++) await human(i)
    expect(create).toHaveBeenCalledTimes(1800)
    // past it: a person is told (503, the form offers email), a bot is not
    const told = await human(5000)
    expect(told.status).toBe(503)
    expect(told.headers.get('retry-after')).toBe('60')
    expect((await human(5001, { ct_token: '' })).status).toBe(201)
    // the form's retry of the refused message keeps its priority: told again, never a fake success
    expect((await human(5000)).status).toBe(503)
    expect(create).toHaveBeenCalledTimes(1800)
    expect(warn.mock.calls.filter((c: unknown[]) => /hard-cap/.test(String(c[0])))).toHaveLength(1)
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/Breaker message|example\.com/)
    // the next minute it goes through
    vi.setSystemTime(Date.now() + 60_000)
    expect((await human(5000)).status).toBe(201)
    expect(create).toHaveBeenCalledTimes(1801)
  })

  it('classifies by the page token: good, too fast, missing, bad or expired (never refused)', async () => {
    const send = (i: number, ct_token: string) => POST(request({ ...good, message: `Token message number ${i}.`, ct_token }, { 'x-real-ip': ipOf(300 + i) }))
    const now = Date.now()
    const cases: [string, string | null][] = [
      [issueContactToken(now - 10_000), null],
      [issueContactToken(now - 500), 'too-fast'],
      ['', 'no-token'],
      [`${issueContactToken(now - 10_000).slice(0, -2)}xx`, 'no-token'],
      [issueContactToken(now - TOKEN_TTL_MS - 1), 'no-token'],
      // a refreshed token keeps the page's start: not too fast, though just issued
      [issueContactToken(now, issueContactToken(now - TOKEN_TTL_MS - 60_000)), null],
    ]
    for (const [i, [token]] of cases.entries()) expect((await send(i, token)).status).toBe(201)
    expect(saved().map((d) => d.spamReason)).toEqual(cases.map(([, reason]) => reason))
  })

  it('answers 500 without logging what was sent', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    create.mockRejectedValueOnce(Object.assign(new Error(`boom ${good.email}`), { code: 'P9999' }))
    const res = await POST(request(good, { 'x-real-ip': ipOf(10) }))
    expect(res.status).toBe(500)
    expect(JSON.stringify(spy.mock.calls)).not.toContain(good.email)
  })

  it('purges expired RateLimit rows at most every 10 minutes, without waiting for it', async () => {
    let finish: () => void = () => {}
    purge.mockReturnValue(new Promise<number>((ok) => { finish = () => ok(0) }) as never)
    for (let i = 0; i < 3; i++) expect((await POST(request({ ...good, message: `Purge message number ${i}.` }, { 'x-real-ip': ipOf(11) }))).status).toBe(201)
    expect(purge).toHaveBeenCalledTimes(1)
    expect(String((purge.mock.calls[0][0] as TemplateStringsArray).join('?'))).toContain('DELETE FROM "RateLimit" WHERE "resetAt" < now()')
    vi.setSystemTime(Date.now() + 10 * 60_000)
    await POST(request({ ...good, message: 'Ten minutes later.' }, { 'x-real-ip': ipOf(11) }))
    expect(purge).toHaveBeenCalledTimes(2)
    finish()
  })

  it('writes no RateLimit rows for the contact form any more', async () => {
    const queryRaw = vi.spyOn(db, '$queryRaw')
    await POST(request(good, { 'x-real-ip': ipOf(12) }))
    expect(queryRaw).not.toHaveBeenCalled()
  })
})

describe('contact store: the in-memory counter and the content checks', () => {
  beforeEach(fresh)

  it('counts in fixed windows and evicts the oldest key past its cap', () => {
    const counter = new store.WindowCounter(1_000, 3)
    expect([counter.hit('a', 0), counter.hit('a', 10), counter.hit('b', 20), counter.hit('c', 30)]).toEqual([1, 2, 1, 1])
    expect(counter.size).toBe(3)
    counter.hit('d', 40) // full: 'a' (the oldest window) goes
    expect(counter.size).toBe(3)
    expect(counter.peek('a', 40)).toBe(0)
    expect(counter.peek('b', 40)).toBe(1)
    expect(counter.hit('b', 1_020)).toBe(1) // b's window is over: it starts again, at the end of the line
    counter.hit('e', 1_030)
    expect(counter.peek('c', 1_030)).toBe(0)
    expect(counter.peek('b', 1_030)).toBe(1)
  })

  it('keeps every map at 10k keys at most', () => {
    expect(store.MAX_KEYS).toBe(10_000)
    const counter = new store.WindowCounter(60_000)
    for (let i = 0; i < 10_050; i++) counter.hit(`k${i}`, i)
    expect(counter.size).toBe(10_000)
    expect(counter.peek('k0', 10_050)).toBe(0)
    expect(counter.peek('k10049', 10_050)).toBe(1)
  })

  it('never fires on normal messages', () => {
    for (const message of [
      'Hi, I would like to talk about a partnership. Our site is https://example.org and the deck is at https://example.org/deck.',
      'Press inquiry: see www.example.com, https://a.example/1 and https://a.example/2 for context.',
      'I love <b>NEAR</b>. Use a < b and c > d in code. [quote] fine [/quote]',
      'Email me at ada@example.com or call +1 555 0100.',
    ]) expect(contentSignals({ name: 'Ada Lovelace', message }), message).toEqual([])
  })

  it('signs page tokens and checks their age', () => {
    const t0 = 1_800_000_000_000
    const token = issueContactToken(t0)
    expect(checkContactToken(token, t0 + MIN_FILL_MS)).toBe('ok')
    expect(checkContactToken(token, t0 + MIN_FILL_MS - 1)).toBe('too-fast')
    expect(checkContactToken(token, t0 + TOKEN_TTL_MS + 1)).toBe('expired')
    for (const t of [undefined, null, '']) expect(checkContactToken(t, t0)).toBe('missing')
    for (const t of ['nope', 42, { token }, token.replace(/\.(\d+)\./, '.1.'), `${token}x`, 'v1.1.1.' + '0'.repeat(32) + '.sig']) expect(checkContactToken(t, t0 + 5_000)).toBe('invalid')
    // from the future (beyond clock skew between instances)
    expect(checkContactToken(issueContactToken(t0 + 120_000), t0)).toBe('invalid')
    // a refresh keeps the start of the page it came from, and a forged prev is ignored
    const later = t0 + 3 * 60 * 60_000
    expect(checkContactToken(issueContactToken(later, token), later + 1)).toBe('ok')
    expect(checkContactToken(issueContactToken(later, 'v1.0.0.' + '0'.repeat(32) + '.forged'), later + 1)).toBe('too-fast')
  })

  it('the form refreshes a token before it expires, and retries only what is worth it', () => {
    expect(TOKEN_REFRESH_MS).toBeLessThan(TOKEN_TTL_MS)
    for (const status of [null, 408, 500, 502, 503]) expect(retryable(status), String(status)).toBe(true)
    for (const status of [201, 400, 403, 413, 415]) expect(retryable(status), String(status)).toBe(false)
  })

  it('spots links, markup and a link in the name', () => {
    expect(contentSignals({ name: 'Bob', message: 'a https://1.x b https://2.x c https://3.x d https://4.x' })).toEqual(['links'])
    expect(contentSignals({ name: 'Bob', message: 'Cheap <a href="http://x.example">pills</a> here' })).toEqual(['markup'])
    expect(contentSignals({ name: 'Bob', message: 'Cheap [url=http://x.example]pills[/url] here' })).toEqual(['markup'])
    expect(contentSignals({ name: 'Visit www.spam.example', message: 'Hello there friends.' })).toEqual(['name-link'])
  })
})

describe.skipIf(!process.env.TEST_DATABASE_URL)('POST /api/contact: saved in the database', () => {
  const tag = `contact-test-${randomUUID()}`
  const ip = `203.0.113.${Math.floor(Math.random() * 200) + 1}`
  const clean = () => db.contactMessage.deleteMany({ where: { name: { startsWith: tag } } })
  beforeEach(async () => { await fresh(); await clean(); pageToken = issueContactToken(Date.now() - 10_000) })
  afterAll(clean)

  it('saves the message, line breaks included, as not spam', async () => {
    const res = await POST(request({ ...good, name: `${tag} one`, message: 'First line\nSecond line' }, { 'x-real-ip': ip }))
    expect(res.status).toBe(201)
    const rows = await db.contactMessage.findMany({ where: { name: { startsWith: tag } } })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ email: good.email, topic: 'General', message: 'First line\nSecond line', readAt: null, archivedAt: null, spam: false, spamReason: null })
  })

  it('saves the honeypot and a burst as spam, and never answers 429', async () => {
    await POST(request({ ...good, name: `${tag} bot`, ct_extra: 'x' }, { 'x-real-ip': ip }))
    for (let i = 0; i < 6; i++) expect((await POST(request({ ...good, name: `${tag} ${i}`, message: `Burst number ${i} here.` }, { 'x-real-ip': ip }))).status).toBe(201)
    const rows = await db.contactMessage.findMany({ where: { name: { startsWith: tag } }, orderBy: { createdAt: 'asc' } })
    expect(rows).toHaveLength(7)
    expect(rows.find((r) => r.name.endsWith('bot'))).toMatchObject({ spam: true, spamReason: 'honeypot' })
    // the bot's send counted too: the 6th and 7th from the address are a burst
    expect(rows.filter((r) => r.spamReason === 'burst').map((r) => r.name.slice(tag.length + 1))).toEqual(['4', '5'])
    // counted in memory: no RateLimit row for this address
    expect(await db.rateLimit.count({ where: { key: store.ipKey(ip) } })).toBe(0)
  })
})
