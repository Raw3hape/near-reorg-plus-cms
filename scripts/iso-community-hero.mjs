#!/usr/bin/env node
// Builds the Community hero's drawing (Figma 1237:62419, "Fv3alt_intercambio") into src/components/community/x/hero-art.ts:
//   node scripts/iso-community-hero.mjs <export.svg> [out.ts]
// iso-clean.mjs's job, plus what this drawing needs to be light and to move (the raw export is 420 KB, nearly all of it dots):
//   - every dotted line / orbit (each dot exported as its own little circle path) becomes one path of zero-length subpaths with round caps, at the
//     dots' exact centres ("M x y h0" per dot): the same picture at a few % of the size;
//   - the satellites' two small rings are redrawn as dashed ellipses (pathLength = their dot count, dash "0 1") so their dots can crawl round;
//   - the orbit nodes (the black dots) are circles; the outer orbit's four are put exactly at 45° + k·90° of their ellipse so a quarter turn is seamless;
//   - each sphere (shadow, fill, masked shading, outline, scattered through the export) is regrouped: <g data-n="sphN"> (its contact shadow, when it
//     has one, in <g data-n="shd-sphN"> just before it), circles instead of 8-curve paths, the shading clipped by a circle;
//   - each glass arch (vidrio_XX) gets three extra paths: glow-XX (its top face, emerald, opacity 0), glint-XX (the green band's centre line, a short
//     light dash, opacity 0) and ride-XX (the top face's centre line, unpainted: the line a sphere rolls along).
// The coordinates are rounded to 0.1 and the viewBox is cropped to the art (the export's frame is mostly empty paper above it).
import { readFileSync, writeFileSync } from "node:fs";

const [, , inp, out = "src/components/community/x/hero-art.ts"] = process.argv;
if (!inp) { console.error("usage: iso-community-hero.mjs <export.svg> [out.ts]"); process.exit(1); }
const src = readFileSync(inp, "utf8");
const P = "community-";

const r1 = (v) => { const r = Math.round(v * 10) / 10; return Object.is(r, -0) ? "0" : String(r); };
const nums = (d) => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) || []).map(Number);
const roundD = (d) => d.replace(/-?\d*\.\d+(?:e-?\d+)?|-?\d+(?:e-?\d+)?/g, (n) => r1(Number(n)));
/** a path element's attributes, without its id, rounded */
const clean = (el) => el.replace(/ id="[^"]*"/, "").replace(/ d="([^"]*)"/, (_, d) => ` d="${roundD(d)}"`).replace(/\n/g, "");
const slice = (a, b) => { const i = src.indexOf(a), j = b ? src.indexOf(b, i) : src.length; if (i < 0 || j < 0) throw new Error("missing " + a); return src.slice(i, j); };
const pathsIn = (s) => [...s.matchAll(/<path [^>]*\/>/g)].map((m) => m[0]);
const attr = (el, k) => new RegExp(` ${k}="([^"]*)"`).exec(el)?.[1];

/** a dot path's dots: centre and radius of each subpath (each a little circle) */
function dots(d) {
  return d.split(/(?=M)/).map((sp) => {
    const n = nums(sp), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: (x1 - x0 + y1 - y0) / 4 };
  });
}
const isDots = (el) => attr(el, "fill") === "#111111";
function dotPath(el) {
  const ds = dots(attr(el, "d")), op = attr(el, "fill-opacity") ?? "1";
  if (ds.length === 1) return `<circle cx="${r1(ds[0].x)}" cy="${r1(ds[0].y)}" r="${r1(ds[0].r)}" fill="#111111"/>`;
  const d = ds.map((p) => `M${r1(p.x)} ${r1(p.y)}h0`).join("");
  return `<path d="${d}" stroke="#111111" stroke-opacity="${op}" stroke-width="${r1(ds[0].r * 2)}" stroke-linecap="round"/>`;
}

/* ── A2: the orbits. The outer one's four nodes go exactly on 45° + k·90° of their ellipse ── */
const a2 = pathsIn(slice('<g id="A2_orbitas">', '<g id="B_plataformas">'));
const outerDots = dots(attr(a2.find((e) => attr(e, "id") === "Vector_2"), "d"));
const ell = (ds) => { const x = ds.map((p) => p.x), y = ds.map((p) => p.y);
  return { cx: (Math.min(...x) + Math.max(...x)) / 2, cy: (Math.min(...y) + Math.max(...y)) / 2, rx: (Math.max(...x) - Math.min(...x)) / 2, ry: (Math.max(...y) - Math.min(...y)) / 2 }; };
const ME = ell(dots(attr(a2.find((e) => attr(e, "id") === "Vector"), "d")));
const OE = ell(outerDots);
let A2 = "";
for (const el of a2) {
  const ds = dots(attr(el, "d"));
  if (ds.length === 1) {   // an outer node: snap it onto its 45° spot
    const a = Math.atan2((ds[0].y - OE.cy) / OE.ry, (ds[0].x - OE.cx) / OE.rx), q = Math.round((a - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4;
    A2 += `<circle data-n="node-o" cx="${r1(OE.cx + OE.rx * Math.cos(q))}" cy="${r1(OE.cy + OE.ry * Math.sin(q))}" r="${r1(ds[0].r)}" fill="#111111"/>`;
  } else A2 += dotPath(el);
}
A2 = `<g data-n="A2_orbitas">${A2}</g>`;

/* ── B: the platforms (their dotted top rings as dots) ── */
const B = `<g data-n="B_plataformas">${pathsIn(slice('<g id="B_plataformas">', '<g id="A3_construccion_arcos">')).map((e) => (isDots(e) ? dotPath(e) : clean(e))).join("")}</g>`;

/* ── A3: the arches' construction dots; its two nodes sit on the middle orbit and sway along it ── */
const A3 = `<g data-n="A3_construccion_arcos">${pathsIn(slice('<g id="A3_construccion_arcos">', '<g id="C_arcos">')).map((e) => {
  const p = dotPath(e); return p.startsWith("<circle") ? p.replace("<circle", '<circle data-n="node-m"') : p;
}).join("")}</g>`;

/* ── C: the arches, with glow / glint / ride added to each glass ── */
/** a closed "M A C C L C C L Z" ribbon: its two long edges as point lists (7 points each), the second reversed so both run A's way */
function ribbon(d) {
  const segs = d.match(/[MCLZ][^MCLZ]*/g).map((s) => ({ c: s[0], n: nums(s) }));
  const pts = (i, j) => segs.slice(i, j).flatMap((s) => { const o = []; for (let k = 0; k < s.n.length; k += 2) o.push([s.n[k], s.n[k + 1]]); return o; });
  const e1 = pts(0, 3), e2 = pts(3, 6).reverse();   // M + 2 C = 7 points; L + 2 C = 7 points (reversed)
  if (e1.length !== 7 || e2.length !== 7) throw new Error("not a ribbon: " + d.slice(0, 60));
  return [e1, e2];
}
const mid = ([a, b]) => a.map((p, i) => [(p[0] + b[i][0]) / 2, (p[1] + b[i][1]) / 2]);
const curve = (p) => `M${r1(p[0][0])} ${r1(p[0][1])}C${p.slice(1, 4).flat().map(r1).join(" ")} ${p.slice(4).flat().map(r1).join(" ")}`;
let C = slice('<g id="C_arcos">', '<g id="D_esferas">');
C = C.slice(0, C.lastIndexOf("</g>") + 4);
C = C.replace(/<g id="(vidrio_(\w\w))">([\s\S]*?)<\/g>/g, (_, name, k, body) => {
  const els = pathsIn(body);
  const top = els.find((e) => attr(e, "fill") === "#00DC8D" && /L/.test(attr(e, "d")) && Number(attr(e, "fill-opacity")) >= 0.12 && Number(attr(e, "fill-opacity")) < 0.5 && nums(attr(e, "d")).length === 30);
  const band = els.find((e) => attr(e, "fill-opacity") === "0.9" && attr(e, "fill") === "#00DC8D");
  const ride = mid(ribbon(attr(top, "d")));
  let glint = mid(ribbon(attr(band, "d")));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (dist(glint[0], ride[0]) > dist(glint[6], ride[0])) glint = glint.reverse();   // both run the same way (outer platform to hub, or back)
  const extra = {
    glow: `<path data-n="glow-${k}" d="${roundD(attr(top, "d"))}" fill="#00DC8D" opacity="0"/>`,
    glint: `<path data-n="glint-${k}" d="${curve(glint)}" pathLength="100" stroke="#E9FFF5" stroke-width="5" stroke-linecap="round" stroke-dasharray="9 300" opacity="0"/>`,
    ride: `<path data-n="ride-${k}" d="${curve(ride)}"/>`,
  };
  const out = els.map((e) => clean(e) + (e === top ? extra.glow : "")).join("");
  return `<g data-n="${name}">${out}${extra.glint}${extra.ride}</g>`;
});
C = C.replace(/<g id="(abrazadera\w*)">/g, '<g data-n="$1">').replace(/<path [^>]*\/>/g, (e) => (e.includes(" id=") ? clean(e) : e)).replace(/<g id="C_arcos">/, '<g data-n="C_arcos">').replace(/\n/g, "");

/* ── D / E: the spheres, regrouped ── */
const circleOf = (d) => { const n = nums(d), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, r: (Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys)) / 4 }; };
const defs = [];
/** parses a run of the export's sphere markup into its items (paths and clip groups), in order */
function items(s) {
  const re = /<g id="Clip path group[^"]*">[\s\S]*?<\/mask>\s*<g mask="[^"]*">\s*(<path [^>]*\/>)\s*<\/g>\s*<\/g>|<path [^>]*\/>|<g id="(Group \d+)">|<\/g>/g;
  const o = []; let m;
  while ((m = re.exec(s))) {
    if (m[0].startsWith("<g id=\"Clip")) o.push({ t: "shade", name: /<g id="(sph\d+)"/.exec(m[0])[1], el: m[1] });
    else if (m[2]) o.push({ t: "open" }); else if (m[0] === "</g>") o.push({ t: "close" });
    else o.push({ t: "path", el: m[0] });
  }
  return o;
}
function spheres(s) {
  let html = "", cur = null, shadow = null;
  const flush = () => {
    if (!cur || !cur.fill || !cur.shade || !cur.stroke) return;
    const c = circleOf(attr(cur.fill, "d")), id = `${P}clip-${cur.name}`;
    defs.push(`<clipPath id="${id}"><circle cx="${r1(c.x)}" cy="${r1(c.y)}" r="${r1(c.r)}"/></clipPath>`);
    // the shading: everything off the light's circle (a big rect less that circle in the export), cut to the sphere
    const hole = circleOf(attr(cur.shade.el, "d").split(/(?=M)/)[1]), b = c.r + 2;
    const sd = `M${r1(c.x - b)} ${r1(c.y - b)}h${r1(2 * b)}v${r1(2 * b)}h${r1(-2 * b)}z` +
      `M${r1(hole.x - hole.r)} ${r1(hole.y)}a${r1(hole.r)} ${r1(hole.r)} 0 1 0 ${r1(2 * hole.r)} 0a${r1(hole.r)} ${r1(hole.r)} 0 1 0 ${r1(-2 * hole.r)} 0z`;
    const circ = (extra) => `<circle cx="${r1(c.x)}" cy="${r1(c.y)}" r="${r1(c.r)}" ${extra}/>`;
    if (shadow) html += `<g data-n="shd-${cur.name}">${clean(shadow)}</g>`;
    html += `<g data-n="${cur.name}" data-c="${r1(c.x)} ${r1(c.y)} ${r1(c.r)}">${circ(`fill="${attr(cur.fill, "fill")}"`)}` +
      `<path d="${sd}" fill-rule="evenodd" fill="${attr(cur.shade.el, "fill")}" fill-opacity="${attr(cur.shade.el, "fill-opacity")}" clip-path="url(#${id})"/>` +
      `${circ('stroke="#111111" stroke-width="1.8"')}</g>`;
    cur = null; shadow = null;
  };
  for (const it of items(s)) {
    if (it.t === "shade") { cur = cur || {}; cur.shade = it; cur.name = it.name; flush(); continue; }
    if (it.t !== "path") continue;
    const el = it.el;
    if (isDots(el)) { html += dotPath(el); continue; }
    if (attr(el, "fill") === "#B8B3AD") { shadow = el; continue; }
    if (attr(el, "stroke") === "#111111") { cur = cur || {}; cur.stroke = el; flush(); continue; }
    cur = cur || {}; cur.fill = el; flush();
  }
  return html;
}
const D = `<g data-n="D_esferas">${spheres(slice('<g id="D_esferas">', '<g id="E_satelites">'))}</g>`;
// the satellites: a sphere, its ring (redrawn as a dashed ellipse so its dots can crawl), its tether to an orbit and the tether's node
let E = "";
for (const grp of ["Group 242", "Group 241"]) {
  const s = slice(`<g id="${grp}">`, grp === "Group 242" ? '<g id="Group 241">' : "<defs>");
  let body = spheres(s);
  const dp = pathsIn(s.replace(/<g id="Clip path group[\s\S]*?<\/g>\s*<\/g>/g, "")).filter(isDots);
  const ring = dp.find((e) => dots(attr(e, "d")).length > 20), rest = dp.filter((e) => e !== ring);
  const rd = dots(attr(ring, "d")), xs = rd.map((p) => p.x), ys = rd.map((p) => p.y);
  const e = { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2, rx: (Math.max(...xs) - Math.min(...xs)) / 2, ry: (Math.max(...ys) - Math.min(...ys)) / 2 };
  const h = ((e.rx - e.ry) / (e.rx + e.ry)) ** 2, per = Math.PI * (e.rx + e.ry) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  const n = Math.round(per / 13.45), sph = /data-n="(sph\d+)"/.exec(body)[1];
  body = body.replace(/<path d="[^"]*"[^>]*stroke-opacity="0.5"[^>]*\/>/g, "");   // the ring's and tether's dots: redrawn below
  E += `<g data-n="sat-${sph}">${body}<ellipse data-n="ring-${sph}" cx="${r1(e.cx)}" cy="${r1(e.cy)}" rx="${r1(e.rx)}" ry="${r1(e.ry)}" pathLength="${n}" ` +
    `stroke="#111111" stroke-opacity="0.5" stroke-width="${r1(rd[0].r * 2)}" stroke-linecap="round" stroke-dasharray="0 1"/>${rest.map(dotPath).join("")}</g>`;
}
E = `<g data-n="E_satelites">${E}</g>`;

const svg = A2 + B + A3 + C + D + E + `<defs>${defs.join("")}</defs>`;
// the crop: the art's own extent (the outer orbit, the satellites), a little paper round it
const VB = { x: 8, y: 386, w: 1450, h: 996 };
const head = `// Generated by scripts/iso-community-hero.mjs from the Figma export of 1237:62419 (Fv3alt_intercambio); edit in Figma and re-run, don't hand-edit.\n`;
const ts = head + `export const ART = { x: ${VB.x}, y: ${VB.y}, w: ${VB.w}, h: ${VB.h}, svg: ${JSON.stringify(svg)} } as const;\n` +
  `/** the outer orbit (its four nodes glide along it) */\nexport const ORBIT = { cx: ${r1(OE.cx)}, cy: ${r1(OE.cy)}, rx: ${r1(OE.rx)}, ry: ${r1(OE.ry)} } as const;\n` +
  `/** the middle orbit (the arches' two construction nodes sway along it) */\nexport const MID = { cx: ${r1(ME.cx)}, cy: ${r1(ME.cy)}, rx: ${r1(ME.rx)}, ry: ${r1(ME.ry)} } as const;\n`;
writeFileSync(out, ts);
console.log(`${out}: ${(ts.length / 1024).toFixed(1)} KB (from ${(src.length / 1024).toFixed(1)} KB)`);
