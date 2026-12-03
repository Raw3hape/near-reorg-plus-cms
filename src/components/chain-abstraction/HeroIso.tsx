"use client";
// Chain Abstraction's hero drawing: the Figma art (node 1279:13117, "C4_umbral_17"), its loop and its parts in ./hero-live.ts. The page renders only the
// drawing's box (an empty <svg> with the art's viewBox, in a .pf-art box that keeps its proportion); the art loads after the page transition and the
// headline's words, draws its lines in, then loops (shared/iso/ArrivingIso.tsx, Dec 3). Reduced motion: the art, still.
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

// the frame cropped to the drawing (the floor's corners, the floating stack's top), written here so the art itself stays out of the page's first JS
const X = 80, Y = 90, W = 1508, H = 1074;

export function HeroIso() {
  return (
    <div className="pf-art pf-art--hero ca-hero__art" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true">
      <ArrivingIso load={() => import("./hero-live")} viewBox={`${X} ${Y} ${W} ${H}`} />
    </div>
  );
}
