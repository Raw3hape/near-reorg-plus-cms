import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { ChainAbstraction } from "@/components/chain-abstraction/ChainAbstraction";
import { CaClose } from "@/components/chain-abstraction/CaClose";
import { CLOSE, META } from "@/components/chain-abstraction/content";

// near.org/chain-abstraction: the reference page (near-homepage-directions.vercel.app/chain-abstraction) ported onto v3's shell, closing with the
// homepage's scene over its own ground. Static (Go deeper's items are the reference's). Copy: components/chain-abstraction/content.ts.
export const metadata: Metadata = {
  title: META.title,
  description: META.description,
  alternates: { canonical: "/chain-abstraction" },
  openGraph: og({ url: "/chain-abstraction" }),
};

export default function ChainAbstractionPage() {
  return <BlogShell home="/"><ChainAbstraction /><CaClose sub={CLOSE.sub} primary={CLOSE.primary} /></BlogShell>;
}
