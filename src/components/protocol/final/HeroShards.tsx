"use client";
// The Protocol hero's drawing: the Figma art (1279:9272, the sharded lanes settling into one chain), its loop and its parts in ./hero-shards-live.ts. The
// page renders only the drawing's box; the art loads after the page transition and the headline's words, draws its lines in, then loops
// (shared/iso/ArrivingIso.tsx, Dec 3).
import { ArrivingIso } from "@/components/shared/iso/ArrivingIso";

// the art's view (./hero-shards-art.ts HERO_SHARDS x, y, w, h), written here so the art itself stays out of the page's first JS
const X = -14, Y = 326, W = 1636, H = 952;

/** the hero's drawing (its box keeps the drawing's proportion before the art is in) */
export function HeroShards({ className = "" }: { className?: string }) {
  return (
    <div className={`pf-art pf-shards ${className}`} style={{ aspectRatio: `${W} / ${H}` }} aria-hidden="true">
      <ArrivingIso load={() => import("./hero-shards-live")} viewBox={`${X} ${Y} ${W} ${H}`} />
    </div>
  );
}
