import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { EngineL } from "@/components/hero-private/engine-l/EngineL";

// Hero study "Engine L", privacy as a cipher machine: the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero.
// `?mat=glass|metal` picks the machine's material (glass by default); `?exit=seal|cipher` its exit (seal by default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Engine L" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="engine" v="l" art={<EngineL />} />} />;
}
