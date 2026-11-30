// Hero study "Relay M"'s second exit, "cipher" (`?exit=cipher`; Prism H's wave, ../prism-h/cipher.ts, copied): one wave of ciphered ASCII sweeps
// out from the relay as the hero leaves. A 2D canvas, position: fixed over the viewport (pointer-events none), that exists only while the wave is on
// screen: created when it starts, removed when it has passed (and again on the way back: it is a pure function of the scroll, so it plays
// backwards exactly). The front is a ring of dense glyphs (ink, one in eight green) with a thinning trail behind it; behind the front the relay is
// gone (./scene.ts sends its cells back to paper), ahead of it nothing has changed. Over the copy the wave is sparser; it never runs past the hero's
// bottom edge (`clipY`), so the next section, coming up from below, stays sharp right behind it.
// Glyphs are drawn from a sprite sheet made once (drawImage, not fillText per glyph).
const CHARS = "░▒▓#%@&*$+=<>{}[]~^;:/\\01234567890abcdef";

export type Wave = { draw(front: number, ox: number, oy: number, band: number, copy: DOMRect | null, art: (x: number, y: number) => boolean, clipY: number): void; hide(): void; live(): boolean; dispose(): void };

export function wave(cell: number): Wave {
  let cv: HTMLCanvasElement | null = null, cx: CanvasRenderingContext2D | null = null, W = 0, H = 0, dpr = 1;
  // the sprites: each char in ink and in green, one row each
  const sz = Math.round(cell * 2);
  const sheet = document.createElement("canvas");
  sheet.width = CHARS.length * sz; sheet.height = sz * 2;
  {
    const x = sheet.getContext("2d")!;
    x.font = `500 ${Math.round(sz * 0.72)}px ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace`;
    x.textAlign = "center"; x.textBaseline = "middle";
    [...CHARS].forEach((ch, i) => {
      x.fillStyle = "#111"; x.fillText(ch, i * sz + sz / 2, sz * 0.54);
      x.fillStyle = "#00b878"; x.fillText(ch, i * sz + sz / 2, sz * 1.54);
    });
  }
  let inArt: (x: number, y: number) => boolean = () => false;
  const hh = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const ensure = () => {
    if (!cv) {
      cv = document.createElement("canvas");
      cv.setAttribute("aria-hidden", "true");
      Object.assign(cv.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "40" });
      document.body.appendChild(cv);
      cx = cv.getContext("2d");
    }
    const w = window.innerWidth, h = window.innerHeight, d = Math.min(devicePixelRatio || 1, 2);
    if (w !== W || h !== H || d !== dpr) { W = w; H = h; dpr = d; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  };
  return {
    /** front: the ring's radius (css px) from (ox, oy) (viewport px); band: its width */
    draw(front, ox, oy, band, copy, art, clipY) {
      inArt = art;
      ensure();
      const x = cx!; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      const lead = band * 0.3, trail = band;
      const r0 = Math.max(0, front - trail), r1 = front + lead;
      const nx = Math.ceil(W / cell), ny = Math.ceil(H / cell);
      const tick = Math.floor(front / (cell * 0.6));
      for (let j = 0; j < ny; j++) {
        const py = j * cell + cell / 2, dy = py - oy;
        if (Math.abs(dy) > r1 || py > clipY + cell * 0.5) continue;
        // only the columns inside the ring on this row
        const outer = Math.sqrt(Math.max(0, r1 * r1 - dy * dy)), inner = Math.abs(dy) < r0 ? Math.sqrt(r0 * r0 - dy * dy) : -1;
        const spans = inner > 0 ? [[ox - outer, ox - inner], [ox + inner, ox + outer]] : [[ox - outer, ox + outer]];
        for (const [a, b] of spans) {
          for (let i = Math.max(0, Math.floor(a / cell)); i <= Math.min(nx - 1, Math.floor(b / cell)); i++) {
            const px = i * cell + cell / 2;
            const dd = Math.hypot(px - ox, dy) - front;      // < 0 behind the front
            let dens = dd > 0 ? 1 - dd / lead : Math.pow(1 + dd / trail, 2.6);
            if (dens <= 0) continue;
            if (inArt(px, py)) dens *= 0.4;
            if (copy && px > copy.left - 8 && px < copy.right + 8 && py > copy.top - 8 && py < copy.bottom + 8) dens *= 0.3;
            const r = hh(i, j + tick * 0.13);
            if (r > dens * 0.92) continue;
            const ch = Math.floor(hh(i + tick * 0.71, j) * CHARS.length);
            const green = hh(j, i + 3.7 + tick * 0.05) < (inArt(px, py) ? 0.7 : 0.12) ? 1 : 0;
            x.globalAlpha = Math.min(1, 0.35 + dens * 0.65) * (green ? 0.95 : 0.78);
            x.drawImage(sheet, ch * sz, green * sz, sz, sz, px - cell / 2, py - cell / 2, cell, cell);
          }
        }
      }
      x.globalAlpha = 1;
    },
    hide() { if (cv) { cv.remove(); cv = null; cx = null; W = 0; H = 0; } },
    live() { return cv !== null; },
    dispose() { this.hide(); },
  };
}
