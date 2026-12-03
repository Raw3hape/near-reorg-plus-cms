import 'server-only'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import type { ScreenshotStorage } from '@siteping/adapter-prisma'
import sharp from 'sharp'
import { bucketEnabled, deleteMedia } from '@/cms/lib/bucket'
import { randomToken } from '@/cms/lib/crypto'
import { cmsOrigin } from '@/cms/lib/email'
import { IMAGE_MAX_SIDE, contentDisposition, writeObject } from '@/cms/lib/media'

// Screenshots a reviewer's comment carries (a JPEG data URL from the widget). Untrusted, so treated like an imported image
// (src/cms/lib/media.ts storeStrictImage): decoded and re-encoded to WebP, refused if it does not decode cleanly, nothing else
// of the original kept. Stored under cms/review/<random>.webp — no Media row, so they stay out of the media library — and
// served by /cms/[...path] like any media: unlisted (an unguessable name), not private. A fresh random name per upload, as
// SitePing requires (a URL belongs to one record, and may be deleted with it).
// Without a bucket in production writeObject refuses (503): SitePing logs it and keeps the comment without its screenshot.

const DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,/
/** The widget caps a capture at 1.5 MB; base64 adds a third. */
const MAX_BYTES = 2 * 1024 * 1024
const MAX_PIXELS = 40_000_000
const PREFIX = 'cms/review/'
const OWN_URL = /^\/cms\/review\/[A-Za-z0-9_-]+\.webp$/

async function upload(dataUrl: string) {
  const head = DATA_URL.exec(dataUrl)
  if (!head) throw new Error('Unsupported screenshot')
  const buf = Buffer.from(dataUrl.slice(head[0].length), 'base64')
  if (!buf.length || buf.length > MAX_BYTES) throw new Error('Screenshot too large')
  const out = await sharp(buf, { failOn: 'warning', limitInputPixels: MAX_PIXELS, animated: false })
    .resize({ width: IMAGE_MAX_SIDE, height: IMAGE_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80, effort: 4 })
    .toBuffer()
  const key = `${PREFIX}${randomToken(12)}.webp`
  await writeObject(key, out, 'image/webp', contentDisposition('screenshot.webp', true))
  // absolute: SitePing's widget and inbox only show a screenshot from an https:// (or http://localhost) or data: URL
  return { url: `${cmsOrigin()}/${key}` }
}

async function remove(url: string) {
  let pathname: string
  try { pathname = new URL(url, 'http://x').pathname } catch { return }
  if (!OWN_URL.test(pathname)) return // only ours: never a path outside cms/review/ (whatever origin it was stored under)
  const key = pathname.slice(1)
  if (bucketEnabled) return deleteMedia(key)
  if (process.env.NODE_ENV !== 'production') await unlink(path.join(process.cwd(), 'public', key)).catch(() => {})
}

export const screenshotStorage: ScreenshotStorage = { upload, delete: remove }
