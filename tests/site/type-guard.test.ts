import fs from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The guard for the type scale (src/design-system/type.ts → src/styles/type.css): every font size in the CSS the menu's pages load reads a
// role (var(--type-*)) or is relative to one (em, %, inherit). A hand-written px / rem / clamp() fails here, with its file and selector.

const SRC = path.resolve(import.meta.dirname, '../../src') + '/'
const ROUTES = ['page.tsx', 'protocol', 'chain-abstraction', 'quantum-security', 'economics', 'community', 'near-foundation', 'history', 'research',
  'solutions', 'brand', 'blog', 'blog/[slug]', 'analytics', 'contact', 'terms', 'privacy', 'cookies']
const OUTSIDE = /components\/design-system\//

/** what may keep its own size: type specimens on Brand, SVG labels drawn in the art's units, the post cover drawn in its container's units,
 *  and marks sized against the text they sit in */
const EXCEPTIONS = [/face__|bx-face|svg|\btext\b|tspan|::marker/, /^\.l-mark$/, /fb-mission__big/, /^\.pd-(chip|kicker|h1)$/]
const ALLOWED = /^(var\(--type-[a-z0-9-]+\)|[\d.]+em|calc\([^)]*em\s*\*[^)]*\)|calc\([\d.\s*]+em[^)]*\)|[\d.]+%|inherit|0)$/

function cssFiles(): string[] {
  const exts = ['', '.tsx', '.ts', '.css', '/index.tsx', '/index.ts']
  const resolve = (from: string, spec: string) => {
    let base: string
    if (spec.startsWith('@/')) base = SRC + spec.slice(2)
    else if (spec.startsWith('.')) base = path.resolve(path.dirname(from), spec)
    else return null
    for (const e of exts) { const p = base + e; if (fs.existsSync(p) && fs.statSync(p).isFile()) return p }
    return null
  }
  const seen = new Set<string>()
  const visit = (f: string) => {
    if (seen.has(f)) return
    seen.add(f)
    const s = fs.readFileSync(f, 'utf8')
    const re = f.endsWith('.css') ? /@import\s+["']([^"']+)["']/g : /(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g
    for (const m of s.matchAll(re)) { const r = resolve(f, m[1] || m[2] || m[3]); if (r) visit(r) }
  }
  for (const r of ROUTES) visit(SRC + 'app/(site)/' + (r.endsWith('.tsx') ? r : r + '/page.tsx'))
  visit(SRC + 'app/(site)/layout.tsx')
  return [...seen].filter((f) => f.endsWith('.css') && f.includes('/components/') && !OUTSIDE.test(f))
}

describe('type guard', () => {
  const files = cssFiles()

  it('finds the CSS the menu loads', () => {
    expect(files.length).toBeGreaterThan(20)
  })

  it('every font size reads a role from styles/type.css', () => {
    const bad: string[] = []
    for (const f of files) {
      const root = postcss.parse(fs.readFileSync(f, 'utf8'))
      root.walkDecls((d) => {
        const rule = d.parent
        const sel = rule && rule.type === 'rule' ? (rule as postcss.Rule).selector.trim() : ''
        if (EXCEPTIONS.some((re) => re.test(sel))) return
        if (rule && rule.type === 'rule' && (rule as postcss.Rule).nodes.some((n) => n.type === 'decl' && n.prop === 'fill')) return // SVG text, sized in the art's units
        const where = `${f.replace(SRC, '')} ${sel}`
        if (d.prop === 'font-size' && !ALLOWED.test(d.value.trim())) bad.push(`${where} { font-size: ${d.value} }`)
        if (d.prop === 'font' && /\d(px|rem)\b/.test(d.value.split('/')[0])) bad.push(`${where} { font: ${d.value} }`)
        if (/^--(t|text|fs|size)-/.test(d.prop) && !/-(lh|tr|w|ls|weight|track|leading)$/.test(d.prop) && /^clamp\(|^[\d.]+(px|rem)$/.test(d.value.trim()))
          bad.push(`${where} { ${d.prop}: ${d.value} } (a size token: point it at a role)`)
      })
    }
    expect(bad).toEqual([])
  })

  // the big roles (display, h1, h2, h3-lg, h3) are Montreal Book: a rule that takes their size takes their face too, never a page's
  // --sans-display (the menu's Montreal) or --text. Kepler (accents), a serif quote mark and the menu itself keep their own face.
  it('big text takes the face of its role (Montreal Book)', () => {
    const BOOK = /var\(--type-(display|h1|h2|h3-lg|h3)\)/
    const bad: string[] = []
    for (const f of files.filter((x) => !x.includes('/v3/header/'))) {   // the menu keeps its own face
      postcss.parse(fs.readFileSync(f, 'utf8')).walkRules((rule) => {
        const size = rule.nodes.find((n): n is postcss.Declaration => n.type === 'decl' && n.prop === 'font-size' && BOOK.test(n.value))
        if (!size) return
        const fam = rule.nodes.find((n): n is postcss.Declaration => n.type === 'decl' && n.prop === 'font-family')
        const want = `var(--type-${size.value.match(BOOK)![1]}-font)`
        if (fam && /var\(--serif\)|kepler|mono/i.test(fam.value)) return
        if (!fam || fam.value !== want) bad.push(`${f.replace(SRC, '')} ${rule.selector.trim()} { font-family: ${fam?.value ?? '(inherited)'} } → ${want}`)
      })
    }
    expect(bad).toEqual([])
  })
})
