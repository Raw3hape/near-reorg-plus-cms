import { describe, expect, it } from 'vitest'
import { EMAIL, LIMITS, checkContact, cleanContact } from '@/lib/contact/form'

const good = { name: 'Ada Lovelace', email: 'ada@example.com', topic: 'Press', message: 'Hello there, a question about NEAR.' }

describe('contact form rules', () => {
  it('accepts a normal message', () => {
    expect(cleanContact(good)).toEqual({ ok: true, value: good })
  })

  it('keeps the form wording for empty and short fields', () => {
    expect(checkContact({ name: ' ', email: '', message: 'short' })).toEqual({
      name: 'Enter your name.', email: 'Enter your email address.', message: 'Add a little more detail: 10 characters or more.',
    })
  })

  it('enforces the limits', () => {
    const r = cleanContact({ ...good, name: 'n'.repeat(LIMITS.name + 1), message: 'm'.repeat(LIMITS.message + 1) })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['message', 'name'])
    expect(cleanContact({ ...good, message: 'm'.repeat(LIMITS.message) }).ok).toBe(true)
  })

  it('refuses addresses that would change a mailto: link', () => {
    for (const e of ['a@b.co?bcc=x@evil.com', 'a@b.co&body=x', 'a b@c.co', 'a@b.co#x', 'a<b>@c.co', 'a@b', 'a,b@c.co']) expect(EMAIL.test(e), e).toBe(false)
    expect(EMAIL.test('first.last+tag@sub.example.org')).toBe(true)
  })

  it('treats non-strings as errors, never as a crash', () => {
    for (const raw of [null, 'text', [], { ...good, name: 123 }, { ...good, message: { a: 1 } }]) expect(cleanContact(raw).ok).toBe(false)
    const r = cleanContact({ ...good, email: ['ada@example.com'] })
    expect(r.ok === false && r.errors.email).toBe('Enter your email address.')
  })

  it('keeps line breaks and tabs in the message and drops control characters', () => {
    const r = cleanContact({ ...good, message: 'Line one\r\nLine\ttwo\u0000\u0007\u009b end' })
    expect(r.ok && r.value.message).toBe('Line one\nLine\ttwo end')
  })

  it('drops control and bidirectional characters from the name and the email', () => {
    const r = cleanContact({ ...good, name: 'Ada\u202E \u2066Lovelace\u0000\n', email: ' \u202Aada@example.com\u2069 ' })
    expect(r.ok && r.value.name).toBe('Ada Lovelace')
    expect(r.ok && r.value.email).toBe('ada@example.com')
  })

  it('requires one of the topics', () => {
    for (const topic of [undefined, 'press', 'Sales', 3]) {
      const r = cleanContact({ ...good, topic })
      expect(r.ok === false && r.errors.form).toBe('Choose a topic.')
    }
  })
})
