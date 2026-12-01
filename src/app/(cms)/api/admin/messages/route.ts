import { requirePermission } from '@/cms/lib/auth'
import { HttpError, json, route } from '@/cms/lib/http'
import { listMessages, messagesQuerySchema } from '@/cms/lib/messages'

// Session only (no { token: true }): an API token or Claude gets 401 here, whatever its owner's role.
export const GET = route(async (req) => {
  await requirePermission('message:manage')
  const query = messagesQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams))
  if (!query.success) throw new HttpError(400, 'Invalid message filters')
  return json(await listMessages(query.data))
})
