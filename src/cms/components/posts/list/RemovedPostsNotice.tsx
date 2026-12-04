'use client'

// Posts › "Removed in the rebuild": shown while posts on the near.org removal list (src/cms/lib/posts/removed.ts) are not archived yet.
// "Review" loads what will happen (how many to archive, which are missing, which live posts link to them), then one button archives
// them all with the posts list's bulk action. Gone once everything is archived.
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Archive } from 'lucide-react'
import { toast } from 'sonner'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/cms/components/ui/alert-dialog'
import { Button } from '@/cms/components/ui/button'
import { adminFetch } from '@/cms/lib/client'
import type { RetireReport } from '@/cms/lib/posts/retire'

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`

export function RemovedPostsNotice({ count }: { count: number }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [report, setReport] = useState<RetireReport | null>(null)
  const [busy, setBusy] = useState(false)

  async function review() {
    setOpen(true)
    setReport(null)
    try {
      setReport(await adminFetch<RetireReport>('/api/admin/posts/removed'))
    } catch (caught) {
      setOpen(false)
      toast.error(caught instanceof Error ? caught.message : 'Could not load the removed posts. Try again.')
    }
  }

  async function archive() {
    if (busy) return
    setBusy(true)
    try {
      const result = await adminFetch<{ archived: number; left: number; failures: string[] }>('/api/admin/posts/removed', { method: 'POST', json: {} })
      if (result.left) toast.error(`Archived ${plural(result.archived, 'post')}; ${result.left.toLocaleString()} left. ${result.failures[0] ?? ''} Try again to archive the rest.`)
      else toast.success(`Archived ${plural(result.archived, 'post')}. They are off the site.`)
      setOpen(false)
      router.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The posts could not be archived. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-3 text-sm">
        <p>
          <span className="font-medium">{plural(count, 'post')} removed in the near.org rebuild {count === 1 ? 'is' : 'are'} not archived yet.</span>{' '}
          <span className="text-muted-foreground">Their addresses already answer “gone” on the site.</span>
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => void review()}><Archive aria-hidden="true" />Review and archive</Button>
      </div>

      <AlertDialog open={open} onOpenChange={(o) => { if (!busy) setOpen(o) }}>
        <AlertDialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Archive the removed posts?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              {report ? (
                <div className="space-y-3 text-sm">
                  <p>
                    {plural(report.toArchive.length, 'post')} will be archived: off the blog, its lists and the sitemap. Nothing is deleted;
                    each keeps a revision, and its address stays reserved.
                    {report.toArchive.some((p) => p.status !== 'PUBLISHED') && ` (${report.toArchive.filter((p) => p.status !== 'PUBLISHED').length.toLocaleString()} of them are drafts.)`}
                  </p>
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    <li>{plural(report.alreadyArchived, 'post')} already archived.</li>
                    {report.missing.length > 0 && <li>{plural(report.missing.length, 'post')} on the list {report.missing.length === 1 ? 'is' : 'are'} not in the CMS (nothing to do).</li>}
                    {report.moved.map((m) => (
                      <li key={m.from}>/blog/{m.from} leads to /blog/{m.to}{m.targetLive ? '.' : ', which is not live: that redirect lands on a missing page.'}</li>
                    ))}
                  </ul>
                  {report.linking.length > 0 && (
                    <div>
                      <p className="font-medium text-foreground">{plural(report.linking.length, 'live post')} {report.linking.length === 1 ? 'links' : 'link'} to removed posts. Update those links in the editor:</p>
                      <ul className="mt-1 max-h-48 space-y-1 overflow-y-auto pl-1">
                        {report.linking.map((p) => (
                          <li key={p.id}>
                            <Link href={`/admin/posts/${p.id}/edit`} className="underline underline-offset-2" target="_blank">{p.title}</Link>
                            <span className="text-muted-foreground"> → {p.targets.join(', ')}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : <p>Loading…</p>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy || !report || !report.toArchive.length} onClick={(e) => { e.preventDefault(); void archive() }}>
              {busy ? 'Archiving…' : `Archive ${report ? plural(report.toArchive.length, 'post') : 'posts'}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
