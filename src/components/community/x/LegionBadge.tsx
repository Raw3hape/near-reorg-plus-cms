"use client";
// The Legion band's badge (Figma 1226:110): the NEAR Legion shield, wings and bolt, drawn in isometric, with its ambient loop (the Dec 2 review: soft,
// meaningful, seamless; no scroll, no pointer). One period, T = 9 s, on the shared clock (@/lib/motion/loop):
//   - the badge floats: a slow vertical drift and under a degree of tilt, one swing each per loop (so the rest pose comes back at t = T);
//   - a light band sweeps the face along its stripes (lower left to upper right), clipped to the green and mint so the dark stays dark, kept faint;
//   - the charge: as the band leaves, the bolt on top lights up (its edge traced in mint), then the N in the shield takes the charge a beat later;
//   - the wings breathe out from their roots with the charge and settle back (copies of the face clipped to each wing, only ever scaled up, so the
//     drawn wing never shows from under them; the seam runs through the shield's dark ring, where it can't be seen);
//   - the green glow behind breathes with it.
// Every extra layer is served at opacity 0 (./legion-art.ts), so with reduced motion (the engine doesn't run) the badge is the Figma art, still.
import { useRef } from "react";
import { bump, cyc, ramp, setO, setT, useLoop, wave, type Loop } from "@/lib/motion/loop";
import { ART } from "./legion-art";

const T = 9;
const C = { x: 459, y: 412 };            // the badge's centre, the float's pivot
const WL = { x: 250, y: 430 }, WR = { x: 600, y: 430 };   // the wings' roots, behind the shield's sides
const N = { x: 0.7071, y: -0.7071 };     // the sheen's travel, across the stripes (which run at 45°, down to the right)

function make(root: SVGSVGElement): Loop | null {
  const q = (n: string) => root.querySelector(`[data-n="${n}"]`);
  const badge = q("logo_isometrico_v3 1"), glow = q("glow"), sheen = q("sheen"), bolt = q("bolt"), n = q("n"), wl = q("wing-l"), wr = q("wing-r");
  if (!badge || !sheen) return null;
  const scaleAt = (o: { x: number; y: number }, s: number) => `translate(${o.x}px, ${o.y}px) scale(${s.toFixed(4)}) translate(${-o.x}px, ${-o.y}px)`;
  const els = [badge, glow, sheen, bolt, n, wl, wr];
  return {
    T,
    frame(t) {
      const p = cyc(t, T);
      // float: drift and tilt, a quarter period apart so the badge sways rather than bobs
      const y = -7 * wave(t, T), r = 0.7 * wave(t, T, 0.25);
      setT(badge, `translate(${C.x}px, ${(C.y + y).toFixed(2)}px) rotate(${r.toFixed(3)}deg) translate(${-C.x}px, ${-C.y}px)`);
      // sheen: crosses the face over 0.12..0.5 of the loop, fading in and out at the edges (off the face, invisible, the rest of the time)
      const d = -700 + 1400 * ramp(p, 0.12, 0.5);
      setT(sheen, `translate(${(d * N.x).toFixed(1)}px, ${(d * N.y).toFixed(1)}px)`);
      setO(sheen, 0.34 * bump(p, 0.1, 0.52));
      // the charge: the bolt, then the N
      setO(bolt, 0.9 * bump(p, 0.46, 0.6));
      setO(n, 0.75 * bump(p, 0.53, 0.72));
      // the wings: out with the charge, back by the end of the loop
      const s = 1 + 0.014 * bump(p, 0.5, 0.96);
      setO(wl, 1); setO(wr, 1);
      setT(wl, scaleAt(WL, s)); setT(wr, scaleAt(WR, s));
      // the glow: a low breath that swells with the charge
      setO(glow, 0.5 + 0.35 * bump(p, 0.45, 0.98));
    },
    reset() {
      for (const el of els) if (el) (el as SVGElement).style.transform = "";
      for (const el of [glow, sheen, bolt, n, wl, wr]) setO(el, 0);
    },
  };
}

export default function LegionBadge({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, make);
  return (
    <svg ref={ref} className={className} viewBox={`-20 -20 ${ART.w + 40} ${ART.h + 40}`} fill="none" aria-hidden="true" focusable="false"
      dangerouslySetInnerHTML={{ __html: ART.svg }} />
  );
}
