import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BlogE } from '@/components/blog/e/BlogE'
import { TOP_TAGS, tagList } from '@/components/blog/e/tags'
import type { BlogItem } from '@/components/blog/live'

// The blog index (/blog, version E; D221, rebuilt as A2: D240–D244): the CMS's posts only (nothing hard-coded, Dec 3), with their own photo, date,
// excerpt and tags. Types as large words without counts, tag pills led by the four product tags, ruled cards.
const cms = (over: Partial<BlogItem>): BlogItem => ({
  id: 'cms-test-post', type: 'read', title: 'Test post title', source: 'Test author', url: '/blog/test-post', pic: '/cms/test.webp',
  excerpt: 'Test excerpt.', date: '2026-11-03T12:00:00.000Z', tags: [], ...over,
})
const html = (live: BlogItem[] = []) => renderToStaticMarkup(createElement(BlogE, { live }))
const between = (s: string, a: string, b: string) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)))

describe('blog index E', () => {
  it('leads with the newest CMS post: its photo, excerpt, UTC date and tags', () => {
    const out = html([cms({ tags: ['Privacy'] })])
    const lead = between(out, 'be-lead', 'be-filters')
    expect(lead).toContain('Test post title')
    expect(lead).toContain('src="/cms/test.webp"')
    expect(lead).toContain('Test excerpt.')
    expect(lead).toContain('<time class="be-date" dateTime="2026-11-03T12:00:00.000Z">Nov 3, 2026</time>')
    expect(lead).toContain('<span class="be-ctags"><span>Privacy</span></span>')
    expect(lead).toContain('href="/blog/test-post"')
    expect(lead).not.toContain('target="_blank"')
  })

  it('gives a CMS post without a photo an empty frame, not a broken image', () => {
    const out = html([cms({ pic: null })])
    expect(out).not.toContain('src="null"')
    expect(out).toContain('<span class="be-pic be-lead__pic"></span>')
  })

  it("lists the CMS's posts only: with none, no hard-coded items, just the empty line", () => {
    const out = html()
    expect(out).not.toContain('/images/blog/')
    expect(out).not.toContain('class="be-card"')
    expect(out).not.toContain('be-lead')
    expect(out).toContain('No posts yet.')
  })

  it('shows the types without counts, the lead once (never in the grid), and nine cards before Show more', () => {
    const more = Array.from({ length: 11 }, (_, i) => cms({ id: `cms-m${i}`, title: `More test post ${i}`, url: `/blog/more-${i}` }))
    const out = html([cms({}), cms({ id: 'cms-2', title: 'Second test post', type: 'watch' }), ...more])
    const types = between(out, 'be-types__row', 'be-n')
    expect(types).not.toContain('<sup')
    expect(types.match(/class="be-tb"/g)).toHaveLength(3)   // All, Blog, Watch: no live Press post
    expect(out.match(/Test post title/g)).toHaveLength(1)
    expect(out.match(/class="be-card"/g)).toHaveLength(9)
    expect(out).toContain('12 posts')   // the grid's count: the lead stays out of it
    expect(out).toContain('Show more')
  })

  it('shows a type tab only while a live post has that type (All always shows)', () => {
    const tabs = (live: BlogItem[]) => [...between(html(live), 'be-types__row', 'be-n').matchAll(/data-key="(\w+)"/g)].map((m) => m[1])
    expect(tabs([])).toEqual(['all'])
    expect(tabs([cms({})])).toEqual(['all', 'read'])
    expect(tabs([cms({ type: 'story' }), cms({ id: 'cms-2', type: 'watch' })])).toEqual(['all', 'story', 'watch'])
  })

  it('leads the tag pills with the four product tags, in order, then the rest', () => {
    const out = html([cms({ tags: ['Zebra test tag'] })])
    const pills = [...between(out, 'be-tags', 'be-grid').matchAll(/class="be-pill"[^>]*>([^<]+)/g)].map((m) => m[1])
    expect(pills.slice(0, 4)).toEqual([...TOP_TAGS])
    expect(pills).toContain('Zebra test tag')
    expect(pills.at(-1)).toBe('Zebra test tag')
  })
})

describe('blog tags', () => {
  it('keeps the four product tags first and merges a CMS tag that differs only in case', () => {
    const list = tagList([['near ai', 'Privacy'], ['Alpha test tag', 'NEAR  Intents']])
    expect(list.slice(0, 4)).toEqual([...TOP_TAGS])
    expect(list.filter((t) => t.toLowerCase().replace(/\s+/g, ' ') === 'near ai')).toHaveLength(1)
    expect(list.filter((t) => t.toLowerCase().replace(/\s+/g, ' ') === 'near intents')).toHaveLength(1)
    expect(list).toContain('Alpha test tag')
  })
})
