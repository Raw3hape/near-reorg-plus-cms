// Hero study "Enclave I": the ASCII it is made of. ASCII is the material here: every character on the floor, inside the glass or engraved in the
// metal is a cell of one of two small data grids (RGBA8 DataTextures) the shaders read with texelFetch and draw from one glyph atlas:
//   · the atlas: the site's mono (PP Neue Montreal Mono, with the system mono behind it for the shade blocks) drawn once to a 16 × 16 canvas
//     (redrawn when the font arrives); the shade blocks ░▒▓█, the proof ■ and ✓ are drawn by hand so they are crisp at any size;
//   · the floor grid: a faint field of characters on the paper round the chip, with legible messages ("send 12 NEAR", "prompt: …", "tx 0x4f…")
//     streaming in along the floor's rows and columns toward it; as they reach its edge they scramble, under it they are only green cipher;
//   · the slab grid: one layer per slab, top to bottom: legible lines (the outer slab), lines half scrambled, cipher (hex, shades), only green
//     light; plus two rows per slab on its two seen sides (engraved in the metal version).
// A cell: R = glyph index, G = ink (0..1), B = green (0..1). The scene steps the model ~20 times a second (characters cycle, lines type in,
// streams travel) and uploads both grids; the GPU does the rest.
import * as THREE from "three";

/* ── the atlas ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const ASCII = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join("");
export const CHARS = [" ", ...ASCII, "░", "▒", "▓", "█", "■", "✓", "·"];
const IDX = new Map(CHARS.map((c, i) => [c, i]));
export const gi = (c: string) => IDX.get(c) ?? 0;
export const G_PROOF = gi("■"), G_CHECK = gi("✓");
const CELL = 64;

export function atlas() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = CELL * 16;
  const x = cv.getContext("2d")!;
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  const font = `${fam ? fam + ", " : ""}ui-monospace, SFMono-Regular, Menlo, monospace`;
  const draw = () => {
    x.clearRect(0, 0, cv.width, cv.height);
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = `400 50px ${font}`;
    CHARS.forEach((c, i) => {
      const ox = (i % 16) * CELL, oy = Math.floor(i / 16) * CELL, cx = ox + CELL / 2, cy = oy + CELL / 2;
      // the glyph box: the middle 62 % of the cell's width (a mono advance), its full height
      const bw = CELL * 0.62, bx = cx - bw / 2;
      if (c === "░" || c === "▒" || c === "▓") {
        const n = c === "░" ? 4 : c === "▒" ? 5 : 6, r = c === "░" ? 2.2 : c === "▒" ? 3 : 3.8;
        for (let gy = 0; gy < n + 3; gy++) for (let gx = 0; gx < n; gx++) {
          if (c !== "▓" && (gx + gy) % 2) continue;
          x.beginPath(); x.arc(bx + (gx + 0.5) * (bw / n), oy + 4 + (gy + 0.5) * ((CELL - 8) / (n + 3)), r, 0, Math.PI * 2); x.fill();
        }
      } else if (c === "█") x.fillRect(bx + 2, oy + 6, bw - 4, CELL - 12);
      else if (c === "■") x.fillRect(cx - bw * 0.36, cy - bw * 0.36, bw * 0.72, bw * 0.72);
      else if (c === "✓") {
        x.strokeStyle = "#fff"; x.lineWidth = 6; x.lineCap = "round"; x.lineJoin = "round";
        x.beginPath(); x.moveTo(bx + bw * 0.12, cy + 2); x.lineTo(bx + bw * 0.42, cy + 14); x.lineTo(bx + bw * 0.9, cy - 16); x.stroke();
      } else if (c === "·") { x.beginPath(); x.arc(cx, cy, 4, 0, Math.PI * 2); x.fill(); }
      else if (c !== " ") x.fillText(c, cx, cy + 2);
    });
  };
  draw();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  let alive = true;
  document.fonts?.load(`50px ${font}`).then(() => { if (alive) { draw(); tex.needsUpdate = true; } }).catch(() => {});
  return { tex, canvas: cv, dispose() { alive = false; tex.dispose(); } };
}

/* ── the words ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export const MSGS = [
  "send 12 NEAR -> alice.near", "prompt: rebalance my portfolio", "tx 0x4f3a..9c21", "balance 1,204.55 NEAR", "swap 40 USDC for NEAR",
  "sign intent #8812", "prompt: draft a reply to Ana", "approve 250 USDT", "agent.near: buy 3 ETH", "memo: rent, march", "nonce 0x00f3",
  "prompt: summarize my inbox", "tx 0x91ce..07ab", "pay bob.near 0.8 NEAR", "bridge 2 BTC -> near", "prompt: plan my week", "stake 500 NEAR",
  "a3 f9 0c 7e 11 b4", "key ed25519:7Hq..", "order #2231 filled", "prompt: is this contract safe?", "withdraw 75 USDC",
];
const CIPH = "#%@&*$+=/\\<>{}[]~^:;0123456789abcdef";
const SCR = "░▒▓#%@&*$";
const HEX = "0123456789abcdef";
const rnd = Math.random;
const pick = (s: string) => s[Math.floor(rnd() * s.length)];
const pickMsg = () => MSGS[Math.floor(rnd() * MSGS.length)];

/* ── the grids ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
class Grid {
  data: Uint8Array; tex: THREE.DataTexture;
  constructor(public w: number, public h: number) {
    this.data = new Uint8Array(w * h * 4);
    this.tex = new THREE.DataTexture(this.data, w, h, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
  }
  set(x: number, y: number, g: number, ink: number, green: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = g; this.data[i + 1] = Math.round(Math.min(1, Math.max(0, ink)) * 255); this.data[i + 2] = Math.round(Math.min(1, Math.max(0, green)) * 255); this.data[i + 3] = 255;
  }
  clear() { this.data.fill(0); }
}

/** the floor: cells cw × ch (world units), FW × FH of them, centred on the chip */
export const FLOOR = { cw: 0.165, ch: 0.27, w: 128, h: 80 };
/** the slabs' grids: the top layer covers 4 × 4 world units round the chip's axis, cells TOP.cw × TOP.ch; the sides SIDE.cw wide */
export const TOP = { cw: 0.125, ch: 0.21, w: 32, h: 19, span: 4 };
export const SIDE = { cw: 0.1, w: 42, rows: 2 };
export const LAYERS = 4;
export const SLAB_H = LAYERS * TOP.h + LAYERS * 2 * SIDE.rows;   // the slab grid's height: the top layers, then 2 sides × 2 rows per slab

type Stream = { text: string; axis: 0 | 1; lane: number; dir: 1 | -1; pos: number; speed: number; word: boolean; age: number; seen: boolean };

export type Model = ReturnType<typeof model>;
export function model(opts: { reach: number }) {
  const floor = new Grid(FLOOR.w, FLOOR.h);
  const slab = new Grid(Math.max(TOP.w, SIDE.w), SLAB_H);
  const fx0 = -(FLOOR.w * FLOOR.cw) / 2, fz0 = -(FLOOR.h * FLOOR.ch) / 2;

  /* the floor's field: a character and a faint ink per cell; cells re-roll now and then, faster near the chip */
  const field = Array.from({ length: FLOOR.w * FLOOR.h }, () => ({ g: gi(pick(ASCII)), a: 0.1 + rnd() * 0.1 }));
  const dist = new Float32Array(FLOOR.w * FLOOR.h);   // each cell's distance outside the chip's footprint (world units; < 0 under it)
  let half = 2.1;
  const setHalf = (h: number) => {
    half = h;
    for (let y = 0; y < FLOOR.h; y++) for (let x = 0; x < FLOOR.w; x++) {
      const wx = fx0 + (x + 0.5) * FLOOR.cw, wz = fz0 + (y + 0.5) * FLOOR.ch;
      const qx = Math.abs(wx) - half, qz = Math.abs(wz) - half;
      dist[y * FLOOR.w + x] = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
    }
  };
  setHalf(half);

  /* the streams: legible messages travelling in along a row (axis 0: reading along x) or a column (axis 1: one character per row, along z) */
  const streams: Stream[] = [];
  const spawn = (text?: string, word = false) => {
    const axis: 0 | 1 = rnd() < 0.6 ? 0 : 1;
    // the visible sides: from +x (front right) and +z (front left) mostly; from behind now and then
    const front = rnd() < 0.8;
    const dir: 1 | -1 = front ? -1 : 1;
    const t = text ?? pickMsg();
    if (axis === 0) {
      // a row: z within the chip's span so it runs into it
      const lane = Math.floor(FLOOR.h / 2 + (rnd() * 2 - 1) * (half / FLOOR.ch) * 0.8);
      const start = dir < 0 ? FLOOR.w / 2 + (half + opts.reach) / FLOOR.cw : FLOOR.w / 2 - (half + opts.reach) / FLOOR.cw - t.length;
      streams.push({ text: t, axis, lane, dir, pos: start, speed: (word ? 11 : 8) + rnd() * 3, word, age: 0, seen: false });
    } else {
      const lane = Math.floor(FLOOR.w / 2 + (rnd() * 2 - 1) * (half / FLOOR.cw) * 0.8);
      const start = dir < 0 ? FLOOR.h / 2 + (half + opts.reach * 0.8) / FLOOR.ch : FLOOR.h / 2 - (half + opts.reach * 0.8) / FLOOR.ch - t.length;
      streams.push({ text: t, axis, lane, dir, pos: start, speed: (word ? 7 : 5) + rnd() * 2, word, age: 0, seen: false });
    }
    if (streams.length > 9) streams.shift();
  };

  /* the slabs' lines: each layer a page of rows (text, indent); the top layer's newest line types in */
  const pages = Array.from({ length: LAYERS }, (_, l) => Array.from({ length: TOP.h }, (_, r) => {
    const on = r % 2 === 0 || rnd() < 0.3;
    const text = on ? (l >= 2 ? Array.from({ length: 8 + Math.floor(rnd() * 16) }, () => pick(HEX)).join("") : pickMsg()) : "";
    return { text, x0: 1 + Math.floor(rnd() * 6), typed: 999 };
  }));
  const sides = Array.from({ length: LAYERS * 2 * SIDE.rows }, () => ({ text: pickMsg() + "  " + pickMsg(), off: Math.floor(rnd() * 20) }));
  const live = new Float32Array(TOP.w * TOP.h * LAYERS);   // per-cell sparkle for the cipher layers
  const typeLine = (text: string) => {
    const pg = pages[0], rows = pg.map((_, i) => i).filter((i) => i % 2 === 0);
    while (pg.some((r) => r.text === text)) text = pickMsg();
    const r = rows[Math.floor(rnd() * rows.length)];
    pg[r] = { text, x0: 1 + Math.floor(rnd() * Math.max(1, TOP.w - text.length - 1)), typed: 0 };
  };

  /** step the model: heat 0..1 per layer (how ciphered), wave (0..1, the crossing's scramble running down), lock (exit: all cipher) */
  const step = (dt: number, heat: number[], lock: number, contract: number) => {
    /* floor */
    floor.clear();
    const reach = half + opts.reach;
    for (let y = 0; y < FLOOR.h; y++) for (let x = 0; x < FLOOR.w; x++) {
      const i = y * FLOOR.w + x, c = field[i], d = dist[i];
      if (rnd() < (d < 1.2 ? 0.08 : d < 3 ? 0.012 : 0.003)) c.g = gi(d < 0.6 ? pick(SCR) : pick(ASCII));
      if (d > reach + 6) continue;
      const near = d < 0.5;
      const lockC = lock > rnd() * 0.9 + 0.05;
      floor.set(x, y, near || lockC ? gi(pick(CIPH)) : c.g, c.a * (d < 0 ? 0.5 : 1) * (1 - contract), ((near ? 0.12 : 0) + (d < 0 ? 0.3 : 0) + lock * 0.25) * (1 - contract));
    }
    for (let k = streams.length - 1; k >= 0; k--) {
      const s = streams[k];
      s.pos += s.dir * s.speed * dt;
      let alive = false;
      for (let j = 0; j < s.text.length; j++) {
        const ch = s.text[j]; if (ch === " ") continue;
        const x = s.axis === 0 ? Math.floor(s.pos) + j : s.lane, y = s.axis === 0 ? s.lane : Math.floor(s.pos) + j;
        if (x < 0 || y < 0 || x >= FLOOR.w || y >= FLOOR.h) continue;
        const d = dist[y * FLOOR.w + x];
        if (d < -1.4) continue;                            // gone under the chip, toward its core
        alive = true;
        const scr = d < 0.55 ? Math.min(1, (0.55 - d) / 0.6) : 0;   // scrambles as it reaches the edge
        const g = d < 0 ? gi(pick(CIPH)) : rnd() < scr ? gi(pick(SCR)) : gi(ch);
        const ink = (s.word ? 0.92 : 0.7) * (d < 0 ? 0.35 : 1) * (1 - contract);
        floor.set(x, y, g, ink, (d < 0 ? 0.85 : scr * 0.6 + (s.word && d > 0.55 ? 0.25 : 0)) * (1 - contract));
      }
      // spent once it has run in under the chip (or after a while, whatever happened)
      s.age += dt;
      if (alive) s.seen = true;
      if ((!alive && s.seen) || s.age > 14) streams.splice(k, 1);
    }

    /* slabs: top layers */
    slab.clear();
    for (let l = 0; l < LAYERS; l++) {
      const h = Math.max(heat[l], lock);
      const pg = pages[l];
      for (let r = 0; r < TOP.h; r++) {
        const row = pg[r];
        if (row.typed < row.text.length) row.typed += dt * 26;
        const yy = l * TOP.h + r;
        if (l === 3) {
          // the deepest: only light: a sparse pattern of green cells
          for (let x = 0; x < TOP.w; x++) {
            const i = (l * TOP.h + r) * TOP.w + x;
            live[i] = Math.max(0, live[i] - dt * 1.5); if (rnd() < 0.02) live[i] = 1;
            const on = ((x * 7 + r * 13) % 11 === 0) || live[i] > 0.4;
            if (on) slab.set(x, yy, gi(live[i] > 0.4 ? pick(HEX) : "·"), 0, 0.3 + live[i] * 0.6);
          }
          continue;
        }
        for (let j = 0; j < row.text.length && row.x0 + j < TOP.w; j++) {
          if (j >= row.typed) break;
          const ch = row.text[j]; if (ch === " ") continue;
          const x = row.x0 + j, i = (l * TOP.h + r) * TOP.w + x;
          if (l === 2) {
            live[i] = Math.max(0, live[i] - dt * 2); if (rnd() < 0.03) live[i] = 1;
            slab.set(x, yy, rnd() < 0.08 ? gi(pick(CIPH)) : gi(rnd() < 0.5 ? pick(SCR) : pick(HEX)), 0.25, 0.45 + live[i] * 0.5);
            continue;
          }
          const p = l === 0 ? h * 0.9 : 0.42 + h * 0.5;   // the chance a character shows scrambled this step
          const scr = rnd() < p;
          slab.set(x, yy, scr ? gi(pick(SCR)) : gi(ch), l === 0 ? 0.78 : 0.62, scr ? 0.55 : l === 0 ? h * 0.3 : 0.1);
        }
      }
    }
    /* slabs: sides (two rows per seen side; layer l: legible → cipher as l grows) */
    sides.forEach((s, k) => {
      const l = Math.floor(k / (2 * SIDE.rows)), yy = LAYERS * TOP.h + k, h = Math.max(heat[l], lock);
      for (let x = 0; x < SIDE.w; x++) {
        const ch = s.text[(x + s.off) % s.text.length];
        if (ch === " ") continue;
        const p = l === 0 ? h * 0.9 : l === 1 ? 0.45 + h * 0.5 : 1;
        const scr = rnd() < p;
        slab.set(x, yy, l === 3 ? gi(x % 3 ? "·" : pick(HEX)) : scr ? gi(l >= 2 ? pick(rnd() < 0.3 ? SCR : HEX) : pick(SCR)) : gi(ch), l >= 2 ? 0.35 : 0.75, l >= 2 ? 0.2 + rnd() * 0.35 : scr ? 0.4 : 0.03);
      }
    });
    floor.tex.needsUpdate = true; slab.tex.needsUpdate = true;
  };

  return {
    floor, slab, fx0, fz0, spawn, typeLine, step, setHalf, streams,
    lastText: () => streams.length ? streams[streams.length - 1].text : pickMsg(),
    dispose() { floor.tex.dispose(); slab.tex.dispose(); },
  };
}
