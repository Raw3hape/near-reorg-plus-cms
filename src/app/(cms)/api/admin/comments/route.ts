import { requireActor } from '@/cms/lib/auth'
import { HttpError, json, route } from '@/cms/lib/http'
import { listComments, listCommentsQuery } from '@/cms/lib/review/inbox'

// The site's comments (Comments in the CMS) for the API and Claude: review:read, a session or an API token / connector granted it.
// The inbox itself keeps using SitePing's endpoint (/api/review). See src/cms/lib/review/inbox.ts.

export const GET = route(async (req) => {
  await requireActor(req, 'review:read')
  const parsed = listCommentsQuery.safeParse(Object.fromEntries(new URL(req.url).searchParams))
  if (!parsed.success) throw new HttpError(400, 'Invalid filters')
  return json(await listComments(parsed.data))
}, { token: true })
