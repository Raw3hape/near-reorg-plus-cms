'use client'

// Under the cover: its three cuts (16:9, 1:1, 9:16), each shown as the site will show it. A cut the post has is "Custom"; one it
// has not is "Auto", previewed as the site's centre crop of the cover. Each one can be cropped from the cover (CropDialog), given
// an image of its own (the media picker) or set back to Auto. Video posts get the same: their cover is the video's poster frame
// when nothing else was chosen (PostForm), so the cuts start from that frame.
import { Crop, ImageUp, RotateCcw } from 'lucide-react'
import { cn } from '@/cms/lib/utils'
import { CUT_INFO, CUT_KINDS, type CutKind } from './cuts'

type Props = {
  editable: boolean
  /** the cover (featuredImage), safe URL or null */
  cover: string | null
  /** each cut's own image, safe URL or null (Auto) */
  values: Record<CutKind, string | null>
  onCrop: (cut: CutKind) => void
  onChoose: (cut: CutKind) => void
  onAuto: (cut: CutKind) => void
}

/** the tiles share one height, so each shows its true shape side by side */
const TILE_H = 96

export function CoverCuts({ editable, cover, values, onCrop, onChoose, onAuto }: Props) {
  if (!cover && !CUT_KINDS.some((k) => values[k])) return null
  return (
    <section aria-labelledby="cover-cuts" className="mt-4 rounded-lg border bg-card/60 px-3 py-3">
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 id="cover-cuts" className="text-[13px] font-medium">Cover sizes</h2>
        <p className="text-xs text-muted-foreground">Auto: the site crops the cover from its centre</p>
      </div>
      <ul className="flex flex-wrap gap-4">
        {CUT_KINDS.map((k) => {
          const info = CUT_INFO[k], own = values[k], shown = own ?? cover
          return (
            <li key={k} className="flex flex-col gap-1.5">
              <div className="relative overflow-hidden rounded-md border bg-muted" style={{ height: TILE_H, width: Math.round(TILE_H * info.ratio) }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a library image, as the editor's cover */}
                {shown && <img src={shown} alt="" className="size-full object-cover" />}
              </div>
              <p className="flex items-center gap-1.5 text-[11px] leading-4"><span className="font-medium">{info.label}</span>
                <span className={cn('rounded px-1', own ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground')}>{own ? 'Custom' : 'Auto'}</span></p>
              {editable && <div className="flex flex-wrap gap-1">
                <button type="button" disabled={!cover} onClick={() => onCrop(k)} title={cover ? `Crop the cover to ${info.label}` : 'Add a cover first'}
                  className="cms-press inline-flex h-6 items-center gap-1 rounded-md border border-input px-1.5 text-[12px] hover:bg-muted disabled:opacity-50"><Crop className="size-3" aria-hidden />Crop</button>
                <button type="button" onClick={() => onChoose(k)} title={`Upload or choose a ${info.label} image`}
                  className="cms-press inline-flex h-6 items-center gap-1 rounded-md border border-input px-1.5 text-[12px] hover:bg-muted"><ImageUp className="size-3" aria-hidden />Upload</button>
                {own && <button type="button" onClick={() => onAuto(k)} title="Back to the cover's centre crop"
                  className="cms-press inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[12px] text-muted-foreground hover:bg-muted hover:text-foreground"><RotateCcw className="size-3" aria-hidden />Auto</button>}
              </div>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
