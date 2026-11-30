// Hero study "Engine L", exit "cipher" (a copy of Enclave I's, ../enclave-i/cipher.ts): the wave's glyphs over the page. A position:fixed
// 2D canvas (pointer-events none) that exists only while the wave runs: it is added to the page when the wave starts and removed when it is done (or scrolled back). Two moments, both read off the
// scene's state each frame:
//   · the sweep (during the hold): a ring of ciphered characters runs out from the machine's middle across the hero; its front is dense, its wake
//     thins out fast; over the copy it is only a light sprinkle (it never covers the text). Behind it, the machine and the floor are gone (the WebGL
//     surfaces dissolve into the same 16 px cells, ./materials.ts dissolve()).
//   · the seam (after the hold, as the hero scrolls away): the wave's last glyphs ride the hero's bottom edge, so the next section (the rail)
//     comes in sharp from behind a fringe of cipher.
// The glyphs are pre-drawn once (ink and green) and stamped with drawImage, so a frame costs a few thousand blits at most.
const CELL = 16;
const SET = "░▒▓#%@&*$+=/\\<>{}[]~^:;0123456789abcdef";

export type Wave = { on: boolean; cx: number; cy: number; r: number; band: number; seam: number; copyR: number; t: number };

export function cipherOverlay() {
  let cv: HTMLCanvasElement | null = null, x: CanvasRenderingContext2D | null = null;
  let W = 0, H = 0, dpr = 1;
  let sprites: HTMLCanvasElement | null = null;
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  const build = () => {
    const s = document.createElement("canvas");
    const n = SET.length, c = Math.round(CELL * dpr);
    s.width = n * c; s.height = c * 3;
    const g = s.getContext("2d")!;
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${Math.round(12.5 * dpr)}px ${fam ? fam + ", " : ""}ui-monospace, Menlo, monospace`;
    ["rgba(17,17,17,1)", "rgba(0,220,141,1)", "rgba(11,200,131,1)"].forEach((col, k) => {
      g.fillStyle = col;
      for (let i = 0; i < n; i++) g.fillText(SET[i], i * c + c / 2, k * c + c / 2 + 1);
    });
    sprites = s;
  };
  const ensure = () => {
    if (cv) return;
    W = H = 0;
    cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    Object.assign(cv.style, { position: "fixed", left: "0", top: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "5" });
    document.body.appendChild(cv);
    x = cv.getContext("2d");
  };
  const size = () => {
    if (!cv) return;
    const d = Math.min(devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    if (w !== W || h !== H || d !== dpr) { W = w; H = h; dpr = d; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); build(); }
  };
  const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

  return {
    /** draw the wave (viewport px); off: remove the overlay */
    draw(w: Wave) {
      if (!w.on) { if (cv) { cv.remove(); cv = null; x = null; } return; }
      ensure(); size();
      const g = x!, c = Math.round(CELL * dpr);
      g.clearRect(0, 0, cv!.width, cv!.height);
      const tick = Math.floor(w.t * 11);
      const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const px = (i + 0.5) * CELL, py = (j + 0.5) * CELL;
        let a = 0, front = false;
        if (w.band > 0) {
          const d = Math.hypot(px - w.cx, py - w.cy) + (hash(i, j) - 0.5) * 36;
          const k = w.r - d;                               // > 0: behind the front: a dense edge two cells deep, then a wake thinning fast
          if (k > -10 && k < w.band * 1.4) a = k < 0 ? 1 + k / 10 : k < 26 ? 1 : Math.exp(-(k - 26) / (w.band * 0.22));
          front = k > -10 && k < 14;
          if (px < w.copyR) a *= 0.3;                      // over the copy: a light sprinkle only
        }
        if (w.seam > -1e5) {
          const dy = py - w.seam;
          const s = dy < 0 ? Math.exp(dy / 46) : Math.exp(-dy / 18);
          a = Math.max(a, s * (px < w.copyR ? 0.6 : 1));
        }
        if (a < 0.02) continue;
        const r = hash(i + tick * 0.13, j - tick * 0.07);
        if (r > a * 0.95) continue;
        const gi = Math.floor(hash(j + tick, i) * SET.length);
        const tone = front ? (r < 0.55 ? 1 : 2) : r < a * 0.14 ? 1 : r < a * 0.2 ? 2 : 0;
        g.globalAlpha = tone ? Math.min(1, a * 1.1) : Math.min(0.62, a * 0.7);
        g.drawImage(sprites!, gi * c, tone * c, c, c, i * c, j * c, c, c);
      }
      g.globalAlpha = 1;
    },
    dispose() { cv?.remove(); cv = null; x = null; },
  };
}
