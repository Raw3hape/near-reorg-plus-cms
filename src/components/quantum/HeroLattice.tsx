"use client";
// Quantum Security's hero drawing: the Figma art (node 1280:185, "Q2_reticula_cilindro": the lattice behind its curved glass shield), its loop and its
// parts in ./hero-live.ts. The page renders only the drawing's box (an empty <svg> with the art's viewBox, cropped to the drawing; the box keeps its
// proportion before the art is in); the art loads after the page transition and the headline's words, draws its lines in, then loops
// (shared/iso/ArrivingIso.tsx, Dec 3). Reduced motion: the art, still.
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

// the frame cropped to the drawing (the floor's left and right corners, the wall's top, the floor's front corner), written here so the art stays out
// of the page's first JS
const X = 0, Y = 61, W = 1739, H = 1261;

export function HeroLattice({ className = "" }: { className?: string }) {
  return (
    <div className={`pf-art ${className}`} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true">
      <ArrivingIso load={() => import("./hero-live")} viewBox={`${X} ${Y} ${W} ${H}`} />
    </div>
  );
}
