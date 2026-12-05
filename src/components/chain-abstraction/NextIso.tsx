// Chain Abstraction, «Built for what transacts next» (C16, Dec 3 review: «good concept, make it a bit more impressive in design»): the same story as
// before (one account from today to tomorrow; a person operates it, then an agent, far more often), now drawn in the site's isometric hand
// (../foundation/b/iso.ts, as ./AccountHub.tsx). Time runs along the floor from the front left (today) to the back right (tomorrow):
//   - the account is one raised rail the whole way; a mint line on its top carries it forward, the mint coin at its head is where it is now;
//   - behind the rail, the one who operates it: a person (today), an agent (tomorrow); a dotted brace runs from the one in charge to the head;
//   - in front, four networks as dotted lanes on the floor; each transaction drops from the rail and runs out to its lane, where it lands as a small
//     block with a ring opening on it: a few while the person operates it, many once the agent does. The rail is never rebuilt.
// Round 47 (the call, Lawrence 24:45: «anchor the line to the middle of the circle … an extra layer of motion or detail»): every connector meets the
// centre of its node, never an edge: the brace runs from the middle of the operator's top to the middle of the mint coin (a small ink knot marks it),
// and each transaction leaves from that same middle (across the rail's top, down its side, out to the middle of its lane). The added layer tells the
// hand-over: before each transaction a small mint spark runs down the brace from the one in charge to the coin (who signs it): single sparks from
// the person, a steady stream from the agent once the coin crosses the today | tomorrow line.
// One loop every 12.6 s (the head runs 10 s, holds, the blocks clear). The geometry is a function of the clock (t = 0: the still, every block landed).
import { useId } from "react";
import { P, f, line, pts, box, coin, floorDots, onTop, smooth, INK, TOP, SIDE_L, SIDE_R, GREEN, C, type V } from "../foundation/b/iso";
import { hash } from "../protocol/b/stage";

const U = 22;
const X = (x: number, y: number, z = 0): V => { const p = P(x, y, z); return [p[0] * U, p[1] * U]; };
const pt = (v: V) => `${f(v[0])},${f(v[1])}`;
const tr = (v: V) => `translate(${f(v[0])} ${f(v[1])})`;
const seg = (ps: [number, number, number][]) => line(ps.map(([x, y, z]) => P(x, y, z)), U);

/** time (0 today … 1 tomorrow) to the floor's y */
const Y0 = 15, Y1 = 1;
const yOf = (u: number) => Y0 - (Y0 - Y1) * u;
// the rail (the account), raised on three posts
const RX0 = 0, RX1 = 0.7, RZ = 1.0, RH = 0.34, RTOP = RZ + RH, RMID = (RX0 + RX1) / 2;
const POSTS = [2.2, 8, 13.8];
// the operators behind it, and the lanes in front
const OPS = [{ u: 0.24, label: "A PERSON" }, { u: 0.76, label: "AN AGENT" }];
const OX = -5.2, OS = 1.4, OH = 0.9;
const LANES = [2.4, 3.4, 4.4, 5.4], LW = 0.5;
const TB = 0.6, TH = 0.22;   // a landed block

// the transactions: a few in the person's half, twice as many in the agent's. Every landed block keeps its own room (r47 fix pass, review: «the
// agent's stream piles up near tomorrow»): on its lane at least SAME apart, on a neighbouring lane at least ADJ apart along the lanes, so the blocks
// never touch or hide one another; a transaction with no room on its lane takes the next lane that has it, or is left out
const EVENTS: { u: number; j: number }[] = [];
{
  const SAME = 1.4, ADJ = 1.1;
  const room = (u: number, j: number) => EVENTS.every((e) => { const dj = Math.abs(e.j - j), dy = Math.abs(yOf(e.u) - yOf(u)); return !(dj === 0 && dy < SAME) && !(dj === 1 && dy < ADJ); });
  const add = (u: number, j0: number) => { for (let k = 0; k < 4; k++) { const j = (j0 + k) % 4; if (room(u, j)) { EVENTS.push({ u, j }); return; } } };
  for (let e = 0; e < 5; e++) add(0.05 + (e + 0.2 + 0.6 * hash(e, 5)) * (0.4 / 5), Math.floor(4 * hash(e, 6)));
  for (let e = 0; e < 32; e++) add(0.53 + (e + 0.15 + 0.7 * hash(e, 8)) * (0.43 / 32), Math.floor(4 * hash(e, 9)));
}
const HEAD = 10, CYC = 12.6, TRAVEL = 0.75, SIGN = 0.5;   // TRAVEL: node to lane, s; SIGN: the spark's run down the brace, s, just before the drop
const hc = coin(0, 0, 0, 0.3, 0.14, U);
// a transaction in flight: the block it lands as, smaller (r47 fix pass: one shape from the node to its lane), centred on its point
const TS = 0.34, TZ = 0.14, mb = box(-TS / 2, -TS / 2, 0, TS, TS, TZ, U);
const mid = (v: V): V => [v[0], v[1] + hc.cy];   // the middle of the head coin's top, from its foot
const lerpV = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const NEXT_VB = { x: -345, y: -70, w: 450, h: 310 };   // tight to the drawing (fix pass: larger in its cell)

/* ───────────────────────── the scene as a function of the clock ───────────────────────── */
export type NextGeo = ReturnType<typeof nextGeo>;
export function nextGeo(t: number) {
  const still = t === 0, tau = still ? HEAD : t % CYC;
  const u = Math.min(1, tau / HEAD), live = still ? 1 : 1 - smooth(11.3, 12.2, tau);
  // the loop seam: the mint line and its head fade out with the blocks, and the head fades back in at today (never a one-frame jump);
  // the hand-over runs back to the person while everything clears, so the restart finds the person already in charge
  const inn = still ? 1 : smooth(0, 0.7, tau);
  const agent = smooth(0.46, 0.54, u) * live, yh = yOf(u);
  const head = X(RMID, yh, RTOP), hm = mid(head);
  const tops = OPS.map((o) => X(OX + OS / 2, yOf(o.u), OH));   // the middle of each operator's top
  const ops = OPS.map((o, i) => {
    const a = i ? agent : 1 - agent;
    return { o: 0.4 + 0.6 * a, lo: 0.55 + 0.45 * a, brace: `M${pt(tops[i])}L${pt(hm)}`, bo: a * live * inn };
  });
  const events = EVENTS.map((ev) => {
    const s = (u - ev.u) * HEAD, m = still ? 1 : Math.max(0, Math.min(1, s / TRAVEL)), y = yOf(ev.u), xl = LANES[ev.j];
    // the transaction's way, from the middle of the node: across the rail's top to its edge, down its side, then out along the floor to the middle of its lane
    const k = smooth(0, 1, m), across = RX1 - RMID, drop = RTOP, run = xl - RX1, L = across + drop + run, d = k * L;
    const p = d <= across ? X(RMID + d, y, RTOP) : d <= across + drop ? X(RX1, y, RTOP - (d - across)) : X(RX1 + (d - across - drop), y, 0);
    const shown = s > 0 || still;
    const r = still ? 1 : (s - TRAVEL) / 0.9;
    // who signs it: a spark down the brace of the one in charge at that moment, arriving at the node as the coin leaves it
    const w = (s + SIGN) / SIGN, who = ev.u < 0.5 ? 0 : 1, sk = smooth(0, 1, Math.max(0, Math.min(1, w)));
    const spark = !still && w > 0 && w < 1 ? { p: lerpV(tops[who], hm, sk), o: live * inn * Math.min(1, w * 5, (1 - w) * 6) } : { p: hm, o: 0 };
    return {
      spark,
      c: p, co: shown && m < 1 ? live : 0,
      way: shown && !still ? 0.6 * live * (1 - smooth(TRAVEL, TRAVEL + 1.2, s)) : 0,
      tile: shown ? live * smooth(0.82, 1, m) : 0,
      pulse: r >= 0 && r < 1 ? { k: 0.5 + 0.9 * r, o: live * (1 - r) } : { k: 1, o: 0 },
    };
  });
  return { head, hm, ho: live * inn, lo: live, line: `M${pt(X(RMID, Y0, RTOP))}L${pt(head)}`, ops, events };
}

/* ───────────────────────── the drawing ───────────────────────── */
function Box({ b, top }: { b: readonly number[]; top?: string }) {
  const q = box(b[0], b[1], b[2], b[3], b[4], b[5], U);
  return (
    <>
      <polygon points={q.r} fill={SIDE_R} stroke={INK} />
      <polygon points={q.l} fill={SIDE_L} stroke={INK} />
      <polygon points={q.t} fill={top || TOP} stroke={INK} />
    </>
  );
}
// the operators' signs, flat on their tops (a along x, b along y; the top is OS·U = 28.6 units square)
const GLYPHS = [
  "M18.3,11.4a4,4 0 1,1 -8,0a4,4 0 1,1 8,0z M7.6,22.6c0.9,-4.4 3.6,-6.2 6.7,-6.2s5.8,1.8 6.7,6.2",     // a person
  "M8.3,10.3h12v10h-12z M14.3,10.3v-3.2 M11.3,15.3h0.1 M17.3,15.3h0.1",                               // an agent
];

export function NextArt({ className = "" }: { className?: string }) {
  const g = nextGeo(0), uid = useId().replace(/[^\w]/g, ""), vb = NEXT_VB;
  const lab = (v: V, dy: number) => ({ x: f(v[0]), y: f(v[1] + dy) });
  const tile = (i: number) => { const ev = EVENTS[i]; return [LANES[ev.j] - TB / 2, yOf(ev.u) - TB / 2, 0, TB, TB, TH] as const; };
  // blocks in depth order (the back first)
  const order = EVENTS.map((ev, i) => ({ i, k: LANES[ev.j] + yOf(ev.u) })).sort((a, b) => a.k - b.k).map((o) => o.i);
  return (
    <svg className={`ca-nx ${className}`} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${uid}g`} cx="48%" cy="50%" r="56%"><stop offset="0.5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x={vb.x} y={vb.y} width={vb.w} height={vb.h}><rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${uid}g)`} /></mask>
      </defs>
      <path className="ca-nx-floor" d={floorDots(-7, 0, 7, 16, U, 1)} mask={`url(#${uid}m)`} />
      {/* today | tomorrow: a dotted line across the floor at the middle */}
      <path className="ca-nx-mid" d={seg([[-6.4, yOf(0.5), 0], [6.4, yOf(0.5), 0]])} />
      {/* the networks: four flat strips on the floor, a dotted line down each */}
      <g className="ca-nx-lanes">
        {LANES.map((x) => <polygon key={x} className="ca-nx-strip" points={pts([P(x - LW / 2, Y0 + 0.5), P(x + LW / 2, Y0 + 0.5), P(x + LW / 2, Y1 - 0.5), P(x - LW / 2, Y1 - 0.5)], U)} />)}
        {LANES.map((x) => <path key={`d${x}`} d={seg([[x, Y0 + 0.5, 0], [x, Y1 - 0.5, 0]])} />)}
      </g>
      {/* the operators (behind the rail) and their braces to the head */}
      {OPS.map((o, i) => (
        <g key={o.label} className="ca-nx-op" opacity={f(g.ops[i].o)}>
          <Box b={[OX, yOf(o.u) - OS / 2, 0, OS, OS, OH]} />
          <path className="ca-nx-glyph" d={GLYPHS[i]} transform={onTop(X(OX, yOf(o.u) - OS / 2, OH))} />
        </g>
      ))}
      {/* who operates it: the words stay readable when their block is dimmed (hidden on small phones, where TODAY and TOMORROW carry it) */}
      {OPS.map((o, i) => <text key={o.label} className="ca-nx-t ca-nx-t--op" textAnchor="middle" opacity={f(g.ops[i].lo)} {...lab(X(OX + OS / 2, yOf(o.u), OH), -30)}>{o.label}</text>)}
      {/* the rail: its posts, the rail, the mint line carried so far and the way ahead */}
      <g className="ca-nx-posts">{POSTS.map((y) => <path key={y} d={seg([[RMID, y, 0], [RMID, y, RZ]])} />)}</g>
      <Box b={[RX0, Y1, RZ, RX1 - RX0, Y0 - Y1, RH]} />
      <path className="ca-nx-ahead" d={seg([[RMID, Y0, RTOP], [RMID, Y1, RTOP]])} />
      <path className="ca-nx-line" d={g.line} opacity={f(g.lo)} />
      <g className="ca-nx-ways">
        {EVENTS.map((ev, i) => <path key={i} d={seg([[RMID, yOf(ev.u), RTOP], [RX1, yOf(ev.u), RTOP], [RX1, yOf(ev.u), 0], [LANES[ev.j], yOf(ev.u), 0]])} opacity={f(g.events[i].way)} />)}
      </g>
      <g className="ca-nx-head" transform={tr(g.head)} opacity={f(g.ho)}>
        <path d={hc.side} fill={SIDE_R} stroke={INK} /><ellipse cx={f(hc.cx)} cy={f(hc.cy)} rx={f(hc.rx)} ry={f(hc.ry)} fill={GREEN} stroke={INK} />
      </g>
      {/* who operates it: a brace from the middle of its top to the middle of the coin, knotted at both ends; the sparks are its signatures */}
      <g className="ca-nx-braces">{g.ops.map((o, i) => <path key={i} d={o.brace} opacity={f(o.bo)} />)}</g>
      <g className="ca-nx-knots">
        {g.ops.map((o, i) => <circle key={i} r="1.6" transform={tr(X(OX + OS / 2, yOf(OPS[i].u), OH))} opacity={f(o.bo)} />)}
        <circle className="ca-nx-knot" r="1.6" transform={tr(g.hm)} opacity={f(g.ho)} />
      </g>
      <g className="ca-nx-sparks">{g.events.map((e, i) => <circle key={i} r="2.2" transform={tr(e.spark.p)} opacity={f(e.spark.o)} />)}</g>
      {/* the transactions: a small block on its way, then the block it lands as */}
      <g>
        {EVENTS.map((_, i) => (
          <g key={i} className="ca-nx-coin" transform={tr(g.events[i].c)} opacity={f(g.events[i].co)}>
            <polygon points={mb.r} fill={SIDE_R} stroke={INK} /><polygon points={mb.l} fill={SIDE_L} stroke={INK} /><polygon points={mb.t} fill={TOP} stroke={INK} />
          </g>
        ))}
      </g>
      <g>
        {order.map((i) => {
          const ev = EVENTS[i], top = X(LANES[ev.j], yOf(ev.u), TH), q = g.events[i];
          return (
            <g key={i} className="ca-nx-tile" data-i={i} opacity={f(q.tile)}>
              <Box b={tile(i)} />
              <g transform={tr(top)}>
                <ellipse className="ca-nx-pulse" rx={f(0.42 * Math.SQRT2 * C * U)} ry={f(0.42 * Math.SQRT2 * 0.5 * U)} transform={`scale(${f(q.pulse.k)})`} opacity={f(q.pulse.o)} />
              </g>
            </g>
          );
        })}
      </g>
      {/* the words: only when (Dec 4 review: fewer labels; the rail and the lanes carry «one account» and «across networks» as a picture) */}
      <text className="ca-nx-t" {...lab(X(RX0, Y0 + 0.9, RTOP), 4)} textAnchor="end">TODAY</text>
      <text className="ca-nx-t" {...lab(X(RX0, Y1 - 0.9, RTOP), 4)} textAnchor="start">TOMORROW</text>
    </svg>
  );
}

/** the elements the motion repaints */
export function collectNext(svg: SVGSVGElement) {
  const q = <T extends Element>(s: string) => Array.from(svg.querySelectorAll<T>(s));
  const tiles = q<SVGGElement>(".ca-nx-tile").sort((a, b) => +a.dataset.i! - +b.dataset.i!);
  return {
    ops: q<SVGGElement>(".ca-nx-op"), labs: q<SVGTextElement>(".ca-nx-t--op"), braces: q<SVGPathElement>(".ca-nx-braces path"), line: svg.querySelector<SVGPathElement>(".ca-nx-line")!,
    knots: q<SVGCircleElement>(".ca-nx-knots circle"), sparks: q<SVGCircleElement>(".ca-nx-sparks circle"),
    head: svg.querySelector<SVGGElement>(".ca-nx-head")!, ways: q<SVGPathElement>(".ca-nx-ways path"), coins: q<SVGGElement>(".ca-nx-coin"),
    tiles, pulses: tiles.map((g) => g.querySelector<SVGEllipseElement>(".ca-nx-pulse")!),
  };
}
/** paint a frame of nextGeo() */
export function paintNext(el: ReturnType<typeof collectNext>, g: NextGeo) {
  el.ops.forEach((n, i) => n.setAttribute("opacity", f(g.ops[i].o)));
  el.labs.forEach((n, i) => n.setAttribute("opacity", f(g.ops[i].lo)));
  el.braces.forEach((n, i) => { n.setAttribute("d", g.ops[i].brace); n.setAttribute("opacity", f(g.ops[i].bo)); });
  el.line.setAttribute("d", g.line); el.line.setAttribute("opacity", f(g.lo));
  el.head.setAttribute("transform", tr(g.head)); el.head.setAttribute("opacity", f(g.ho));
  el.knots.forEach((n, i) => { if (i < g.ops.length) n.setAttribute("opacity", f(g.ops[i].bo)); else { n.setAttribute("transform", tr(g.hm)); n.setAttribute("opacity", f(g.ho)); } });
  g.events.forEach((e, i) => {
    el.ways[i].setAttribute("opacity", f(e.way));
    el.sparks[i].setAttribute("transform", tr(e.spark.p)); el.sparks[i].setAttribute("opacity", f(e.spark.o));
    el.coins[i].setAttribute("transform", tr(e.c)); el.coins[i].setAttribute("opacity", f(e.co));
    el.tiles[i].setAttribute("opacity", f(e.tile));
    el.pulses[i].setAttribute("transform", `scale(${f(e.pulse.k)})`); el.pulses[i].setAttribute("opacity", f(e.pulse.o));
  });
}
