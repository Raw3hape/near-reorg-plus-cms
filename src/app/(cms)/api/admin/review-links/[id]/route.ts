import { connection } from 'next/server'
import { requirePermission } from '@/cms/lib/auth'
import { json, parseJson, route } from '@/cms/lib/http'
import { emptyBodySchema, revokeLink } from '@/cms/lib/review/links'

type Context = { params: Promise<{ id: string }> }

// Revoke a review link: it stops working at once, also for whoever already opened it. The row stays, for the audit trail.
export const DELETE = route<Context>(async (req, ctx) => {
  await connection()
  const { user } = await requirePermission('review:manage')
  await parseJson(req, emptyBodySchema, 1_000)
  const { id } = await ctx.params
  return json(await revokeLink(user, id, req))
})
