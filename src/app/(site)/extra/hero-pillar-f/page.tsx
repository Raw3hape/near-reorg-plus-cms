import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { PillarCol } from "@/components/hero-private/pillar-f/PillarCol";

// Hero study "Pillar F, the column is the page": the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero.
// The column splits the hero (legible copy left, private glass right) and, during the hold, becomes the rail's line. noindex (/extra).
export const metadata: Metadata = { title: "Hero · Pillar F" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="pillar" v="f" art={<PillarCol />} />} />;
}
