import type { Metadata } from "next";
import { connection } from "next/server";
import { og } from "@/lib/site";
import { deeperPosts } from "@/lib/blog/deeper";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { QuantumSecurity } from "@/components/quantum/QuantumSecurity";
import { QsClose } from "@/components/quantum/QsClose";
import { CLOSE, DEEPER, META } from "@/components/quantum/content";

// near.org/quantum-security: the reference page (near-homepage-directions.vercel.app/quantum-security) on v3's shell, closing with the homepage's
// scene over the forest in mist. Copy: components/quantum/content.ts. Go deeper lists the CMS's newest posts (the reference's items filling any gap):
// rendered on request as /blog is (the database is not reachable at build), the read cached by the CMS's tags.
export const instant = false;

export const metadata: Metadata = {
  title: { absolute: META.title },
  description: META.description,
  alternates: { canonical: "/quantum-security" },
  openGraph: og({ url: "/quantum-security" }),
};

export default async function QuantumSecurityPage() {
  await connection();
  const deeper = await deeperPosts(4, DEEPER, "quantum-security");   // two covers and two rows, as the reference's
  return <BlogShell home="/"><QuantumSecurity deeper={deeper} /><QsClose sub={CLOSE.sub} primary={CLOSE.primary} /></BlogShell>;
}
