import { connection } from 'next/server'
import { requirePermission } from '@/cms/lib/auth'
import { HttpError, json, parseJson, route } from '@/cms/lib/http'
import { rateLimit } from '@/cms/lib/rate-limit'
import { createLink, createLinkSchema, listLinks } from '@/cms/lib/review/links'

// Review links (Comments). Session only (route() refuses API tokens), ADMIN and PUBLISHER (review:manage).

export const GET = route(async () => {
  await connection()
  await requirePermission('review:manage')
  return json({ links: await listLinks() })
})

export const POST = route(async (req) => {
  await connection()
  const { user } = await requirePermission('review:manage')
  const body = await parseJson(req, createLinkSchema, 1_000)
  if (!(await rateLimit(`review:link:${user.id}`, 20, 3600)).ok) throw new HttpError(429, 'Too many links created, try again later')
  return json(await createLink(user, body, req), 201)
})
