"use client";
// Foundation's hero drawing: the Figma art (TJ38G7245lEghviUBaCTFJ 1237:62724, "E2v3alt_orbita_terrazas"), inlined from ./orbit-art.ts
// (scripts/iso-clean.mjs, then scripts/iso-dots.mjs). A disc with a ring track; six terraces round it, each holding its people (the white spheres);
// the glass core in the middle with a sphere inside, the green globe above it on a dotted thread; four satellites in their dotted orbits off the corners,
// each on a dotted lead to the disc.
// The loop (12 s, ../../../lib/motion/loop.ts; it runs on its own, no scroll or pointer, and ends where it starts):
//   · the dotted orbits crawl: the satellites' rings and the core's rings turn (whole dots per loop, so they land on themselves), alternate ways;
//   · two green pulses run the ring track, half a lap apart, one lap per loop (hidden behind the terraces as they pass them);
//   · the globe turns (its meridians swing round) and floats; twice per loop a green drop runs down its thread into the core, and the sphere inside
//     lifts as it arrives and settles;
//   · each terrace's people lift and settle in turn; each satellite floats and sends a packet down its lead to the disc.
// Reduced motion: the art as drawn, still. Decorative (aria-hidden): the headline carries the meaning.
import { useRef } from "react";
import { useLoop, cyc, wave, bump, setT, setO, type Loop } from "@/lib/motion/loop";
import { ART } from "./orbit-art";

const T = 12;
const NS = "http://www.w3.org/2000/svg";
const GREEN = "#00DC8D";
// the ring track's mid-line (B1_anillo_conexion)
const RING = { cx: 751, cy: 664, rx: 346, ry: 199 };
// C_esferas' children, in the art's order: each terrace's spheres (index ranges), the core's parts
const TERRACES: [number, number][][] = [[[4, 11]], [[16, 17]], [[22, 25], [29, 34]], [[61, 64]], [[69, 74]], [[79, 84]]];
const CORE_RINGS = [39, 40], INNER = 41, THREAD = { x: 752, y0: 262, y1: 600 }, SATS = [46, 47, 48, 49], GLASS = 50, GLOBE = 56;

const el = (tag: string, attrs: Record<string, string | number>) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  return e as SVGGraphicsElement;
};
const center = (e: SVGGraphicsElement) => { const b = e.getBBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
/** wraps `parts` in a <g> put where the first of them was */
const wrap = (parts: Element[]) => { const g = el("g", {}); parts[0].before(g); g.append(...parts); return g; };
const fb = (e: Element) => { (e as SVGElement).style.transformBox = "fill-box"; (e as SVGElement).style.transformOrigin = "50% 50%"; };

function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`);
  const orbit = q("B_orbita"), esf = q("C_esferas"), ring = q("B1_anillo_conexion");
  if (!orbit || !esf || !ring) return null;
  const kids = Array.from(esf.children) as SVGGraphicsElement[];
  if (kids.length < 85) return null;

  // the dotted ellipses that crawl: the core's floor ring (B_orbita), the core's two rings, the satellites' rings
  const crawl = Array.from(svg.querySelectorAll<SVGPathElement>('[data-dots="ellipse"]')).map((p, i) => ({
    p, base: parseFloat(p.getAttribute("stroke-dashoffset") ?? "0"), dir: i % 2 ? -1 : 1, k: p.getBBox().width > 300 ? 2 : 3,
  }));

  // the ring track's pulses, over the ring, under the terraces
  const pulses = [0, 1].map(() => el("circle", { r: 7, fill: GREEN }));
  ring.after(...pulses);

  // the terraces' people, one group each; the satellites: their sphere and the lead it sends packets down
  // (a terrace split by other parts, the right one under its satellite's lead, gets one group per run, so the art's painting order holds)
  const people = TERRACES.map((rs) => rs.map(([a, b]) => wrap(kids.slice(a, b + 1))));
  const sats = SATS.map((i, k) => {
    const g = kids[i] as SVGGElement, parts = Array.from(g.children) as SVGGraphicsElement[];
    const ball = parts.filter((p) => p.tagName === "g").at(-1)!, c = center(ball);
    // the lead: its farthest dot run from the sphere is where it meets the disc (the ring is the dashed ellipse, the sphere the group)
    let far = c, d = 0;
    for (const p of parts.filter((p) => p.tagName === "path" && !p.hasAttribute("data-dots"))) { const pc = center(p), dd = Math.hypot(pc.x - c.x, pc.y - c.y); if (dd > d) { d = dd; far = pc; } }
    const packet = el("circle", { r: 5, fill: GREEN });
    g.appendChild(packet);
    return { ball, packet, c, far, ph: k / 4 };
  });

  // the core: the drop down the thread (behind the glass), the inner sphere, the globe and its meridians
  const drop = el("circle", { r: 6, fill: GREEN });
  kids[GLASS].before(drop);
  const inner = kids[INNER], globe = kids[GLOBE] as SVGGElement;
  const gParts = Array.from(globe.children);
  const meridians = wrap(gParts.slice(3, 5)); fb(meridians);
  const coreRings = CORE_RINGS.map((i) => kids[i]); coreRings.forEach(fb);

  const frame = (t: number) => {
    for (const c of crawl) c.p.style.strokeDashoffset = (c.base + c.dir * c.k * cyc(t, T)).toFixed(3);

    pulses.forEach((p, k) => {
      const a = 2 * Math.PI * cyc(t, T, k / 2);
      setT(p, `translate(${(RING.cx + RING.rx * Math.cos(a)).toFixed(1)}px, ${(RING.cy + RING.ry * Math.sin(a)).toFixed(1)}px)`);
    });

    // the globe turns twice per loop and floats; its drop runs the thread twice
    setT(meridians, `scale(${Math.cos(2 * Math.PI * cyc(t, T, 0, 2)).toFixed(4)}, 1)`);
    setT(globe, `translate(0px, ${(-6 * wave(t, T, 0.25, 2)).toFixed(2)}px)`);
    const dp = cyc(t, T, 0, 2), du = Math.min(1, dp / 0.45);
    setT(drop, `translate(${THREAD.x}px, ${(THREAD.y0 + (THREAD.y1 - THREAD.y0) * du * du).toFixed(1)}px)`);
    setO(drop, bump(dp, 0, 0.5));
    // the inner sphere lifts as the drop lands (0.45 of each half) and settles; the core's rings swell a touch with it
    const lift = bump(dp, 0.4, 0.95);
    setT(inner, `translate(0px, ${(-18 * lift).toFixed(2)}px)`);
    coreRings.forEach((r, i) => setT(r, `scale(${(1 + 0.03 * lift * (i ? 0.6 : 1)).toFixed(4)})`));

    people.forEach((gs, i) => { const v = `translate(0px, ${(-8 * bump(cyc(t, T, -i / 6), 0, 0.3)).toFixed(2)}px)`; gs.forEach((g) => setT(g, v)); });

    sats.forEach((s) => {
      setT(s.ball, `translate(0px, ${(-5 * wave(t, T, s.ph)).toFixed(2)}px)`);
      const p = cyc(t, T, s.ph, 2), u = Math.min(1, p / 0.6);
      setT(s.packet, `translate(${(s.c.x + (s.far.x - s.c.x) * u).toFixed(1)}px, ${(s.c.y + (s.far.y - s.c.y) * u).toFixed(1)}px)`);
      setO(s.packet, bump(p, 0.08, 0.66));
    });
  };
  // back to the art as drawn (the regrouping included), so a second mount (React's dev double effect) starts from the same markup
  const reset = () => { svg.innerHTML = ART.svg; };
  return { T, frame, reset };
}

export function HeroOrbit() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, make);
  return (
    <div className="fe-art fe-orbit" aria-hidden="true">
      {/* the Figma frame cropped to the drawing (the satellites on the sides, the globe on top) */}
      <svg ref={ref} className="fe-orbit__svg" viewBox="100 76 1310 940" fill="none" focusable="false" dangerouslySetInnerHTML={{ __html: ART.svg }} />
    </div>
  );
}
