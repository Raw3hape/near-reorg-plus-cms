// Chain Abstraction's hero drawing, loaded after the arrival (ChainAbstraction.tsx renders its box; shared/iso/ArrivingIso.tsx loads this, draws it in,
// then loops): the Figma art (node 1279:13117, "C4_umbral_17"; ./hero-art.ts). One account's signature over every chain: a white plinth on the dotted
// floor, the signer's chip in its middle with the green seal floating over it on a dotted guide, seventeen chains round it on a dotted ring (the tall ones
// with a hole have signed, the short ones wait), and high above, a green stack of two coins: the user's one action.
// The loop (T = 10 s of beats, played PACE = 1.2 times as fast since Dec 7, so 8.3 s on screen; src/lib/motion/loop.ts; no scroll, no pointer):
//   1 the action comes down (0.5–2.3 s): the stack, hovering softly, descends the column and settles on the seal;
//   2 one signature (2.25–4.2 s): seal and stack press down the guide together, its dots light green from the seal to the chip, the chip's face glows;
//     the seal floats back up;
//   3 every chain answers (3.0–7.6 s): a small green spark leaves from under the seal and runs once round the dotted ring, clockwise, under the chains;
//     each chain lifts a little and its top flushes green as the spark reaches it (the waiting ones a touch more), then settles;
//   4 the stack rises back to its place (3.7–6.0 s), and the drawing rests as drawn until the loop closes (7.6–10 s).
// Only transforms and opacity move. make() reads and writes only inside the svg it is given (ArrivingIso has just put ART.svg in): the extra pieces (the
// chip's glow, the guide's green dots, the chains' green tops, the spark) are added then, copied from the Figma paths or placed from the constants below;
// no layout reads (no getBBox / lengths). reset() puts the markup back as drawn. Reduced motion: the art, still (ArrivingIso). Decorative: the headline
// carries the meaning.
import { bump, ramp, setO, setT, wave, type Loop } from "@/lib/motion/loop";
import { ART } from "./hero-art";

export { ART };

const NS = "http://www.w3.org/2000/svg";
const T = 10;
/** the beats below are written in seconds of the Dec 3 loop; it plays them this many times as fast (Nikita, Dec 7: the heroes waited too long) */
const PACE = 1.2;
const GREEN = "#00DC8D";
/** the dotted ring on the plinth (Base_anillo): centre and radii, in the art's units */
const RING = { cx: 834.2, cy: 702.9, rx: 250.9, ry: 144.8 };
/** the stack's drop onto the seal: its lower coin's foot (175.4) to the seal's top (557.1) */
const DROP = 557.1 - 175.4;
/** how far seal and stack press down the guide */
const PRESS = 22;
/** the guide's dots (Firma_guia), from the seal down to the chip */
const GUIDE = [578.8, 590.4, 602.1, 613.7, 625.3, 637, 648.6, 660.2, 671.8];
/** the chains by data-n with their angle on the ring (degrees, 0 = right, clockwise on screen); the waiting ones answer a touch more */
const CHAINS: { n: string; a: number }[] = [
  ["01_firma", 62.2], ["02_firma", 83.4], ["03_firma", 104.5], ["04_firma", 125.7], ["05_firma", 146.9], ["06_firma", 168.1], ["07_firma", -170.7],
  ["08_firma", -149.6], ["09_firma", -128.4], ["10_firma", -107.2], ["11_firma", -86], ["12_espera", -64.9], ["13_espera", -43.7], ["14_espera", -22.5],
  ["15_espera", -1.3], ["16_espera", 19.8], ["17_espera", 41],
].map(([n, a]) => ({ n: `Nodo_${n}`, a: a as number }));
/** the beats (s) */
const DOWN: [number, number] = [0.5, 2.3];
const PRESS_IN: [number, number] = [2.25, 2.65];
const PRESS_OUT: [number, number] = [3.4, 4.2];
const UP: [number, number] = [3.7, 6.0];
const LAP: [number, number] = [3.0, 7.6];
/** the spark: where it starts (the ring's back, under the seal) and its tail (degrees behind the head) */
const START = -90;
const TAIL = [7, 13, 18];

const r1 = (n: number) => n.toFixed(2);
/** 0..1 through [a, b] s, -1 outside */
const span = (t: number, [a, b]: [number, number]) => (t < a || t > b ? -1 : (t - a) / (b - a));
/** a point on the ring at `deg` */
const onRing = (deg: number) => { const r = (deg * Math.PI) / 180; return [RING.cx + RING.rx * Math.cos(r), RING.cy + RING.ry * Math.sin(r)]; };

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

export function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`);
  const firma = q("Firma"), base = q("Firma_base"), guide = q("Firma_guia"), seal = q("Firma_sello"), ring = q("Base_anillo");
  const chains = CHAINS.map((c) => q(c.n));
  if (!firma || !base || !guide || !seal || !ring || chains.some((c) => !c)) return null;

  // the stack: Firma's two unnamed coin groups (Firma_sello 2 and 3), in one group that moves
  const coins = [...firma.children].filter((c) => c.tagName === "g" && !c.hasAttribute("data-n"));
  if (coins.length !== 2) return null;
  const stack = el("g", {});
  firma.insertBefore(stack, coins[0]);
  coins.forEach((c) => stack.appendChild(c));

  // the chip's glow: its top face again, green, under its outlines
  const face = [...base.querySelectorAll("path")].find((p) => p.getAttribute("fill") === "#F8F7F7");
  const glow = el("path", { d: face?.getAttribute("d") ?? "", fill: GREEN });
  base.insertBefore(glow, face?.nextSibling ?? null);

  // the guide's dots again, green, over the gray ones
  const lit = GUIDE.map((y) => {
    const p = el("path", { d: `M834.2 ${y}h0`, stroke: GREEN, "stroke-width": 4, "stroke-linecap": "round" });
    guide.appendChild(p);
    return p;
  });

  // each chain's top again, green, under its hole
  const tops = chains.map((g) => {
    const top = [...g!.children].find((p) => p.getAttribute("fill") === "white");
    if (!top) return null;
    const c = top.cloneNode(false) as SVGPathElement;
    c.setAttribute("fill", GREEN); c.removeAttribute("stroke"); c.removeAttribute("stroke-width");
    g!.insertBefore(c, top.nextSibling);
    return c;
  });

  // the spark: a small green coin and its fading tail, on the ring, under the chains
  const spark = el("g", {});
  ring.parentNode!.insertBefore(spark, ring.nextSibling);
  const tail = TAIL.map((_, i) => { const e = el("ellipse", { rx: 6.5 - i * 1.4, ry: (6.5 - i * 1.4) * 0.577, fill: GREEN, "fill-opacity": 0.75 - i * 0.2 }); spark.appendChild(e); return e; });
  const head = el("ellipse", { rx: 11, ry: 6.35, fill: GREEN, stroke: "#111111", "stroke-width": 1.8 });
  spark.appendChild(head);

  return {
    T: T / PACE,
    frame(time) {
      const t = time * PACE;
      // 1–4 the stack: hovering while up; down onto the seal, then back up
      const k = ramp(t, DOWN[0], DOWN[1]) - ramp(t, UP[0], UP[1]);
      const press = PRESS * (ramp(t, PRESS_IN[0], PRESS_IN[1]) - ramp(t, PRESS_OUT[0], PRESS_OUT[1]));
      const sealY = 2.5 * wave(t, T, 0.25, 2) * (1 - k) + press;
      const stackY = k * (DROP + sealY) + (1 - k) * 4 * wave(t, T, 0, 2);
      setT(seal, `translateY(${r1(sealY)}px)`);
      setT(stack, `translateY(${r1(stackY)}px)`);
      // 2 the guide lights from the seal down to the chip; the chip's face glows
      lit.forEach((p, i) => { const a = 2.3 + i * 0.075; setO(p, bump(t / T, a / T, (a + 0.55) / T)); });
      setO(glow, 0.42 * bump(t / T, 2.55 / T, 4.6 / T));
      // 3 the spark runs once round the ring; each chain answers as it passes
      const u = span(t, LAP);
      if (u >= 0) {
        const deg = START + 360 * u;
        const [x, y] = onRing(deg);
        setT(head, `translate(${r1(x)}px,${r1(y)}px)`);
        TAIL.forEach((d, i) => { const [tx, ty] = onRing(deg - d); setT(tail[i], `translate(${r1(tx)}px,${r1(ty)}px)`); });
        setO(spark, ramp(u, 0, 0.05) * (1 - ramp(u, 0.93, 1)));
      } else setO(spark, 0);
      CHAINS.forEach((c, i) => {
        const f = (((c.a - START) % 360) + 360) % 360 / 360;
        const at = LAP[0] + f * (LAP[1] - LAP[0]);
        const r = bump(t / T, (at - 0.12) / T, (at + 0.75) / T);
        const wait = c.n.endsWith("espera");
        setT(chains[i], r > 0.001 ? `translateY(${r1(-(wait ? 12 : 9) * r)}px)` : "");
        setO(tops[i], r * (wait ? 0.6 : 0.45));
      });
    },
    // the markup as drawn again (the added pieces, the regrouped coins and every inline transform gone), so a second mount starts clean
    reset() { svg.innerHTML = ART.svg; },
  };
}
