"use client";
// A hero's isometric that stays out of the page transition (Dec 3, 2026). The page renders an empty <svg> of the drawing's size (its box holds the layout);
// nothing of the drawing is in the HTML or the page's first JS. After the arrival (lib/motion/arrival.ts: the transition, then the hero's words, then an
// idle slot) it loads the drawing's module, puts its markup in, sets up the loop (its make), draws the lines in (lib/motion/draw-in.ts) and only then
// starts the loop (lib/motion/loop.ts runLoop). So the curtain rises with nothing heavy to paint, and the drawing never shows half-built and stuck.
// Reduced motion: the drawing as drawn, once the page has loaded; no intro, no loop.
import { useEffect, useRef } from "react";
import { afterArrival } from "@/lib/motion/arrival";
import { drawIn, type DrawIn } from "@/lib/motion/draw-in";
import { prefersReducedMotion, runLoop, type Loop } from "@/lib/motion/loop";

/** what a drawing's module exports: its markup (scripts/iso-clean.mjs) and, for a moving one, the set-up of its loop */
export type IsoModule = {
  ART: { readonly svg: string };
  /** reads its parts from the svg (the markup is in), returns the loop; its reset puts the markup back */
  make?: (svg: SVGSVGElement) => Loop | null;
};

type Props = {
  /** () => import("./x-live"): loaded only after the arrival */
  load: () => Promise<IsoModule>;
  viewBox: string;
  className?: string;
};

export function ArrivingIso({ load, viewBox, className }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    let dead = false, stop: (() => void) | undefined, intro: DrawIn | undefined;
    const rm = prefersReducedMotion();
    (async () => {
      if (!rm) await afterArrival();
      const mod = await load();
      if (dead) return;
      svg.innerHTML = mod.ART.svg;
      if (rm) return;
      const loop = mod.make?.(svg) ?? null;
      loop?.frame(0);
      intro = drawIn(svg);
      svg.dataset.iso = "drawing";
      await intro.done;
      if (dead) return;
      svg.dataset.iso = "on";
      if (loop) stop = runLoop(svg, loop);
    })().catch(() => { /* the drawing failed to load: the box stays empty */ });
    return () => { dead = true; intro?.cancel(); stop?.(); };
    // `load` is a module-level import in every caller; it never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <svg ref={ref} className={className} viewBox={viewBox} fill="none" aria-hidden="true" focusable="false" />;
}
