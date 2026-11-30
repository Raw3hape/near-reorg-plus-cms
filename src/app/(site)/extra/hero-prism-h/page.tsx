import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { PrismH } from "@/components/hero-private/prism-h/PrismH";

// Hero study "Prism H", the cipher prism: the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero.
// `?mat=glass|metal` picks the prism's material (glass by default), `?exit=seal|cipher` its exit (seal by default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Prism" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="prism" v="h" art={<PrismH />} />} />;
}
