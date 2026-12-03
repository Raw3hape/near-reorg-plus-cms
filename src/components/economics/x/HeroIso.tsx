"use client";
// Economics X's hero drawing: the Figma art (node 1237:56079, "R02_V3"; ./hero-art.ts), inlined as drawn. NEAR's economy on a plinth: a green glass base,
// a white slab on it, glass towers and white blocks round the edge (the things people use), the network's glass chip in the middle with its green stack of
// value, and small fichas (fees) between the blocks and the chip, each on its dotted guide.
// The loop (T = 10 s, src/lib/motion/loop.ts; no scroll, no pointer):
//   1 use (0.2–6.1 s): one by one, four fichas slide from their block along their guide into the chip (the back two pass under its glass, the front two
//     fade at its edge); the chip glows faintly as each arrives and a coin drops onto the stack, which grows 9 → 13; the towers rise with it, a little
//     each, staggered, the value inside the tall one most; a new ficha comes out of its block a beat later and slides to its place;
//   2 value back to the network (7–9.3 s): the stack sinks four coins into the chip (cut along its foot, so it reads as going in), the towers settle, and
//     a soft light runs along the green base's front edge;
//   3 rest (9.3–10.2 s): the drawing as drawn. The stack's last frame is the first one (four clone coins on the top, the sunk ones out of sight), so the loop
//     closes without a jump.
// Only transforms and opacity move; the extra pieces (the clone coins, the stack's foot, the chip's glow, the edge light) are added on mount, copied from the
// Figma paths, and taken out on reset. Reduced motion: none of it, the SSR'd art is the still. Decorative: the headline carries the meaning.
import { useRef } from "react";
import { useLoop, bump, ramp, setO, setT, type Loop } from "@/lib/motion/loop";
import { ART } from "./hero-art";

const NS = "http://www.w3.org/2000/svg";
/** the frame cropped to the drawing (the floor's corners, the tall tower's top) */
const VB = "88 296 1586 1146";

const T = 10;
/** a coin's height in the stack (Figma: 9 coins, 811.5 → 695.3) */
const STEP = (811.5 - 695.3) / 8;
/** the four arrivals (s): the back-left, front-right, back-right and front-left fichas */
const ARRIVE = [1.3, 2.9, 4.5, 6.1];
/** the fichas by data-n, in arrival order: travel direction into the chip (screen units per unit), how far in, how far back into the block */
const FICHA: { n: string; d: [number, number]; into: number; out: number }[] = [
  { n: "ficha_1", d: [1, 0.5774], into: 58, out: 40 },
  { n: "ficha_5", d: [-1, -0.5774], into: 44, out: 34 },
  { n: "ficha_2", d: [-1, 0.5774], into: 58, out: 40 },
  { n: "ficha_4", d: [1, -0.5774], into: 44, out: 34 },
];
const SETTLE: [number, number] = [7, 9.3];
/** the towers: how much each rises (scaleY from its foot) at the stack's fullest, and its lag (s) */
const TOWERS: { n: string; amp: number; lag: number }[] = [
  { n: "valor", amp: 0.14, lag: 0.1 },
  { n: "B1_torre_alta", amp: 0.03, lag: 0.25 },
  { n: "B2_torre_izq", amp: 0.045, lag: 0.4 },
  { n: "B3_torre_der", amp: 0.045, lag: 0.55 },
  { n: "B4_torre_der_frente", amp: 0.05, lag: 0.7 },
];

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const out3 = (u: number) => 1 - (1 - u) ** 3;
/** u (0..1) through [a, b] seconds, wrapped into the loop */
const win = (t: number, a: number, b: number) => { let x = t - a; if (x < 0) x += T; return x <= b - a ? x / (b - a) : -1; };

/** coins on the stack beyond the drawn nine, at t (0..4, eased; back to 0 as the stack sinks) */
function value(t: number) {
  const s = ramp(t, SETTLE[0], SETTLE[1]);
  let v = 0;
  for (const a of ARRIVE) v += ramp(t, a + 0.1, a + 0.75);
  return v - 4 * s;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`);
  const pile = q("D1_pila_valor"), chip = q("C1_chip_vidrio"), base = q("A1_base_inferior_vidrio");
  const fichas = FICHA.map((f) => q(f.n));
  if (!pile || !chip || !base || fichas.some((f) => !f)) return null;
  const added: Element[] = [];
  const add = <E extends Element>(e: E, parent: Element, before: Node | null = null) => { parent.insertBefore(e, before); added.push(e); return e; };
  const defs = add(el("defs", {}), svg, svg.firstChild);

  // the stack: its coins in one group that sinks; four clones of the top coin over them; the whole cut along the bottom coin's foot (a sleeve in the chip)
  const coins = [...pile.children];
  const top = coins.slice(-4);
  const clip = add(el("clipPath", { id: "economics-x-foot", clipPathUnits: "userSpaceOnUse" }), defs);
  clip.appendChild(el("path", { d: "M800 826H822.6A59.2 34.2 0 0 0 941 826H964V0H800Z" }));
  const stack = add(el("g", { "clip-path": "url(#economics-x-foot)" }), pile);
  const col = el("g", {}); stack.appendChild(col);
  coins.forEach((c) => col.appendChild(c));
  const clones = ARRIVE.map((_, k) => {
    const g = el("g", {}); top.forEach((p) => g.appendChild(p.cloneNode(true)));
    g.style.transform = `translateY(${-(k + 1) * STEP}px)`;
    const drop = el("g", {}); drop.appendChild(g); drop.style.opacity = "0";
    col.appendChild(drop);
    return drop;
  });
  add(el("path", { d: "M822.6 826A59.2 34.2 0 0 0 941 826", stroke: "#111111", "stroke-width": 1.8, "stroke-linecap": "round" }), pile);
  // the chip's glow: its top face again, green, under its edges
  const face = [...chip.querySelectorAll("path")].find((p) => p.getAttribute("fill") === "white");
  const glow = add(el("path", { d: face?.getAttribute("d") ?? "", fill: "#00DC8D", opacity: 0 }), chip, chip.querySelector('path[stroke="#111111"]'));
  // the light along the base's front edge: its two front strips again, white, seen through a soft band that runs left to right
  const grad = add(el("linearGradient", { id: "economics-x-glint-g" }), defs);
  [[0, 0], [0.5, 1], [1, 0]].forEach(([o, a]) => grad.appendChild(el("stop", { offset: o, "stop-color": "#fff", "stop-opacity": a })));
  const mask = add(el("mask", { id: "economics-x-glint", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: ART.w, height: ART.h }), defs);
  const band = el("rect", { x: -90, y: 850, width: 180, height: 480, fill: "url(#economics-x-glint-g)" }); mask.appendChild(band);
  const strips = [...base.querySelectorAll('path[fill-opacity="0.5"]')].filter((p) => /^M881\.8 12/.test(p.getAttribute("d") ?? ""));
  const glint = add(el("g", { mask: "url(#economics-x-glint)" }), base);
  strips.forEach((p) => { const c = p.cloneNode(true) as SVGPathElement; c.setAttribute("fill", "#ffffff"); c.setAttribute("fill-opacity", "0.75"); glint.appendChild(c); });
  const towers = TOWERS.map((w) => q(w.n));
  towers.forEach((g) => { if (g) { g.style.transformBox = "fill-box"; g.style.transformOrigin = "50% 100%"; } });

  return {
    T,
    frame(t) {
      // 1 the fichas: in along the guide and gone under / at the chip; out of the block a beat later and to their place
      FICHA.forEach((f, i) => {
        const a = ARRIVE[i], g = fichas[i];
        const go = win(t, a - 1.1, a), back = win(t, a + 1.0, a + 2.2);
        let u = 0, o = 1;
        if (go >= 0) { const e = ease(go); u = e * f.into; o = 1 - ramp(go, 0.55, 1); }
        else if (back >= 0) { const e = ease(back); u = -(1 - e) * f.out; o = ramp(back, 0, 0.6); }
        else if (win(t, a, a + 1.0) >= 0) { o = 0; }
        setT(g, u ? `translate(${(f.d[0] * u).toFixed(2)}px,${(f.d[1] * u).toFixed(2)}px)` : "");
        setO(g, o);
      });
      // the chip glows as each arrives; each arrival drops a coin
      let gl = 0;
      ARRIVE.forEach((a, k) => {
        gl = Math.max(gl, bump(t / T, (a - 0.25) / T, (a + 0.9) / T));
        const d = win(t, a + 0.1, a + 0.75), on = t >= a + 0.1 && t < SETTLE[1] + 0.2;
        const u = d >= 0 && t < a + 0.75 ? out3(d) : on ? 1 : 0;
        setO(clones[k], on ? Math.min(1, u * 1.6) : 0);
        setT(clones[k], u > 0 && u < 1 ? `translateY(${(-(1 - u) * 22).toFixed(2)}px)` : "");
      });
      setO(glow, gl * 0.2);
      // 2 the stack sinks four coins into the chip
      const s = ease(Math.min(1, Math.max(0, (t - SETTLE[0]) / (SETTLE[1] - SETTLE[0]))));
      setT(col, s > 0 && t < SETTLE[1] + 0.2 ? `translateY(${(4 * STEP * s).toFixed(2)}px)` : "");
      // the towers follow the value, each a little later
      TOWERS.forEach((w, i) => {
        let tt = t - w.lag; if (tt < 0) tt += T;
        const v = value(tt) / 4;
        setT(towers[i], v > 0.001 ? `scaleY(${(1 + w.amp * v).toFixed(4)})` : "");
      });
      // the light along the base's front edge, while the value goes back in
      const gu = win(t, 7.2, 9.8);
      setT(band, gu >= 0 ? `translateX(${(180 + ease(gu) * 1440).toFixed(1)}px)` : "translateX(0px)");
      setO(glint, gu >= 0 ? bump(gu, 0, 1) : 0);
    },
    reset() {
      [...fichas, ...towers].forEach((g) => { if (g) { g.style.transform = ""; g.style.opacity = ""; } });
      coins.forEach((c) => pile.insertBefore(c, stack));
      added.forEach((e) => e.remove());
    },
  };
}

export function HeroIso() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, make);
  return (
    <div className="ex-hx" aria-hidden="true">
      <svg ref={ref} viewBox={VB} fill="none" focusable="false" dangerouslySetInnerHTML={{ __html: ART.svg }} />
    </div>
  );
}
