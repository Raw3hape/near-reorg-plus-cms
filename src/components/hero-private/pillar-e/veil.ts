// Hero study "Pillar E"'s glass over the page (DOM, not WebGL: it has to frost the copy, which sits above the canvas). Two things, both the same
// glass as the drawing's panes (a milky film, a fine white highlight just inside its rims, its thickness mint, 1.3 px ink outlines, a soft shadow):
//   · the pane: one slab of the pillar's frosted glass standing in front of the copy's right edge. The scene (./scene.ts) places it in its world
//     and hands over its eight corners projected to the hero each frame, so it turns and drifts with the drawing's camera; here it becomes a
//     backdrop-filter clipped to the slab's outline (what is behind it, the last words of the copy and the frame's corner, really blurs) and an
//     SVG of its faces and rims;
//   · the sheets: three great panes of the same glass that rise over the whole hero, one after another, as the page scrolls on (clear, frosted,
//     deep frosted: H's three levels, compounding: each blurs what the one before it left), their top edges along the drawing's isometric axis;
//     what is left is a milky ground with the core's green glow in it, and the next section (the rail, on the same paper) comes up sharp.
// Everything here is in the hero's (.hp's) pixels; the layers are absolutely positioned in .hp above the copy, pointer-events none, and removed on
// dispose. Reduced motion: the pane stays (still), the sheets are never built (the scene fades the drawing instead).
export type P2 = [number, number];

const NS = "http://www.w3.org/2000/svg";
const TAN = Math.tan(Math.PI / 6);                    // the isometric axis: 30° off the horizontal
const ISO: P2 = [-Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)];   // a slab's thickness, seen: up and to the left
const INK = "rgba(17,17,17,0.85)";
// the deep sheet's film: milky, and toward the hero's foot the paper itself (#F5F5F5, the rail's ground), so the hand-off to the next section is seamless
const DEEP = "linear-gradient(rgba(245,246,245,0.7) 0%, rgba(245,246,245,0.7) 62%, rgba(245,245,245,0.97) 92%, #f5f5f5 100%)";

const pts = (p: P2[]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const poly = (p: P2[]) => `polygon(${p.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;
const add = (a: P2, b: P2, k = 1): P2 => [a[0] + b[0] * k, a[1] + b[1] * k];

/** the convex hull of a few points (monotone chain), clockwise on screen */
function hull(p: P2[]): P2[] {
  const s = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: P2[] = [], hi: P2[] = [];
  for (const q of s) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of [...s].reverse()) { while (hi.length > 1 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
/** a convex quad moved in by d px along each edge's normal (the highlight just inside a pane's rims) */
function inset(q: P2[], d: number): P2[] {
  const n = q.length;
  let area = 0; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = area > 0 ? 1 : -1;
  const lines = q.map((a, i) => {
    const b = q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * sgn * d, ny = (dx / l) * sgn * d;
    return { p: [a[0] + nx, a[1] + ny] as P2, d: [dx, dy] as P2 };
  });
  return q.map((_, i) => {
    const A = lines[(i + n - 1) % n], B = lines[i];
    const den = A.d[0] * B.d[1] - A.d[1] * B.d[0];
    if (Math.abs(den) < 1e-6) return B.p;
    const t = ((B.p[0] - A.p[0]) * B.d[1] - (B.p[1] - A.p[1]) * B.d[0]) / den;
    return [A.p[0] + A.d[0] * t, A.p[1] + A.d[1] * t];
  });
}

const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  parent?.appendChild(e);
  return e;
};
const layer = (hp: HTMLElement, css: Partial<CSSStyleDeclaration>) => {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "3", ...css });
  d.setAttribute("aria-hidden", "true");
  hp.appendChild(d);
  return d;
};
const svgLayer = (hp: HTMLElement, css: Partial<CSSStyleDeclaration> = {}) => {
  const s = el("svg", { "aria-hidden": "true" });
  Object.assign(s.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", overflow: "visible", pointerEvents: "none", zIndex: "3", ...css });
  hp.appendChild(s);
  return s;
};

/** the pane's eight corners, projected: f the front face (+X) [back-bottom, back-top, front-top, front-bottom], and the same four pushed back by the
 *  slab's thickness (−X) */
export type Slab = { f: P2[]; b: P2[] };

export type Veil = ReturnType<typeof veil>;
export function veil(hp: HTMLElement, opts: { reduced: boolean; lite: boolean }) {
  const ids = `pe${Math.random().toString(36).slice(2, 7)}`;
  /* ── the pane ── */
  const shadowSvg = svgLayer(hp, { filter: "blur(14px)" });
  const shadow = el("polygon", { fill: "rgba(40,36,30,0.11)" }, shadowSvg);
  const paneBack = layer(hp, {
    backdropFilter: "blur(5.5px) saturate(1.04)",
    background: "rgba(250,252,251,0.3)",
  });
  const paneSvg = svgLayer(hp);
  const defs = el("defs", {}, paneSvg);
  const grad = el("linearGradient", { id: `${ids}g`, gradientUnits: "userSpaceOnUse" }, defs);
  const st0 = el("stop", { offset: "0", "stop-color": "#0bc883", "stop-opacity": "0" }, grad);
  const st1 = el("stop", { offset: "1", "stop-color": "#0bc883", "stop-opacity": "0" }, grad);
  const sheen = el("linearGradient", { id: `${ids}s`, gradientUnits: "userSpaceOnUse" }, defs);
  el("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0.5" }, sheen);
  el("stop", { offset: "0.35", "stop-color": "#fff", "stop-opacity": "0" }, sheen);
  const faceFill = el("polygon", { fill: `url(#${ids}g)` }, paneSvg);
  const faceSheen = el("polygon", { fill: `url(#${ids}s)` }, paneSvg);
  const topF = el("polygon", { fill: "rgba(214,240,228,0.82)" }, paneSvg);
  const endF = el("polygon", { fill: "rgba(196,232,216,0.9)" }, paneSvg);
  const mint = el("polygon", { fill: "none", stroke: "rgba(170,222,199,0.9)", "stroke-width": "2.2" }, paneSvg);
  const hi = el("polygon", { fill: "none", stroke: "rgba(255,255,255,0.95)", "stroke-width": "1.4" }, paneSvg);
  const ink = el("path", { fill: "none", stroke: INK, "stroke-width": "1.3", "stroke-linejoin": "round" }, paneSvg);
  const paneEls = [shadowSvg, paneBack, paneSvg];

  /* ── the sheets: clear, frosted, deep frosted ── */
  const LEVELS = opts.lite
    ? [{ blur: 2, bg: "rgba(250,251,251,0.14)" }, { blur: 7, bg: "rgba(249,250,250,0.26)" }, { blur: 20, bg: DEEP }]
    : [{ blur: 2.5, bg: "rgba(250,251,251,0.14)" }, { blur: 9, bg: "rgba(249,250,250,0.26)" }, { blur: 30, bg: DEEP }];
  const sheets = opts.reduced ? [] : LEVELS.map((lv, i) => {
    const back = layer(hp, {
      backdropFilter: `blur(${lv.blur}px)`, background: lv.bg, display: "none",
    });
    const svg = svgLayer(hp, { display: "none" });
    const sd = el("defs", {}, svg);
    const lg = el("linearGradient", { id: `${ids}k${i}`, gradientUnits: "userSpaceOnUse" }, sd);
    el("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0.8" }, lg);
    el("stop", { offset: "1", "stop-color": "#fff", "stop-opacity": "0" }, lg);
    const catchF = el("polygon", { fill: `url(#${ids}k${i})` }, svg);       // the light caught just under the edge
    const strip = el("polygon", { fill: "rgba(208,238,224,0.85)" }, svg);  // the thickness, mint
    const hiL = el("line", { stroke: "rgba(255,255,255,0.95)", "stroke-width": "1.5" }, svg);
    const edge = el("line", { stroke: INK, "stroke-width": "1.3" }, svg);
    const back2 = el("line", { stroke: "rgba(17,17,17,0.4)", "stroke-width": "1" }, svg);
    return { back, svg, lg, catchF, strip, hiL, edge, back2, on: false, thick: 10 + i * 3 };
  });

  const setLine = (l: SVGLineElement, a: P2, b: P2) => { l.setAttribute("x1", a[0].toFixed(1)); l.setAttribute("y1", a[1].toFixed(1)); l.setAttribute("x2", b[0].toFixed(1)); l.setAttribute("y2", b[1].toFixed(1)); };

  return {
    /** the pane: its projected corners (hero px), its opacity, the green light it catches from the core (0..1) */
    pane(s: Slab, op: number, glow: number) {
      const vis = op > 0.003;
      for (const e of paneEls) e.style.display = vis ? "" : "none";
      if (!vis) return;
      for (const e of paneEls) e.style.opacity = op.toFixed(3);
      const [, bt, ft, fb] = s.f, [, tbt, tft, tfb] = s.b;
      const out = hull([...s.f, ...s.b]);
      paneBack.style.clipPath = poly(out);
      shadow.setAttribute("points", pts(out.map((q) => add(q, [-10, 16]))));
      faceFill.setAttribute("points", pts(s.f));
      faceSheen.setAttribute("points", pts(s.f));
      topF.setAttribute("points", pts([bt, tbt, tft, ft]));
      endF.setAttribute("points", pts([fb, ft, tft, tfb]));
      // the core's light: from the back end (toward the pillar), fading toward the front
      grad.setAttribute("x1", bt[0].toFixed(1)); grad.setAttribute("y1", bt[1].toFixed(1));
      grad.setAttribute("x2", ft[0].toFixed(1)); grad.setAttribute("y2", ft[1].toFixed(1));
      st0.setAttribute("stop-opacity", (0.05 + glow * 0.2).toFixed(3));
      st1.setAttribute("stop-opacity", (glow * 0.03).toFixed(3));
      sheen.setAttribute("x1", ft[0].toFixed(1)); sheen.setAttribute("y1", ft[1].toFixed(1));
      sheen.setAttribute("x2", fb[0].toFixed(1)); sheen.setAttribute("y2", fb[1].toFixed(1));
      mint.setAttribute("points", pts(inset(s.f, 1.1)));
      hi.setAttribute("points", pts(inset(s.f, 4.2)));
      hi.setAttribute("stroke", `rgba(${Math.round(255 - glow * 120)},255,${Math.round(255 - glow * 60)},0.95)`);
      // the ink: the outline, and the three edges that meet at the front top corner
      const d = (p: P2[], close = true) => `M${p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join("L")}${close ? "Z" : ""}`;
      ink.setAttribute("d", d(out) + d([tft, ft, fb], false) + d([ft, bt], false));
    },
    /** the sheets at the transition's progress p (0..1); `top` is the hero's top in the viewport (they rise over what is on screen) */
    sheets(p: number, W: number, VH: number, top: number) {
      sheets.forEach((sh, i) => {
        const u = p2IO((p - 0.02 - i * 0.2) / 0.56);
        const on = u > 0.0005;
        if (on !== sh.on) { sh.on = on; sh.back.style.display = sh.svg.style.display = on ? "" : "none"; }
        if (!on) return;
        // its top edge: a line along the isometric axis (rising to the right), from under the bottom right corner up past the top left one
        const rise = W * TAN, t = sh.thick;
        const yL = lerp(VH + rise + 40, -t - 40, u) - top;
        const A: P2 = [-60, yL + 60 * TAN], B: P2 = [W + 60, yL - (W + 60) * TAN];
        const o: P2 = [ISO[0] * t, ISO[1] * t];
        const A2 = add(A, o), B2 = add(B, o);
        sh.back.style.clipPath = poly([A2, B2, [W + 60, VH - top + 4000], [-60, VH - top + 4000]]);
        sh.strip.setAttribute("points", pts([A, B, B2, A2]));
        sh.catchF.setAttribute("points", pts([A, B, add(B, [0, 46]), add(A, [0, 46])]));
        // the catch's gradient runs along the edge's normal (its bands parallel to the edge), from the edge's middle down into the sheet
        const M: P2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], N: P2 = [Math.sin(Math.PI / 6) * 40, Math.cos(Math.PI / 6) * 40];
        sh.lg.setAttribute("x1", M[0].toFixed(1)); sh.lg.setAttribute("y1", M[1].toFixed(1));
        sh.lg.setAttribute("x2", (M[0] + N[0]).toFixed(1)); sh.lg.setAttribute("y2", (M[1] + N[1]).toFixed(1));
        setLine(sh.edge, A, B); setLine(sh.back2, A2, B2); setLine(sh.hiL, add(A, [0, 3.5]), add(B, [0, 3.5]));
      });
    },
    dispose() {
      for (const e of [...paneEls, ...sheets.flatMap((s) => [s.back, s.svg])]) e.remove();
    },
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const p2IO = (t: number) => { t = Math.min(1, Math.max(0, t)); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
