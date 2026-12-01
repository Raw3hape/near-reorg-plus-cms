// [[TBD: graphic by Ali]] placeholder: Brand X's hero drawing, in the site's isometric hand (Foundation C's geometry: 2:1 iso, x right-down, y left-down,
// z up; white tops, light grey sides, 1 px ink hairlines, one green). The brand kit on a plinth: the real mark (public/brand/icon.svg) on an upright tile,
// a type block with "Aa" in the Kepler accent on its top, and the palette as a short stack (paper over a thin green thread over ink). motion.ts builds it
// once on load (floor, plinth, pieces rising, accents last) and, while it is on screen, slides the green thread a little out of the stack and back.
// Reduced motion: the finished frame. Decorative: the headline carries the meaning.
import { P, f, box, faces, wire, vbox, corners, C30, type V } from "../../foundation/c/iso";

type B6 = [number, number, number, number, number, number];

const PLINTH: B6 = [-112, -70, 224, 140, 0, 12];
const TILE: B6 = [-92, -44, 124, 16, 12, 124];          // the mark's tile, standing; its left face (y = −28) carries icon.svg
const TYPE: B6 = [-100, 18, 46, 46, 12, 28];             // the type block, "Aa" on its top
const STACK = { x: 40, y: -2, w: 52, d: 52 };            // the palette's footprint
/** the palette from the bottom up: ink, the green thread, paper (heights in world units) */
const LAYERS = [{ k: "ink", h: 22 }, { k: "green", h: 6 }, { k: "paper", h: 30 }] as const;
const FLOOR = { a: -150, b: 150 };

/** a world point on a face plane, laid flat: the matrix for a 2D drawing on the y = y1 face (a along +x, b down) */
const onLeft = (x: number, y: number, z: number) => { const o = P(x, y, z); return `matrix(${f(C30)},0.5,0,1,${f(o[0])},${f(o[1])})`; };
/** …on a top face (a along +x, b along +y) */
const onTop = (x: number, y: number, z: number) => { const o = P(x, y, z); return `matrix(${f(C30)},0.5,${f(-C30)},0.5,${f(o[0])},${f(o[1])})`; };

/** a lattice of floor dots, one path of round caps */
function dots(a: number, b: number, step: number) {
  let d = "";
  for (let x = a; x <= b + 1e-6; x += step) for (let y = a; y <= b + 1e-6; y += step) { const [u, v] = P(x, y, 0); d += `M${f(u)},${f(v)}h0`; }
  return d;
}

/** a box as its three faces and its edges */
export function Slab({ b, cls = "" }: { b: B6; cls?: string }) {
  const bx = box(...b), fc = faces(bx);
  return (
    <g className={`bx-sl ${cls}`}>
      <polygon className="bx-sl__l" points={fc.left} />
      <polygon className="bx-sl__r" points={fc.right} />
      <polygon className="bx-sl__t" points={fc.top} />
      <path className="bx-sl__e" d={wire(bx)} />
    </g>
  );
}

/** the green thread's slide out of the stack, on screen, for a world distance along x */
export const slide = (dx: number): V => [dx * C30, dx * 0.5];

const stackLayers = (() => {
  let z = 12;
  return LAYERS.map((l) => { const b: B6 = [STACK.x, STACK.y, STACK.w, STACK.d, z, l.h]; z += l.h; return { k: l.k, b }; });
})();

const VB = vbox([
  ...[PLINTH, TILE, TYPE, ...stackLayers.map((l) => l.b)].flatMap((b) => corners(box(...b))),
  P(FLOOR.a, FLOOR.b), P(FLOOR.b, FLOOR.a), P(FLOOR.b, FLOOR.b), P(STACK.x + STACK.w + 14, STACK.y, 40),
], 6);

export function HeroIso() {
  const [tx, , tw, , tz0, th] = TILE;
  const face = { x: tx, y: TILE[1] + TILE[3], z: tz0 + th };
  const top = { x: TYPE[0], y: TYPE[1], z: TYPE[4] + TYPE[5] };
  return (
    <div className="bx-hx-art" aria-hidden="true">
      <svg className="bx-svg bx-hx" viewBox={VB.s} focusable="false">
        <defs>
          <radialGradient id="bx-hx-fade" cx="50%" cy="62%" r="52%"><stop offset="0.35" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="bx-hx-mask" maskUnits="userSpaceOnUse" x={VB.x} y={VB.y} width={VB.w} height={VB.h}><rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill="url(#bx-hx-fade)" /></mask>
        </defs>
        <path className="bx-dots d-floor" d={dots(FLOOR.a, FLOOR.b, 16)} mask="url(#bx-hx-mask)" />
        <g className="d-base"><Slab b={PLINTH} cls="bx-sl--base" /></g>
        {/* the tile, the mark laid on its face */}
        <g className="d-piece">
          <Slab b={TILE} />
          <g transform={onLeft(face.x, face.y, face.z)} className="d-o">
            <image href="/brand/icon.svg" x={6} y={6} width={tw - 12} height={th - 12} preserveAspectRatio="xMidYMid meet" />
          </g>
        </g>
        {/* the type block, "Aa" on its top */}
        <g className="d-piece">
          <Slab b={TYPE} />
          <g transform={onTop(top.x, top.y, top.z)} className="d-o">
            <text className="bx-hx-aa" x={TYPE[2] / 2} y={TYPE[3] / 2 + 9} textAnchor="middle">Aa</text>
          </g>
        </g>
        {/* the palette: ink, the green thread, paper */}
        <g className="d-piece bx-hx-stack">
          {stackLayers.map((l) => (
            <g key={l.k} className={l.k === "green" ? "bx-hx-thread" : undefined}><Slab b={l.b} cls={`bx-sl--${l.k}`} /></g>
          ))}
        </g>
      </svg>
    </div>
  );
}
