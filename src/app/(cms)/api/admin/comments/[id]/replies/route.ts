import { requireActor } from '@/cms/lib/auth'
import { HttpError, json, parseJson, route } from '@/cms/lib/http'
import { rateLimit } from '@/cms/lib/rate-limit'
import { replySchema, replyToComment } from '@/cms/lib/review/inbox'

type Ctx = { params: Promise<{ id: string }> }

// A reply in a comment's thread, as the team, signed with the CMS user's name (review:write). See src/cms/lib/review/inbox.ts.

export const POST = route<Ctx>(async (req, ctx) => {
  const { user } = await requireActor(req, 'review:write')
  const { body } = await parseJson(req, replySchema, 30_000)
  if (!(await rateLimit(`review:reply:${user.id}`, 30, 600)).ok) throw new HttpError(429, 'Too many replies, try again in a few minutes')
  return json(await replyToComment((await ctx.params).id, body, user, req), 201)
}, { token: true })
