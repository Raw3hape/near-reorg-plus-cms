// History X's hero drawing, loaded after the arrival (HeroIso.tsx renders its box; shared/iso/ArrivingIso.tsx loads this, draws it in, then loops): the
// Figma art (node 1202:24701, "W02c"; ./hero-art.ts). NEAR from 2017 to now on one dotted floor: a timeline ruler along the floor's front edge (ticks, the
// green dot at its near end: the origin, 2017), the pieces built along it (the small white cube over the green dot, "A_origen_2017"; the mid cube with
// its green window, "C_tramo_ia"; the big cube with the green top floating at the back, "D_tramo_nearcom"), and the green glass box they are assembled
// into ("B_vaina_vidrio": what NEAR is now), open at its near end, with a dashed slot at the back and a solid cube half-way in ("C_barra_adentro").
// Every piece hangs on a dotted guide down to its dot on the floor.
// The loop (T = 10 s, src/lib/motion/loop.ts; no scroll, no pointer). Time runs up the ruler, from 2017 to the glass box, while the pieces go in:
//   1 2017 (0.4–1.9 s): a ring opens off the green dot; the small cube lifts a little on its guide and settles;
//   2 time (0.8–7.2 s): a green line grows up the ruler from the green dot toward the glass box, its head a small green dot, each tick lighting as it
//     passes; it fades back to the drawn ruler by 8.6 s;
//   3 assembled (1.2–4.2 s): the half-in cube slides the rest of the way in, into the dashed slot at the back, and fades into it (the slot as drawn);
//   4 the next piece (4.4–7.2 s): the mid cube glides along the dashed guides to the half-in place; as it reaches the box's mouth its window closes (it
//     turns into the half-in cube, whose inside part the glass dims as drawn), so the drawing ends with the half-in cube where it was;
//   5 a new piece (7.6–9.2 s): a mid cube rises into its place on its guide and fades in; rest to 10 s, everything as drawn.
//   All along, the floating cube bobs softly and lowers a little on its guide (most at 6–7 s, as if it were next), back where drawn at the loop's ends.
// Only transforms, opacity and the green line's stroke-dashoffset move. make() reads and writes only inside the svg it is given (ArrivingIso has just
// put ART.svg in): the extra pieces (the green line, its head, the lit ticks, the ring) are added then, from the Figma geometry; no layout reads (no
// getBBox / lengths: the ruler's length is a constant). reset() puts the markup back as drawn. Reduced motion: the art, still (ArrivingIso).
// Decorative: the headline carries the meaning.
import { bump, ramp, setO, setT, wave, type Loop } from "@/lib/motion/loop";
import { ART } from "./hero-art";

export { ART };

const NS = "http://www.w3.org/2000/svg";
const T = 10;
const GREEN = "#00DC8D";
/** the ruler, from the green dot (2017) up to its far end by the glass box (Figma: F_tiempo's line, drawn the other way) */
const R0: [number, number] = [1062.9, 1244.4], R1: [number, number] = [240.6, 769.5];
const RLEN = Math.hypot(R0[0] - R1[0], R0[1] - R1[1]);
/** the ticks' x along the ruler (F_tiempo), nearest the green dot first; the last tick is at the dot itself */
const TICKS = [908.7, 716, 484.7, 330.5];
/** one cube's length along the floor's long axis (screen units): the mid cube to the half-in place, and the half-in cube to the dashed slot */
const STEP_MID: [number, number] = [-231.2, -133.6], STEP_SLOT: [number, number] = [-154.2, -89];
/** the beats (s) */
const LINE: [number, number] = [0.8, 7.2], LINE_OUT: [number, number] = [7.4, 8.6];
const SLIDE: [number, number] = [1.2, 3.4], SINK: [number, number] = [3.4, 4.2];
const GLIDE: [number, number] = [4.4, 7.2], RISE: [number, number] = [7.6, 9.2];
/** during the glide, by how far it has gone (0..1): the half-in cube fades in under the mid cube (hidden by it: same place, the mid cube drawn over it),
 *  then, as the mid cube's leading face reaches the box's mouth (~0.28 of the way), the mid cube fades off it (only its window and the dots on its top
 *  go: no see-through moment, and from there the glass is in front of the part that is in) */
const SWAP_IN: [number, number] = [0.02, 0.2], SWAP_OUT: [number, number] = [0.27, 0.42];

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const out3 = (u: number) => 1 - (1 - u) ** 3;
/** u 0..1 through [a, b] seconds (clamped) */
const span = (t: number, [a, b]: [number, number]) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const tr = (x: number, y: number) => (Math.abs(x) < 0.01 && Math.abs(y) < 0.01 ? "" : `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)`);

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`);
  const ruler = q("F_tiempo"), slot = q("C_barra_adentro"), mid = q("C_tramo_ia"), top = q("D_tramo_nearcom");
  // the small cube is the group after the ruler (its Figma name, A_origen_2017, ends in digits, so the cleaner drops it); its guide is the dotted line
  // under it, down to the green dot
  const small = ruler?.nextElementSibling as SVGGElement | null;
  const smallGuide = svg.querySelector<SVGPathElement>('path[d^="M1063 1120"]');
  // the half-in cube: the last four of the slot's masked groups (faces outside / inside the glass, edges outside / inside); their inner groups move, the
  // masks (the glass) stay, so the part inside the glass is dimmed wherever the cube is
  const half = slot ? [...slot.children].filter((c) => c.tagName === "g").slice(4).map((c) => c.querySelector<SVGGElement>(":scope > g[mask] > g")) : [];
  if (!ruler || !slot || !mid || !top || !small || !smallGuide || half.length !== 4 || half.some((g) => !g)) return null;
  const add = <E extends Element>(e: E, parent: Element, before: Node | null = null) => { parent.insertBefore(e, before); return e; };

  // the time line: the ruler again, green, a little heavier, growing from the green dot (dashoffset); its head a small green dot; under the green dot
  const dot = ruler.lastElementChild;
  const line = add(el("path", { d: `M${R0[0]} ${R0[1]}L${R1[0]} ${R1[1]}`, stroke: GREEN, "stroke-width": 3.2, "stroke-linecap": "round",
    "stroke-dasharray": `${RLEN.toFixed(1)} ${(RLEN + 8).toFixed(1)}`, "stroke-dashoffset": RLEN.toFixed(1) }), ruler, dot);
  const head = add(el("path", { d: "M-6 0a6 3.5 0 1 0 12 0a6 3.5 0 1 0 -12 0Z", fill: GREEN, stroke: "#111111", "stroke-width": 1.4 }), ruler, dot);
  // the ticks, green, over the drawn ones (lit as the head passes)
  const ticks = TICKS.map((x) => {
    const y = R0[1] + ((x - R0[0]) * (R1[1] - R0[1])) / (R1[0] - R0[0]);
    return add(el("path", { d: `M${x} ${y.toFixed(1)}V${(y - 14.8).toFixed(1)}`, stroke: GREEN, "stroke-width": 3, "stroke-linecap": "round" }), ruler, dot);
  });
  // the ring off the green dot (2017): its outline again, green, opening out
  const ring = add(el("path", { d: "M-15.4 0a15.4 8.9 0 1 0 30.8 0a15.4 8.9 0 1 0 -30.8 0Z", stroke: GREEN, "stroke-width": 1.6 }), ruler, ruler.firstChild);
  [line, head, ring, ...ticks].forEach((e) => setO(e, 0));
  // the small cube's guide stretches from its foot (by the green dot) as the cube lifts
  smallGuide.style.transformOrigin = "1063px 1224px";

  return {
    T,
    frame(t) {
      // 1 2017: the ring off the green dot, the small cube's lift
      const r = span(t, [0.4, 1.9]);
      setT(ring, `translate(${R0[0]}px,${R0[1]}px) scale(${(0.5 + 1.3 * out3(r)).toFixed(3)})`);
      setO(ring, r > 0 && r < 1 ? 0.9 * (1 - r) * Math.min(1, r * 6) : 0);
      const lift = 10 * bump(t / T, 0.06, 0.2);
      setT(small, lift > 0.01 ? `translateY(${(-lift).toFixed(2)}px)` : "");
      setT(smallGuide, lift > 0.01 ? `scaleY(${((104 + lift) / 104).toFixed(4)})` : "");

      // 2 time up the ruler: the green line grows, its head leads, each tick lights as it passes; then it all fades back to the drawn ruler
      const p = ease(span(t, LINE));
      const on = t > LINE[0] && t < LINE_OUT[1] ? 1 - ramp(t, LINE_OUT[0], LINE_OUT[1]) : 0;
      line.setAttribute("stroke-dashoffset", (RLEN * (1 - p)).toFixed(1));
      setO(line, on * Math.min(1, span(t, [LINE[0], LINE[0] + 0.3]) * 1.2));
      const hx = R0[0] + (R1[0] - R0[0]) * p, hy = R0[1] + (R1[1] - R0[1]) * p;
      setT(head, `translate(${hx.toFixed(2)}px,${hy.toFixed(2)}px)`);
      setO(head, on * ramp(t, LINE[0], LINE[0] + 0.3));
      TICKS.forEach((x, i) => {
        // lit from the moment the head reaches it, dimming to a faint green until the line fades
        const at = (R0[0] - x) / (R0[0] - R1[0]);
        const k = p >= at ? Math.max(0.35, 1 - (p - at) * 2.2) : 0;
        setO(ticks[i], on * k);
      });

      // 3 the half-in cube slides into the dashed slot and fades into it; 4 it comes back as the mid cube, gliding in from the mid cube's place
      const s = ease(span(t, SLIDE)), g = span(t, GLIDE), ge = ease(g);
      let hx2 = 0, hy2 = 0, ho = 1;
      if (t >= SLIDE[0] && t < SINK[1]) { hx2 = STEP_SLOT[0] * s; hy2 = STEP_SLOT[1] * s; ho = 1 - ramp(t, SINK[0], SINK[1]); }
      else if (t >= SINK[1] && t < GLIDE[1]) { hx2 = -STEP_MID[0] * (1 - ge); hy2 = -STEP_MID[1] * (1 - ge); ho = ramp(ge, SWAP_IN[0], SWAP_IN[1]); }
      half.forEach((h) => { setT(h, tr(hx2, hy2)); setO(h, ho); });
      // the mid cube: out along the guides (turning into the half-in cube on the way), then a new one rises into its place
      let mx = 0, my = 0, mo = 1;
      if (t >= GLIDE[0] && t < RISE[0]) { mx = STEP_MID[0] * ge; my = STEP_MID[1] * ge; mo = t < GLIDE[1] ? 1 - ramp(ge, SWAP_OUT[0], SWAP_OUT[1]) : 0; }
      else if (t >= RISE[0] && t < RISE[1]) { const u = span(t, RISE); my = 30 * (1 - out3(u)); mo = ramp(u, 0, 0.8); }
      setT(mid, tr(mx, my)); setO(mid, mo);

      // the floating cube: a soft bob, and lower on its guide while the next piece goes in (never above where it is drawn: its guide meets its foot)
      const dy = 18 * bump(t / T, 0.38, 0.86) + 2.5 * (1 - wave(t, T, 0.25, 2)) / 2;
      setT(top, dy > 0.01 ? `translateY(${dy.toFixed(2)}px)` : "");
    },
    // the markup as drawn again (the added pieces and every inline style gone), so a second mount starts clean
    reset() { svg.innerHTML = ART.svg; },
  };
}
