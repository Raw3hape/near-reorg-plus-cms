// The cover's three cuts, as the editor names them (the server's are in src/cms/lib/media-crop.ts; the fields in prisma Post).
export type CutKind = 'wide' | 'square' | 'tall'
export type CutField = 'imageWide' | 'imageSquare' | 'imageTall'

export const CUT_INFO: Record<CutKind, { label: string; ratio: number; field: CutField; where: string; note: string }> = {
  wide: { label: '16:9', ratio: 16 / 9, field: 'imageWide', where: 'Used for News from NEAR\'s first cover and the blog\'s cards.', note: 'Without its own 16:9 the site crops the cover from its centre.' },
  square: { label: '1:1', ratio: 1, field: 'imageSquare', where: 'Used for News from NEAR\'s second cover.', note: 'Without its own 1:1 the site crops the cover from its centre.' },
  tall: { label: '9:16', ratio: 9 / 16, field: 'imageTall', where: 'Kept for tall layouts and phone backgrounds.', note: 'Without its own 9:16 the site crops the cover from its centre.' },
}
export const CUT_KINDS: CutKind[] = ['wide', 'square', 'tall']
