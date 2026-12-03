// Brand X, the drawing style as a specimen: one small isometric scene in the site's hand (a slab, two blocks, one of them green) with its parts named by
// leader lines: white tops, grey sides, ink hairlines, one green. Same geometry as the hero (Foundation C's iso). The labels are SVG text, flat on screen;
// the figure is decorative (the list beside it says the same in words).
import { P, f, box, corners, vbox, type V } from "../../foundation/c/iso";
import { Slab } from "./HeroIso";

type B6 = [number, number, number, number, number, number];
const BASE: B6 = [-80, -60, 160, 120, 0, 10];
const TALL: B6 = [-56, -40, 44, 44, 10, 64];
const CUBE: B6 = [18, 0, 34, 34, 10, 34];

type Lab = { at: V; to: V; t: string; end?: boolean };
const LABS: Lab[] = [
  { at: P(-34, -18, 74), to: [-150, -96], t: "White tops", end: true },
  { at: P(-34, 4, 40), to: [-150, 2], t: "Grey sides", end: true },
  { at: P(-12, -40, 52), to: [150, -78], t: "Ink hairlines" },   // on the tall block's edge, above the green leader: the two never cross
  { at: P(35, 17, 44), to: [150, 10], t: "One green" },
];

const VB = vbox([...[BASE, TALL, CUBE].flatMap((b) => corners(box(...b))), ...LABS.map((l) => l.to), [-240, 0], [240, 0]], 14);

export function StyleIso() {
  return (
    <svg className="bx-svg bx-style" viewBox={VB.s} aria-hidden="true" focusable="false" data-draw="">
      <g className="d-base"><Slab b={BASE} cls="bx-sl--base" /></g>
      <g className="d-piece"><Slab b={TALL} /></g>
      <g className="d-piece"><Slab b={CUBE} cls="bx-sl--green" /></g>
      <g className="bx-style__labs d-o">
        {LABS.map((l) => (
          <g key={l.t}>
            <path d={`M${f(l.at[0])},${f(l.at[1])}L${f(l.to[0])},${f(l.to[1])}`} />
            <circle cx={f(l.at[0])} cy={f(l.at[1])} r="2.5" />
            <text x={f(l.to[0] + (l.end ? -8 : 8))} y={f(l.to[1] + 4)} textAnchor={l.end ? "end" : "start"}>{l.t}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}
