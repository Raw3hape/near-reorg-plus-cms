import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { RelayM } from "@/components/hero-private/relay-m/RelayM";

// Hero study "Relay M", privacy as a relay through three floors (public, shielded, sealed): the homepage whole (as /), with HeroPrivate
// (components/hero-private) in place of its type-only hero. `?mat=glass|metal` picks the relay's material (glass by default); `?exit=seal|cipher`
// its exit (seal by default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Relay M" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="relay" v="m" art={<RelayM />} />} />;
}
