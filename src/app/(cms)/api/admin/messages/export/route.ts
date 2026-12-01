import { requirePermission } from '@/cms/lib/auth'
import { HttpError, parseJson, route } from '@/cms/lib/http'
import { exportMessages, exportQuerySchema } from '@/cms/lib/messages'
import { rateLimit } from '@/cms/lib/rate-limit'

// POST /api/admin/messages/export { view, q }: the current view and search as a CSV download. ADMIN only, session only (an API token
// or Claude gets 401). POST, not a link: it goes through route()'s same-origin check, and there is no URL to share, bookmark or cache.
export const POST = route(async (req) => {
  const { user } = await requirePermission('message:manage')
  const query = await parseJson(req, exportQuerySchema, 1_000)
  if (!(await rateLimit(`messages:export:${user.id}`, 10, 60)).ok) throw new HttpError(429, 'Too many exports. Try again in a minute.')
  const { csv, count, total } = await exportMessages(user, query, req)
  const day = new Date().toISOString().slice(0, 10)
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="contact-messages-${query.view}-${day}.csv"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Export-Count': String(count),
      'X-Export-Total': String(total),
    },
  })
})
