import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { PillarCore } from "@/components/hero-private/pillar-g/PillarCore";

// Hero study "Pillar G, into the core": the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero: Pillar D's
// glass with depth (cursor tilt, a foreground shard, light on the paper) and a dolly through the three panes into the core as the exit. noindex (/extra).
export const metadata: Metadata = { title: "Hero · Pillar G" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="pillar" v="g" art={<PillarCore />} />} />;
}
