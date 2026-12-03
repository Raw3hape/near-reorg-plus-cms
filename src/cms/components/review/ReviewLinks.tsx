'use client'

// Comments › Share links: create a review link (a name for who or what it is for, and how long it lasts), copy it, turn it off.
// Revoking works at once, also for whoever already opened it. Expired and revoked links are folded under "Inactive".
// "Open site in review mode" shows the widget to the CMS user themself (their session lets them in; no link needed).
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Copy, ExternalLink, Link2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/cms/components/ui/alert-dialog'
import { Badge } from '@/cms/components/ui/badge'
import { Button } from '@/cms/components/ui/button'
import { Input } from '@/cms/components/ui/input'
import { Label } from '@/cms/components/ui/label'
import { adminFetch } from '@/cms/lib/client'
import { DEFAULT_LINK_EXPIRY_DAYS, LINK_EXPIRY_DAYS } from '@/cms/lib/review/config'
import type { ReviewLinkItem } from '@/cms/lib/review/links'
import { formatAdminDate } from '@/cms/lib/utils'

const expiryLabel = (days: number | null) => (days === null ? 'Never (until revoked)' : `${days} days`)
const STATUS_LABEL = { active: 'Active', expired: 'Expired', revoked: 'Revoked' } as const

function CopyButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error('Could not copy. Select the link and copy it by hand.')
    }
  }
  return (
    <Button type="button" size="sm" variant="outline" onClick={() => void copy()}>
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? 'Copied' : 'Copy'}
    </Button>
  )
}

export function ReviewLinks({ links }: { links: ReviewLinkItem[] }) {
  const router = useRouter()
  const [label, setLabel] = useState('')
  const [expiry, setExpiry] = useState<string>(String(DEFAULT_LINK_EXPIRY_DAYS))
  const [busy, setBusy] = useState(false)
  const [revoking, setRevoking] = useState<ReviewLinkItem | null>(null)
  const [opening, setOpening] = useState(false)
  const active = links.filter((l) => l.status === 'active')
  const inactive = links.filter((l) => l.status !== 'active')

  async function create(event: React.FormEvent) {
    event.preventDefault()
    if (busy || !label.trim()) return
    setBusy(true)
    try {
      const link = await adminFetch<ReviewLinkItem>('/api/admin/review-links', {
        method: 'POST', json: { label: label.trim(), expiresInDays: expiry === 'never' ? null : Number(expiry) },
      })
      setLabel('')
      try {
        await navigator.clipboard.writeText(link.url)
        toast.success('Link created and copied. Send it to whoever should comment.')
      } catch {
        toast.success('Link created. Copy it from the list.')
      }
      router.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The link could not be created. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function revoke() {
    if (!revoking || busy) return
    setBusy(true)
    try {
      await adminFetch(`/api/admin/review-links/${revoking.id}`, { method: 'DELETE', json: {} })
      toast.success('Link turned off. It no longer works, also for whoever already opened it.')
      setRevoking(null)
      router.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : 'The link could not be turned off. Try again.')
    } finally {
      setBusy(false)
    }
  }

  async function openSite() {
    if (opening) return
    setOpening(true)
    // opened before the request, so the browser does not treat it as a popup
    const tab = window.open('about:blank', '_blank')
    try {
      await adminFetch('/api/admin/review-session', { method: 'POST' })
      if (tab) tab.location.href = '/'
      else router.push('/') // the popup was blocked: go there in this tab (another root layout, so a full load)
    } catch (caught) {
      tab?.close()
      toast.error(caught instanceof Error ? caught.message : 'Could not open review mode. Try again.')
    } finally {
      setOpening(false)
    }
  }

  const row = (l: ReviewLinkItem) => (
    <tr key={l.id}>
      <td className="px-4 py-3">
        <div className="font-medium">{l.label}</div>
        <div className="text-muted-foreground">{l.createdBy ? `by ${l.createdBy} · ` : ''}{formatAdminDate(l.createdAt)}</div>
      </td>
      <td className="px-4 py-3">
        {l.status === 'active'
          ? <div className="flex items-center gap-2"><code className="break-all rounded bg-muted px-1.5 py-0.5 text-xs">{l.url}</code><CopyButton url={l.url} /></div>
          : <Badge variant="outline">{STATUS_LABEL[l.status]}</Badge>}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
        {l.status === 'revoked' ? `Revoked ${formatAdminDate(l.revokedAt)}` : l.expiresAt ? formatAdminDate(l.expiresAt) : 'Never'}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{l.lastUsedAt ? formatAdminDate(l.lastUsedAt) : 'Not yet'}</td>
      <td className="px-4 py-3 text-right">
        {l.status === 'active' && <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => setRevoking(l)}>Revoke</Button>}
      </td>
    </tr>
  )

  const table = (items: ReviewLinkItem[], caption: string) => (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b bg-muted/50 text-muted-foreground">
          <tr>{['Link for', 'Address', 'Expires', 'Last used', ''].map((h, i) => <th key={i} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">{items.map(row)}</tbody>
      </table>
    </div>
  )

  return (
    <section aria-labelledby="share-links" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="share-links" className="flex items-center gap-2 text-xl font-semibold"><Link2 className="size-5" aria-hidden="true" />Share links</h2>
        <Button type="button" variant="outline" disabled={opening} onClick={() => void openSite()} title="See the site with the comments widget, as reviewers do">
          <ExternalLink aria-hidden="true" />Open site in review mode
        </Button>
      </div>

      <form onSubmit={(e) => void create(e)} className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
        <div className="min-w-[16rem] flex-1 space-y-1.5">
          <Label htmlFor="review-link-label">Who or what is it for?</Label>
          <Input id="review-link-label" value={label} maxLength={120} required placeholder="Design review, Lawrence" onChange={(e) => setLabel(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="review-link-expiry">Expires after</Label>
          <select
            id="review-link-expiry"
            value={expiry}
            onChange={(e) => setExpiry(e.target.value)}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {LINK_EXPIRY_DAYS.map((d) => <option key={String(d)} value={d === null ? 'never' : String(d)}>{expiryLabel(d)}</option>)}
          </select>
        </div>
        <Button type="submit" disabled={busy || !label.trim()}><Plus aria-hidden="true" />Create link</Button>
      </form>

      {active.length
        ? table(active, 'Active review links')
        : <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No active links. Create one to invite someone to comment.</p>}

      {inactive.length > 0 && (
        <details className="group">
          <summary className="cursor-pointer text-sm text-muted-foreground">Inactive links ({inactive.length})</summary>
          <div className="mt-3">{table(inactive, 'Expired and revoked review links')}</div>
        </details>
      )}

      <AlertDialog open={!!revoking} onOpenChange={(o) => { if (!o) setRevoking(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Turn off “{revoking?.label}”?</AlertDialogTitle>
            <AlertDialogDescription>
              The link stops working at once, also for whoever already opened it. Their comments stay. This cannot be undone: create a new link to invite them again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); void revoke() }}>Turn off</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
