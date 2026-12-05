// Chain Abstraction's canvas scenes (the reference's, rewritten readably). Each is a pure function of time and its params: the same moment always draws
// the same frame, so the pinned chapter can scrub them and reduced motion can paint one finished frame. They run on the Protocol page's stage
// (../protocol/b/stage.ts: sized to the box, looping only near the view).
//   - createSignatures: the chapter (dark band), flat and wordless: chains are vertical lanes (a hairline, ticks drifting down it, a tiny name).
//     Its params blend three stories (the lanes move between them, so a step morphs into the next):
//       bridge: the usual way: the dot on one lane hollows and is boxed in (locked), a dashed arc crosses, a dashed dot (the copy) appears on the
//       other lane; loops every 5.4 s;
//       auth: one green point above five lanes (five chains); every 5.2 s green reaches down each lane in turn and that lane's own dot lights where it is;
//       mpc: the point is first made: eight shares on a ring around it, five (drawn by lot) close in and only together become it; nine lanes now, the
//       four new chains opening between the five (Dec 3 review, C9 · C10: «5 chains», «9 chains»).
// («Built for what transacts next» is an isometric drawing now: ./NextIso.tsx.)
import { clamp01, hash, lerp, smooth } from "../protocol/b/stage";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const MINT = "#00dc8d";
/** a share of a morph (0..1) shown only past its middle: what leaves is gone before what arrives */
const fade = (k: number) => smooth((k - 0.5) / 0.5);
const circle = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const line = (c: Ctx, x0: number, y0: number, x1: number, y1: number) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

/* ───────────────────────── the chapter ───────────────────────── */

/** how present each step's story is: bridge (lock and mint), auth (one point reaching every lane), mpc (the point made from shares) */
export type SigParams = { bridge: number; auth: number; mpc: number };
/** the clocks the loops count from (the time a step began, so its cycle starts on cue) */
export type SigClock = { req: number; bridge: number };

/** reduced motion: the moment each step's still is painted at (the copy made; every lane lit) */
export const STILL = [3.9, 3.7, 4.3];
const CYC_B = 5.4;      // lock and mint's cycle (s)
const CYC_A = 5.2;      // the reach's cycle (s)
/** the chains, left to right: a tiny name (a ticker on narrow stages), where each lane stands in each step (x as a share of the width) and whether it
 *  is there (1) or not (0). Lock and mint: two lanes; the signatures: five (Bitcoin, XRP and Base slide in); the primitive: nine (Arbitrum, BNB Chain,
 *  Polygon and Avalanche open between them). The page's copy names Bitcoin, Ethereum, Solana and XRP. All nine are listed under «Supported Networks» at
 *  https://docs.near.org/chain-abstraction/chain-signatures (checked Dec 5, 2026) */
const LANES: { name: string; tk: string; x: [number, number, number]; a: [number, number, number] }[] = [
  { name: "BITCOIN", tk: "BTC", x: [-0.1, 0.1, 0.06], a: [0, 1, 1] },
  { name: "ARBITRUM", tk: "ARB", x: [0.1, 0.2, 0.17], a: [0, 0, 1] },
  { name: "ETHEREUM", tk: "ETH", x: [0.28, 0.3, 0.28], a: [1, 1, 1] },
  { name: "BNB CHAIN", tk: "BNB", x: [0.5, 0.4, 0.39], a: [0, 0, 1] },
  { name: "SOLANA", tk: "SOL", x: [0.72, 0.5, 0.5], a: [1, 1, 1] },
  { name: "POLYGON", tk: "POL", x: [0.86, 0.6, 0.61], a: [0, 0, 1] },
  { name: "XRP", tk: "XRP", x: [1.1, 0.7, 0.72], a: [0, 1, 1] },
  { name: "AVALANCHE", tk: "AVAX", x: [1.1, 0.8, 0.83], a: [0, 0, 1] },
  { name: "BASE", tk: "BASE", x: [1.2, 0.9, 0.94], a: [0, 1, 1] },
];
/** each lane's turn in the reach: its rank among the lanes present at the signatures (five) and at the primitive (nine) */
const RANK_A = LANES.map((_, i) => LANES.slice(0, i).filter((l) => l.a[1]).length);
const RANK_M = LANES.map((_, i) => i);

/** a step (0 lock and mint, 1 Chain Signatures, 2 the primitive) */
export function stepParams(i: number): SigParams {
  return i === 0 ? { bridge: 1, auth: 0, mpc: 0 } : i === 1 ? { bridge: 0, auth: 1, mpc: 0 } : { bridge: 0, auth: 1, mpc: 1 };
}
const mix = (a: SigParams, b: SigParams, k: number): SigParams => ({ bridge: lerp(a.bridge, b.bridge, k), auth: lerp(a.auth, b.auth, k), mpc: lerp(a.mpc, b.mpc, k) });
/** a pinned progress (0..1) through `n` steps: each holds, then morphs into the next over the last 30 % of its share. `on` is the step shown */
export function atProgress(p: number, n: number) {
  const q = Math.min(n - 0.0001, Math.max(0, p * n)), i = Math.floor(q), u = q - i, HOLD = 0.7;
  if (i < n - 1 && u > HOLD) { const f = smooth((u - HOLD) / (1 - HOLD)); return { params: mix(stepParams(i), stepParams(i + 1), f), on: f > 0.5 ? i + 1 : i }; }
  return { params: stepParams(i), on: i };
}

export function createSignatures({ mono }: { mono: string }) {
  const ink = (a: number) => `rgba(245,244,241,${a})`;
  const GROUND = "#262626";

  return function draw(c: Ctx, w: number, h: number, t: number, p: SigParams, clock: SigClock = { req: 0, bridge: 0 }) {
    const narrow = w < 560;
    const kb = clamp01(p.bridge), ka = clamp01(p.auth), km = clamp01(p.mpc);
    const kv = fade(kb), kaS = fade(ka);   // a step's marks leave before the next step's arrive
    /** a value blended across the steps: v0 at lock and mint, v1 at the signatures, v2 at the shares */
    const st = (v0: number, v1: number, v2 = v1) => lerp(lerp(v0, v1, ka), v2, km);
    const r = narrow ? 5.5 : 7;                                         // a lane's dot
    const cx = w / 2, yBot = h - (narrow ? 26 : 30 + 12 * km);
    const yTop = st(0.12 * h, 0.36 * h, 0.5 * h), yDot = st(0.56 * h, 0.66 * h, 0.72 * h);
    const R = Math.min(0.13 * w, 0.14 * h, 90), yP = st(0.2 * h, 0.16 * h, 0.27 * h);   // the shares' ring, the point
    const laneX = (i: number) => st(LANES[i].x[0], LANES[i].x[1], LANES[i].x[2]) * w;
    const laneA = (i: number) => st(LANES[i].a[0], LANES[i].a[1], LANES[i].a[2]);
    c.save(); c.lineWidth = 1; c.lineCap = "round";

    /* ── the lanes: a hairline each, short ticks drifting down it (its blocks), a tiny name under it ── */
    c.font = `9px ${mono}`; if ("letterSpacing" in c) c.letterSpacing = "0.08em";
    // names: in full on a wide stage, where at nine lanes every other one steps down a line; tickers on a narrow one
    c.textAlign = "center"; c.textBaseline = "top";
    LANES.forEach((ln, i) => {
      const a = laneA(i);
      if (a < 0.01) return;
      const x = laneX(i);
      c.globalAlpha = a; c.strokeStyle = ink(0.22); line(c, x, yTop, x, yBot);
      const gap = 22, sp = 9 + 4 * (i % 4), off = (t * sp + 7 * i) % gap;
      c.strokeStyle = ink(0.16); c.beginPath();
      for (let y = yTop + off; y < yBot; y += gap) { c.moveTo(x - 3, y); c.lineTo(x + 3, y); }
      c.stroke();
      c.fillStyle = ink(0.4); c.fillText(narrow ? ln.tk : ln.name, x, yBot + 8 + (!narrow && i % 2 ? 13 * km : 0));
    });
    c.globalAlpha = 1;

    /* ── 1 · lock and mint: the dot on the first lane hollows and is boxed in; a dashed arc crosses; a dashed dot appears on the second ── */
    if (kv > 0.01) {
      const bt = (((t - clock.bridge) % CYC_B) + CYC_B) % CYC_B;
      const lock = smooth((bt - 0.3) / 0.6), cross = smooth((bt - 1.1) / 1.4), made = smooth((bt - 2.5) / 0.6), reset = smooth((bt - 4.7) / 0.5);
      const xa = laneX(2), xb = laneX(4), held = lock * (1 - reset), span = xb - xa, arcH = Math.min(0.3 * span, 0.22 * h);
      const arc = (u: number): [number, number] => [xa + span * u, yDot - 2.2 * r - arcH * 4 * u * (1 - u)];
      c.globalAlpha = kv;
      // the original: solid, then hollow in its box
      c.fillStyle = GROUND; circle(c, xa, yDot, r); c.fill();
      c.fillStyle = ink(0.9 * (1 - held)); c.fill();
      c.strokeStyle = ink(lerp(0.9, 0.4, held)); c.stroke();
      if (held > 0.01) { const s = lerp(4.2, 2.4, held) * r; c.globalAlpha = kv * held; c.strokeStyle = ink(0.45); c.strokeRect(xa - s / 2 + 0.5, yDot - s / 2 + 0.5, s - 1, s - 1); }
      // the crossing
      if (cross > 0) {
        c.globalAlpha = kv * (1 - reset); c.strokeStyle = ink(0.5); c.setLineDash([3, 4]); c.beginPath();
        for (let i = 0; i <= 48 * cross; i++) { const [x, y] = arc(i / 48); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke(); c.setLineDash([]);
        if (cross < 1) { const [x, y] = arc(cross); c.fillStyle = ink(0.9); circle(c, x, y, 2.2); c.fill(); }
      }
      // the copy: a dashed dot drawn in on the second lane
      const cv = made * (1 - reset);
      if (cv > 0.01) {
        c.globalAlpha = kv * Math.min(1, cv * 1.4); c.fillStyle = GROUND; circle(c, xb, yDot, r); c.fill();
        c.strokeStyle = ink(0.9); c.setLineDash([2, 2.5]); c.beginPath(); c.arc(xb, yDot, r, -Math.PI / 2, -Math.PI / 2 + TAU * made); c.stroke(); c.setLineDash([]);
      }
      c.globalAlpha = 1;
    }

    /* ── 2 and 3 · one green point reaches down every lane, and each lane's own dot lights where it is (nothing crosses between lanes);
          at 3 the point is first made: shares on a ring, five of them, drawn by lot, close in and only together become it ── */
    const since = t - clock.req, cyc = Math.floor(since / CYC_A), ph = since - CYC_A * cyc;
    const live = 1 - smooth((ph - 4.6) / 0.5);
    // the shares
    const rank = (i: number) => { const v = hash(cyc, i + 3); return Array.from({ length: 8 }, (_, j) => hash(cyc, j + 3)).filter((x) => x < v).length; };
    const formed = smooth((ph - 1.55) / 0.25);
    if (km > 0.01) {
      c.globalAlpha = km * ka * 0.5; c.strokeStyle = ink(0.16); c.setLineDash([2, 4]); circle(c, cx, yP, R); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + ((i + 0.5) / 8) * TAU, hx = cx + Math.cos(a) * R, hy = yP + Math.sin(a) * R;
        const k = rank(i), picked = k < 5, mv = picked ? smooth((ph - 0.25 - 0.16 * k) / 0.6) : 0;
        // its place on the ring: faint while it is away, whole again as the cycle ends
        c.globalAlpha = km * ka * (picked ? Math.max(1 - 0.7 * mv, 1 - live) : 1);
        c.fillStyle = GROUND; c.strokeStyle = ink(0.75); circle(c, hx, hy, 3); c.fill(); c.stroke();
        if (picked && mv > 0.01 && live > 0.01) {
          const near = 9, x = lerp(hx, cx + Math.cos(a) * near, mv), y = lerp(hy, yP + Math.sin(a) * near, mv), merge = smooth((ph - 1.55) / 0.3);
          c.globalAlpha = km * ka * live * (1 - merge);
          c.fillStyle = ink(0.85); circle(c, lerp(x, cx, merge), lerp(y, yP, merge), 3); c.fill();
        }
      }
    }
    // the point (always there at 2; at 3 only once the shares are in)
    const pA = kaS * lerp(1, formed * live, km);
    const pulse = clamp01((ph - lerp(0, 1.55, km)) / 0.8);
    if (pA > 0.01) {
      c.globalAlpha = pA; c.fillStyle = MINT; circle(c, cx, yP, lerp(5, 5 + 1.5 * (1 - formed), km)); c.fill();
      if (pulse < 1) { c.globalAlpha = pA * (1 - pulse) * 0.8; c.strokeStyle = MINT; circle(c, cx, yP, 5 + 14 * pulse); c.stroke(); }
    }
    // the reach: down to the top of each lane, then down the lane to its dot
    LANES.forEach((_, i) => {
      const a = laneA(i);
      if (a < 0.01 || kaS < 0.01) return;
      const x = laneX(i), s0 = lerp(0.35 + 0.4 * RANK_A[i], 1.8 + 0.13 * RANK_M[i], km);
      const d1 = Math.hypot(x - cx, yTop - yP), d2 = yDot - r - 3 - yTop, L = d1 + d2;
      const g = smooth((ph - s0) / 0.8) * L, lit = smooth((ph - s0 - 0.8) / 0.2) * live;
      // the lane's own dot (solid, green once reached)
      c.globalAlpha = a * kaS; c.fillStyle = GROUND; circle(c, x, yDot, r); c.fill();
      c.fillStyle = lit > 0.5 ? MINT : ink(0.9); c.fill();
      if (lit > 0.01) { const rp = clamp01((ph - s0 - 0.8) / 0.9); c.globalAlpha = a * kaS * live * (1 - rp); c.strokeStyle = MINT; circle(c, x, yDot, r + 3 + 10 * rp); c.stroke(); }
      // the faint way, then the green drawn along it
      c.globalAlpha = a * kaS * 0.6; c.strokeStyle = ink(0.12); line(c, cx, yP, x, yTop);
      if (g > 0) {
        c.globalAlpha = a * kaS * live; c.strokeStyle = MINT; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx, yP);
        if (g <= d1) c.lineTo(lerp(cx, x, g / d1), lerp(yP, yTop, g / d1));
        else { c.lineTo(x, yTop); c.lineTo(x, yTop + Math.min(d2, g - d1)); }
        c.stroke(); c.lineWidth = 1;
      }
    });
    c.restore();
  };
}
