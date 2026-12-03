#!/usr/bin/env node
// Figma draws a dotted line as one filled path of tiny circles (~200 bytes a dot). This rewrites such paths in an ART module (scripts/iso-clean.mjs's
// output) as strokes with round caps, at the dots' own centres and size:
//   · dots that lie on an ellipse become that ellipse, dashed one dot per unit (pathLength = the dot count, stroke-dasharray "0 1"), tagged
//     data-dots="ellipse" data-count="N": shifting its stroke-dashoffset by whole units makes the dots crawl round it and land on themselves;
//   · any other run of dots becomes "M x y h0" segments (each a round dot), tagged data-dots="run".
//   node scripts/iso-dots.mjs <art.ts> [out.ts]      (in place without out.ts)
import { readFileSync, writeFileSync } from "node:fs";

const [, , inp, out = inp] = process.argv;
const src = readFileSync(inp, "utf8");
const m = /(export const ART = \{ w: [\d.]+, h: [\d.]+, svg: )(".*")( \} as const;)/s.exec(src);
let svg = JSON.parse(m[2]);
const r1 = (n) => String(Math.round(n * 10) / 10);
let nE = 0, nR = 0, before = svg.length;

svg = svg.replace(/<path d="([^"]+)"([^>]*?)\/>/g, (whole, d, rest) => {
  const fill = /fill="(#[0-9A-Fa-f]{3,6}|white|black)"/.exec(rest);
  if (!fill || /stroke=/.test(rest)) return whole;
  const subs = d.split(/(?=M)/).filter((s) => s.trim());
  if (subs.length < 8) return whole;
  const dots = [];
  for (const s of subs) {
    const n = s.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
    const size = Math.max(x1 - x0, y1 - y0);
    if (!(size > 0) || size > 7) return whole;   // not a dot: leave the path alone
    dots.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, size });
  }
  const dia = dots.reduce((a, p) => a + p.size, 0) / dots.length;
  const op = /fill-opacity="([\d.]+)"/.exec(rest);
  const paint = `stroke="${fill[1]}"${op ? ` stroke-opacity="${op[1]}"` : ""} stroke-width="${r1(dia)}" stroke-linecap="round"`;
  // on an ellipse?
  let X0 = Infinity, X1 = -Infinity, Y0 = Infinity, Y1 = -Infinity;
  for (const p of dots) { X0 = Math.min(X0, p.x); X1 = Math.max(X1, p.x); Y0 = Math.min(Y0, p.y); Y1 = Math.max(Y1, p.y); }
  const cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2, rx = (X1 - X0) / 2, ry = (Y1 - Y0) / 2;
  const onE = dots.length >= 16 && rx > 10 && ry > 5 && dots.every((p) => Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1) < 0.05);
  if (onE) {
    nE++;
    // the path starts at the ellipse's left end; the dot nearest it sets the dashes' phase (in dot units, by angle: close enough on these ellipses)
    const ang = (p) => (Math.atan2((p.y - cy) / ry, (p.x - cx) / rx) + 2 * Math.PI) % (2 * Math.PI);
    const n = dots.length, step = (2 * Math.PI) / n;
    const a0 = Math.min(...dots.map((p) => (ang(p) - Math.PI + 2 * Math.PI) % (2 * Math.PI)));
    const phase = -(a0 / step);   // the sweep flag 1 runs the arc clockwise on screen, the same way as the angle
    const dE = `M${r1(cx - rx)} ${r1(cy)}A${r1(rx)} ${r1(ry)} 0 1 1 ${r1(cx + rx)} ${r1(cy)}A${r1(rx)} ${r1(ry)} 0 1 1 ${r1(cx - rx)} ${r1(cy)}`;
    return `<path d="${dE}" ${paint} pathLength="${n}" stroke-dasharray="0 1" stroke-dashoffset="${(phase % 1).toFixed(3)}" data-dots="ellipse" data-count="${n}"/>`;
  }
  nR++;
  return `<path d="${dots.map((p) => `M${r1(p.x)} ${r1(p.y)}h0`).join("")}" ${paint} data-dots="run"/>`;
});

writeFileSync(out, src.replace(m[2], () => JSON.stringify(svg)));
console.log(`${out}: ${nE} dotted ellipses, ${nR} dot runs; svg ${(before / 1024).toFixed(1)} KB → ${(svg.length / 1024).toFixed(1)} KB`);
