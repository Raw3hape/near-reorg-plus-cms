import { describe, expect, it } from 'vitest'
import { updatePostSchema } from '@/cms/lib/posts/schema'
import { CUTS, cropSchema } from '@/cms/lib/media-crop'
import { CUT_INFO, CUT_KINDS } from '@/cms/components/posts/cover/cuts'

// The cover's cuts (Dec 3, 2026): a post's imageWide 16:9, imageSquare 1:1, imageTall 9:16, made in the editor's crop tool
// (/api/admin/media/crop) or chosen from the library; empty = the site crops the cover from its centre.
describe('cover cuts', () => {
  it('stores each cut as a safe URL, and an empty one as null (Auto)', () => {
    const parsed = updatePostSchema.parse({ imageWide: '/cms/0123456789abcdef.webp', imageSquare: '', imageTall: null })
    expect(parsed).toMatchObject({ imageWide: '/cms/0123456789abcdef.webp', imageSquare: null, imageTall: null })
    expect(updatePostSchema.safeParse({ imageSquare: 'javascript:alert(1)' }).success).toBe(false)
    expect(updatePostSchema.safeParse({ imageTall: '/cms/a b.webp' }).success).toBe(false)
  })

  it('takes a crop as a cut and an area in percent, nothing else', () => {
    const area = { x: 10, y: 0, width: 56.25, height: 100 }
    expect(cropSchema.safeParse({ url: '/cms/0123456789abcdef.webp', cut: 'square', area }).success).toBe(true)
    expect(cropSchema.safeParse({ url: '/cms/x.webp', cut: 'banner', area }).success).toBe(false)
    expect(cropSchema.safeParse({ url: '/cms/x.webp', cut: 'wide', area: { ...area, width: 0 } }).success).toBe(false)
    expect(cropSchema.safeParse({ url: '/cms/x.webp', cut: 'wide', area: { ...area, x: 120 } }).success).toBe(false)
    expect(cropSchema.safeParse({ url: '/cms/x.webp', cut: 'wide', area, extra: 1 }).success).toBe(false)
  })

  it('names the same three cuts, with the same ratios, in the editor and on the server', () => {
    expect(CUT_KINDS).toEqual(Object.keys(CUTS))
    for (const k of CUT_KINDS) expect(CUT_INFO[k].ratio).toBeCloseTo(CUTS[k].ratio)
    expect(CUT_INFO.wide.field).toBe('imageWide')
    expect(CUT_INFO.square.field).toBe('imageSquare')
    expect(CUT_INFO.tall.field).toBe('imageTall')
  })
})
