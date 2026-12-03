"use client";
// Community X's hero drawing: Figma 1237:62419 ("Fv3alt_intercambio"), communities trading people over bridges to the hub; the art, its loop and its
// parts in ./hero-live.ts. The page renders only the drawing's box (the art's viewBox, so the layout holds); the art loads after the page transition and
// the headline's words, draws its lines in, then loops (shared/iso/ArrivingIso.tsx, Dec 3). Decorative (aria-hidden): the headline carries the meaning.
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

export function HeroWeb() {
  // the art's frame: hero-art.ts ART { x: 8, y: 386, w: 1450, h: 996 } (not imported, so the art stays out of the page's first JS)
  return <ArrivingIso load={() => import("./hero-live")} viewBox="8 386 1450 996" className="cmx-web" />;
}
