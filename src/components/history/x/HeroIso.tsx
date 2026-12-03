"use client";
// History X's hero drawing: the Figma art (node 1202:24701, "W02c"), its loop and its parts in ./hero-live.ts. The page renders only the drawing's box (an
// empty <svg> with the art's viewBox; .hx-hero__art svg sizes it by its width and that ratio); the art loads after the page transition and the headline's
// words, draws its lines in, then loops (shared/iso/ArrivingIso.tsx, Dec 3). Reduced motion: the art, still.
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

export function HeroIso() {
  return (
    // the frame cropped to the drawing (the floor's corners, the floating cube's top)
    <ArrivingIso load={() => import("./hero-live")} viewBox="104 199 1404 1128" />
  );
}
