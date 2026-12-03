"use client";
// Community X's hero drawing: Figma 1237:62419 ("Fv3alt_intercambio"), inlined from ./hero-art.ts (built by scripts/iso-community-hero.mjs).
// "The people building the open web": five communities (the cylinders) on their orbits, joined to the hub by four glass bridges; the spheres are
// their people and ideas, one of them green. Decorative (aria-hidden): the headline carries the meaning.
// The loop (12 s, seamless, self-running; no scroll or pointer; src/lib/motion/loop.ts):
//   - exchange: the spheres on each bridge roll over it to the hub, rest, and roll back to their platform, the four bridges out of step so one is
//     always moving; the pair on the east bridge (white, then green) travel together;
//   - while a bridge carries someone, its glass warms (a faint emerald on its top face) and a light runs along its green band beside the sphere;
//   - the people at rest on the platforms lift and settle, slowly (once a loop each) and out of step, their contact shadows tightening as they lift;
//   - the satellites float, their dotted rings crawl round them (three dots a loop, the two rings opposite ways);
//   - the outer orbit's four nodes glide a quarter turn (each ends on the next one's spot); the middle orbit's two nodes sway along it.
// Every phase ends where it starts, so t = 12 s is the drawing as drawn. Reduced motion: the drawing as drawn, still.
import { useRef } from "react";
import { useLoop, cyc, wave, bump, ramp, setT, setO, type Loop } from "@/lib/motion/loop";
import { ART, ORBIT, MID } from "./hero-art";

const T = 12;
/** the bridges, their riders (front of the queue last) and where each one's trip sits in the loop (ph, 0..1; up = rolling hubward at t = 0) */
const BRIDGES = [
  { k: "WC", riders: ["sph3"], up: true },
  { k: "NC", riders: ["sph4"], up: false },
  { k: "CE", riders: ["sph7", "sph9"], up: true },
  { k: "CS", riders: ["sph8"], up: false },
] as const;
/** a trip over one loop: roll hubward over [0, .3], rest, roll back over [.5, .8], rest. 0 = the platform end of the range, 1 = the hub end */
const trip = (p: number) => ramp(p, 0, 0.3) - ramp(p, 0.5, 0.8);
const moving = (p: number) => bump(p, 0, 0.3) + bump(p, 0.5, 0.8);
/** the phase on the hubward (or homeward) roll where trip() equals s */
function phaseAt(s: number, up: boolean) {
  let lo = up ? 0 : 0.5, hi = up ? 0.3 : 0.8;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if ((trip(m) < s) === up) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** the people at rest: [sphere, when its lift starts (0..1 of the loop; each lift takes .4 of it and ends before the loop does), lift in drawing
 *  units]; the shadow, if any, is shd-<sphere>. At t = 0 every one is down, as drawn */
const REST: [string, number, number][] = [["sph1", 0.05, 5], ["sph2", 0.3, 5], ["sph5", 0.5, 4], ["sph6", 0.15, 3.5], ["sph10", 0.4, 4.5], ["sph11", 0.2, 5], ["sph12", 0.55, 3.5]];
type Ell = { cx: number; cy: number; rx: number; ry: number };
/** the satellites: [sphere, float phase (0 or .5: level at t = 0, as drawn), ring direction] */
const SATS: [string, number, number][] = [["sph13", 0, 1], ["sph14", 0.5, -1]];

function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGraphicsElement>(`[data-n="${n}"]`);
  const centre = (el: Element) => (el.getAttribute("data-c") || "0 0 0").split(" ").map(Number);
  const touched: Element[] = [];
  const keep = <E extends Element | null>(el: E) => { if (el) touched.push(el); return el; };

  // bridges: sample each ride line once (arc length), find where each rider sits on it, and the range the pair can roll over
  const bridges = BRIDGES.map((b) => {
    const ride = q(`ride-${b.k}`) as SVGPathElement | null;
    if (!ride) return null;
    const L = ride.getTotalLength(), N = 160;
    const lut = Array.from({ length: N + 1 }, (_, i) => { const p = ride.getPointAtLength((i / N) * L); return [p.x, p.y]; });
    const at = (u: number) => { const f = Math.min(N, Math.max(0, u * N)), i = Math.min(N - 1, Math.floor(f)), k = f - i;
      return [lut[i][0] + (lut[i + 1][0] - lut[i][0]) * k, lut[i][1] + (lut[i + 1][1] - lut[i][1]) * k]; };
    const riders = b.riders.map((n) => {
      const el = keep(q(n)), [cx, cy, r] = el ? centre(el) : [0, 0, 0];
      // the rider rests on the glass: its nearest ride point, a radius below its centre
      let best = 0, bd = Infinity;
      lut.forEach(([x, y], i) => { const d = Math.hypot(x - cx, y - cy - r); if (d < bd) { bd = d; best = i; } });
      const u0 = best / N, [px, py] = at(u0);
      return { el, u0, dx: cx - px, dy: cy - py, cx, cy };
    });
    const lo = 0.1 - Math.min(...riders.map((r) => r.u0)), hi = 0.9 - Math.max(...riders.map((r) => r.u0));
    const ph = phaseAt(-lo / (hi - lo), b.up);
    return { riders, at, lo, hi, ph, glow: keep(q(`glow-${b.k}`)), glint: keep(q(`glint-${b.k}`)) };
  }).filter((b) => b !== null);

  const rest = REST.map(([n, ph, a]) => ({ el: keep(q(n)), shd: keep(q(`shd-${n}`)), ph, a }));
  const sats = SATS.map(([n, ph, dir]) => ({ el: keep(q(n)), ring: keep(q(`ring-${n}`)), ph, dir }));
  // orbit nodes: their angle on their ellipse (parametric), measured once
  const nodes = (sel: string, e: Ell) =>
    [...svg.querySelectorAll<SVGCircleElement>(`[data-n="${sel}"]`)].map((el) => {
      keep(el);
      const x = Number(el.getAttribute("cx")), y = Number(el.getAttribute("cy"));
      return { el, x, y, a: Math.atan2((y - e.cy) / e.ry, (x - e.cx) / e.rx), e };
    });
  const outer = nodes("node-o", ORBIT), mid = nodes("node-m", MID);
  const onEllipse = (n: { x: number; y: number; a: number; e: Ell }, da: number) =>
    `translate(${(n.e.cx + n.e.rx * Math.cos(n.a + da) - n.x).toFixed(2)}px, ${(n.e.cy + n.e.ry * Math.sin(n.a + da) - n.y).toFixed(2)}px)`;

  return {
    T,
    frame(t) {
      for (const b of bridges) {
        const p = cyc(t, T, b.ph), d = b.lo + (b.hi - b.lo) * trip(p), m = moving(p);
        let lead = 0;
        for (const r of b.riders) {
          const u = r.u0 + d, [x, y] = b.at(u);
          lead = u;
          setT(r.el, `translate(${(x + r.dx - r.cx).toFixed(2)}px, ${(y + r.dy - r.cy).toFixed(2)}px)`);
        }
        setO(b.glow, 0.2 * m);
        setO(b.glint, 0.95 * m);
        if (b.glint) (b.glint as SVGElement).style.strokeDashoffset = (4.5 - lead * 100).toFixed(2);
      }
      for (const r of rest) {
        const lift = bump(cyc(t, T), r.ph, r.ph + 0.4);   // 0..1..0, once a loop
        setT(r.el, `translate(0px, ${(-r.a * lift).toFixed(2)}px)`);
        setT(r.shd, `scale(${(1 - 0.14 * lift).toFixed(3)})`);
        setO(r.shd, 1 - 0.3 * lift);
      }
      for (const s of sats) {
        setT(s.el, `translate(0px, ${(-4 * wave(t, T, s.ph)).toFixed(2)}px)`);
        if (s.ring) (s.ring as SVGElement).style.strokeDashoffset = (-s.dir * 3 * t / T).toFixed(3);
      }
      const quarter = (Math.PI / 2) * (t / T);
      for (const n of outer) setT(n.el, onEllipse(n, quarter));
      for (const [i, n] of mid.entries()) setT(n.el, onEllipse(n, 0.12 * wave(t, T, i * 0.5)));
    },
    reset() {
      for (const el of touched) { const s = (el as SVGElement).style; s.removeProperty("transform"); s.removeProperty("opacity"); s.removeProperty("stroke-dashoffset"); }
    },
  };
}

export function HeroWeb() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, make);
  return (
    <svg ref={ref} className="cmx-web" viewBox={`${ART.x} ${ART.y} ${ART.w} ${ART.h}`} fill="none" aria-hidden="true" focusable="false"
      dangerouslySetInnerHTML={{ __html: ART.svg }} />
  );
}
