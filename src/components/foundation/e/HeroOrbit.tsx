"use client";
// Foundation's hero drawing: the Figma art (1237:62724, "E2v3alt_orbita_terrazas"), its loop and its parts in ./orbit-live.ts. The page renders only the
// drawing's box; the art loads after the page transition and the headline's words, draws its lines in, then loops (shared/iso/ArrivingIso.tsx, Dec 3).
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

export function HeroOrbit() {
  return (
    <div className="fe-art fe-orbit" aria-hidden="true">
      {/* the Figma frame cropped to the drawing (the satellites on the sides, the globe on top) */}
      <ArrivingIso load={() => import("./orbit-live")} viewBox="100 76 1310 940" className="fe-orbit__svg" />
    </div>
  );
}
