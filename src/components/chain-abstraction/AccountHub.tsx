// Chain Abstraction, Unlocks (C5 · C6, Dec 3 review: «a different, stronger animation», style reference /near-foundation «How the Foundation
// operates»): the plate that stays beside the three capabilities is one isometric scene in the Foundation's hand (../foundation/b/iso.ts: white tops,
// light grey sides, ink hairlines, one mint face; the geometry and the paint loop after ../foundation/e/Operate.tsx). One account stands in the middle
// (the mint-topped block); eight chains stand round it (blocks, each marked with its own flat sign); dotted cartesian traces join them. It morphs
// through the three steps as they are read (./motion.ts):
//   0 one account, every chain: value runs out along every trace to its chain (mint) and back to the account (white), all the time;
//   1 swap anything for anything: one chain's asset comes in to the account (white), the account settles it (a ring on its top) and the other asset
//     leaves for another chain (mint); two swaps run a quarter turn apart, so one is always in flight (fix pass: the state never reads empty);
//   2 move assets where they need to be: the chains close their own ring and assets run chain to chain along it, the traces quiet down.
// Every chain holds a short stack of assets on its top and wears its sign on its front face (fix pass: presence at rest, signs large enough to read).
// The geometry is one function of a stage s (0, 1, 2) and a clock t, so the markup (a still) and the motion (every frame) draw the same thing.
import { useId, type ReactNode } from "react";
import { P, f, line, box, coin, floorDots, onTop, onLeft, smooth, INK, TOP, SIDE_L, SIDE_R, GREEN, C, type V } from "../foundation/b/iso";

/* ───────────────────────── the world (units; one unit = U screen units) ───────────────────────── */
const U = 26, NN = 14;
const X = (x: number, y: number, z = 0): V => { const p = P(x, y, z); return [p[0] * U, p[1] * U]; };
const tr = (v: V) => `translate(${f(v[0])} ${f(v[1])})`;
type W = [number, number];

// the chains: eight blocks on a ring round the account, each a little different in height
const NODES: { c: W; h: number }[] = [
  { c: [7, 1], h: 1.1 }, { c: [11.2, 2.8], h: 0.8 }, { c: [13, 7], h: 1.25 }, { c: [11.2, 11.2], h: 0.95 },
  { c: [7, 13], h: 1.35 }, { c: [2.8, 11.2], h: 0.85 }, { c: [1, 7], h: 1.15 }, { c: [2.8, 2.8], h: 0.9 },
];
const NH = 0.6;
// the account: a plinth and a block with the mint top
const TB = [5.5, 5.5, 0, 3, 3, 0.45] as const, TT = [5.95, 5.95, 0.45, 2.1, 2.1, 0.9] as const, TZ = 1.35;
// the traces: cartesian, out of the plinth's sides to each chain (rotationally the same, so none cross)
const TRACES: W[][] = [
  [[7, 5.5], [7, 1.6]], [[8.5, 6.2], [11.2, 6.2], [11.2, 3.4]], [[8.5, 7], [12.4, 7]], [[7.8, 8.5], [7.8, 11.2], [10.6, 11.2]],
  [[7, 8.5], [7, 12.4]], [[5.5, 7.8], [2.8, 7.8], [2.8, 10.6]], [[5.5, 7], [1.6, 7]], [[6.2, 5.5], [6.2, 2.8], [3.4, 2.8]],
];
// the ring the chains close between themselves (step 3), routed the same cartesian way: RING[l] runs from chain l to chain l + 1
const RING: W[][] = [
  [[7.6, 1], [11.2, 1], [11.2, 2.2]], [[11.8, 2.8], [13, 2.8], [13, 6.4]], [[13, 7.6], [13, 11.2], [11.8, 11.2]], [[11.2, 11.8], [11.2, 13], [7.6, 13]],
  [[6.4, 13], [2.8, 13], [2.8, 11.8]], [[2.2, 11.2], [1, 11.2], [1, 7.6]], [[1, 6.4], [1, 2.8], [2.2, 2.8]], [[2.8, 2.2], [2.8, 1], [6.4, 1]],
];
// each chain's sign, flat on its top (a along x, b along y; the top is 2·NH·U = 31.2 units square)
const SIGNS = [
  "M21.6,15.6a6,6 0 1,1 -12,0a6,6 0 1,1 12,0z",          // a circle
  "M10.6,10.6h10v10h-10z",                              // a square
  "M15.6,9.4l6.4,11.2h-12.8z",                          // a triangle
  "M15.6,8.8l6.8,6.8l-6.8,6.8l-6.8,-6.8z",              // a diamond
];
export const HUB_VB = { x: -215, y: 12, w: 430, h: 298 };

/** a point a fraction u along a floor polyline */
function along(ps: W[], u: number): W {
  const L = ps.slice(1).map((p, i) => Math.hypot(p[0] - ps[i][0], p[1] - ps[i][1])), tot = L.reduce((a, b) => a + b, 0);
  let d = u * tot;
  for (let i = 0; i < L.length; i++) {
    if (d <= L[i] || i === L.length - 1) { const k = L[i] ? Math.min(1, d / L[i]) : 0; return [ps[i][0] + (ps[i + 1][0] - ps[i][0]) * k, ps[i][1] + (ps[i + 1][1] - ps[i][1]) * k]; }
    d -= L[i];
  }
  return ps[ps.length - 1];
}
const floorPath = (ps: W[]) => line(ps.map(([x, y]) => P(x, y)), U);
const frac = (v: number) => v - Math.floor(v);
const env = (u: number) => Math.min(1, u * 7, (1 - u) * 7);
const ss = (u: number) => u * u * (3 - 2 * u);
/** a ring opening on a top just after an arrival at phase `d` (0 = the moment), over `len` of the cycle */
const ring = (d: number, len: number) => (d >= 0 && d < len ? { k: 0.45 + 0.85 * (d / len), o: 1 - d / len } : { k: 1, o: 0 });

/* ───────────────────────── the scene as a function of the stage and the clock ───────────────────────── */
export type HubGeo = ReturnType<typeof hubGeo>;
export function hubGeo(s: number, t: number) {
  const w0 = 1 - smooth(0.25, 0.85, s), w2 = smooth(1.15, 1.75, s), w1 = Math.max(0, 1 - w0 - w2);
  const still = t === 0;   // a still frame (t = 0: the markup, reduced motion) parks every moving coin part way
  const pulses = NODES.map(() => ({ k: 1, o: 0 }));
  const lift = (i: number, p: { k: number; o: number }, w: number) => { if (p.o * w > pulses[i].o) pulses[i] = { k: p.k, o: p.o * w }; };

  // 0 · out to every chain (mint) and back (white): a ping-pong along each trace, slow at both ends
  const flows = TRACES.map((tp, i) => {
    const ph = still ? 0.18 + frac(i * 0.37) * 0.28 : frac(t * 0.16 + i * 0.125), out = ph < 0.5;
    const u = ss(out ? ph * 2 : 2 - ph * 2);
    if (!still) lift(i, ring(ph - 0.5, 0.16), w0);
    return { p: X(...along(tp, u)), out: out ? w0 : 0, back: out ? 0 : w0 };
  });

  // 1 · swaps: chain a's asset in to the account, the account settles (a ring on its top), the other asset out to chain b; two lanes a quarter
  //     turn apart, so an asset is always in flight (a still parks one of each)
  const CYC = 3.4, hot = new Set<number>();
  let hub = { k: 1, o: 0 };
  const swaps = [0, 0.25].map((off, j) => {   // a quarter turn apart: their in/out hand-overs never coincide
    const tt = (still ? 0.74 : t / CYC) + off, n = Math.floor(tt), ph = tt - n, kk = 2 * n + j;
    const a = (kk * 3) % 8, b = (a + 3 + (kk % 2) * 2) % 8;
    hot.add(a); hot.add(b);
    const uIn = 1 - smooth(0.02, 0.44, ph), uOut = smooth(0.56, 0.98, ph);
    const r = ring(ph - 0.45, 0.32);
    if (r.o > hub.o) hub = r;
    if (!still) lift(b, ring(ph - 0.98, 0.22), w1);
    return {
      in: { p: X(...along(TRACES[a], uIn)), o: w1 * (ph < 0.5 ? Math.max(0, Math.min(1, ph * 14, (0.5 - ph) * 14)) : 0) },
      out: { p: X(...along(TRACES[b], uOut)), o: w1 * (ph > 0.5 ? Math.max(0, Math.min(1, (ph - 0.5) * 14, (1 - ph) * 14)) : 0) },
    };
  });
  const traces = TRACES.map((_, i) => 1 - 0.72 * w2 - 0.5 * w1 * (hot.has(i) ? 0 : 1));

  // 2 · chain to chain along the ring, every other one the other way
  const peers = RING.map((rp, l) => {
    let ph2 = still ? 0.3 + frac(l * 0.37) * 0.4 : frac(t * 0.19 + l * 0.31);
    if (!still) lift(l % 2 ? l : (l + 1) % 8, ring(ph2, 0.18), w2);
    if (l % 2) ph2 = 1 - ph2;
    return { p: X(...along(rp, ph2)), o: w2 * env(ph2) };
  });

  return { flows, swaps, hub: { k: hub.k, o: hub.o * w1 }, traces, pulses, peers, ring: 1 - w2 };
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
const Pulse = ({ at, r, cls, i, p }: { at: V; r: number; cls: string; i?: number; p: { k: number; o: number } }) => (
  <g transform={tr(at)}>
    <ellipse className={cls} data-i={i} rx={f(r * Math.SQRT2 * C * U)} ry={f(r * Math.SQRT2 * 0.5 * U)} transform={`scale(${f(p.k)})`} opacity={f(p.o)} />
  </g>
);

const fc = coin(0, 0, 0, 0.26, 0.1, U), sc = coin(0, 0, 0, 0.3, 0.12, U);
/** a coin lying on the floor at p (screen units) */
const Coin = ({ face, cls, p, o, big }: { face: string; cls: string; p: V; o: number; big?: boolean }) => {
  const c = big ? sc : fc;
  return (
    <g className={cls} transform={tr(p)} opacity={f(o)}>
      <path d={c.side} fill={SIDE_R} stroke={INK} /><ellipse cx={f(c.cx)} cy={f(c.cy)} rx={f(c.rx)} ry={f(c.ry)} fill={face} stroke={INK} />
    </g>
  );
};
/** the assets a chain holds: a short stack on its top (2 to 4 coins) */
const CH = 0.1, CR = 0.34;
function Stack({ x, y, z, n }: { x: number; y: number; z: number; n: number }) {
  return (
    <g className="ca-hub-stack">
      {Array.from({ length: n }, (_, j) => { const c = coin(x, y, z + j * CH, CR, CH, U); return (
        <g key={j}><path d={c.side} fill={SIDE_R} stroke={INK} /><ellipse cx={f(c.cx)} cy={f(c.cy)} rx={f(c.rx)} ry={f(c.ry)} fill={TOP} stroke={INK} /></g>
      ); })}
    </g>
  );
}
const DOT = [P(-0.2, -0.2), P(0.2, -0.2), P(0.2, 0.2), P(-0.2, 0.2)].map(([a, b]) => `${f(a * U)},${f(b * U)}`).join(" ");

export function HubArt({ stage = 0, className = "" }: { stage?: number; className?: string }) {
  const g = hubGeo(stage, 0), uid = useId().replace(/[^\w]/g, ""), vb = HUB_VB;
  const items: { key: number; node: ReactNode }[] = [
    ...NODES.map((nd, i) => ({ key: nd.c[0] + nd.c[1], node: (
      <g key={`n${i}`}>
        <Box b={[nd.c[0] - NH, nd.c[1] - NH, 0, 2 * NH, 2 * NH, nd.h]} />
        {/* the chain's sign on its front face (the glyphs are drawn in a 31.2 square; centred on the face, a size up) */}
        <path className="ca-hub-sign" d={SIGNS[i % 4]} transform={`${onLeft(X(nd.c[0] - NH, nd.c[1] + NH, nd.h))} translate(15.6 ${f(nd.h * U / 2)}) scale(1.15) translate(-15.6 -15.6)`} />
        <Stack x={nd.c[0]} y={nd.c[1]} z={nd.h} n={2 + ((i * 5) % 3)} />
        <Pulse at={X(nd.c[0], nd.c[1], nd.h)} r={0.52} cls="ca-hub-pulse" i={i} p={g.pulses[i]} />
      </g>) })),
    { key: 14, node: (
      <g key="hub">
        <Box b={TB} /><Box b={TT} top={GREEN} />
        <g transform={onTop(X(TT[0], TT[1], TZ))}><circle className="ca-hub-mark" cx={27.3} cy={27.3} r={9} /><circle className="ca-hub-mark" cx={27.3} cy={27.3} r={2.2} /></g>
        <Pulse at={X(7, 7, TZ)} r={1.05} cls="ca-hub-pulse ca-hub-pulse--hub" p={g.hub} />
      </g>) },
  ].sort((a, b) => a.key - b.key);
  return (
    <svg className={`ca-hub ${className}`} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${uid}g`} cx="50%" cy="50%" r="52%"><stop offset="0.45" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x={vb.x} y={vb.y} width={vb.w} height={vb.h}><rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={`url(#${uid}g)`} /></mask>
      </defs>
      <path className="ca-hub-floor" d={floorDots(0, 0, NN, NN, U, 1)} mask={`url(#${uid}m)`} />
      <g className="ca-hub-ring">{RING.map((rp, l) => <path key={l} d={floorPath(rp)} pathLength={1} strokeDasharray="1 1" strokeDashoffset={f(g.ring)} />)}</g>
      <g className="ca-hub-traces">{TRACES.map((tp, i) => <path key={i} d={floorPath(tp)} opacity={f(g.traces[i])} />)}</g>
      <g>
        {g.flows.map((fw, i) => <Coin key={`o${i}`} cls="ca-hub-out" face={GREEN} p={fw.p} o={fw.out} />)}
        {g.flows.map((fw, i) => <Coin key={`b${i}`} cls="ca-hub-back" face={TOP} p={fw.p} o={fw.back} />)}
        {g.swaps.map((sw, j) => <Coin key={`i${j}`} big cls="ca-hub-in" face={TOP} p={sw.in.p} o={sw.in.o} />)}
        {g.swaps.map((sw, j) => <Coin key={`s${j}`} big cls="ca-hub-swap" face={GREEN} p={sw.out.p} o={sw.out.o} />)}
        {g.peers.map((pp, l) => <polygon key={l} className="ca-hub-peer" points={DOT} transform={tr(pp.p)} opacity={f(pp.o)} />)}
      </g>
      {items.map((it) => it.node)}
    </svg>
  );
}

/** the elements the motion repaints */
export function collectHub(svg: SVGSVGElement) {
  const q = <T extends Element>(s: string) => Array.from(svg.querySelectorAll<T>(s));
  return {
    ring: q<SVGPathElement>(".ca-hub-ring path"), traces: q<SVGPathElement>(".ca-hub-traces path"),
    out: q<SVGGElement>(".ca-hub-out"), back: q<SVGGElement>(".ca-hub-back"),
    sin: q<SVGGElement>(".ca-hub-in"), sout: q<SVGGElement>(".ca-hub-swap"),
    peers: q<SVGPolygonElement>(".ca-hub-peer"),
    pulses: q<SVGEllipseElement>(".ca-hub-pulse:not(.ca-hub-pulse--hub)").sort((a, b) => +a.dataset.i! - +b.dataset.i!),
    hub: svg.querySelector<SVGEllipseElement>(".ca-hub-pulse--hub")!,
  };
}
/** paint a frame of hubGeo() */
export function paintHub(el: ReturnType<typeof collectHub>, g: HubGeo) {
  const mv = (n: Element, p: V, o: number) => { n.setAttribute("transform", tr(p)); n.setAttribute("opacity", f(o)); };
  el.ring.forEach((p) => p.setAttribute("stroke-dashoffset", f(g.ring)));
  el.traces.forEach((p, i) => p.setAttribute("opacity", f(g.traces[i])));
  g.flows.forEach((fw, i) => { mv(el.out[i], fw.p, fw.out); mv(el.back[i], fw.p, fw.back); });
  g.swaps.forEach((sw, j) => { mv(el.sin[j], sw.in.p, sw.in.o); mv(el.sout[j], sw.out.p, sw.out.o); });
  g.peers.forEach((pp, l) => mv(el.peers[l], pp.p, pp.o));
  const pulse = (n: Element, p: { k: number; o: number }) => { n.setAttribute("transform", `scale(${f(p.k)})`); n.setAttribute("opacity", f(p.o)); };
  el.pulses.forEach((n, i) => pulse(n, g.pulses[i]));
  pulse(el.hub, g.hub);
}
