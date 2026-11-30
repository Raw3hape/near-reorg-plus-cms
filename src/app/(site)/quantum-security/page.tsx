import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { QuantumSecurity } from "@/components/quantum/QuantumSecurity";
import { QsClose } from "@/components/quantum/QsClose";
import { CLOSE, META } from "@/components/quantum/content";

// near.org/quantum-security: the reference page (near-homepage-directions.vercel.app/quantum-security) on v3's shell, closing with the homepage's
// scene over the forest in mist. Static: its Go deeper items are the reference's own. Copy: components/quantum/content.ts.
export const metadata: Metadata = {
  title: { absolute: META.title },
  description: META.description,
  alternates: { canonical: "/quantum-security" },
  openGraph: og({ url: "/quantum-security" }),
};

export default function QuantumSecurityPage() {
  return <BlogShell home="/"><QuantumSecurity /><QsClose sub={CLOSE.sub} primary={CLOSE.primary} /></BlogShell>;
}
