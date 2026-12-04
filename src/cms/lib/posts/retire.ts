import 'server-only'
import { db } from '@/cms/lib/db'
import type { SessionUser } from '@/cms/lib/session'
import { MOVED_POSTS, REMOVED_POSTS } from './removed'
import { bulkPosts } from './service'

// The posts removed in the near.org rebuild (removed.ts), in the CMS: what is left to archive, and archiving it. Archived, not deleted:
// the content and its revisions stay, and the slug stays taken. Used by Posts › "Removed in the rebuild" (Admins and Publishers).

const RETIRED = [...REMOVED_POSTS, ...Object.keys(MOVED_POSTS)]
/** Posts per bulk call (one transaction each; bulkPosts takes at most 100). */
const CHUNK = 50

export type RetiredPost = { id: string; slug: string; title: string; status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' }
export type RetireReport = {
  total: number
  toArchive: RetiredPost[]
  alreadyArchived: number
  /** In the list but not in the CMS (never imported): nothing to do, their addresses answer 410 anyway. */
  missing: string[]
  /** The 301s: is the post they lead to live? */
  moved: { from: string; to: string; targetLive: boolean }[]
  /** Live posts that stay and link to a removed one (those links will answer 410 or 301): fix them in the editor. */
  linking: { id: string; slug: string; title: string; targets: string[] }[]
}

/** How many removed posts are not archived yet (cheap: for the notice on Posts). */
export const countPostsToRetire = () => db.post.count({ where: { slug: { in: RETIRED }, status: { not: 'ARCHIVED' } } })

export async function retireReport(now = new Date()): Promise<RetireReport> {
  const [posts, targets, links] = await Promise.all([
    db.post.findMany({ where: { slug: { in: RETIRED } }, select: { id: true, slug: true, title: true, status: true }, orderBy: { slug: 'asc' } }),
    db.post.findMany({ where: { slug: { in: Object.values(MOVED_POSTS) } }, select: { slug: true, status: true, publishedAt: true } }),
    // slugs are [a-z0-9-] (removed.test.ts), so they are safe inside the pattern; a link ends at a quote, /, #, ? or .html
    db.$queryRaw<{ id: string; slug: string; title: string; target: string }[]>`
      SELECT p.id, p.slug, p.title, r.slug AS target
      FROM "Post" p CROSS JOIN unnest(${RETIRED}::text[]) AS r(slug)
      WHERE p.status = 'PUBLISHED' AND NOT (p.slug = ANY(${RETIRED}::text[]))
        AND p.body ~ ('/blog/' || r.slug || '(\\.html)?([/"''#?]|$)')
      ORDER BY p.slug, r.slug`,
  ])
  const found = new Set(posts.map((p) => p.slug))
  const linking = new Map<string, RetireReport['linking'][number]>()
  for (const l of links) {
    const entry = linking.get(l.id) ?? { id: l.id, slug: l.slug, title: l.title, targets: [] }
    entry.targets.push(l.target)
    linking.set(l.id, entry)
  }
  return {
    total: RETIRED.length,
    toArchive: posts.filter((p) => p.status !== 'ARCHIVED'),
    alreadyArchived: posts.filter((p) => p.status === 'ARCHIVED').length,
    missing: RETIRED.filter((slug) => !found.has(slug)).sort(),
    moved: Object.entries(MOVED_POSTS).map(([from, to]) => {
      const target = targets.find((t) => t.slug === to)
      return { from, to, targetLive: !!target && target.status === 'PUBLISHED' && (!target.publishedAt || target.publishedAt <= now) }
    }),
    linking: [...linking.values()],
  }
}

/**
 * Archives every removed post that is not archived yet, through the same bulk action as the posts list (a revision, the audit log and the
 * site's cache for each post). In chunks: a chunk with a post another editor has open (locked) fails alone; archiving again picks up the rest.
 */
export async function retirePosts(user: SessionUser, req: Request) {
  const pending = await db.post.findMany({ where: { slug: { in: RETIRED }, status: { not: 'ARCHIVED' } }, select: { id: true }, orderBy: { slug: 'asc' } })
  let archived = 0
  const failures: string[] = []
  for (let i = 0; i < pending.length; i += CHUNK) {
    const ids = pending.slice(i, i + CHUNK).map((p) => p.id)
    try {
      archived += (await bulkPosts(ids, 'archive', user, req)).count
    } catch (error) {
      failures.push(error instanceof Error ? error.message : 'Failed')
    }
  }
  return { archived, left: pending.length - archived, failures: [...new Set(failures)] }
}
