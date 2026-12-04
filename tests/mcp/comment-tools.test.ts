import { describe, expect, it, vi } from 'vitest'
import { fetchScreenshot, ownScreenshot } from '@/cms/mcp/tools/comments'

const ORIGIN = 'https://cms.near.test'

describe('comment screenshots', () => {
  it('only loads a screenshot the CMS itself stored', () => {
    expect(ownScreenshot(ORIGIN, `${ORIGIN}/cms/review/Ab_c-12.webp`)?.pathname).toBe('/cms/review/Ab_c-12.webp')
    for (const url of [
      'https://evil.test/cms/review/a.webp', // another site
      `${ORIGIN}/cms/media/a.webp`, // not a review screenshot
      `${ORIGIN}/cms/review/../secret.webp`,
      `${ORIGIN}/cms/review/a.png`,
      `${ORIGIN}/cms/review/a.webp?x=1`,
      'http://cms.near.test/cms/review/a.webp', // another scheme is another origin
      'data:image/webp;base64,AAAA',
      'not a url', '', null, 42,
    ]) expect(ownScreenshot(ORIGIN, url), String(url)).toBeNull()
  })

  it('returns the image as base64 webp, and nothing for anything else', async () => {
    const bytes = Buffer.from('RIFF0000WEBPVP8 ')
    const ok = vi.fn(async () => new Response(bytes, { headers: { 'content-type': 'image/webp' } }))
    expect(await fetchScreenshot(ORIGIN, `${ORIGIN}/cms/review/a.webp`, ok as never)).toEqual({ data: bytes.toString('base64'), mimeType: 'image/webp' })
    expect(ok).toHaveBeenCalledWith(new URL(`${ORIGIN}/cms/review/a.webp`), expect.objectContaining({ redirect: 'error', credentials: 'omit' }))

    const never = vi.fn()
    expect(await fetchScreenshot(ORIGIN, 'https://evil.test/cms/review/a.webp', never as never)).toBeNull()
    expect(never).not.toHaveBeenCalled()

    const html = vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }))
    expect(await fetchScreenshot(ORIGIN, `${ORIGIN}/cms/review/a.webp`, html as never)).toBeNull()
    const missing = vi.fn(async () => new Response('', { status: 404 }))
    expect(await fetchScreenshot(ORIGIN, `${ORIGIN}/cms/review/a.webp`, missing as never)).toBeNull()
    const huge = vi.fn(async () => new Response(Buffer.alloc(2 * 1024 * 1024 + 1), { headers: { 'content-type': 'image/webp' } }))
    expect(await fetchScreenshot(ORIGIN, `${ORIGIN}/cms/review/a.webp`, huge as never)).toBeNull()
    const broken = vi.fn(async () => { throw new Error('offline') })
    expect(await fetchScreenshot(ORIGIN, `${ORIGIN}/cms/review/a.webp`, broken as never)).toBeNull()
  })
})
