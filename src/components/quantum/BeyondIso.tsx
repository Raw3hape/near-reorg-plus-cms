// Quantum Security, «Beyond accounts: wallets, cross-chain, and research» (round 46, Lawrence Dec 3: «can be circular but be isometric», style and
// motion after /near-foundation «How the Foundation operates»: ../foundation/e/Operate.tsx, drawn with the same hand, ../foundation/b/iso.ts).
// The account sits in the middle, a block on its plinth with its top in mint (protected, account-level); a thin ring round it, and on a dotted ring
// further out the three surfaces NEAR is extending quantum safety to: wallets, cross-chain (two linked chains) and ownership research (drawn as a
// dashed outline: still in research). A mint dot runs out along each spoke; the surface in focus lights its top in mint, and a soft ring runs out
// from the account now and then. Focus cycles slowly and follows the text (hover, keyboard): ./motion.ts. The markup draws a still frame (t = 0).
import { BEYOND } from "./content";
import { P, f, line, box, floorDots, onTop, INK, TOP, SIDE_L, SIDE_R, GREEN, C, S, type V } from "../foundation/b/iso";

/* ───────────────────────── the world (units; one unit = U screen units) ───────────────────────── */
const U = 26, O = [7, 7] as const;
const X = (x: number, y: number, z = 0): V => { const p = P(x, y, z); return [p[0] * U, p[1] * U]; };
const pt = (v: V) => `${f(v[0])},${f(v[1])}`;
const tr = (v: V) => `translate(${f(v[0])} ${f(v[1])})`;
const R_IN = 2.65, R_OUT = 5.5, NS = 1.4;   // the inner ring, the ring the surfaces stand on, a surface's side
/** a floor point on a ring round the account, at a screen angle φ (0 = right, 90° = front) */
const ring = (r: number, phi: number): [number, number] => { const a = phi - Math.PI / 4; return [O[0] + r * Math.cos(a), O[1] + r * Math.sin(a)]; };
/** a floor circle round the account as the ellipse it projects to */
const ell = (r: number) => ({ cx: X(...O)[0], cy: X(...O)[1], rx: Math.SQRT2 * C * r * U, ry: Math.SQRT2 * S * r * U });
const deg = (d: number) => (d * Math.PI) / 180;

// the three surfaces, in the order of the text: back left, back right, front; `up` hangs the label above the block, else below it
const NODES = [
  { phi: deg(203), h: 1.0, up: true },
  { phi: deg(337), h: 1.3, up: true },
  { phi: deg(90), h: 0.72, up: false, dashed: true },
].map((n, i) => ({ ...n, label: BEYOND.items[i].mark, c: ring(R_OUT, n.phi) }));
// the account: a plinth and a block whose top is the mint face
const PLINTH = [O[0] - 1.75, O[1] - 1.75, 0, 3.5, 3.5, 0.4] as const, BLOCK = [O[0] - 1.15, O[1] - 1.15, 0.4, 2.3, 2.3, 1.05] as const;
const TOPZ = BLOCK[2] + BLOCK[5];
const VB = { x: -238, y: 52, w: 476, h: 312 };

// the surfaces' marks, flat on their tops (a along x, b along y, in an NS·U square)
const GLYPHS = [
  "M8,11h20v14h-20z M8,15.5h20 M22.5,20.2m-1.6,0a1.6,1.6 0 1,0 3.2,0a1.6,1.6 0 1,0 -3.2,0",                                     // wallets: a wallet
  "M14,18m-5.5,0a5.5,5.5 0 1,0 11,0a5.5,5.5 0 1,0 -11,0 M22.4,18m-5.5,0a5.5,5.5 0 1,0 11,0a5.5,5.5 0 1,0 -11,0",                // cross-chain: two linked rings
  "M16,16m-5.5,0a5.5,5.5 0 1,0 11,0a5.5,5.5 0 1,0 -11,0 M20,20l7,7",                                                             // research: a lens
];
// the account's mark: the lattice behind ML-DSA, a 3 × 3 of dots on its mint top
const LATTICE = Array.from({ length: 9 }, (_, i) => `M${f(15 + (i % 3) * 14)},${f(15 + Math.floor(i / 3) * 14)}h0`).join("");

const frac = (v: number) => v - Math.floor(v);
const env = (u: number) => Math.min(1, u * 6, (1 - u) * 6);
const spoke = (i: number) => [ring(R_IN + 0.15, NODES[i].phi), ring(R_OUT - 0.95, NODES[i].phi)] as const;

/** the scene at clock t (seconds) with each surface's focus w (0..1) */
export function geo(t: number, w: readonly number[]) {
  const still = t === 0;
  const pulse = frac(t / 6.5), pr = R_IN + (R_OUT - R_IN) * pulse, pe = ell(pr);
  return {
    lit: w,
    spokes: w.map((k) => 0.32 + 0.5 * k),
    runs: NODES.map((_, i) => {
      const u = still ? 0.55 : frac(t * 0.16 + i * 0.33), [a, b] = spoke(i);
      return { p: X(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), o: still ? 0 : env(u) * (0.45 + 0.55 * w[i]) };
    }),
    pulse: { rx: pe.rx, ry: pe.ry, o: still ? 0 : 0.55 * Math.sin(Math.PI * pulse) * (1 - pulse) },
  };
}

/* ───────────────────────── the drawing ───────────────────────── */
function Box({ b, top, className }: { b: readonly number[]; top?: string; className?: string }) {
  const q = box(b[0], b[1], b[2], b[3], b[4], b[5], U);
  return (
    <g className={className}>
      <polygon points={q.r} fill={SIDE_R} stroke={INK} />
      <polygon points={q.l} fill={SIDE_L} stroke={INK} />
      <polygon points={q.t} fill={top || TOP} stroke={INK} />
    </g>
  );
}
function Chip({ x, y, label, i, on = 1 }: { x: number; y: number; label: string; i?: number; on?: number }) {
  const w = 30 + label.length * 7.3, h = 22;
  return (
    <g className="qs-by-chip" data-i={i}>
      <rect x={f(x - w / 2)} y={f(y - h / 2)} width={f(w)} height={h} fill={INK} />
      <circle className="qs-by-chip__off" cx={f(x - w / 2 + 12)} cy={f(y)} r={4} />
      <circle className="qs-by-chip__on" cx={f(x - w / 2 + 12)} cy={f(y)} r={4} fill={GREEN} opacity={f(on)} />
      <text x={f(x - w / 2 + 23)} y={f(y + 4)} fill="#F5F4F1">{label.toUpperCase()}</text>
    </g>
  );
}

export function BeyondArt() {
  const g = geo(0, [1, 0, 0]), o = X(...O), ein = ell(R_IN), eout = ell(R_OUT);   // the first surface in focus, as the list marks it
  const run = [P(-0.2, -0.2), P(0.2, -0.2), P(0.2, 0.2), P(-0.2, 0.2)].map(([a, b]) => `${f(a * U)},${f(b * U)}`).join(" ");
  const nodes = NODES.map((n, i) => {
    const b = [n.c[0] - NS / 2, n.c[1] - NS / 2, 0, NS, NS, n.h] as const, q = box(...b, U), tc = X(b[0], b[1], n.h);
    const top = X(n.c[0], n.c[1], n.h), chipY = n.up ? top[1] - 40 : X(n.c[0], n.c[1])[1] + 44;
    return {
      key: n.c[0] + n.c[1], i, chip: { x: top[0], y: chipY, lead: `M${pt(n.up ? top : X(n.c[0] + NS / 2, n.c[1] + NS / 2))}V${f(n.up ? chipY + 11 : chipY - 11)}` },
      node: (
        <g key={i} className={`qs-by-node${n.dashed ? " qs-by-node--dashed" : ""}`}>
          <Box b={b} />
          <polygon className="qs-by-lit" data-i={i} points={q.t} fill={GREEN} stroke={INK} opacity={f(g.lit[i])} />
          <path className="qs-by-glyph" d={GLYPHS[i]} transform={onTop(tc)} />
        </g>
      ),
    };
  });
  const account = { key: O[0] + O[1], node: (
    <g key="a" className="qs-by-account">
      <Box b={PLINTH} /><Box b={BLOCK} top={GREEN} />
      <path className="qs-by-lattice" d={LATTICE} transform={onTop(X(BLOCK[0], BLOCK[1], TOPZ))} />
    </g>) };
  const items = [...nodes, account].sort((a, b) => a.key - b.key);
  return (
    <svg className="qs-by-art" viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="qs-by-g" cx="50%" cy="55%" r="50%"><stop offset="0.45" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <mask id="qs-by-m" maskUnits="userSpaceOnUse" x={VB.x} y={VB.y} width={VB.w} height={VB.h}><rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill="url(#qs-by-g)" /></mask>
      </defs>
      <path className="qs-by-floor" d={floorDots(0, 0, 14, 14, U, 1)} mask="url(#qs-by-m)" />
      <ellipse className="qs-by-ring qs-by-ring--out" cx={f(eout.cx)} cy={f(eout.cy)} rx={f(eout.rx)} ry={f(eout.ry)} />
      <ellipse className="qs-by-ring" cx={f(ein.cx)} cy={f(ein.cy)} rx={f(ein.rx)} ry={f(ein.ry)} />
      <ellipse className="qs-by-pulse" cx={f(o[0])} cy={f(o[1])} rx={f(g.pulse.rx)} ry={f(g.pulse.ry)} opacity={f(g.pulse.o)} />
      <g className="qs-by-spokes">{NODES.map((_, i) => { const [a, b] = spoke(i); return <path key={i} data-i={i} d={line([P(...a), P(...b)], U)} strokeOpacity={f(g.spokes[i])} />; })}</g>
      <g className="qs-by-runs">{g.runs.map((r, i) => <polygon key={i} points={run} transform={tr(r.p)} opacity={f(r.o)} />)}</g>
      {items.map((it) => it.node)}
      <g className="qs-by-leads">{nodes.map((n) => <path key={n.i} d={n.chip.lead} />)}</g>
      <g className="qs-by-chips">
        <Chip x={o[0]} y={X(...O, TOPZ)[1] - 44} label="Account" />
        {nodes.map((n) => <Chip key={n.i} x={n.chip.x} y={n.chip.y} label={NODES[n.i].label} i={n.i} on={g.lit[n.i]} />)}
      </g>
    </svg>
  );
}

/** the elements the motion repaints */
export function collect(svg: SVGSVGElement) {
  const q = <T extends Element>(s: string) => Array.from(svg.querySelectorAll<T>(s));
  return {
    lit: q<SVGPolygonElement>(".qs-by-lit"), spokes: q<SVGPathElement>(".qs-by-spokes path"), runs: q<SVGPolygonElement>(".qs-by-runs polygon"),
    chips: q<SVGCircleElement>(".qs-by-chip[data-i] .qs-by-chip__on"), pulse: svg.querySelector<SVGEllipseElement>(".qs-by-pulse")!,
  };
}
/** paint a frame of geo() onto the drawing */
export function paint(el: ReturnType<typeof collect>, g: ReturnType<typeof geo>) {
  el.lit.forEach((n, i) => n.setAttribute("opacity", f(g.lit[i])));
  el.chips.forEach((n, i) => n.setAttribute("opacity", f(g.lit[i])));
  el.spokes.forEach((n, i) => n.setAttribute("stroke-opacity", f(g.spokes[i])));
  el.runs.forEach((n, i) => { n.setAttribute("transform", tr(g.runs[i].p)); n.setAttribute("opacity", f(g.runs[i].o)); });
  el.pulse.setAttribute("rx", f(g.pulse.rx)); el.pulse.setAttribute("ry", f(g.pulse.ry)); el.pulse.setAttribute("opacity", f(g.pulse.o));
}
