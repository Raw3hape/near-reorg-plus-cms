// /quantum-security's canvas scenes (the reference page's, redrawn readably). Each is a function of time: (ctx, width, height, t seconds, …) → one frame,
// run by protocol B's stage (../protocol/b/stage.ts: sized to its box, looping only while near the view).
//   - the chapter (dark band): one scene that the pinned scroll drives through three steps, by its params (stepParams / atProgress):
//       0 the quantum threat: most chains' accounts as a grid of cells; a sweep ("Shor's algorithm") passes right to left, and where a cell's public key
//         is exposed the key is derived and its asset slips out;
//       1 the single key rotation: the grid fades, a NEAR account card arrives (account | access key); one transaction comes in and the key turns from
//         ED25519 to ML-DSA; a second sweep passes over the card and the new key holds;
//       2 live on mainnet: the card docks up, smaller, three signature lanes (ML-DSA, EdDSA, ECDSA) fan into mainnet's blocks under a ticking "now"
//         line; the docked card and the lanes sit as one group centred in the frame, level with the step's text (round 46, Lawrence Dec 3 «top heavy?»).
//   Round 46 (Lawrence: «animation pops when it moves back»): the card's dock and the lanes now spread over about twice the scroll they took (each step
//   blends into the next over its last 30 %, the dock over the first half of step 2), and its labels scale smoothly instead of in whole pixels, so the
//   card glides both ways. Round 47 (the call, Lawrence 30:24: «if these are going to be rectangles, they probably could be rectangles here … balance
//   these out»): one thing keeps one shape through the three states. An account is a rectangle with the same small corner (ACC_R) as a grid cell and as
//   the card; an asset and a transaction are small squares (the one transaction of step 1, the transactions on the lanes and the marks where a block
//   took them, all the size of the squares inside a block); a key is round (the exposed public key, the derived private key, the key's pill, the key
//   dropped on the ML-DSA lane). The three lanes still come in as three. Fix pass (review): the grid's accounts are drawn in the card's own landscape
//   proportion (ACC_AR, 3:2), the asset on the left and the key on the right as on the card, so an account never reads as one of mainnet's square
//   blocks; «PRIVATE KEY» is a legend line under the grid at every width (it floated over the cells), the derived key a dot inside its ring. Beyond accounts and the roadmap are no longer canvases (./BeyondIso.tsx, the /history timeline in the markup).
import { clamp01, hash, lerp, smooth } from "../protocol/b/stage";

type Faces = { mono: string; sans: string };
type Ctx = CanvasRenderingContext2D;

const MINT = "#00dc8d";
const paper = (a: number) => `rgba(245,244,241,${a})`;
const ACC_R = 3;   // an account's corner, the same in the grid and on the card (round 47)
const ACC_AR = 1.5;   // an account's width to its height in the grid, the card's landscape proportion (r47 fix pass)

/* ───────────────────────────── the chapter */

export type ChapterParams = { grid: number; sweep: number; card: number; rot: number; guard: number; live: number; dock: number };
const ZERO: ChapterParams = { grid: 0, sweep: 0, card: 0, rot: 0, guard: 0, live: 0, dock: 0 };

/** step `i` (0 threat, 1 rotation, 2 live) at its own progress u (0..1) */
export function stepParams(i: number, u: number): ChapterParams {
  switch (i) {
    case 0: return { ...ZERO, grid: 1, sweep: smooth((u - 0.08) / 0.8) };
    case 1: return {
      ...ZERO, grid: 1 - 0.7 * smooth(u / 0.1) - 0.12 * smooth((u - 0.3) / 0.2), sweep: 1,
      card: smooth((u - 0.1) / 0.16), rot: clamp01((u - 0.26) / 0.46), guard: clamp01((u - 0.74) / 0.26),
    };
    default: return { ...ZERO, grid: 0.18 * (1 - smooth(u / 0.3)), sweep: 1, card: 1, rot: 1, guard: 1, live: smooth((u - 0.3) / 0.36), dock: smooth(u / 0.5) };
  }
}

const mixParams = (a: ChapterParams, b: ChapterParams, k: number) => {
  const out = { ...a };
  (Object.keys(a) as (keyof ChapterParams)[]).forEach((key) => { out[key] = lerp(a[key], b[key], k); });
  return out;
};

/** a pinned progress p (0..1) through n steps: each runs, then blends into the next over the last 30 % of its share (the next one entering at 16 % of
 *  its own progress, where its scene has already started). `on` is the step whose copy shows */
export function atProgress(p: number, n: number) {
  const HOLD = 0.7, ENTRY = 0.16;
  const q = Math.min(n - 1e-4, Math.max(0, p * n)), i = Math.floor(q), u = q - i;
  if (i < n - 1 && u > HOLD) {
    const f = (u - HOLD) / (1 - HOLD), k = smooth(f);
    return { params: mixParams(stepParams(i, 1), stepParams(i + 1, ENTRY * f), k), on: k > 0.5 ? i + 1 : i };
  }
  const start = i !== 0 ? ENTRY : 0;
  return { params: stepParams(i, start + (1 - start) * clamp01(u / HOLD)), on: i };
}

/** a step's scene on its own (phones): runs its step, holds the end, starts over every 10 s */
export const loopU = (t: number) => clamp01(((t % 10) - 0.8) / 6);

export function createChapter({ mono, sans }: Faces) {
  const BOX = "#262626";
  const font = (c: Ctx, px: number, isMono = true) => {
    c.font = `${px}px ${isMono ? mono : sans}`;
    if ("letterSpacing" in c) c.letterSpacing = isMono ? "0.06em" : "0px";
  };
  /** a small mono label (paper at alpha a, or `color` faded by a) */
  const label = (c: Ctx, text: string, x: number, y: number, a: number, align: CanvasTextAlign = "left", base: CanvasTextBaseline = "middle", color?: string) => {
    if (a < 0.02) return;
    font(c, 10);
    c.textAlign = align; c.textBaseline = base;
    c.fillStyle = color ?? paper(a); c.globalAlpha = color ? a : 1;
    c.fillText(text, x, y);
    c.globalAlpha = 1;
  };
  /** a key's pill (mint when post-quantum) */
  const pill = (c: Ctx, text: string, x: number, y: number, a: number, mint: boolean, dashed = false, px = 10) => {
    if (a < 0.02) return;
    font(c, px);
    const w = c.measureText(text).width + 2.6 * px, h = 2.6 * px;
    c.globalAlpha = a;
    c.fillStyle = BOX; c.strokeStyle = mint ? MINT : paper(0.8); c.lineWidth = mint ? 1.5 : 1.1;
    if (dashed) c.setLineDash([3, 3]);
    c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill(); c.stroke();
    c.setLineDash([]); c.lineWidth = 1;
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = mint ? MINT : paper(0.9);
    c.fillText(text, x, y + 0.5);
    c.globalAlpha = 1;
  };
  const dot = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  /** a transaction (or an asset): a small square centred on x, y */
  const sq = (c: Ctx, x: number, y: number, s: number) => c.fillRect(x - s / 2, y - s / 2, s, s);

  return function draw(c: Ctx, W: number, H: number, t: number, p: ChapterParams) {
    const narrow = W < 560;
    // the grid of accounts
    const cols = narrow ? 4 : 7;
    const cell = Math.max(20, Math.min(34, (W - 28 - 40) / (ACC_AR * cols + 0.62 * (cols - 1)))), gap = 0.62 * cell, cw = ACC_AR * cell;   // cell: an account's height
    const gridW = cols * cw + (cols - 1) * gap, gridH = 5 * cell + 4 * gap;
    const gx = (W - gridW) / 2, gy = Math.max(60, (H - 56 - gridH) / 2);
    // the account card (it shrinks and docks up when the lanes arrive); docked, the card, the rail and the lanes are one group centred in the frame
    const dock = p.dock;
    const cardW0 = Math.min(W * (narrow ? 0.94 : 0.68), 620), cardW1 = Math.min(W * (narrow ? 0.8 : 0.44), 320);
    const cardW = lerp(cardW0, cardW1, dock), k = cardW / cardW0;
    const h0 = Math.min(0.4 * cardW0, 230), h1 = (cardW1 / cardW0) * h0 * 1.12;
    const cardH = lerp(h0, h1, dock);
    const blk = Math.max(20, Math.min(40, 0.056 * W)), pitch = blk + 6, pxPerS = pitch / 0.6;
    const laneGap = Math.max(blk / 2 + 12, Math.min(58, (H - 64 - h1 - 54) / 3.4));
    const groupTop = Math.max(22, (H - (h1 + 54 + 3 * laneGap + 26)) / 2);   // the docked card, its gap to the first lane, three gaps, the last lane
    const cardCY = lerp((H - 56) * 0.5 - 6, groupTop + h1 / 2 + (cardH - h1) / 2, dock);
    const cardX = W / 2 - cardW / 2, cardY = cardCY - cardH / 2;
    // the rail and mainnet's lanes
    const laneL = narrow ? 56 : 70, laneR = W - 14;
    const nowX = Math.round(W / 2) + 0.5, headX = nowX - 4;
    const lane0 = cardY + cardH + 54;
    const mainY = Math.round(lane0 + 2 * laneGap) + 0.5;
    const railY = Math.round(lerp(Math.min(H - 30, gy + gridH + 19 + 64), lane0 - 22, dock));

    /* the rail: mainnet's 600 ms ticks running left under a "now" line */
    {
      const live = p.live, nowB = Math.floor(t / 0.6), firstB = nowB - Math.ceil((headX - laneL) / pitch) - 1;
      c.strokeStyle = paper(0.14);
      c.beginPath(); c.moveTo(laneL, railY + 0.5); c.lineTo(laneR, railY + 0.5); c.stroke();
      c.strokeStyle = paper(0.4);
      c.beginPath();
      for (let b = firstB; b <= nowB; b++) {
        const x = headX - (t - 0.6 * b) * pxPerS - blk / 2;
        if (x > laneL) { c.moveTo(Math.round(x) + 0.5, railY - 3); c.lineTo(Math.round(x) + 0.5, railY + 0.5); }
      }
      c.stroke();
      c.fillStyle = MINT;
      c.fillRect(laneL, railY - 0.5, Math.max(0, headX - laneL - blk - 6), 2);
      c.strokeStyle = paper(0.45);
      c.beginPath(); c.moveTo(nowX, railY - 10); c.lineTo(nowX, lerp(railY + 8, mainY + laneGap + 12, live)); c.stroke();
      label(c, "NOW", nowX + 6, railY - 5, 0.78, "left", "bottom");
      // the rail's own label leaves before the lanes' labels arrive at the same place (fix pass: they overlapped in the 2↔3 blend)
      label(c, "MAINNET", laneL - 10, railY, 0.8 * (1 - smooth(live / 0.35)), "right", "middle");
    }

    /* step 1's labels under the card («ONE TRANSACTION», «✓ SAME ACCOUNT», «SINGLE KEY ROTATION»): the faded accounts they would sit on make way
       while they show (E2E fix pass: the labels were drawn across the ghost boxes), so each label reads on the chapter's own ink */
    const txU = clamp01(p.rot / 0.46);
    const txA = txU > 0 && txU < 1 && dock < 0.5 ? smooth(txU / 0.12) * (1 - smooth((txU - 0.85) / 0.15)) : 0;
    const doneA = smooth((p.rot - 0.78) / 0.2) * (1 - smooth(dock / 0.25));
    const clear: { x0: number; y0: number; x1: number; y1: number; f: number }[] = [];
    if (p.card > 0.01 && (txA > 0 || doneA > 0)) {
      font(c, 10);
      const divX0 = cardX + lerp(0.52, 0.4, dock) * cardW, keyX0 = divX0 + (cardX + cardW - divX0) / 2, lx = cardX + lerp(24, 14, dock), ly0 = cardY + cardH + 18;
      const tx0 = Math.max(18, cardX - 60), ty0 = cardY + cardH + 34 + 14;
      const w0 = c.measureText("ONE TRANSACTION").width, w1 = c.measureText("SAME ACCOUNT").width, w2 = c.measureText("SINGLE KEY ROTATION").width;
      clear.push({ x0: tx0 - 6, y0: ty0 - 6, x1: tx0 + w0 + 6, y1: ty0 + 18, f: txA * p.card });
      clear.push({ x0: lx - 6, y0: ly0 - 7, x1: lx + 20 + w1 + 8, y1: ly0 + 18, f: doneA * p.card });
      clear.push({ x0: keyX0 - w2 / 2 - 8, y0: ly0 - 7, x1: keyX0 + w2 / 2 + 8, y1: ly0 + 18, f: doneA * p.card });
    }
    const madeWay = (x: number, y: number, w: number, h: number) =>
      clear.reduce((m, r) => (x < r.x1 && x + w > r.x0 && y < r.y1 && y + h > r.y0 ? Math.max(m, r.f) : m), 0);

    /* step 0: the grid and Shor's sweep */
    const sweepX = lerp(gx + gridW + cell, gx - 1.2 * cell, p.sweep);
    if (p.grid > 0.01) {
      const grid = p.grid;
      let ga = grid;
      c.globalAlpha = ga;
      c.strokeStyle = paper(0.16);
      c.strokeRect(gx - 18.5, gy - 30.5, gridW + 37, gridH + 49);
      c.globalAlpha = 1;
      let derived = false;   // a key has been derived (the «PRIVATE KEY» legend line shows)
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < cols; col++) {
          const x = gx + col * (cw + gap), y = gy + row * (cell + gap), cx = x + cw / 2, cy = y + cell / 2;
          ga = grid * (1 - madeWay(x, y, cw, cell));
          if (ga < 0.01) continue;
          const exposed = hash(col + 3, row + 11, 7) < 0.46;
          const lost = exposed ? smooth((cx - sweepX) / (1.6 * cw)) * (p.sweep > 0 ? 1 : 0) : 0;
          c.globalAlpha = ga;
          c.fillStyle = BOX; c.beginPath(); c.roundRect(x, y, cw, cell, ACC_R); c.fill();
          c.strokeStyle = paper(lerp(0.6, 0.28, lost));
          if (lost > 0.5) c.setLineDash([2, 3]);
          c.beginPath(); c.roundRect(x + 0.5, y + 0.5, cw - 1, cell - 1, ACC_R); c.stroke();
          c.setLineDash([]);
          // the asset on the left (as on the card), slipping out of the account once its key is derived
          const s = 0.3 * cell, ax = x + 0.3 * cw - s / 2, ay = cy - s / 2 + lost * cell * 0.55;
          c.globalAlpha = ga * (1 - lost);
          c.fillStyle = paper(0.58); c.fillRect(ax, ay, s, s);
          c.globalAlpha = ga;
          // the key on the right: an exposed public key is a ring; once swept, the private key is derived inside it (a dot)
          const kx = x + 0.72 * cw;
          if (exposed) {
            c.strokeStyle = paper(0.85); c.fillStyle = BOX;
            c.beginPath(); c.arc(kx, cy, 3.6, 0, Math.PI * 2); c.fill(); c.stroke();
            if (lost > 0.02) {
              const r = smooth(lost / 0.5);
              c.fillStyle = paper(0.95); dot(c, kx, cy, 2.2 * r);
              if (lost > 0.6) derived = true;
            }
          } else {
            c.strokeStyle = paper(0.32);
            c.beginPath(); c.moveTo(kx - 2, cy); c.lineTo(kx + 2, cy); c.stroke();
          }
          c.globalAlpha = 1;
        }
      }
      ga = grid;
      if (p.sweep > 0.001 && p.sweep < 0.999) {
        const top = gy - 30, bot = gy + gridH + 19;
        c.globalAlpha = ga;
        const gr = c.createLinearGradient(sweepX, 0, sweepX + 3 * cell, 0);
        gr.addColorStop(0, paper(0.07)); gr.addColorStop(1, paper(0));
        c.fillStyle = gr; c.fillRect(sweepX, top, 3 * cell, bot - top);
        c.strokeStyle = paper(0.95); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(sweepX + 0.5, top); c.lineTo(sweepX + 0.5, bot + 6); c.stroke();
        c.lineWidth = 1; c.globalAlpha = 1;
        font(c, 10);
        const lw = c.measureText("SHOR'S ALGORITHM").width;
        label(c, "SHOR'S ALGORITHM", Math.min(W - lw / 2 - 4, Math.max(lw / 2 + 4, sweepX)), bot + 12, 0.9 * ga, "center", "top");
      }
      // the grid's name over it; the legend in one line under it, anchored to the frame (fix pass: the accounts are wider, so the name and the
      // legend no longer share the top line): the exposed key and the asset on the left, the derived private key on the right once there is one.
      // Phones keep the short name with ASSETS over the grid and PRIVATE KEY under it
      font(c, 10);
      const ly = gy - 44, by = gy + gridH + 19 + 30, left = gx - 18, right = gx + gridW + 18;
      label(c, narrow ? "MOST BLOCKCHAINS" : "MOST BLOCKCHAINS · ELLIPTIC-CURVE CRYPTOGRAPHY", left, ly, 0.6 * ga);
      if (narrow) {
        const xAssets = right - c.measureText("ASSETS").width;
        c.globalAlpha = ga; c.fillStyle = paper(0.58); c.fillRect(xAssets - 14, ly - 4, 8, 8); c.globalAlpha = 1;
        label(c, "ASSETS", xAssets, ly, 0.62 * ga);
      } else {
        const xAssets = left + 14 + c.measureText("EXPOSED PUBLIC KEY").width + 32;
        c.globalAlpha = ga;
        c.strokeStyle = paper(0.85); c.fillStyle = BOX; c.beginPath(); c.arc(left + 4, by, 3.6, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = paper(0.58); c.fillRect(xAssets - 14, by - 4, 8, 8);
        c.globalAlpha = 1;
        label(c, "EXPOSED PUBLIC KEY", left + 14, by, 0.62 * ga);
        label(c, "ASSETS", xAssets, by, 0.62 * ga);
      }
      if (derived && p.card < 0.5) {
        const a = clamp01(ga * (1 - 2 * p.card)), w = c.measureText("PRIVATE KEY").width;
        c.globalAlpha = a; c.fillStyle = paper(0.95); dot(c, right - w - 10, by, 2.2); c.globalAlpha = 1;
        label(c, "PRIVATE KEY", right, by, 0.85 * a, "right");
      }
    }

    /* steps 1–2: the account card, the rotation, the guard sweep, then mainnet's lanes */
    if (p.card <= 0.01) return;
    const ca = p.card, divX = cardX + lerp(0.52, 0.4, dock) * cardW, pad = lerp(24, 14, dock), lpx = lerp(narrow ? 10 : 11, 10, dock);
    c.globalAlpha = clamp01(3 * ca);
    c.fillStyle = BOX; c.beginPath(); c.roundRect(cardX - 10, cardY - 10, cardW + 20, cardH + 20, 10); c.fill();
    c.globalAlpha = ca;
    c.strokeStyle = paper(0.95); c.lineWidth = 1.4;
    c.beginPath(); c.roundRect(cardX, cardY, cardW, cardH, ACC_R); c.stroke();
    c.lineWidth = 1; c.strokeStyle = paper(0.5); c.setLineDash([2, 3]);
    c.beginPath(); c.moveTo(divX + 0.5, cardY + 10); c.lineTo(divX + 0.5, cardY + cardH - 10); c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;
    const cardLabel = (text: string, x: number, y: number, a: number) => {
      if (a < 0.02) return;
      font(c, lpx); c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = paper(a); c.globalAlpha = 1;
      c.fillText(text, x, y);
    };
    cardLabel("ACCOUNT", cardX + pad, cardY + pad, 0.72 * ca);
    cardLabel("ACCESS KEY", divX + pad, cardY + pad, 0.72 * ca);
    // the account's assets: 3 rows of 8
    const as = Math.max(4, 10 * k), sg = Math.max(3, 6 * k), sx = cardX + pad, sy = cardY + 0.5 * cardH - (3 * as + 2 * sg) / 2 + 4 * k;
    c.globalAlpha = ca; c.fillStyle = paper(0.92);
    for (let i = 0; i < 24; i++) c.fillRect(sx + (i % 8) * (as + sg), sy + Math.floor(i / 8) * (as + sg), as, as);
    c.globalAlpha = 1;
    cardLabel("ASSETS", cardX + pad, cardY + cardH - pad, 0.5 * ca);
    // the key slot: ED25519 slides down and out as ML-DSA slides in from above
    const keyX = divX + (cardX + cardW - divX) / 2, keyY = cardY + 0.54 * cardH, kpx = lerp(narrow ? 11 : 13, 10, dock);
    const turn = smooth((p.rot - 0.44) / 0.3), slide = 44 * k, pq = narrow ? "ML-DSA" : "ML-DSA · FIPS-204";
    font(c, kpx);
    const slotW = c.measureText(pq).width + 2.6 * kpx + 12, slotH = 2.6 * kpx + 12;
    c.globalAlpha = 0.6 * ca; c.strokeStyle = paper(0.35); c.setLineDash([1.5, 3]);
    c.beginPath(); c.roundRect(keyX - slotW / 2, keyY - slotH / 2, slotW, slotH, slotH / 2); c.stroke();
    c.setLineDash([]); c.globalAlpha = 1;
    c.save();
    c.beginPath(); c.rect(divX + 1, cardY + 1, cardX + cardW - divX - 2, cardH - 2); c.clip();
    if (turn < 1) pill(c, "ED25519", keyX, keyY + turn * slide, ca * (1 - 0.85 * turn), false, turn > 0.02, kpx);
    if (turn > 0) pill(c, pq, keyX, keyY - (1 - turn) * slide, ca * Math.min(1, 1.4 * turn), true, false, kpx);
    c.restore();

    // the one transaction: a mint dot runs in under the card and up into the key slot
    const tx = clamp01(p.rot / 0.46);
    if (tx > 0 && tx < 1 && dock < 0.5) {
      const x0 = Math.max(18, cardX - 60), y0 = cardY + cardH + 34, e = smooth(tx);
      const x = e < 0.62 ? lerp(x0, keyX, e / 0.62) : keyX, y = e < 0.62 ? y0 : lerp(y0, keyY + slotH / 2, (e - 0.62) / 0.38);
      c.globalAlpha = 0.7 * ca; c.strokeStyle = MINT; c.setLineDash([2, 3]);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(e < 0.62 ? x : keyX, y0); if (e >= 0.62) c.lineTo(keyX, y); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = ca; c.fillStyle = MINT; sq(c, x, y, 8); c.globalAlpha = 1;
      label(c, "ONE TRANSACTION", x0, y0 + 14, 0.9 * ca * txA, "left", "top");
    }
    // done: "same account", "single key rotation"
    const done = doneA;
    if (done > 0.01) {
      const x = cardX + pad, y = cardY + cardH + 18;
      c.globalAlpha = ca * done; c.strokeStyle = MINT; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x, y + 5); c.lineTo(x + 4, y + 9); c.lineTo(x + 12, y + 1); c.stroke();
      c.lineWidth = 1; c.globalAlpha = 1;
      font(c, 10);
      const w1 = c.measureText("SAME ACCOUNT").width, w2 = c.measureText("SINGLE KEY ROTATION").width;
      c.globalAlpha = done; c.fillStyle = BOX;
      c.fillRect(x + 16, y - 3, w1 + 8, 17); c.fillRect(keyX - w2 / 2 - 4, y - 3, w2 + 8, 17);
      c.globalAlpha = 1;
      label(c, "SAME ACCOUNT", x + 20, y, 0.9 * ca * done, "left", "top", MINT);
      label(c, "SINGLE KEY ROTATION", keyX, y, 0.85 * ca * done, "center", "top", MINT);
    }
    // the guard: Shor's sweep passes over the card again; the post-quantum key rings mint as it passes and holds
    if (p.guard > 0.001 && p.guard < 0.999 && dock < 0.5) {
      const x = lerp(cardX + cardW + 50, cardX - 50, p.guard), top = cardY - 30, bot = cardY + cardH + 30;
      const gr = c.createLinearGradient(x, 0, x + 90, 0);
      gr.addColorStop(0, paper(0.06)); gr.addColorStop(1, paper(0));
      c.globalAlpha = ca; c.fillStyle = gr; c.fillRect(x, top, 90, bot - top);
      c.strokeStyle = paper(0.95); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x + 0.5, top); c.lineTo(x + 0.5, bot); c.stroke();
      c.lineWidth = 1;
      const near = 1 - smooth(Math.abs(x - keyX) / 90);
      if (near > 0.01) {
        c.globalAlpha = ca * near; c.strokeStyle = MINT; c.lineWidth = 1.4;
        c.beginPath(); c.roundRect(keyX - slotW / 2 - 6, keyY - slotH / 2 - 6, slotW + 12, slotH + 12, slotH / 2 + 6); c.stroke();
        c.lineWidth = 1;
      }
      c.globalAlpha = 1;
      font(c, 10);
      const lw = c.measureText("SHOR'S ALGORITHM").width, lx = Math.min(W - lw / 2 - 4, Math.max(lw / 2 + 4, x));   // kept inside the frame (E2E fix pass: on phones it ran off the right edge)
      c.fillStyle = BOX; c.fillRect(lx - lw / 2 - 4, top - 20, lw + 8, 17);
      c.globalAlpha = 1;
      label(c, "SHOR'S ALGORITHM", lx, top - 6, 0.9 * ca, "center", "bottom");
    }

    if (p.live <= 0.01) return;
    /* step 2: three signature lanes fan into mainnet's blocks */
    const tq = Math.max(3, blk / 7), tg = (blk - 6 - 3 * tq) / 2;   // a transaction's square, on the lanes as inside a block
    const live = p.live, inSpeed = 1.5 * pxPerS, tags = smooth((live - 0.45) / 0.55);   // the lanes' labels come in after the rail's has gone
    const lanes = [{ y: lane0, name: "ML-DSA", pq: true }, { y: lane0 + laneGap, name: "EDDSA", pq: false }, { y: mainY + laneGap, name: "ECDSA", pq: false }];
    const bend = Math.min(120, (laneR - nowX) * 0.4);
    const laneY = (i: number, x: number) => lerp(mainY, lanes[i].y, smooth((x - nowX) / bend));   // a lane leaves mainnet at "now" and bends to its own line
    const laneColor = (i: number, a: number) => (lanes[i].pq ? `rgba(0,220,141,${(0.9 * a).toFixed(3)})` : paper(a));
    lanes.forEach((ln, i) => {
      c.globalAlpha = live;
      c.strokeStyle = laneColor(i, 0.16);
      c.beginPath(); c.moveTo(laneL, ln.y + 0.5); c.lineTo(headX - blk - 6, ln.y + 0.5); c.stroke();
      c.strokeStyle = laneColor(i, ln.pq ? 0.7 : 0.26);
      c.beginPath(); c.moveTo(nowX, mainY);
      for (let x = nowX; x <= laneR; x += 4) c.lineTo(x, laneY(i, x));
      c.stroke();
      c.globalAlpha = 1;
      label(c, ln.name, laneL - 10, ln.y, (ln.pq ? 0.95 : 0.62) * tags, "right", "middle", ln.pq ? MINT : undefined);
    });
    label(c, "MAINNET", laneL - 10, mainY, 0.8 * tags, "right", "middle");
    // the card's key, dropped onto the ML-DSA lane
    const hitY = laneY(0, keyX);
    c.globalAlpha = 0.8 * live; c.strokeStyle = MINT; c.setLineDash([2, 3]);
    c.beginPath(); c.moveTo(keyX + 0.5, keyY + slotH / 2 - 4); c.lineTo(keyX + 0.5, hitY); c.stroke();
    c.setLineDash([]); c.fillStyle = MINT; dot(c, keyX, hitY, 2.6); c.globalAlpha = 1;

    const nowB = Math.floor(t / 0.6), firstB = nowB - Math.ceil((headX - laneL) / pitch) - 1;
    c.globalAlpha = live; c.strokeStyle = paper(0.14);
    c.beginPath(); c.moveTo(laneL, mainY); c.lineTo(nowX, mainY); c.stroke();
    c.globalAlpha = 1;
    // a block's transactions (0 ML-DSA, 1 EdDSA, 2 ECDSA), stable per block
    const txs = (b: number): number[] => Array.from({ length: 3 + Math.floor(7 * hash(b, 5)) }, (_, j) => (hash(b, j, 9) < 0.36 ? 0 : hash(b, j, 4) < 0.55 ? 1 : 2));
    for (let b = firstB; b <= nowB; b++) {
      const age = t - 0.6 * b, x = headX - age * pxPerS - blk, cx = x + blk / 2;
      if (age < 0 || x < laneL) continue;
      const fade = clamp01((x - laneL) / 50 + 0.25), grow = smooth(age / 0.2), list = txs(b);
      if (grow > 0.9) {
        [0, 1, 2].forEach((i) => {
          if (!list.includes(i)) return;
          const ly = lanes[i].y, edge = ly < mainY ? mainY - blk / 2 : mainY + blk / 2;
          c.globalAlpha = live * fade * 0.9;
          c.strokeStyle = laneColor(i, 0.22);
          c.beginPath(); c.moveTo(cx + 0.5, ly); c.lineTo(cx + 0.5, edge); c.stroke();
          c.fillStyle = lanes[i].pq ? MINT : paper(0.72);
          sq(c, cx, ly, tq);
        });
      }
      c.globalAlpha = live * fade;
      c.fillStyle = BOX; c.fillRect(x, mainY - blk / 2, blk, blk * grow);
      c.strokeStyle = paper(0.85); c.strokeRect(x + 0.5, mainY - blk / 2 + 0.5, blk - 1, blk * grow - 1);
      if (grow > 0.9) list.slice(0, 9).forEach((kind, j) => {
        c.fillStyle = kind === 0 ? MINT : paper(0.7);
        c.fillRect(x + 3 + (j % 3) * (tq + tg), mainY - blk / 2 + 3 + Math.floor(j / 3) * (tq + tg), tq, tq);
      });
    }
    // the block being filled, dashed at the head
    const filling = (t - 0.6 * nowB) * pxPerS - 6;
    if (filling > 2) {
      c.globalAlpha = 0.6 * live; c.strokeStyle = paper(0.5); c.setLineDash([1.5, 2.5]);
      c.strokeRect(headX - filling + 0.5, mainY - blk / 2 + 0.5, filling - 1, blk - 1);
      c.setLineDash([]);
    }
    c.globalAlpha = 1;
    // the transactions on their way in, along their lanes, for the next blocks
    const ahead = Math.ceil((laneR - nowX) / inSpeed / 0.6) + 2;
    for (let b = nowB + 1; b <= nowB + ahead; b++) {
      txs(b).forEach((kind, j) => {
        const dt = (b - 1) * 0.6 + 0.6 * hash(b, j, 13) - t;
        if (dt <= 0) return;
        const x = nowX + dt * inSpeed;
        if (x > laneR) return;
        c.globalAlpha = live; c.fillStyle = lanes[kind].pq ? MINT : paper(0.82);
        sq(c, x, laneY(kind, x), tq);
      });
    }
    c.globalAlpha = 1;
  };
}
