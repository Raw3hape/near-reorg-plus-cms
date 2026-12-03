"use client";
// The Protocol hero's drawing (Figma 1279:9272, ./hero-shards-art.ts) and its ambient loop: the sharded protocol, many lanes working in parallel and
// settling into one chain (the long block). Self-running, no scroll or pointer (src/lib/motion/loop.ts). One loop of T = 12 s:
//   - the cubes glide along their lanes like a conveyor, each lane at its own pace (lane k runs a loop of LOOP[k] drawing units per T, so every cube is
//     back on its Figma place at T). A cube fades in at the lane's back end with a small drop onto the slab, and fades out at its front end; past
//     the end it travels hidden for a moment before it comes round again. Cubes on one lane never come close enough to overlap, so the drawing's
//     painter's order holds;
//   - a mint cube that reaches its lane's end (the block's edge) settles into the chain: as it fades, its lane's slot on the block lights mint and
//     dims again; on lane 4, the slot with the coin, the coin lifts out of its slot and lands instead. Lane 4 carries two mint cubes, so the coin
//     hops twice a loop; the settles are spread over the loop (lanes 7, 2, 4, 4, 6, 1).
// At t = 0 every cube is where Figma has it and nothing is lit, so the server-rendered SVG is the loop's first frame and the reduced-motion still.
import { useRef } from "react";
import { bump, cyc, ramp, setO, setT, useLoop, type Loop } from "@/lib/motion/loop";
import { HERO_SHARDS as ART } from "./hero-shards-art";

const T = 12;
const C = Math.cos(Math.PI / 6);                 // the lanes run along (C, 0.5) in the drawing
const S0 = 22, SPAN = 478, FADE = 32;            // a cube shows from s = S0 to S0 + SPAN (its centre; the lane is 522.4 long, a cube 53.6)
const LOOP = [0, 572, 612, 548, 628, 590, 652, 566];   // lane k's conveyor loop per T, in drawing units (SPAN shown, the rest hidden)
const DROP = 10;                                 // how far a cube drops onto the slab as it fades in
const LIFT = 26;                                 // how high the coin lifts out of its slot

function make(root: HTMLElement): Loop | null {
  const q = (s: string, el: ParentNode = root) => el.querySelector<SVGGElement>(s);
  const cubes = [...root.querySelectorAll<SVGGElement>("[data-cube]")].map((el) => {
    const lane = Number(el.dataset.lane), L = LOOP[lane], p0 = Number(el.dataset.s) - S0;
    // a mint cube settles as it is half faded out: when it reaches p = SPAN - FADE / 2 (seconds into the loop)
    const at = (((SPAN - FADE / 2 - p0) % L + L) % L) / (L / T);
    return { el, lane, L, p0, green: el.dataset.cube === "g", at };
  });
  if (!cubes.length) return null;
  const lanes = [1, 2, 3, 4, 5, 6, 7].map((k) => ({
    slot: q(`[data-n="slot-${k}"] [data-n="slot-glow"]`),
    settles: cubes.filter((c) => c.green && c.lane === k).map((c) => c.at / T),
  }));
  const coin = q('[data-n="coin"]');
  // a soft beat over [a, b] seconds after a settle at phase `at` (0..1)
  const beat = (p: number, at: number, a: number, b: number) => bump(p, ((at + a / T) % 1 + 1) % 1, ((at + b / T) % 1 + 1) % 1);

  return {
    T,
    frame(t) {
      for (const c of cubes) {
        const p = c.L * cyc(t, T, c.p0 / c.L);
        if (p > SPAN) { setO(c.el, 0); continue; }
        const inn = ramp(p, 0, FADE), d = p - c.p0;
        setO(c.el, inn * (1 - ramp(p, SPAN - FADE, SPAN)));
        setT(c.el, `translate(${(C * d).toFixed(2)}px, ${(0.5 * d - DROP * (1 - inn)).toFixed(2)}px)`);
      }
      const ph = cyc(t, T);
      let lift = 0;
      lanes.forEach((l, i) => {
        let s = 0;
        for (const at of l.settles) s += beat(ph, at, -0.1, 1.7);
        if (i === 3) lift = Math.min(1, s); else setO(l.slot, Math.min(1, s) * 0.9);
      });
      setT(coin, `translate(0px, ${(-LIFT * lift).toFixed(2)}px)`);
    },
    reset() {
      root.querySelectorAll<SVGElement>("[data-cube], [data-n='slot-glow'], [data-n='coin']").forEach((el) => {
        el.style.removeProperty("transform"); el.style.removeProperty("opacity");
      });
    },
  };
}

/** the hero's drawing, inline (its box keeps the drawing's proportion before it paints) */
export function HeroShards({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, make);
  return (
    <div ref={ref} className={`pf-art pf-shards ${className}`} style={{ aspectRatio: `${ART.w} / ${ART.h}` }} aria-hidden="true">
      <svg viewBox={`${ART.x} ${ART.y} ${ART.w} ${ART.h}`} fill="none" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ART.svg }} />
    </div>
  );
}
