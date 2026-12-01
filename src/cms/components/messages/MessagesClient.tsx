'use client'

// Messages: what people send from the site's contact form (/contact). ADMIN only (src/cms/lib/messages.ts).
//   - four views (Inbox: not archived; Unread; Archived; Spam: what the site marked, or an admin did, kept out of the other three and
//     the unread count), a search on name, email and text, 25 a page; links, like Users. Spam shows its reason as a small badge.
//   - opening a message shows it whole and marks it read; from there, Mark as spam / Not spam (audited, like Archive). The open message is kept in state, so it stays open when the list
//     refreshes and it leaves the current view (Unread, after reading it).
//   - the text is shown as plain text (never HTML). Reply by email opens the mail app with the address and "Re: <topic>".
//   - Export CSV downloads the current view and search (POST /api/admin/messages/export; at most 5,000, newest first).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, ArchiveRestore, Download, Inbox, Mail, MailOpen, ShieldAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/cms/components/ui/alert-dialog'
import { Badge } from '@/cms/components/ui/badge'
import { Button } from '@/cms/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/cms/components/ui/dialog'
import { Input } from '@/cms/components/ui/input'
import { adminFetch } from '@/cms/lib/client'
import type { MessageItem, MessagesData, MessageView } from '@/cms/lib/messages'
import { cn, formatAdminDate } from '@/cms/lib/utils'

const VIEWS: { view: MessageView; label: string }[] = [
  { view: 'inbox', label: 'Inbox' },
  { view: 'unread', label: 'Unread' },
  { view: 'archived', label: 'Archived' },
  { view: 'spam', label: 'Spam' },
]
const EMPTY: Record<MessageView, string> = {
  inbox: 'No messages yet. What people send from the contact form shows up here.',
  unread: 'Nothing unread.',
  archived: 'No archived messages.',
  spam: 'No spam. Messages the site marks as spam are kept here, never thrown away.',
}

const firstLine = (text: string) => text.split('\n').find((line) => line.trim()) ?? ''
const replyHref = (m: MessageItem) => `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`

/** the spam reasons' codes (src/lib/contact/spam.ts SPAM_REASONS, which the CMS does not import), as people read them */
const SPAM_LABELS: Record<string, string> = {
  honeypot: 'Hidden field filled', 'no-token': 'No page token', 'too-fast': 'Sent too fast', burst: 'Many from one address', surge: 'Traffic surge', links: 'Many links',
  markup: 'HTML or BBCode links', 'name-link': 'Link in the name', manual: 'Marked by hand',
}
const spamLabels = (reason: string | null) => (reason ?? '').split(',').filter(Boolean).map((code) => SPAM_LABELS[code] ?? code)

/** the spam reason, as small badges */
const SpamBadges = ({ m }: { m: MessageItem }) => m.spam
  ? <>{(spamLabels(m.spamReason).length ? spamLabels(m.spamReason) : ['Spam']).map((label) => <Badge key={label} variant="outline" className="border-destructive/40 text-destructive">{label}</Badge>)}</>
  : null

export function MessagesClient({ data }: { data: MessagesData }) {
  const router = useRouter()
  const [open, setOpen] = useState<MessageItem | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [exporting, setExporting] = useState(false)
  const { q, view, page } = data.query

  const href = (next: { view?: MessageView; page?: number; q?: string }) => {
    const params = new URLSearchParams({ view: next.view ?? view, page: String(next.page ?? 1) })
    const search = next.q ?? q
    if (search) params.set('q', search)
    return `/admin/messages?${params}`
  }

  async function patch(m: MessageItem, change: { read?: boolean; archived?: boolean; spam?: boolean }) {
    return adminFetch<MessageItem>(`/api/admin/messages/${m.id}`, { method: 'PATCH', json: change })
  }

  async function show(m: MessageItem) {
    setOpen(m)
    if (m.readAt) return
    try {
      setOpen(await patch(m, { read: true }))
      router.refresh()
    } catch { /* still readable; it stays unread */ }
  }

  async function act(change: { read?: boolean; archived?: boolean; spam?: boolean }, done: string, close = false) {
    if (!open || busy) return
    setBusy(true)
    try {
      const saved = await patch(open, change)
      toast.success(done)
      setOpen(close ? null : saved)
      router.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The change could not be saved. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!open || busy) return
    setBusy(true)
    try {
      await adminFetch(`/api/admin/messages/${open.id}`, { method: 'DELETE', json: {} })
      toast.success('Message deleted')
      setConfirmDelete(false)
      setOpen(null)
      router.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The message could not be deleted. Try again.')
    } finally {
      setBusy(false)
    }
  }

  // A download, so not adminFetch (which reads JSON): the same request, then the file through a temporary object URL.
  async function exportCsv() {
    if (exporting) return
    setExporting(true)
    try {
      const res = await fetch('/api/admin/messages/export', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ view, q }),
      })
      if (res.status === 401) { router.push(`/admin/login?next=${encodeURIComponent(window.location.pathname)}`); return }
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error || 'The export could not be made. Try again.')
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'contact-messages.csv'
      const url = URL.createObjectURL(await res.blob())
      const link = Object.assign(document.createElement('a'), { href: url, download: name })
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1_000)
      const count = Number(res.headers.get('x-export-count') ?? 0), total = Number(res.headers.get('x-export-total') ?? count)
      if (count < total) toast.warning(`Exported the newest ${count} of ${total} messages. Narrow the search to export the rest.`)
      else toast.success(`Exported ${count} ${count === 1 ? 'message' : 'messages'}. The file holds personal data: keep it private.`)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The export could not be made. Try again.')
    } finally {
      setExporting(false)
    }
  }

  const pages = Math.max(1, Math.ceil(data.total / data.pageSize))
  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Messages</h1>
          <p className="text-muted-foreground">What people send from the site’s contact form. Only admins can see them.</p>
        </div>
        <Button variant="outline" disabled={exporting || !data.total} onClick={() => void exportCsv()} title="Download this view and search as a CSV file">
          <Download aria-hidden="true" />{exporting ? 'Exporting…' : 'Export CSV'}
        </Button>
      </header>

      <section aria-label="Contact form messages" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Message views" className="flex gap-1">
            {VIEWS.map((v) => (
              <Button key={v.view} asChild size="sm" variant={v.view === view ? 'secondary' : 'ghost'}>
                <a href={href({ view: v.view })} aria-current={v.view === view ? 'page' : undefined}>
                  {v.label}{v.view === 'unread' && data.unread > 0 && <Badge variant="default" className="ml-1">{data.unread}</Badge>}
                </a>
              </Button>
            ))}
          </nav>
          <form action="/admin/messages" className="flex w-full max-w-md gap-2">
            <input type="hidden" name="view" value={view} />
            <label htmlFor="message-search" className="sr-only">Search messages by name, email or text</label>
            <Input id="message-search" name="q" type="search" maxLength={200} defaultValue={q} placeholder="Search name, email or text" />
            <Button type="submit" variant="outline">Search</Button>
          </form>
        </div>

        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Contact form messages, newest first</caption>
            <thead className="border-b bg-muted/50 text-muted-foreground">
              <tr>{['From', 'Topic', 'Message', 'Received'].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-medium">{heading}</th>)}</tr>
            </thead>
            <tbody className="divide-y">
              {data.messages.map((m) => {
                const unread = !m.readAt
                return (
                  <tr key={m.id} className={cn('cursor-pointer hover:bg-muted/40', unread && 'bg-primary/[0.03]')} onClick={() => void show(m)}>
                    <td className="px-4 py-3">
                      <button type="button" className={cn('flex items-center gap-2 text-left', unread ? 'font-semibold' : 'font-medium')} onClick={(event) => { event.stopPropagation(); void show(m) }}>
                        {unread && <span className="size-2 flex-none rounded-full bg-primary" aria-hidden="true" />}
                        <span className="break-all">{m.name}</span>
                        {unread && <span className="sr-only"> (unread)</span>}
                      </button>
                      <div className="break-all text-muted-foreground">{m.email}</div>
                    </td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1"><Badge variant="secondary">{m.topic}</Badge><SpamBadges m={m} /></div></td>
                    <td className={cn('max-w-[28rem] px-4 py-3', unread ? 'text-foreground' : 'text-muted-foreground')}><p className="truncate">{firstLine(m.message)}</p></td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatAdminDate(m.createdAt)}</td>
                  </tr>
                )
              })}
              {!data.messages.length && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">{q ? 'No messages match this search.' : EMPTY[view]}</td></tr>}
            </tbody>
          </table>
        </div>

        <nav aria-label="Messages pagination" className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span className="text-muted-foreground">{data.total} {data.total === 1 ? 'message' : 'messages'} · Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm"><a href={href({ page: page - 1 })}>Previous</a></Button>}
            {page < pages && <Button asChild variant="outline" size="sm"><a href={href({ page: page + 1 })}>Next</a></Button>}
          </div>
        </nav>
      </section>

      <Dialog open={!!open} onOpenChange={(value) => { if (!value && !busy) setOpen(null) }}>
        <DialogContent className="sm:max-w-2xl">
          {open && <>
            <DialogHeader>
              <DialogTitle className="break-all">{open.name}</DialogTitle>
              <DialogDescription className="break-all">
                {open.email} · <span className="text-foreground">{open.topic}</span> · {formatAdminDate(open.createdAt)}
                {open.archivedAt && <> · Archived</>}
              </DialogDescription>
              {open.spam && <div className="flex flex-wrap items-center gap-1 pt-1"><span className="text-sm text-muted-foreground">Marked as spam:</span><SpamBadges m={open} /></div>}
            </DialogHeader>
            <div className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-muted/30 p-4 text-sm leading-relaxed">{open.message}</div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button asChild><a href={replyHref(open)}><Mail aria-hidden="true" />Reply by email</a></Button>
                <Button variant="outline" disabled={busy} onClick={() => void act({ read: !open.readAt }, open.readAt ? 'Marked as unread' : 'Marked as read', !!open.readAt)}>
                  {open.readAt ? <><MailOpen aria-hidden="true" />Mark as unread</> : <><MailOpen aria-hidden="true" />Mark as read</>}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => void act({ archived: !open.archivedAt }, open.archivedAt ? 'Moved to the inbox' : 'Archived', true)}>
                  {open.archivedAt ? <><ArchiveRestore aria-hidden="true" />Move to inbox</> : <><Archive aria-hidden="true" />Archive</>}
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => void act({ spam: !open.spam }, open.spam ? 'Marked as not spam' : 'Marked as spam', true)}>
                  {open.spam ? <><Inbox aria-hidden="true" />Not spam</> : <><ShieldAlert aria-hidden="true" />Mark as spam</>}
                </Button>
              </div>
              <Button variant="ghost" className="text-destructive" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 aria-hidden="true" />Delete</Button>
            </div>
          </>}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmDelete} onOpenChange={(value) => { if (!value && !busy) setConfirmDelete(false) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message permanently?</AlertDialogTitle>
            <AlertDialogDescription>It cannot be restored. To keep it out of the inbox, archive it instead.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void remove() }}>{busy ? 'Deleting…' : 'Delete message'}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
