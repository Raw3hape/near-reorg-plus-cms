import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { CitadelK } from "@/components/hero-private/citadel-k/CitadelK";

// Hero study "Citadel K", privacy as a district of machines on a circuit board: the homepage whole (as /), with HeroPrivate (components/hero-private)
// in place of its type-only hero. `?mat=glass|metal` picks the citadel's material (glass by default); `?exit=seal|cipher` its exit (seal by
// default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Citadel K" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="citadel" v="k" art={<CitadelK />} />} />;
}
