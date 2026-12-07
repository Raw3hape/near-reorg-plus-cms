// Quantum Security's hero drawing, loaded after the arrival (HeroLattice.tsx renders its box; shared/iso/ArrivingIso.tsx loads this, draws it in, then
// loops): the Figma art (node 1280:185, "Q2_reticula_cilindro"; ./hero-art.ts, cleaned with the export's backdrop "Fondo_color" renamed "fondo" so
// scripts/iso-clean.mjs drops it and the drawing sits on the page's paper). A round white dish on the dotted floor with a dashed ring, a lattice of
// white nodes standing on it (the lattice of lattice-based, post-quantum cryptography) with one node ringed in green (the account's key), and a curved
// wall of green glass wrapping it (the shield), open at the back right.
// The loop (T = 10 s of beats, played PACE = 1.2 times as fast since Dec 7, so 8.3 s on screen; src/lib/motion/loop.ts; no scroll, no pointer):
//   1 the key rotates (0.5–7.3 s): the green ring hops round one face of the lattice, node to node along its edges, four hops of 0.8 s with 1.2 s
//     rests: down-left behind the glass (0.5 s), up out of it (2.5 s), up-right to the face's top (4.5 s), down home (6.5 s). Each edge it crosses
//     lights green as it goes and fades after; the ring gives a small pulse as it lands;
//   2 the shield holds (7.7–9.7 s): a soft light runs across the glass, left to right, while the key rests at home;
//   all the time: the lattice's nodes breathe (a slow 4 % swell, rippling down the lattice twice a loop; with the frost on, not the ones behind the
//     glass, which only its still copy shows) and the dish's dashed ring crawls round by two
//     dashes a loop (it is redrawn as one dashed ellipse, so a whole-dash offset lands on itself).
// The glass (client, Dec 3): FROST = what stands behind the front of the wall is seen frosted: a blurred copy of the floor, the dish and the lattice
// (as drawn: that copy never changes, so nothing in it asks for a new blur) clipped to the front panels, and over it a blurred twin of the moving pieces (the key and
// its lit edges) that gets the same transforms each frame. GRAIN = a faint fixed grain on the whole wall: feTurbulence noise, drawn once into an
// image (an SVG data URL) and tiled with a pattern, so it is not re-filtered when the scene under it moves. Either can be switched off below.
// Only transforms, opacity and stroke-dashoffset move. make() reads and writes only inside the svg it is given (ArrivingIso has just put ART.svg in):
// the extra pieces are added then, from the markup and the constants below; no layout reads. reset() puts the markup back as drawn. Reduced motion:
// the art, still (ArrivingIso). Decorative: the headline carries the meaning.
import { bump, cyc, ramp, setO, setT, wave, type Loop } from "@/lib/motion/loop";
import { ART } from "./hero-art";

export { ART };

/** frosted glass: the lattice behind the wall's front panels is seen blurred */
const FROST = true;
/** a faint grain on the glass wall */
const GRAIN = true;

const NS = "http://www.w3.org/2000/svg";
const T = 10;
/** the beats below are written in seconds of the Dec 3 loop; it plays them this many times as fast (Nikita, Dec 7: the heroes waited too long) */
const PACE = 1.2;
/** the frost's blur (drawing units; the drawing shows at ~0.37 css px a unit on desktop) */
const FROST_SD = 6;
/** the grain's strength */
const GRAIN_O = 0.07;
/** the key's face of the lattice, in hop order: home (the green ring), down-left, up, up-right, home again (every edge is 129.3 long) */
const PATH: [number, number][] = [[868.3, 541.3], [756.3, 605.9], [756.3, 476.6], [868.3, 412], [868.3, 541.3]];
const EDGE = 129.3;
const HOP0 = 0.5, HOP_EVERY = 2, HOP = 0.8;   // the hops start at 0.5, 2.5, 4.5, 6.5 s and take 0.8 s
const LIFT = 14;                              // how high a hop arcs
const SWEEP: [number, number] = [7.7, 9.7];   // the light across the glass
/** the dish's dashed ring (Figma: 188 dashes of ~4.6 round an ellipse, the first centred on its right end) */
const RING = { cx: 868.3, cy: 711.9, rx: 455.9, ry: 263.3, n: 188, dash: 0.376 };
/** the wall's top front edge (y at x), for which nodes stand behind the front panels */
const RIM: [number, number][] = [[644.4, 521.7], [756.3, 546], [868.3, 556.8], [980.2, 548], [1092.1, 520]];
const PAPER = "#F5F4F1";

const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const rimY = (x: number) => {
  for (let i = 1; i < RIM.length; i++) if (x <= RIM[i][0]) { const [x0, y0] = RIM[i - 1], [x1, y1] = RIM[i]; return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); }
  return RIM[RIM.length - 1][1];
};

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}
/** a copy with no ids or layer names (so queries and url(#…) keep finding the originals) */
function bare<E extends Element>(e: E) {
  const c = e.cloneNode(true) as E;
  [c, ...c.querySelectorAll("[id], [data-n]")].forEach((x) => { x.removeAttribute("id"); x.removeAttribute("data-n"); });
  return c;
}
/** a node's centre from its path (Figma draws each circle from its bottom point: "M cx cy+r C …") */
function centre(p: Element, r: number): [number, number] {
  const n = (p.getAttribute("d") ?? "").match(/-?\d*\.?\d+/g)?.map(Number) ?? [0, 0];
  return [n[0], n[1] - r];
}

/** the grain's tile: fractal noise, its brighter half as white specks and its darker half as dark ones (so it adds texture without tinting the glass) */
const NOISE = "data:image/svg+xml," + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
  '<feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" result="t"/>' +
  '<feColorMatrix in="t" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  4 0 0 0 -2" result="w"/>' +
  '<feColorMatrix in="t" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -3 0 0 0 1.4" result="k"/>' +
  '<feMerge><feMergeNode in="w"/><feMergeNode in="k"/></feMerge></filter><rect width="256" height="256" filter="url(#n)"/></svg>');

export function make(svg: SVGSVGElement): Loop | null {
  const q = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`);
  const floor = q("Fondo"), base = q("Base"), ringG = q("Base_anillo"), lattice = q("Reticula"), edges = q("Reticula_aristas"), nodesG = q("Reticula_nodos");
  const keyFill = q("Nodo_centro"), glass = q("Cilindro_vidrio"), wall = q("Cilindro_vidrio_curvo");
  const nodes = nodesG ? [...nodesG.children] : [];
  const keyCap = nodes[nodes.length - 1];
  if (!floor || !base || !ringG || !lattice || !edges || !nodesG || !keyFill || !glass || !wall || !keyCap) return null;
  const added: Element[] = [];
  const add = <E extends Element>(e: E, parent: Element, before: Node | null = null) => { parent.insertBefore(e, before); added.push(e); return e; };
  const defs = add(el("defs", {}), svg, svg.firstChild);
  const P = "quantum-hero";

  // the wall's pieces: the twelve-odd front panels (they stand in front of the lattice), and the whole wall (every glass fill: panels and rim strips)
  const fills = [...wall.querySelectorAll("path[fill]")];
  const front = fills.filter((p) => p.getAttribute("fill-opacity") === "0.12" && centre(p, 0)[1] > 321.5);
  const clipOf = (id: string, ps: Element[]) => { const c = add(el("clipPath", { id, clipPathUnits: "userSpaceOnUse" }), defs); ps.forEach((p) => c.appendChild(bare(p))); return c; };

  // the frost's source: the scene under the glass as drawn (paper, floor, dish, lattice without the key), kept in <defs> and never touched again
  let frostSrc: SVGGElement | null = null;
  if (FROST) {
    clipOf(`${P}-front`, front);
    const f = add(el("filter", { id: `${P}-frost`, filterUnits: "userSpaceOnUse", x: 380, y: 260, width: 980, height: 760, "color-interpolation-filters": "sRGB" }), defs);
    f.appendChild(el("feGaussianBlur", { stdDeviation: FROST_SD }));
    const g = add(el("filter", { id: `${P}-frost-twin`, x: "-50%", y: "-50%", width: "200%", height: "200%", "color-interpolation-filters": "sRGB" }), defs);
    g.appendChild(el("feGaussianBlur", { stdDeviation: FROST_SD }));
    frostSrc = el("g", { id: `${P}-frost-src` });
    frostSrc.appendChild(el("rect", { x: 380, y: 260, width: 980, height: 760, fill: PAPER }));
    [floor, base, lattice].forEach((x) => frostSrc!.appendChild(bare(x)));
    // the key is not in it: it moves (its frosted look is the twin below)
    const fn = frostSrc.lastElementChild?.lastElementChild;   // the copied Reticula_nodos
    if (fn) { fn.children[13]?.remove(); fn.lastElementChild?.remove(); }
    defs.appendChild(frostSrc);
  }
  clipOf(`${P}-wall`, fills);

  // the key and the edges it lights: the trails under the nodes, the ring (its green disc and white cap) above them all
  const mkTrails = () => {
    const g = el("g", { "data-q": "trails" });
    for (let i = 0; i < PATH.length - 1; i++) {
      const [a, b] = [PATH[i], PATH[i + 1]];
      const p = el("path", { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, stroke: "#00DC8D", "stroke-width": 4.2, "stroke-linecap": "round" });
      p.style.strokeDasharray = `${EDGE} ${EDGE}`;
      g.appendChild(p);
    }
    return g;
  };
  const trailsG = add(mkTrails(), lattice, nodesG);
  const keyG = add(el("g", {}), lattice);
  keyG.append(keyFill, keyCap);
  const keys: Element[] = [keyG], trails: Element[][] = [[...trailsG.children]];

  // the dish's ring, redrawn as one dashed ellipse (the Figma dashes are separate strokes: they could not crawl)
  ringG.querySelector("path")?.remove();
  const ring = add(el("ellipse", { cx: RING.cx, cy: RING.cy, rx: RING.rx, ry: RING.ry, stroke: "#111111", "stroke-opacity": 0.6, "stroke-width": 1.8,
    "stroke-linecap": "round", pathLength: RING.n, "stroke-dasharray": `${RING.dash} ${1 - RING.dash}` }), ringG);

  // the frost: the blurred scene, then the blurred twin of the moving pieces, both seen only through the front panels, under the glass
  if (FROST) {
    const frost = add(el("g", { "clip-path": `url(#${P}-front)`, "data-q": "frost" }), glass.parentNode as Element, glass);
    frost.appendChild(el("use", { href: `#${P}-frost-src`, filter: `url(#${P}-frost)` }));
    const twin = el("g", { filter: `url(#${P}-frost-twin)` });
    const tt = bare(trailsG), tk = bare(keyG);
    twin.append(tt, tk);
    frost.appendChild(twin);
    keys.push(tk); trails.push([...tt.children]);
  }

  // over the glass fills, under its outlines: the grain, and the light that runs across it
  const firstLine = wall.querySelector("path[stroke]");
  const over = add(el("g", { "clip-path": `url(#${P}-wall)` }), wall, firstLine);
  if (GRAIN) {
    const pat = add(el("pattern", { id: `${P}-grain`, patternUnits: "userSpaceOnUse", width: 560, height: 560 }), defs);
    pat.appendChild(el("image", { href: NOISE, width: 560, height: 560, preserveAspectRatio: "none" }));
    over.appendChild(el("rect", { x: 430, y: 55, width: 870, height: 915, fill: `url(#${P}-grain)`, opacity: GRAIN_O }));
  }
  const grad = add(el("linearGradient", { id: `${P}-sweep-g` }), defs);
  [[0, 0], [0.5, 1], [1, 0]].forEach(([o, a]) => grad.appendChild(el("stop", { offset: o, "stop-color": "#fff", "stop-opacity": a })));
  const sweep = el("g", {});
  const band = el("rect", { x: 230, y: 40, width: 200, height: 960, fill: `url(#${P}-sweep-g)` });
  sweep.appendChild(band); over.appendChild(sweep);

  // the nodes that breathe: not the key's two, nor (with the frost on) the ones behind the front panels, which only the frost's still copy shows
  const breathe = nodes.filter((n) => n !== keyCap && n !== keyFill).map((n) => {
    const [x, y] = centre(n, 17.6);
    (n as SVGElement).style.transformBox = "fill-box"; (n as SVGElement).style.transformOrigin = "50% 50%";
    return { n, ph: (y - 282.7) / 1100 + (x - 644.4) / 3600, hidden: FROST && y > rimY(x) + 4 };
  }).filter((b) => !b.hidden);
  keys.forEach((k) => { (k as SVGElement).style.transformBox = "fill-box"; (k as SVGElement).style.transformOrigin = "50% 50%"; });

  return {
    T: T / PACE,
    frame(time) {
      const t = time * PACE;
      // 1 the key's hops, and the edge under each lighting as it goes
      let dx = 0, dy = 0, pulse = 0;
      const lit = [0, 0, 0, 0], drawn = [0, 0, 0, 0];
      for (let i = 0; i < 4; i++) {
        const s = HOP0 + i * HOP_EVERY, [a, b] = [PATH[i], PATH[i + 1]];
        const u = Math.min(1, Math.max(0, (t - s) / HOP));
        if (t >= s && t < s + HOP) { const e = ease(u); dx = a[0] - PATH[0][0] + (b[0] - a[0]) * e; dy = a[1] - PATH[0][1] + (b[1] - a[1]) * e - Math.sin(Math.PI * u) * LIFT; }
        else if (t >= s + HOP && (i === 3 || t < s + HOP_EVERY)) { dx = b[0] - PATH[0][0]; dy = b[1] - PATH[0][1]; }
        drawn[i] = ease(u);
        lit[i] = t < s ? 0 : t < s + HOP ? 0.15 + 0.85 * ramp(u, 0, 0.4) : 1 - ramp(t, s + HOP + 0.3, s + HOP + 1.5);
        pulse = Math.max(pulse, bump(cyc(t, T), (s + HOP - 0.05) / T, (s + HOP + 0.5) / T));
      }
      const kt = dx || dy || pulse ? `translate(${dx.toFixed(2)}px,${dy.toFixed(2)}px) scale(${(1 + 0.1 * pulse).toFixed(4)})` : "";
      keys.forEach((k) => setT(k, kt));
      trails.forEach((tr) => tr.forEach((p, i) => {
        setO(p, lit[i]);
        const off = (EDGE * (1 - drawn[i])).toFixed(1), s = (p as SVGElement).style;
        if (s.strokeDashoffset !== off) s.strokeDashoffset = off;
      }));
      // 2 the light across the glass
      const w = Math.min(1, Math.max(0, (t - SWEEP[0]) / (SWEEP[1] - SWEEP[0])));
      setT(band, w > 0 && w < 1 ? `translateX(${(ease(w) * 1120).toFixed(1)}px)` : "");
      setO(sweep, w > 0 && w < 1 ? bump(w, 0, 1) * 0.55 : 0);
      // the nodes breathe; the ring crawls
      breathe.forEach((b) => setT(b.n, `scale(${(1 + 0.02 * (1 - wave(t, T, b.ph, 2))).toFixed(4)})`));
      const off = (RING.dash / 2 - (2 * t) / T).toFixed(3);
      if (ring.style.strokeDashoffset !== off) ring.style.strokeDashoffset = off;
    },
    // the markup as drawn again (the added pieces, the moved key and every inline style gone), so a second mount starts clean
    reset() { svg.innerHTML = ART.svg; },
  };
}
