"use client";
// Economics X's hero drawing: the Figma art (node 1237:56079, "R02_V3"), its loop and its parts in ./hero-live.ts. The page renders only the drawing's box
// (an empty <svg> with the art's viewBox; .ex-hx svg sizes it by its width and that ratio); the art loads after the page transition and the headline's words,
// draws its lines in, then loops (shared/iso/ArrivingIso.tsx, Dec 3). Reduced motion: the art, still.
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

export function HeroIso() {
  return (
    <div className="ex-hx" aria-hidden="true">
      {/* the frame cropped to the drawing (the floor's corners, the tall tower's top) */}
      <ArrivingIso load={() => import("./hero-live")} viewBox="88 296 1586 1146" />
    </div>
  );
}
