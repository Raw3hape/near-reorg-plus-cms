import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_GROWTH, ROLES, STEPS, typeCss } from '@/design-system/type'

// src/design-system/type.ts is the one source of truth for the site's type; src/styles/type.css is generated from it (`npm run tokens`).

describe('type scale', () => {
  it('type.css is the generated output of type.ts (run `npm run tokens` after changing the scale)', () => {
    const css = fs.readFileSync(path.resolve(import.meta.dirname, '../../src/styles/type.css'), 'utf8')
    expect(css).toBe(typeCss())
  })

  it('every step grows from 390 to 1920, never shrinks, and stays within the zoom limit', () => {
    for (const s of STEPS) {
      expect(s.max).toBeGreaterThanOrEqual(s.min)
      expect(s.top).toBeGreaterThanOrEqual(s.max)
      expect(s.top / s.min).toBeLessThanOrEqual(MAX_GROWTH + 1e-9)
    }
  })

  it('steps are ordered and nothing is under 13 px', () => {
    const sorted = [...STEPS].sort((a, b) => b.n - a.n)
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].max).toBeLessThanOrEqual(sorted[i - 1].max)
    for (const s of STEPS) expect(s.min).toBeGreaterThanOrEqual(13)
  })

  it('every role reads an existing step', () => {
    for (const r of ROLES) expect(STEPS.some((s) => s.n === r.step)).toBe(true)
  })
})
