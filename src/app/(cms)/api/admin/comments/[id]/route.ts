import { requireActor } from '@/cms/lib/auth'
import { json, parseJson, route } from '@/cms/lib/http'
import { getComment, setCommentStatus, updateCommentSchema } from '@/cms/lib/review/inbox'

type Ctx = { params: Promise<{ id: string }> }

// One comment with everything it carries (review:read); its status (review:write). See src/cms/lib/review/inbox.ts.

export const GET = route<Ctx>(async (req, ctx) => {
  await requireActor(req, 'review:read')
  return json(await getComment((await ctx.params).id))
}, { token: true })

export const PATCH = route<Ctx>(async (req, ctx) => {
  const { user } = await requireActor(req, 'review:write')
  const { status } = await parseJson(req, updateCommentSchema, 1_000)
  return json(await setCommentStatus((await ctx.params).id, status, user, req))
}, { token: true })
