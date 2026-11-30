import type { Metadata } from "next";
import { V7Page } from "@/components/v7/V7Page";
import { HeroPrivate } from "@/components/hero-private/HeroPrivate";
import { VaultJ } from "@/components/hero-private/vault-j/VaultJ";

// Hero study "Vault J", privacy as a sealed box: the homepage whole (as /), with HeroPrivate (components/hero-private) in place of its type-only hero.
// `?mat=glass|metal` picks the vault's material (glass by default); `?exit=seal|cipher` its exit (seal by default). noindex (/extra).
export const metadata: Metadata = { title: "Hero · Vault" };

export default function Page() {
  return <V7Page top="private" privHero={<HeroPrivate fig="vault" v="j" art={<VaultJ />} />} />;
}
