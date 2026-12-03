import type { Metadata } from 'next'
import { ReviewInbox } from '@/cms/components/review/ReviewInbox'
import { ReviewLinks } from '@/cms/components/review/ReviewLinks'
import { requirePagePermission } from '@/cms/lib/auth'
import { REVIEW_ENDPOINT, REVIEW_PROJECT } from '@/cms/lib/review/config'
import { listLinks } from '@/cms/lib/review/links'

// Reads the session (cookie + database) before rendering: this page blocks by design (src/app/(cms)/layout.tsx).
export const instant = false

export const metadata: Metadata = { title: 'Comments' }

// Comments: share a review link (/r/<code>) so anyone can comment on the site's pages, and read and triage what they leave.
// ADMIN and PUBLISHER (review:manage). See "Comments" in src/cms/README.md.
export default async function CommentsPage() {
  const { user } = await requirePagePermission('review:manage')
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Comments</h1>
        <p className="text-muted-foreground">
          Share a review link: whoever opens it can pin comments on any page of the site, with no CMS account. Their comments show up below.
        </p>
      </header>
      <ReviewLinks links={await listLinks()} />
      <ReviewInbox endpoint={REVIEW_ENDPOINT} project={REVIEW_PROJECT} author={{ name: user.name, email: user.email }} />
    </div>
  )
}
