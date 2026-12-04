import { requirePermission } from '@/cms/lib/auth'
import { json, route } from '@/cms/lib/http'
import { retirePosts, retireReport } from '@/cms/lib/posts/retire'

// Posts › "Removed in the rebuild": GET what is left to archive, POST archive it all. A person's session only (no API tokens: through
// a token, unpublishing is capped at 10 posts an hour on purpose), and the same permission as unpublishing from the posts list.
export const GET = route(async () => {
  await requirePermission('post:publish')
  return json(await retireReport())
})

export const POST = route(async (req) => {
  const { user } = await requirePermission('post:publish')
  return json(await retirePosts(user, req))
})
