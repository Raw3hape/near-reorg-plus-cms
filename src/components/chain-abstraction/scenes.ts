// Chain Abstraction's canvas scenes (the reference's, rewritten readably). Each is a pure function of time and its params: the same moment always draws
// the same frame, so the pinned chapter can scrub them and reduced motion can paint one finished frame. They run on the Protocol page's stage
// (../protocol/b/stage.ts: sized to the box, looping only near the view).
//   - createSignatures: the chapter (dark band). Lanes of blocks run right to left into a NOW line: NEAR on top, the MPC signers under it, then Bitcoin,
//     Ethereum, Solana, XRP and (wide) six more networks. Its params blend three states:
//       bridge: the usual way: a token locked on Ethereum, a bridge carrying it, a wrapped copy minted on Solana; the other lanes dim;
//       ask + mpc: a NEAR account asks for a signature every 4.8 s; five of the eight signers (a threshold) each send their share into one signature;
//       land + cross: the signature goes down as a native transaction on one chain in turn (NATIVE TX · NO BRIDGE), many chains light; the bridge is
//       crossed out;
//   - createNext: one account from today to tomorrow: a person operates it, now and then a transaction down to one of the networks; past the middle an
//     agent takes over, far more often. Loops every 11.1 s.
import { clamp01, hash, lerp, smooth } from "../protocol/b/stage";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const MINT = "#00dc8d";
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0);
const circle = (c: Ctx, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const line = (c: Ctx, x0: number, y0: number, x1: number, y1: number) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };

/* ───────────────────────── the chapter ───────────────────────── */

export type SigParams = { bridge: number; ask: number; mpc: number; land: number; cross: number };
/** the clocks the loops count from (the time a step began, so its cycle starts on cue) */
export type SigClock = { req: number; bridge: number };

const BASE: SigParams = { bridge: 0, ask: 1, mpc: 1, land: 1, cross: 0 };
/** reduced motion: the moment each step's still is painted at */
export const STILL = [13.5, 12.6, 13.9];
/** the chains with their own lane, and how often each makes a block (s) */
const CHAINS = [{ name: "BITCOIN", every: 3.6 }, { name: "ETHEREUM", every: 1.8 }, { name: "SOLANA", every: 0.6 }, { name: "XRP", every: 1.2 }];
const BLOCK = 0.6;      // NEAR's block time (s)
const CYCLE = 4.8;      // a request's cycle (s)
const T_SIGN = 1.15;    // the signers start (s into the cycle)
const T_DONE = 2.7;     // the signature is whole
const T_SEND = 3.05;    // it goes down to its chain
const T_FADE = 4.3;     // the cycle's marks fade

/** a step (0 lock and mint, 1 Chain Signatures, 2 the primitive) at its own progress u (0..1) */
export function stepParams(i: number, u: number): SigParams {
  switch (i) {
    case 0: return { ...BASE, bridge: smooth(u / 0.25), ask: 0, mpc: 0, land: 0, cross: 0 };
    case 1: return { ...BASE, bridge: 0, ask: smooth(u / 0.15), mpc: smooth((u - 0.05) / 0.2), land: 0, cross: 0 };
    default: return { ...BASE, bridge: 0, ask: 1, mpc: 1, land: smooth(u / 0.3), cross: smooth((u - 0.2) / 0.3) };
  }
}
const mix = (a: SigParams, b: SigParams, k: number): SigParams => {
  const o = { ...a };
  (Object.keys(a) as (keyof SigParams)[]).forEach((key) => { o[key] = lerp(a[key], b[key], k); });
  return o;
};
/** a pinned progress (0..1) through `n` steps: each holds, then blends into the next over the last 18 % of its share. `on` is the step shown */
export function atProgress(p: number, n: number) {
  const q = Math.min(n - 0.0001, Math.max(0, p * n)), i = Math.floor(q), u = q - i, HOLD = 0.82;
  if (i < n - 1 && u > HOLD) { const f = smooth((u - HOLD) / (1 - HOLD)); return { params: mix(stepParams(i, 1), stepParams(i + 1, 0), f), on: f > 0.5 ? i + 1 : i }; }
  return { params: stepParams(i, clamp01(u / HOLD)), on: i };
}

/** `only`: the step this canvas shows on its own (phones), or none (the pinned stage) */
export function createSignatures({ mono, sans, tone = "ink", only }: { mono: string; sans: string; tone?: "ink" | "paper"; only?: number }) {
  const paper = tone === "paper";
  const ink = (a: number) => (paper ? `rgba(38,38,38,${a})` : `rgba(245,244,241,${a})`);
  const MINT_TEXT = paper ? "#00a86b" : MINT;
  const GROUND = paper ? "#f5f4f1" : "#262626";
  const CELL = paper ? "#ffffff" : "rgba(245,244,241,0.07)";
  const font = (c: Ctx, px: number, isMono = true) => {
    c.font = `${px}px ${isMono ? mono : sans}`;
    if ("letterSpacing" in c) c.letterSpacing = isMono ? "0.06em" : "0px";
  };

  return function draw(c: Ctx, w: number, h: number, t: number, p: SigParams, clock: SigClock = { req: 0, bridge: 0 }) {
    const narrow = w < 600, slim = narrow && only === 0;   // slim: a phone's lock-and-mint, no signers row
    const x0 = narrow ? 70 : 92, x1 = w - 14, yBot = h - 10;
    const now = x0 + (x1 - x0) * (slim ? 0.8 : narrow ? 0.62 : 0.66);
    const blockW = Math.max(narrow ? 12 : 16, Math.min(26, 0.027 * w)), gap = Math.max(3, 0.16 * blockW);
    const pxPerS = (blockW + gap) / BLOCK, span = (now - x0) / pxPerS + 0.6;   // the seconds shown left of NOW
    // the rows (in lane units): NEAR, a gap, the signers, a gap, the four chains, and (wide) a gap and six more networks
    const rows = slim ? [1, 0.45, 1, 1, 1, 1] : narrow ? [1, 0.45, 2.3, 0.45, 1, 1, 1, 1] : [1, 0.45, 2.3, 0.45, 1, 1, 1, 1, 0.3, ...Array(6).fill(0.4)];
    const firstChain = slim ? 2 : 4;
    const unit = Math.min(64, (yBot - 34) / sum(rows)), top = 34 + (yBot - 34 - unit * sum(rows)) / 2;
    const rowY = (i: number) => top + unit * (sum(rows.slice(0, i)) + rows[i] / 2);
    const yNear = rowY(0), mpcTop = top + 1.45 * unit, mpcH = 2.3 * unit, otherY = (i: number) => rowY(9 + i);
    const laneH = Math.max(9, Math.min(24, unit * (slim ? 0.36 : 0.5)));
    const ySigners = mpcTop + 0.28 * mpcH, sigR = Math.max(10, Math.min(16, 0.3 * unit)), ySig = mpcTop + 0.72 * mpcH;
    // how present each row is: the bridge dims all but Ethereum and Solana; the signers dim the chains until the signatures land
    const bridgeDim = lerp(1, 0.5, p.bridge);
    const aNear = clamp01(0.5 + 0.5 * p.ask - 0.2 * p.land) * bridgeDim;
    const aMpc = clamp01(0.35 + 0.65 * p.mpc - 0.2 * p.land) * bridgeDim;
    const aChain = (i: number) => lerp(1, i === 1 || i === 2 ? 1 : 0.42, p.bridge) * (1 - 0.5 * p.mpc * (1 - p.land));
    const aOther = lerp(1, 0.42, p.bridge) * (1 - 0.5 * p.mpc * (1 - p.land));

    c.save(); c.lineWidth = 1;

    /* the ruler: a tick per NEAR block, the NOW line */
    c.strokeStyle = ink(0.16); line(c, x0, 20.5, x1, 20.5);
    const kNow = Math.floor(t / BLOCK), kFirst = Math.floor((t - span) / BLOCK) - 1;
    c.strokeStyle = ink(0.42); c.beginPath();
    for (let k = kFirst; k <= kNow; k++) {
      const x = now - (t - BLOCK * k) * pxPerS - blockW / 2;
      if (x > x0) { c.moveTo(x + 0.5, 17); c.lineTo(x + 0.5, 20.5); }
    }
    c.stroke();
    c.strokeStyle = ink(0.42); line(c, now + 0.5, 20, now + 0.5, yBot);
    font(c, 10); c.textBaseline = "bottom"; c.textAlign = "left"; c.fillStyle = ink(0.75); c.fillText("NOW", now + 6, 15);
    if (!narrow) { c.textAlign = "right"; c.fillStyle = ink(0.5); c.fillText("INCOMING", x1, 15); }

    /* the lanes and their names */
    const lane = (y: number, a: number) => { c.strokeStyle = ink(0.13 * a); line(c, x0, y, x1, y); };
    lane(yNear, aNear);
    CHAINS.forEach((_, i) => lane(rowY(firstChain + i), aChain(i)));
    if (!narrow) for (let i = 0; i < 6; i++) lane(otherY(i), 0.7 * aOther);
    font(c, 10); c.textAlign = "right"; c.textBaseline = "middle";
    c.fillStyle = ink(0.85 * aNear); c.fillText("NEAR", x0 - 12, yNear);
    if (!slim) { c.fillStyle = ink(0.8 * aMpc); c.fillText("MPC", x0 - 12, ySigners); }
    CHAINS.forEach((ch, i) => { c.fillStyle = ink(0.7 * aChain(i)); c.fillText(ch.name, x0 - 12, rowY(firstChain + i)); });
    if (!narrow) {
      const a = otherY(0) - 0.2 * unit, b = otherY(5) + 0.2 * unit;
      c.strokeStyle = ink(0.3 * aOther); c.beginPath(); c.moveTo(x0 - 5, a); c.lineTo(x0 - 8, a); c.lineTo(x0 - 8, b); c.lineTo(x0 - 5, b); c.stroke();
      c.fillStyle = ink(0.55 * aOther); c.fillText("30+ OTHER", x0 - 14, (a + b) / 2 - 7); c.fillText("NETWORKS", x0 - 14, (a + b) / 2 + 7);
    }

    /* NEAR's blocks: the request block carries a mint mark, the others a few transactions (dots) */
    const since = t - clock.req, cycle = Math.floor(since / CYCLE), ph = since - CYCLE * cycle;   // the request cycle and the phase in it
    const wrap = (i: number) => ((i % CHAINS.length) + CHAINS.length) % CHAINS.length;          // the chain a cycle lands on
    const perRow = Math.max(1, Math.floor((blockW - 4) / 5));
    const txs = new Path2D();
    for (let k = kFirst; k <= kNow; k++) {
      const age = t - BLOCK * k, right = now - age * pxPerS - gap, left = right - blockW;
      if (right < x0 || age < 0) continue;
      const l0 = Math.max(left, x0), hh = laneH * smooth(age / 0.2), fade = clamp01((left - x0) / 36 + 0.35);
      c.globalAlpha = fade * aNear; c.fillStyle = CELL; c.fillRect(l0, yNear - hh / 2, right - l0, hh);
      c.strokeStyle = ink(0.82); c.strokeRect(l0 + 0.5, yNear - hh / 2 + 0.5, right - l0 - 1, hh - 1);
      if ((((BLOCK * k - clock.req - BLOCK) % CYCLE) + CYCLE) % CYCLE < BLOCK && p.ask > 0.02) {
        c.globalAlpha = fade * Math.max(aNear, p.ask); c.fillStyle = MINT; c.fillRect(left + blockW / 2 - 3, yNear - 3, 6, 6);
      } else {
        const n = Math.floor(hash(7, k) * (2 * perRow + 1));
        for (let i = 0; i < n; i++) txs.rect(left + 3 + (i % perRow) * 5, yNear - 3.3 + 5 * Math.floor(i / perRow), 1.6, 1.6);
      }
    }
    c.globalAlpha = aNear; c.fillStyle = ink(0.62); c.fill(txs);
    const forming = (t - BLOCK * kNow) * pxPerS - gap;   // the block being made, dashed at NOW
    if (forming > 2) {
      c.globalAlpha = 0.55 * aNear; c.strokeStyle = ink(0.45); c.setLineDash([1.5, 2.5]);
      c.strokeRect(now - forming + 0.5, yNear - laneH / 2 + 0.5, forming - 1, laneH - 1); c.setLineDash([]);
    }
    // the incoming transactions, right of NOW
    const incoming = new Path2D(), incPx = 1.5 * pxPerS;
    for (let k = kNow + 1; k <= kNow + Math.ceil((x1 - now) / incPx / BLOCK) + 1; k++) {
      const n = Math.floor(4 * hash(9, k));
      for (let l = 0; l < n; l++) {
        const at = (k - 1) * BLOCK + BLOCK * hash(9, k, l + 7);
        if (at <= t) continue;
        const x = now + (at - t) * incPx;
        if (x > x1 - 2) continue;
        const y = yNear + (hash(9, k, l + 31) - 0.5) * unit * 0.4;
        incoming.moveTo(x + 1.6, y); incoming.arc(x, y, 1.6, 0, TAU);
      }
    }
    c.globalAlpha = aNear; c.fillStyle = ink(0.55); c.fill(incoming); c.globalAlpha = 1;

    /* the NEAR account (a person in a ring), a mint pulse as it asks */
    const ax = lerp(now, x1, 0.7);
    if (p.ask > 0.01) {
      c.globalAlpha = p.ask * clamp01(1 - 0.3 * p.land); c.fillStyle = GROUND; c.strokeStyle = ink(0.95); c.lineWidth = 1.2;
      const s = narrow ? 0.72 : 1;
      circle(c, ax, yNear, 15 * s); c.fill(); c.stroke();
      c.lineWidth = 1;
      circle(c, ax, yNear - 4 * s, 4.5 * s); c.stroke();
      c.beginPath(); c.arc(ax, yNear + 11 * s, 8 * s, 1.15 * Math.PI, 1.85 * Math.PI); c.stroke();
      const pulse = ph / 0.5;
      if (pulse < 1) { c.strokeStyle = MINT; c.globalAlpha *= 1 - pulse; circle(c, ax, yNear, (15 + 10 * pulse) * s); c.stroke(); c.globalAlpha = p.ask; }
      font(c, 10); c.textAlign = "center"; c.textBaseline = "top"; c.fillStyle = ink(0.85);
      if (!narrow) c.fillText("NEAR ACCOUNT", ax, yNear + 22);
      c.globalAlpha = 1;
    }

    /* the request: a mint line from the account to NOW, then down to the signers */
    const ask = p.ask;
    const dot = (x: number, y: number, r = 3.6) => { c.fillStyle = MINT; c.strokeStyle = ink(0.9); circle(c, x, y, r); c.fill(); c.stroke(); };
    const live = 1 - smooth((ph - T_FADE) / 0.4);
    if (ask > 0.02) {
      c.globalAlpha = ask * live; c.strokeStyle = MINT; c.lineWidth = 1.5;
      const go = smooth(ph / 0.6), down = smooth((ph - 0.6) / 0.45), hx = lerp(ax - 18, now, go);
      c.beginPath(); c.moveTo(ax - 18, yNear); c.lineTo(hx, yNear);
      if (down > 0) c.lineTo(now, lerp(yNear, ySigners - 12, down));
      c.stroke(); c.lineWidth = 1;
      if (down < 1) dot(down > 0 ? now : hx, down > 0 ? lerp(yNear, ySigners - 12, down) : yNear);
      c.globalAlpha = 1;
    }

    /* the MPC signers: eight nodes, each holding a share (an arc); five, drawn by lot each cycle, send theirs into the signature */
    const step = narrow ? Math.min(24, (x1 - x0 - 24) / 8) : Math.max(24, Math.min(34, 0.036 * w));
    const cx = narrow ? (x0 + x1) / 2 : now, sx = (i: number) => cx + (i - 3.5) * step;
    const rank = (i: number) => { const r = hash(cycle, i + 3); return Array.from({ length: 8 }, (_, j) => hash(cycle, j + 3)).filter((v) => v < r).length; };
    const segA = (i: number) => -Math.PI / 2 + (TAU / 5) * i, segLen = (TAU / 5) * 0.82, restA = (i: number) => -Math.PI / 2 + hash(i, 41) * TAU;
    const nodeR = narrow ? 4 : 5, ringR = nodeR + 5;
    let signed = 0;
    if (!slim) {
      c.globalAlpha = aMpc; c.strokeStyle = ink(0.16); c.strokeRect(x0 + 0.5, mpcTop + 0.5, x1 - x0 - 1, mpcH - 1);
      c.strokeStyle = ink(0.22); line(c, sx(0) - step / 2, ySigners, sx(7) + step / 2, ySigners);
      for (let i = 0; i < 8; i++) {
        const r = rank(i), picked = r < 5 && ask > 0.02, at = T_SIGN + 0.3 * r;
        const lit = picked ? smooth((ph - at) / 0.12) * live : 0;
        if (picked && ph >= at + 0.35) signed++;
        c.globalAlpha = aMpc; c.fillStyle = lit > 0.5 ? MINT : GROUND; c.strokeStyle = ink(0.9);
        circle(c, sx(i), ySigners, nodeR); c.fill(); c.stroke();
        const fly = picked ? smooth((ph - at) / 0.35) * live : 0;
        if (fly < 0.98) {
          c.strokeStyle = lit > 0.5 ? MINT : ink(0.55); c.lineWidth = 1.6;
          c.beginPath(); c.arc(sx(i), ySigners, ringR, restA(i), restA(i) + 0.6 * segLen); c.stroke(); c.lineWidth = 1;
        }
        if (fly > 0.02) {
          const x = lerp(sx(i), now, fly), y = lerp(ySigners, ySig, fly), rr = lerp(ringR, sigR, fly), a0 = lerp(restA(i), segA(r), fly), len = lerp(0.6 * segLen, segLen, fly);
          c.globalAlpha = aMpc * (ph < T_FADE ? 1 : live); c.strokeStyle = MINT; c.lineWidth = 2;
          c.beginPath(); c.arc(x, y, rr, a0, a0 + len); c.stroke(); c.lineWidth = 1;
        }
      }
      // the signature: a dashed ring that fills mint with a check once five shares are in
      const ok = smooth((ph - T_DONE) / 0.25) * live * (ask > 0.02 ? 1 : 0);
      c.globalAlpha = aMpc; c.strokeStyle = ink(0.2); c.setLineDash([2, 3]); circle(c, now, ySig, sigR); c.stroke(); c.setLineDash([]);
      if (ok > 0.01) {
        c.globalAlpha = aMpc * ok; c.fillStyle = MINT; circle(c, now, ySig, sigR - 3); c.fill();
        c.strokeStyle = GROUND; c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(now - 4, ySig + 0.5); c.lineTo(now - 1, ySig + 3.5); c.lineTo(now + 4.5, ySig - 3); c.stroke(); c.lineWidth = 1;
      }
      if (!narrow) {
        const n = Math.min(5, signed);
        c.globalAlpha = Math.max(0, aMpc * (ask * live * smooth((ph - T_SIGN + 0.1) / 0.2)));
        font(c, 10); c.textAlign = "right"; c.textBaseline = "middle"; c.fillStyle = n >= 5 ? MINT_TEXT : ink(0.85);
        c.fillText(`THRESHOLD SIGNATURE · ${n} OF 8`, sx(0) - step, ySig);
      }
      c.globalAlpha = 1;
    }

    /* the signature goes down to this cycle's chain */
    const target = wrap(cycle), send = smooth((ph - T_SEND) / 0.5);
    if (ask > 0.02 && send > 0 && send < 1) {
      const y = lerp(ySig + sigR, rowY(firstChain + target), send);
      c.globalAlpha = ask; c.strokeStyle = MINT; c.lineWidth = 1.5; line(c, now, ySig + sigR, now, y); c.lineWidth = 1;
      dot(now, y); c.globalAlpha = 1;
    }

    /* the chains' blocks, each at its own pace; the block a signature lands in (and, once they land, many others) carries a mint mark */
    const landAt = (n: number) => clock.req + CYCLE * n + T_SEND + 0.5;
    CHAINS.forEach((ch, l) => {
      const y = rowY(firstChain + l), every = ch.every, off = 0.37 * l, a = aChain(l);
      const kLast = Math.floor((t - off) / every), kStart = Math.floor((t - span - off) / every) - 1;
      const marks = new Path2D();
      for (let k = kStart; k <= kLast; k++) {
        const end = k * every + off, start = end - every;
        const right = now - (t - end) * pxPerS - gap, left = now - (t - start) * pxPerS;
        if (right < x0) continue;
        const l0 = Math.max(left, x0), hh = laneH * smooth((t - end) / 0.25), fade = clamp01((left - x0) / 36 + 0.35);
        const n = Math.floor((end - clock.req - T_SEND - 0.5) / CYCLE);
        const ours = ask > 0.02 && wrap(n) === l && landAt(n) > start && landAt(n) <= end;
        const native = p.land > 0.02 && hash(l + 60, k) < 0.4;
        c.globalAlpha = fade * a; c.fillStyle = ours || native ? (paper ? "#fff" : "rgba(245,244,241,0.1)") : CELL;
        c.fillRect(l0, y - hh / 2, right - l0, hh);
        c.strokeStyle = ink(0.82); c.strokeRect(l0 + 0.5, y - hh / 2 + 0.5, right - l0 - 1, hh - 1);
        const cnt = Math.min(2 * Math.floor((right - left - 6) / 5), Math.floor(hash(l + 20, k) * (every / BLOCK) * 4) + 2);
        const per = Math.max(1, Math.floor((right - left - 6) / 5));
        for (let e = 0; e < cnt; e++) { const xx = left + 3 + (e % per) * 5; if (xx > x0 + 1) marks.rect(xx, y - 3.3 + 5 * Math.floor(e / per), 1.6, 1.6); }
        if (ours || native) { c.globalAlpha = fade * (ours ? Math.max(a, ask) : a * p.land); c.fillStyle = MINT; c.fillRect(right - 9, y - 3, 6, 6); }
      }
      c.globalAlpha = a; c.fillStyle = ink(0.62); c.fill(marks);
      const formingC = (t - (kLast * every + off)) * pxPerS - gap;
      if (formingC > 2) {
        c.globalAlpha = 0.55 * a; c.strokeStyle = ink(0.45); c.setLineDash([1.5, 2.5]);
        c.strokeRect(now - formingC + 0.5, y - laneH / 2 + 0.5, formingC - 1, laneH - 1); c.setLineDash([]);
      }
      // the signature waiting at NOW for the chain's next block, and its label once the transactions land natively
      const last = cycle - (ph < T_SEND + 0.5 ? 1 : 0);
      if (ask > 0.02 && wrap(last) === l && landAt(last) <= t && landAt(last) > kLast * every + off) { c.globalAlpha = ask; dot(now + 8, y, 3.2); }
      if (!narrow && p.land > 0.02 && wrap(last) === l) {
        c.globalAlpha = p.land * smooth((t - landAt(last)) / 0.35);
        font(c, 10); c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = MINT_TEXT; c.fillText("NATIVE TX · NO BRIDGE", now + 20, y);
      }
      c.globalAlpha = 1;
    });

    /* the other networks (wide): thin blocks at their own paces, some lit once the signatures land */
    if (!narrow) for (let i = 0; i < 6; i++) {
      const y = otherY(i), every = 0.9 + 1.8 * hash(i, 77), off = hash(i, 78) * every, hh = Math.max(4, 0.22 * unit);
      for (let k = Math.floor((t - span - off) / every) - 1; k <= Math.floor((t - off) / every); k++) {
        const end = k * every + off, right = now - (t - end) * pxPerS - gap, left = now - (t - end + every) * pxPerS;
        if (right < x0) continue;
        const l0 = Math.max(left, x0);
        c.globalAlpha = clamp01((left - x0) / 36 + 0.3) * aOther * 0.55; c.strokeStyle = ink(0.7);
        c.strokeRect(l0 + 0.5, y - hh / 2 + 0.5, right - l0 - 1, hh - 1);
        if (p.land > 0.02 && hash(i + 90, k) < 0.3) { c.globalAlpha = clamp01((left - x0) / 36 + 0.3) * p.land; c.fillStyle = MINT; c.fillRect(right - 6, y - 1.5, 3, 3); }
      }
    }
    c.globalAlpha = 1;

    /* the bridge (lock and mint): a padlock on Ethereum, a dashed arc through BRIDGE, a wrapped copy on Solana; crossed out in the last step */
    const bVis = clamp01(p.bridge), bA = Math.max(p.bridge, 0.25 * p.cross);
    if (bA > 0.01) {
      const bt = p.bridge > 0.02 ? (((t - clock.bridge) % CYCLE) + CYCLE) % CYCLE : 3.84;
      const yA = rowY(firstChain + 1), yB = rowY(firstChain + 2), sz = Math.max(22, laneH + 10);
      const xa = x0 + (now - x0) * (narrow ? 0.14 : 0.26), xb = x0 + (now - x0) * (narrow ? 0.86 : 0.7);
      const mx = (xa + xb) / 2, my = (yA + yB) / 2;
      const out = p.bridge > 0.02 ? 1 - smooth((bt - 4.4) / 0.4) : 1;
      const lockIn = smooth(bt / 0.5), shut = smooth((bt - 0.5) / 0.5), travel = smooth((bt - 1) / 1.4), minted = smooth((bt - 2.4) / 0.5);
      // the padlock
      if (bVis > 0.02) { c.globalAlpha = bA * lockIn * bVis; c.fillStyle = GROUND; c.fillRect(xa - sz / 2 - 5, yA - sz / 2 - (narrow ? 12 : 22), sz + 10, sz + (narrow ? 17 : 27)); }
      c.globalAlpha = bA * lockIn;
      c.fillStyle = ink(0.92); c.fillRect(xa - sz / 2, yA - sz / 2, sz, sz);
      c.fillStyle = GROUND; circle(c, xa, yA - 2, 3); c.fill(); c.fillRect(xa - 1.2, yA - 1, 2.4, 6);
      c.strokeStyle = ink(0.92); c.lineWidth = 2;
      c.beginPath(); c.arc(xa, yA - sz / 2 - 1 - 6 * (1 - shut), 6, Math.PI, 0); c.stroke(); c.lineWidth = 1;
      if (!narrow) { font(c, 10); c.textAlign = "center"; c.textBaseline = "bottom"; c.fillStyle = ink(0.9 * shut * bVis); c.fillText("LOCK", xa, yA - sz / 2 - 20); }
      // the token travelling over the bridge
      c.globalAlpha = bA * out;
      const bez = (u: number): [number, number] => {
        const v = 1 - u, ax0 = xa + sz / 2 + 4, ax1 = xb - sz / 2 - 4;
        return [v * v * v * ax0 + 3 * v * v * u * mx + 3 * v * u * u * mx + u * u * u * ax1, v * v * v * yA + 3 * v * v * u * yA + 3 * v * u * u * yB + u * u * u * yB];
      };
      if (travel > 0) {
        c.strokeStyle = ink(0.95); c.lineWidth = 1.3; c.setLineDash([4, 3]); c.beginPath();
        const n = Math.round(40 * travel);
        for (let i = 0; i <= n; i++) { const [x, y] = bez(i / 40); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke(); c.setLineDash([]);
        if (travel < 1) { const [x, y] = bez(travel); c.fillStyle = GROUND; c.strokeStyle = ink(0.95); circle(c, x, y, 4); c.fill(); c.stroke(); }
      }
      // the BRIDGE pill
      font(c, 10);
      const bw = c.measureText("BRIDGE").width + 20, bh = narrow ? 9 : 11;
      c.globalAlpha = bA * smooth((bt - 0.9) / 0.3) * out;
      c.fillStyle = GROUND; c.strokeStyle = ink(0.85); c.beginPath(); c.roundRect(mx - bw / 2, my - bh, bw, 2 * bh, bh); c.fill(); c.stroke();
      c.fillStyle = ink(0.95); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("BRIDGE", mx, my + 0.5);
      // the wrapped copy
      if (bVis > 0.02) { c.globalAlpha = bA * minted * out * bVis; c.fillStyle = GROUND; c.fillRect(xb - sz / 2 - 5, yB - sz / 2 - 5, sz + 10, sz + 26); }
      c.globalAlpha = bA * minted * out;
      c.strokeStyle = ink(0.95); c.setLineDash([3, 2.5]);
      c.strokeRect(xb - sz / 2 + 0.5, yB - sz / 2 + 0.5, sz - 1, sz - 1); c.strokeRect(xb - sz / 2 + 4.5, yB - sz / 2 + 4.5, sz - 9, sz - 9); c.setLineDash([]);
      c.fillStyle = ink(0.9 * bVis); c.textAlign = "center"; c.textBaseline = "top"; c.fillText(narrow ? "COPY" : "COPY · WRAPPED", xb, yB + sz / 2 + 6);
      // crossed out
      if (p.cross > 0.02) {
        c.globalAlpha = 0.45; c.strokeStyle = ink(0.95); c.lineWidth = 1.5;
        const a1 = smooth(p.cross / 0.5), a2 = smooth((p.cross - 0.5) / 0.5), xl = mx - bw / 2 - 8, xr = mx + bw / 2 + 8;
        line(c, xl, my + 13, lerp(xl, xr, a1), lerp(my + 13, my - 13, a1));
        if (a2 > 0) line(c, xl, my - 13, lerp(xl, xr, a2), lerp(my - 13, my + 13, a2));
        c.lineWidth = 1;
      }
      c.globalAlpha = 1;
    }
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
