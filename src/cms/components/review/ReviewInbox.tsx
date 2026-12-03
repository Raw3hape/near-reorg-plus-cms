'use client'

// Comments › Inbox: SitePing's inbox (@siteping/dashboard) over /api/review. The CMS session is the credential (sent as a cookie,
// same origin): staff read reviewers' emails, change a comment's status, delete it and reply as the team, signed with their
// CMS name (author). Its "open on page" links go to the site with ?siteping=<id>; the widget shows there for a CMS user once the
// review-session call below has set its cookie.
import { useEffect } from 'react'
import { SitepingInbox } from '@siteping/dashboard'
import { MessageSquare } from 'lucide-react'
import { useTheme } from '@/cms/components/ThemeProvider'
import { REVIEW_UI_COOKIE } from '@/cms/lib/review/config'
import './review-inbox.css'

type Props = { endpoint: string; project: string; author: { name: string; email: string } }

export function ReviewInbox({ endpoint, project, author }: Props) {
  const { resolved } = useTheme()

  // the widget for this CMS user on the site, so the inbox's links to a comment's page show it (once; never fails the page)
  useEffect(() => {
    if (document.cookie.split('; ').includes(`${REVIEW_UI_COOKIE}=1`)) return
    void fetch('/api/admin/review-session', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
  }, [])

  return (
    <section aria-labelledby="review-inbox" className="space-y-4">
      <h2 id="review-inbox" className="flex items-center gap-2 text-xl font-semibold"><MessageSquare className="size-5" aria-hidden="true" />Inbox</h2>
      <div className="review-inbox overflow-hidden rounded-lg border bg-card">
        <SitepingInbox endpoint={endpoint} projects={project} author={author} theme={resolved} locale="en" density="compact" pageSize={25} />
      </div>
    </section>
  )
}
