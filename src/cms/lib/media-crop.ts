import 'server-only'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { z } from 'zod'
import { db } from '@/cms/lib/db'
import { HttpError } from '@/cms/lib/http'
import { contentDisposition, writeObject } from '@/cms/lib/media'
import { readObject } from '@/cms/components/media/service'
import { mediaSelect } from '@/cms/components/media/types'

// The cover's cuts (Dec 3, 2026: posts' imageWide 16:9, imageSquare 1:1, imageTall 9:16): a part of an image already in the
// library, cut on the server from its best copy (the kept original when there is one, else the served file), so the browser
// never has to read the pixels (no canvas, no CORS) and the cut is as sharp as the source allows. The result is a new Media
// item ("<name> · 1-1.webp"), in the library like any upload, with the source's alt text; the same cut twice returns it.

export const CUTS = {
  wide: { ratio: 16 / 9, label: '16-9', max: [2000, 1125] },
  square: { ratio: 1, label: '1-1', max: [1600, 1600] },
  tall: { ratio: 9 / 16, label: '9-16', max: [1125, 2000] },
} as const
export type CutKind = keyof typeof CUTS

const pct = z.number().min(0).max(100)
/** `area`: the part to keep, in percent of the source (react-easy-crop's croppedArea), x / y from the top left */
export const cropSchema = z.object({
  url: z.string().min(1).max(2048),
  cut: z.enum(['wide', 'square', 'tall']),
  area: z.object({ x: pct, y: pct, width: pct.refine((v) => v > 0), height: pct.refine((v) => v > 0) }).strict(),
}).strict()

const MAX_PIXELS = 40_000_000

export async function cropMedia(input: z.infer<typeof cropSchema>, uploadedById: string) {
  const source = await db.media.findFirst({ where: { url: input.url }, select: { id: true, key: true, originalKey: true, originalMimeType: true, mimeType: true, filename: true, alt: true } })
  if (!source || !source.mimeType.startsWith('image/') || source.mimeType === 'image/svg+xml') throw new HttpError(400, 'Choose an image from the media library')
  const useOriginal = !!source.originalKey && !!source.originalMimeType?.startsWith('image/') && source.originalMimeType !== 'image/svg+xml'
  let buf: Buffer
  try { buf = await readObject(useOriginal ? source.originalKey! : source.key) } catch { throw new HttpError(404, 'This image could not be read') }

  const spec = CUTS[input.cut]
  let out: { data: Buffer; info: { width: number; height: number } }
  try {
    // rotate() first: the area was chosen on the image as shown (EXIF orientation applied)
    const upright = await sharp(buf, { failOn: 'none', limitInputPixels: MAX_PIXELS, animated: false }).rotate().toBuffer({ resolveWithObject: true })
    const W = upright.info.width, H = upright.info.height
    const left = Math.max(0, Math.min(W - 1, Math.round((input.area.x / 100) * W)))
    const top = Math.max(0, Math.min(H - 1, Math.round((input.area.y / 100) * H)))
    const width = Math.max(1, Math.min(W - left, Math.round((input.area.width / 100) * W)))
    const height = Math.max(1, Math.min(H - top, Math.round((input.area.height / 100) * H)))
    // the output: the cut's exact ratio (the area is, up to rounding), no larger than the area or the cut's cap
    let tw = Math.min(spec.max[0], width), th = Math.round(tw / spec.ratio)
    if (th > Math.min(spec.max[1], height)) { th = Math.min(spec.max[1], height); tw = Math.round(th * spec.ratio) }
    out = await sharp(upright.data, { failOn: 'none' })
      .extract({ left, top, width, height })
      .resize({ width: Math.max(1, tw), height: Math.max(1, th), fit: 'cover' })
      .webp({ quality: 82, effort: 5, smartSubsample: true })
      .toBuffer({ resolveWithObject: true })
  } catch {
    throw new HttpError(415, 'This image could not be cut')
  }

  const hash = createHash('sha1').update(out.data).digest('hex').slice(0, 16)
  const key = `cms/${hash}.webp`
  const existing = await db.media.findFirst({ where: { key }, select: mediaSelect })
  if (existing) return existing
  const base = source.filename.replace(/\.[^.]+$/, '').replace(/ · (16-9|1-1|9-16)$/, '') || 'image'
  const filename = `${base} · ${spec.label}.webp`
  await writeObject(key, out.data, 'image/webp', contentDisposition(filename, true))
  return db.media.create({
    data: { key, url: `/${key}`, filename, mimeType: 'image/webp', size: out.data.length, width: out.info.width, height: out.info.height, alt: source.alt, uploadedById },
    select: mediaSelect,
  })
}
