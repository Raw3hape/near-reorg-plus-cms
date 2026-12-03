"use client";
// An isometric's intro (Dec 3, 2026): its lines draw themselves, back to front in the art's own order, and its faces fill in just behind them. Quick, so it
// reads as an intro (~1.2 s in all), soft (a long ease-out, the fills fading rather than popping). Web Animations only: nothing is written to the elements'
// styles, so when it ends every element is exactly as the art (and the loop's first frame) left it.
//   - a stroked shape: its stroke drawn from 0 to its whole length (pathLength = 1 for the time of the intro), and its fill faded in after the line;
//   - a dotted line (a stroke-dasharray of its own: the orbits' dots) and a filled shape without a stroke: faded in;
//   - nothing inside <defs>, masks, clip paths or patterns (they are not painted on their own).

export type DrawIn = { done: Promise<void>; cancel: () => void };

const SHAPES = "path, line, polyline, polygon, rect, circle, ellipse, use";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export function drawIn(svg: SVGSVGElement, { total = 1200, line = 620, fill = 520 } = {}): DrawIn {
  const els = Array.from(svg.querySelectorAll<SVGGraphicsElement>(SHAPES)).filter((el) => !el.closest("defs, mask, clipPath, pattern, symbol"));
  const n = Math.max(1, els.length);
  const spread = Math.max(0, total - Math.max(line, fill) - 160);   // the stagger's span, so the last element ends by `total`
  const anims: Animation[] = [];
  const lengthened: Element[] = [];
  els.forEach((el, i) => {
    const cs = getComputedStyle(el);
    const delay = (i / n) * spread;
    const stroked = cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 0;
    const dotted = cs.strokeDasharray !== "none" && cs.strokeDasharray !== "";
    const filled = cs.fill !== "none";
    if (stroked && !dotted && el.tagName !== "use") {
      el.setAttribute("pathLength", "1");
      lengthened.push(el);
      anims.push(el.animate([{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], { duration: line, delay, easing: EASE, fill: "backwards" }));
      if (filled) anims.push(el.animate([{ fillOpacity: 0 }, { fillOpacity: cs.fillOpacity }], { duration: fill, delay: delay + line * 0.35, easing: EASE, fill: "backwards" }));
    } else {
      anims.push(el.animate([{ opacity: 0 }, { opacity: cs.opacity }], { duration: fill, delay: delay + line * 0.2, easing: EASE, fill: "backwards" }));
    }
  });
  const cleanup = () => { for (const el of lengthened) el.removeAttribute("pathLength"); };
  const done = Promise.all(anims.map((a) => a.finished)).then(cleanup, cleanup);
  return { done, cancel: () => { for (const a of anims) a.cancel(); cleanup(); } };
}
