// Chain Abstraction's canvas scenes (the reference's, rewritten readably). Each is a pure function of time and its params: the same moment always draws
// the same frame, so the pinned chapter can scrub them and reduced motion can paint one finished frame. They run on the Protocol page's stage
// (../protocol/b/stage.ts: sized to the box, looping only near the view).
//   - createSignatures: the chapter (dark band), flat and wordless: chains are vertical lanes (a hairline, ticks drifting down it, a tiny name).
//     Its params blend three stories (the lanes move between them, so a step morphs into the next):
//       bridge: the usual way: the dot on one lane hollows and is boxed in (locked), a dashed arc crosses, a dashed dot (the copy) appears on the
//       other lane; loops every 5.4 s;
//       auth: one green point above three lanes; every 5.2 s green reaches down each lane in turn and that lane's own dot lights where it is;
//       mpc: the point is first made: eight shares on a ring around it, five (drawn by lot) close in and only together become it; a fourth lane;
//   - createNext: one account from today to tomorrow: a person operates it, now and then a transaction down to one of the networks; past the middle an
//     agent takes over, far more often. Loops every 11.1 s.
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
/** the chains: a tiny name, and where each lane stands (x as a share of the width) in each step; Bitcoin slides in from the left at 2, XRP from the right at 3 */
const LANES = [
  { name: "BITCOIN", x: [-0.1, 0.2, 0.14] },
  { name: "ETHEREUM", x: [0.28, 0.5, 0.38] },
  { name: "SOLANA", x: [0.72, 0.8, 0.62] },
  { name: "XRP", x: [1.1, 1.1, 0.86] },
];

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
    const cx = w / 2, yBot = h - (narrow ? 26 : 30);
    const yTop = st(0.12 * h, 0.36 * h, 0.5 * h), yDot = st(0.56 * h, 0.66 * h, 0.72 * h);
    const R = Math.min(0.13 * w, 0.14 * h, 90), yP = st(0.2 * h, 0.16 * h, 0.27 * h);   // the shares' ring, the point
    const laneX = (i: number) => st(LANES[i].x[0], LANES[i].x[1], LANES[i].x[2]) * w;
    const laneA = (i: number) => (i === 0 ? ka : i === 3 ? km : 1);
    c.save(); c.lineWidth = 1; c.lineCap = "round";

    /* ── the lanes: a hairline each, short ticks drifting down it (its blocks), a tiny name under it ── */
    c.font = `9px ${mono}`; if ("letterSpacing" in c) c.letterSpacing = "0.08em";
    c.textAlign = "center"; c.textBaseline = "top";
    LANES.forEach((ln, i) => {
      const a = laneA(i);
      if (a < 0.01) return;
      const x = laneX(i);
      c.globalAlpha = a; c.strokeStyle = ink(0.22); line(c, x, yTop, x, yBot);
      const gap = 22, sp = 9 + 4 * i, off = (t * sp + 7 * i) % gap;
      c.strokeStyle = ink(0.16); c.beginPath();
      for (let y = yTop + off; y < yBot; y += gap) { c.moveTo(x - 3, y); c.lineTo(x + 3, y); }
      c.stroke();
      c.fillStyle = ink(0.4); c.fillText(ln.name, x, yBot + 8);
    });
    c.globalAlpha = 1;

    /* ── 1 · lock and mint: the dot on the first lane hollows and is boxed in; a dashed arc crosses; a dashed dot appears on the second ── */
    if (kv > 0.01) {
      const bt = (((t - clock.bridge) % CYC_B) + CYC_B) % CYC_B;
      const lock = smooth((bt - 0.3) / 0.6), cross = smooth((bt - 1.1) / 1.4), made = smooth((bt - 2.5) / 0.6), reset = smooth((bt - 4.7) / 0.5);
      const xa = laneX(1), xb = laneX(2), held = lock * (1 - reset), span = xb - xa, arcH = Math.min(0.3 * span, 0.22 * h);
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
      const x = laneX(i), j = i === 3 ? 3 : i, s0 = lerp(0.35 + 0.4 * j, 1.8 + 0.35 * j, km);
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

/* ───────────────────────── next: one account, today to tomorrow ───────────────────────── */

/** the transactions along the account: a few in the person's half, many in the agent's (x: 0..1 along the line, j: the network) */
const EVENTS: { x: number; j: number }[] = [];
for (let e = 0; e < 5; e++) EVENTS.push({ x: 0.05 + (e + 0.2 + 0.6 * hash(e, 5)) * (0.42 / 5), j: Math.floor(4 * hash(e, 6)) });
for (let e = 0; e < 22; e++) EVENTS.push({ x: 0.53 + (e + 0.15 + 0.7 * hash(e, 8)) * 0.02, j: Math.floor(4 * hash(e, 9)) });
export const NEXT_STILL = 9.6;

export function createNext({ mono }: { mono: string }) {
  const ink = (a: number) => `rgba(38,38,38,${a})`, PAPER = "#f5f4f1";
  const font = (c: Ctx, px: number) => { c.font = `${px}px ${mono}`; if ("letterSpacing" in c) c.letterSpacing = "0.06em"; };
  return function draw(c: Ctx, w: number, h: number, t: number) {
    const tau = t % 11.1, u = clamp01(tau / 9), live = 1 - smooth((tau - 9 - 1.4) / 0.7);
    const x0 = Math.max(18, 0.05 * w), x1 = w - x0, X = (v: number) => lerp(x0, x1, v);
    const yRule = 0.13 * h, yWho = 0.33 * h, yAcc = 0.53 * h, yNet = (j: number) => lerp(0.68 * h, 0.86 * h, j / 3);
    const head = X(u), mid = X(0.5), swap = smooth((u - 0.46) / 0.08);
    c.save();
    c.fillStyle = PAPER; c.fillRect(0, 0, w, h);
    // the time rule: TODAY | TOMORROW, a dashed line at the middle
    c.lineWidth = 1; c.strokeStyle = ink(0.22); line(c, x0, yRule + 0.5, x1, yRule + 0.5);
    c.beginPath();
    for (let i = 0; i <= 20; i++) { const x = Math.round(X(i / 20)) + 0.5; c.moveTo(x, yRule); c.lineTo(x, yRule + (i % 10 ? 3 : 6)); }
    c.stroke();
    c.setLineDash([2, 3]); c.strokeStyle = ink(0.2); line(c, mid + 0.5, yRule + 8, mid + 0.5, h - 8); c.setLineDash([]);
    font(c, 10); c.textBaseline = "bottom"; c.fillStyle = ink(0.75);
    c.textAlign = "left"; c.fillText("TODAY", x0, yRule - 6);
    c.textAlign = "right"; c.fillText("TOMORROW", x1, yRule - 6);
    // the networks
    for (let j = 0; j < 4; j++) { c.strokeStyle = ink(0.13); line(c, x0, yNet(j) + 0.5, x1, yNet(j) + 0.5); }
    // the transactions the head has passed (spaced so none overlap), each dropping from the account to its network
    const bw = Math.max(10, 0.022 * w), bh = Math.max(8, 0.045 * h);
    const lastX = [-1e9, -1e9, -1e9, -1e9];
    let lastAny = -1e9;
    const shown: { x: number; y: number; k: number; i: number }[] = [];
    EVENTS.forEach((ev, i) => {
      const x = X(ev.x);
      if (x - lastX[ev.j] < bw + 5 || x - lastAny < 4) return;
      lastX[ev.j] = x; lastAny = x;
      if (ev.x > u) return;
      const k = smooth(((u - ev.x) * 9) / 0.35) * live;
      if (k > 0.01) shown.push({ x, y: yNet(ev.j), k, i });
    });
    shown.forEach(({ x, y, k }) => { c.globalAlpha = k; c.strokeStyle = ink(0.35); line(c, x + 0.5, yAcc + 4, x + 0.5, lerp(yAcc + 4, y - bh / 2, k)); });
    shown.forEach(({ x, y, k, i }) => {
      c.globalAlpha = k; c.fillStyle = "#fff"; c.strokeStyle = ink(0.82);
      c.fillRect(x - bw / 2, y - bh / 2, bw, bh); c.strokeRect(x - bw / 2 + 0.5, y - bh / 2 + 0.5, bw - 1, bh - 1);
      if (hash(i, 12) > 0.4) { c.fillStyle = ink(0.62); c.fillRect(x - 2, y - 0.8, 1.6, 1.6); c.fillRect(x + 1, y - 0.8, 1.6, 1.6); }
    });
    c.globalAlpha = 1;
    font(c, 10); c.textAlign = "left"; c.textBaseline = "top"; c.fillStyle = ink(0.5); c.fillText("ACROSS NETWORKS", x0, yNet(3) + bh / 2 + 7);
    // who operates the account: a person, then an agent (a thin line from the active one to the head)
    const xP = X(0.22), xA = X(0.76), r = Math.max(13, Math.min(20, 0.065 * h));
    const who = (x: number, a: number, label: string, glyph: () => void) => {
      c.globalAlpha = 0.28 + 0.72 * a; c.fillStyle = PAPER; c.strokeStyle = ink(0.92); c.lineWidth = 1.2;
      circle(c, x, yWho, r); c.fill(); c.stroke();
      glyph();
      c.lineWidth = 1; font(c, 10); c.textAlign = "center"; c.textBaseline = "bottom"; c.fillStyle = ink(0.8); c.fillText(label, x, yWho - r - 8);
      if (a > 0.02) { c.globalAlpha = a * live; c.strokeStyle = ink(0.6); line(c, x, yWho + r, head, yAcc - 5); }
      c.globalAlpha = 1;
    };
    who(xP, 1 - swap, "A PERSON", () => {
      circle(c, xP, yWho - 0.25 * r, 0.3 * r); c.stroke();
      c.beginPath(); c.arc(xP, yWho + 0.75 * r, 0.55 * r, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke();
    });
    who(xA, swap, "AN AGENT", () => {
      const s = 0.62 * r;
      c.strokeRect(xA - s / 2, yWho - s / 2, s, s);
      line(c, xA, yWho - s / 2, xA, yWho - s / 2 - 0.22 * r);
      c.fillStyle = ink(0.92); c.fillRect(xA - 0.25 * s - 1, yWho - 1, 2.2, 2.2); c.fillRect(xA + 0.25 * s - 1, yWho - 1, 2.2, 2.2);
    });
    // the one account: a mint line from today to tomorrow, its head moving along it
    c.strokeStyle = MINT; c.lineWidth = 2.5; line(c, x0, yAcc, x1, yAcc); c.lineWidth = 1;
    c.fillStyle = MINT; circle(c, x0, yAcc, 4); c.fill();
    font(c, 10); c.textAlign = "left"; c.textBaseline = "bottom"; c.fillStyle = ink(0.85); c.fillText("ONE ACCOUNT", x0 + 10, yAcc - 8);
    c.globalAlpha = live; c.fillStyle = PAPER; c.strokeStyle = ink(0.92); c.lineWidth = 1.4;
    circle(c, head, yAcc, 5); c.fill(); c.stroke();
    c.globalAlpha = 1;
    c.restore();
  };
}
