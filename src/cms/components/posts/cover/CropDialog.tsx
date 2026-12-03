'use client'

// The cover's crop tool (Dec 3, 2026): the post's cover with a frame locked to one ratio (16:9, 1:1 or 9:16) to drag and zoom
// (mouse, touch, the wheel, or the arrow keys once the image has focus), a preview of the cut as the site will show it, and Save,
// which asks the server to cut that part from the image's best copy (/api/admin/media/crop) and hands back the new library item.
import { useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { Crop, Loader2, ZoomIn, ZoomOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/cms/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/cms/components/ui/dialog'
import { AdminApiError, adminFetch } from '@/cms/lib/client'
import type { MediaItem } from '@/cms/components/media/types'
import { CUT_INFO, type CutKind } from './cuts'

/** Mounted for one crop at a time (PostForm), so every opening starts centred at zoom 1. */
type Props = {
  open: boolean
  cut: CutKind
  /** the image to cut from (the post's cover) */
  src: string
  onClose: () => void
  onSaved: (url: string) => void
}

const MAX_ZOOM = 4

export function CropDialog({ open, cut, src, onClose, onSaved }: Props) {
  const info = CUT_INFO[cut]
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!area) return
    setSaving(true)
    try {
      const media = await adminFetch<MediaItem>('/api/admin/media/crop', { method: 'POST', json: { url: src, cut, area } })
      onSaved(media.url)
      toast.success(`${info.label} cut saved to the media library`)
      onClose()
    } catch (error) {
      toast.error(error instanceof AdminApiError ? error.message : 'The cut could not be saved. Try again.')
    } finally {
      setSaving(false)
    }
  }

  // the preview: the cover scaled so the chosen area fills a box of the cut's ratio
  const preview = area ? {
    backgroundImage: `url("${src}")`,
    backgroundSize: `${(100 / area.width) * 100}% ${(100 / area.height) * 100}%`,
    backgroundPosition: `${area.width >= 100 ? 0 : (area.x / (100 - area.width)) * 100}% ${area.height >= 100 ? 0 : (area.y / (100 - area.height)) * 100}%`,
  } : { backgroundImage: `url("${src}")`, backgroundSize: 'cover', backgroundPosition: 'center' }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !saving) onClose() }}>
      <DialogContent className="sm:max-w-[880px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Crop className="size-4" aria-hidden />Crop the cover · {info.label}</DialogTitle>
          <DialogDescription>{info.where} Drag to move the frame, zoom to cut tighter. The cover itself is not changed.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="relative h-[min(60vh,440px)] overflow-hidden rounded-lg bg-[#111]">
            <Cropper image={src} crop={crop} zoom={zoom} aspect={info.ratio} minZoom={1} maxZoom={MAX_ZOOM} zoomSpeed={0.15} keyboardStep={8}
              objectFit="contain" showGrid onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(percent) => setArea(percent)}
              cropperProps={{ 'aria-label': `Crop frame, ${info.label}. Arrow keys move it.` } as React.HTMLAttributes<HTMLDivElement>} />
          </div>
          <div className="flex flex-col gap-3">
            <p className="text-xs font-medium text-muted-foreground">Preview</p>
            <div className="w-full overflow-hidden rounded-md border bg-muted bg-no-repeat" style={{ aspectRatio: String(info.ratio), maxHeight: 260, ...preview }} role="img" aria-label={`The ${info.label} cut`} />
            <p className="text-xs text-muted-foreground">{info.note}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <ZoomOut className="size-4 text-muted-foreground" aria-hidden />
          <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="Zoom" className="h-1.5 flex-1 cursor-pointer accent-foreground" />
          <ZoomIn className="size-4 text-muted-foreground" aria-hidden />
          <Button type="button" variant="ghost" size="sm" className="cms-press h-7 text-xs" onClick={() => { setCrop({ x: 0, y: 0 }); setZoom(1) }}>Reset</Button>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" className="cms-press" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button type="button" className="cms-press" disabled={!area || saving} onClick={() => void save()}>
            {saving ? <><Loader2 className="animate-spin" aria-hidden />Saving…</> : `Save ${info.label} cut`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
