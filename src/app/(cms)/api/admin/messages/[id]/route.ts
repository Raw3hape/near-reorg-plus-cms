import { requirePermission } from '@/cms/lib/auth'
import { json, parseJson, route } from '@/cms/lib/http'
import { deleteMessage, emptyBodySchema, updateMessage, updateMessageSchema } from '@/cms/lib/messages'

type Context = { params: Promise<{ id: string }> }

// Session only, like the list (src/cms/lib/messages.ts).
export const PATCH = route<Context>(async (req, ctx) => {
  const { user } = await requirePermission('message:manage')
  const body = await parseJson(req, updateMessageSchema, 1_000)
  const { id } = await ctx.params
  return json(await updateMessage(user, id, body, req))
})

export const DELETE = route<Context>(async (req, ctx) => {
  const { user } = await requirePermission('message:manage')
  await parseJson(req, emptyBodySchema, 1_000)
  const { id } = await ctx.params
  await deleteMessage(user, id, req)
  return json({ ok: true })
})
