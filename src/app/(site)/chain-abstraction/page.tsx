import type { Metadata } from "next";
import { connection } from "next/server";
import { og } from "@/lib/site";
import { deeperPosts } from "@/lib/blog/deeper";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { ChainAbstraction } from "@/components/chain-abstraction/ChainAbstraction";
import { CaClose } from "@/components/chain-abstraction/CaClose";
import { CLOSE, DEEPER_ITEMS, META } from "@/components/chain-abstraction/content";

// near.org/chain-abstraction: the reference page (near-homepage-directions.vercel.app/chain-abstraction) ported onto v3's shell, closing with the
// homepage's scene over its own ground. Copy: components/chain-abstraction/content.ts. Go deeper lists the CMS's newest posts (the reference's items
// filling any gap): rendered on request as /blog is (the database is not reachable at build), the read cached by the CMS's tags.
export const instant = false;

export const metadata: Metadata = {
  title: META.title,
  description: META.description,
  alternates: { canonical: "/chain-abstraction" },
  openGraph: og({ url: "/chain-abstraction" }),
};

export default async function ChainAbstractionPage() {
  await connection();
  const deeper = await deeperPosts(5, DEEPER_ITEMS, "chain-abstraction");   // two covers and three rows, as the reference's
  return <BlogShell home="/"><ChainAbstraction deeper={deeper} /><CaClose sub={CLOSE.sub} primary={CLOSE.primary} /></BlogShell>;
}
