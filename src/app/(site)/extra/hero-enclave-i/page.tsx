import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { EnclaveI } from "@/components/hero-private/enclave-i/EnclaveI";

// Hero study "Enclave I", the secure enclave made of ASCII: the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its
// type-only hero. `?mat=glass|metal` picks the chip's material (glass by default), `?exit=seal|cipher` its exit (seal by default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Enclave" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="enclave" v="i" art={<EnclaveI />} />} />;
}
