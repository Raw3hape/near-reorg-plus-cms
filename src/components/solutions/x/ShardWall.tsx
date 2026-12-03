"use client";
// Solutions X, the spotlight's drawing: Confidential Intents as a glass wall (Figma 1279:8730, shard-art.ts). Behind the wall (A_lado_privado) the
// positions sit on their rows, private; through the opening in the green glass (B_muro_shard) one rail runs out to the public side (C_lado_publico),
// where the green cube rides it to the institution (D_inst_*); the dashed line from the marker dot to the tower's green light is what is disclosed.
// The ambient loop (lib/motion/loop.ts, T = 12 s, self-running, no scroll or pointer), one settlement per loop:
//   - the green cube glides down the rail to the tower; the disclosure line, retracted as it leaves, draws again from the marker to the tower's light,
//     the light pings, and the cube is taken in (fades) at the tower;
//   - meanwhile, behind the glass, a few positions hop softly in place (staggered: they move, privately);
//   - the next position leaves the front of its row (the row that the rail continues through the wall), slides through the opening (the glass and the
//     opening light up as it passes; behind the wall only the glass shows it), turns green as it comes out and settles on the drawn spot, under the
//     marker's dashed tick;
//   - its row closes up: the two cubes behind it hop one slot forward and a new one drops into the back slot. The three are identical, so the last
//     frame (cubes shifted one slot) is the drawn one: frame(T) == frame(0) == the Figma layout.
// Occlusion: the cube that crosses is drawn twice: its own cube in A (under the glass: hidden by it, as drawn) and a copy in C, above the wall, clipped
// to the opening swept forward along the rail (only what is in front of the wall, or seen through the opening, shows). The markup is the Figma art; the
// extra parts (the copy, the glows, the ping, the line's reveal mask) are added on mount and start hidden. Reduced motion: the static art. Decorative.
import { useRef } from "react";
import { useLoop, bump, ramp, setT, setO, type Loop } from "@/lib/motion/loop";
import { ART } from "./shard-art";

const NS = "http://www.w3.org/2000/svg";
const T = 12;
/** the rail's direction on screen (one unit along it), and the moves in it: one slot on a row, and the front slot to the drawn green spot */
const D: [number, number] = [0.86603, 0.5];
const SLOT = 153.1, THROUGH = 336.9, RIDE = 232;
/** the opening in the wall's face (its quad, in art units) */
const HOLE: [number, number][] = [[978.4, 493.9], [1066.8, 442.8], [1066.8, 544.9], [978.4, 596]];
/** the row the rail continues (its cubes' bottom-front corners, back to front), and the positions that hop in place, each with its window (0..1) */
const ROW = ["624.6,366.2", "757.1,442.8", "889.8,519.4"];
const HOPS: [string, number, number][] = [
  ["889.8,213.1", 0.08, 0.15], ["1022.4,442.8", 0.13, 0.2], ["491.8,442.8", 0.18, 0.25], ["1155.1,366.2", 0.23, 0.3],
  ["624.6,519.4", 0.28, 0.35], ["1022.4,289.7", 0.5, 0.57], ["757.1,289.7", 0.86, 0.93], ["889.8,366.2", 0.9, 0.97],
];
const LIGHT: [number, number] = [1517.7, 672.5];

const mv = (s: number, dy = 0) => `translate(${(D[0] * s).toFixed(2)}px,${(D[1] * s + dy).toFixed(2)}px)`;
const el = (tag: string, at: Record<string, string>) => {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, at[k]);
  return e;
};

/** groups the anonymous paths into parts (once: Strict Mode mounts twice) and adds the hidden extras; returns the parts by name */
function build(svg: SVGSVGElement) {
  const g = (n: string) => svg.querySelector<SVGGElement>(`[data-n="${n}"]`)!;
  const A = g("A_lado_privado"), B = g("B_muro_shard"), C = g("C_lado_publico"), col = g("D_inst_columna");
  if (!A || !B || !C || !col) return null;
  const top = A.parentNode as SVGGElement;
  if (!svg.querySelector(".sh-pass")) {
    // the private side: 4 rows (7 paths each), then the cubes, each starting at its right face (#302F2D)
    const kids = [...A.children].slice(28);
    let cur: SVGGElement | null = null;
    for (const k of kids) {
      if (k.getAttribute("fill") === "#302F2D") {
        const m = /^M([\d.]+) ([\d.]+)/.exec(k.getAttribute("d") ?? "");
        cur = el("g", { class: "sh-cube", "data-k": m ? `${m[1]},${m[2]}` : "" }) as SVGGElement;
        A.insertBefore(cur, k);
      }
      cur?.appendChild(k);
    }
    // the wall's glows: its green tint, stronger, and the opening lit; drawn over the wall, under the rail
    const tint = B.querySelector('[fill-opacity="0.07"]');
    if (tint) { const c = tint.cloneNode() as SVGPathElement; c.setAttribute("fill-opacity", "0.12"); c.setAttribute("class", "sh-glass"); B.appendChild(c); }
    const hole = `M${HOLE.map((p) => p.join(" ")).join("L")}Z`;
    B.appendChild(el("path", { class: "sh-hole", d: hole, fill: "#00DC8D", "fill-opacity": "0.28", stroke: "#00DC8D", "stroke-width": "2.5", "stroke-linejoin": "round" }));
    // the crossing: the opening swept down the rail (what is in front of the wall, or seen through the opening)
    const K = 900, far = HOLE.map(([x, y]) => [x + D[0] * K, y + D[1] * K]);
    const clip = el("clipPath", { id: "shard-pass", clipPathUnits: "userSpaceOnUse" });
    clip.appendChild(el("path", { d: `M${[HOLE[0], HOLE[1], far[1], far[2], far[3], HOLE[3]].map((p) => p.join(" ")).join("L")}Z` }));
    const defs = el("defs", {});
    defs.appendChild(clip);
    // the disclosure line's reveal, from the marker dot to the tower's light
    const mask = el("mask", { id: "shard-reveal", maskUnits: "userSpaceOnUse", x: "1100", y: "380", width: "480", height: "320" });
    mask.appendChild(el("path", { class: "sh-reveal", d: "M1172.8 422.4L1517.7 621.5V672.6", stroke: "white", "stroke-width": "40", fill: "none", pathLength: "1", "stroke-dasharray": "1 1" }));
    defs.appendChild(mask);
    svg.insertBefore(defs, svg.firstChild);
    // the green cube (C's paths after the rail's 7), and the copy of the crossing cube under it, both in the clipped group
    const pass = el("g", { class: "sh-pass", "clip-path": "url(#shard-pass)" });
    const gc = el("g", { class: "sh-gc" });
    [...C.children].slice(7).forEach((k) => gc.appendChild(k));
    const front = A.querySelector(`.sh-cube[data-k="${ROW[2]}"]`);
    const dk = (front?.cloneNode(true) ?? el("g", {})) as SVGGElement;
    dk.setAttribute("class", "sh-dk"); dk.removeAttribute("data-k"); dk.style.opacity = "0";
    pass.append(dk, gc);
    C.appendChild(pass);
    // the line from the marker down to the green cube, and the one from the marker to the tower (masked, to draw)
    const dashes = [...top.children].filter((k) => k.getAttribute("stroke-opacity") === "0.8");
    dashes[0]?.setAttribute("class", "sh-tick");
    const line = el("g", { class: "sh-line", mask: "url(#shard-reveal)" });
    top.insertBefore(line, dashes[1] ?? null);
    dashes.slice(1).forEach((k) => line.appendChild(k));
    // the tower's light: a brighter copy and a ping ring
    const light = col.querySelector('[fill="#00DC8D"]');
    if (light) {
      const glow = light.cloneNode() as SVGPathElement; glow.setAttribute("fill", "#8CF5CF"); glow.setAttribute("class", "sh-glow"); glow.style.opacity = "0";
      const ping = light.cloneNode() as SVGPathElement; ping.removeAttribute("fill");
      ping.setAttribute("stroke", "#00DC8D"); ping.setAttribute("stroke-width", "2.5"); ping.setAttribute("class", "sh-ping"); ping.style.opacity = "0";
      light.after(glow, ping);
    }
    svg.querySelectorAll<SVGElement>(".sh-glass, .sh-hole").forEach((e) => { e.style.opacity = "0"; });
  }
  const q = <E extends Element>(s: string) => svg.querySelector<E>(s);
  const cube = (k: string) => A.querySelector<SVGGElement>(`.sh-cube[data-k="${k}"]`);
  return {
    row: ROW.map(cube), hops: HOPS.map(([k, a, b]) => [cube(k), a, b] as const),
    gc: q<SVGGElement>(".sh-gc"), dk: q<SVGGElement>(".sh-dk"), glass: q(".sh-glass"), hole: q(".sh-hole"),
    tick: q(".sh-tick"), line: q(".sh-line"), reveal: q<SVGPathElement>(".sh-reveal"), glow: q(".sh-glow"), ping: q(".sh-ping"),
  };
}

function make(svg: SVGSVGElement): Loop | null {
  const p = build(svg);
  if (!p) return null;
  const [c1, c2, c3] = p.row;
  const scaled = (k: number) => `translate(${LIGHT[0]}px,${LIGHT[1]}px) scale(${k.toFixed(3)}) translate(${-LIGHT[0]}px,${-LIGHT[1]}px)`;
  const touched = [c1, c2, c3, p.gc, p.dk, p.tick, p.line, p.glass, p.hole, p.glow, p.ping, ...p.hops.map((h) => h[0])];

  return {
    T,
    frame(t) {
      const u = t / T;
      /* 1 · the green cube rides to the tower and is taken in; then (from 0.45) the next one comes through the wall onto the drawn spot */
      const ride = RIDE * ramp(u, 0.04, 0.36);
      const pos = THROUGH * ramp(u, 0.46, 0.74);                  // the crossing cube, from the front slot of its row
      if (u < 0.44) {
        setT(p.gc, mv(ride + 18 * ramp(u, 0.36, 0.44)));
        setO(p.gc, 1 - ramp(u, 0.35, 0.43));
      } else {
        setT(p.gc, mv(pos - THROUGH));
        setO(p.gc, ramp(pos, 55, 150));                            // turns green as it comes out of the glass
      }
      setT(p.dk, mv(pos));
      setO(p.dk, u > 0.45 && pos < THROUGH - 0.5 ? 1 : 0);        // under the green one once out; gone when it has settled
      /* 2 · the glass and the opening light as it passes */
      const lit = bump(pos / THROUGH, 0.08, 0.5) * (u > 0.45 ? 1 : 0);
      setO(p.glass, lit);
      setO(p.hole, lit * 0.9);
      /* 3 · the disclosure: the lines retract as the cube leaves, the one to the tower draws as it arrives, the light pings, the tick returns with the next */
      setO(p.tick, 1 - ramp(u, 0.04, 0.1) + ramp(u, 0.72, 0.79));
      const draw = ramp(u, 0.3, 0.42);
      setO(p.line, u < 0.3 ? 1 - ramp(u, 0.05, 0.12) : 1);
      if (p.reveal) { const o = (u < 0.3 ? 0 : 1 - draw).toFixed(3); if (p.reveal.style.strokeDashoffset !== o) p.reveal.style.strokeDashoffset = o; }
      const hit = bump(u, 0.4, 0.56);
      setO(p.glow, hit);
      const pg = ramp(u, 0.41, 0.55);
      setO(p.ping, pg > 0 && pg < 1 ? (1 - pg) * 0.9 : 0);
      setT(p.ping, scaled(1 + pg * 1.6));
      /* 4 · its row: the front cube goes with the crossing (under the glass), the two behind hop a slot forward, a new one drops in at the back */
      if (u < 0.45) { setT(c3, ""); setO(c3, 1); }
      else if (u < 0.82) { setT(c3, mv(pos)); setO(c3, pos < 140 ? 1 : 0); }
      else { const d = ramp(u, 0.82, 0.92); setT(c3, mv(-2 * SLOT, -48 * (1 - d) ** 2)); setO(c3, ramp(u, 0.82, 0.845)); }   // shows high up, then settles
      const h2 = ramp(u, 0.7, 0.79), h1 = ramp(u, 0.75, 0.84);
      setT(c2, h2 > 0 ? mv(SLOT * h2, -22 * Math.sin(Math.PI * h2)) : "");
      setT(c1, h1 > 0 ? mv(SLOT * h1, -22 * Math.sin(Math.PI * h1)) : "");
      /* 5 · behind the glass, the other positions hop in place, one after another */
      for (const [c, a, b] of p.hops) { const k = bump(u, a, b); setT(c, k > 0 ? `translate(0px,${(-16 * k).toFixed(2)}px)` : ""); }
    },
    reset() {
      for (const e of touched) if (e) { (e as SVGElement).style.transform = ""; (e as SVGElement).style.opacity = ""; }
      for (const e of [p.dk, p.glass, p.hole, p.glow, p.ping]) if (e) (e as SVGElement).style.opacity = "0";
      if (p.reveal) p.reveal.style.strokeDashoffset = "";
    },
  };
}

export function ShardWall() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, make);
  return (
    <svg ref={ref} className="sx-shard" viewBox={`0 0 ${ART.w} ${ART.h}`} fill="none" aria-hidden="true" focusable="false"
      dangerouslySetInnerHTML={{ __html: ART.svg }} />
  );
}
