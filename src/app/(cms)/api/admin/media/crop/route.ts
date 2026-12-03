import { audit } from '@/cms/lib/audit'
import { requirePermission } from '@/cms/lib/auth'
import { HttpError, json, parseJson, route } from '@/cms/lib/http'
import { cropMedia, cropSchema } from '@/cms/lib/media-crop'
import { rateLimit } from '@/cms/lib/rate-limit'

/**
 * POST /api/admin/media/crop { url, cut: "wide" | "square" | "tall", area: { x, y, width, height } (percent) } → the new Media item:
 * that part of a library image, cut to the ratio (src/cms/lib/media-crop.ts). The editor's Cover panel calls it. Session only.
 */
export const POST = route(async (req) => {
  const { user } = await requirePermission('media:upload')
  if (!(await rateLimit(`upload:${user.id}`, 60, 60)).ok) throw new HttpError(429, 'Too many uploads. Try again in a minute.')
  const body = await parseJson(req, cropSchema, 2_000)
  const media = await cropMedia(body, user.id)
  await audit(user, { action: 'UPLOAD', entityType: 'MEDIA', entityId: media.id, entityTitle: media.filename }, req)
  return json(media, 201)
})
