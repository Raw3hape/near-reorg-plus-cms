import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

// The site's comments widget repeats three names from the CMS (the two sides never import each other): read both files as text.
const read = (file: string) => readFileSync(path.join(process.cwd(), file), 'utf8')
const value = (source: string, name: string) => new RegExp(`const ${name} = ["']([^"']+)["']`).exec(source)?.[1]

describe('comments widget', () => {
  const site = read('src/components/review/ReviewWidget.tsx')
  const cms = read('src/cms/lib/review/config.ts')

  it.each(['REVIEW_ENDPOINT', 'REVIEW_PROJECT', 'REVIEW_UI_COOKIE'])('names the same %s as the CMS', (name) => {
    expect(value(site, name)).toBeTruthy()
    expect(value(site, name)).toBe(value(cms, name))
  })

  it('loads SitePing only on demand (no static import on the site)', () => {
    expect(site).not.toMatch(/^import .*@siteping/m)
    expect(site).toMatch(/import\("@siteping\/widget"\)/)
  })
})
