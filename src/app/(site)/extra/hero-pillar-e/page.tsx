import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { PillarBehind } from "@/components/hero-private/pillar-e/PillarBehind";

// Hero study "Pillar E, behind the glass": the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero, the
// pillar of study D (bigger, bleeding off the right edge) with a pane of its frosted glass standing in front of the copy's right edge, and a glass
// sheet rising over the hero as the page moves on to the rail. noindex (/extra).
export const metadata: Metadata = { title: "Hero · Pillar E" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="pillar" v="e" art={<PillarBehind />} />} />;
}
