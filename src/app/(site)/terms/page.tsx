import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { LegalPage } from "@/components/legal/LegalPage";
import { TERMS } from "@/components/legal/content/terms";

// near.org/terms (Terms of Use): NEAR's official text (components/legal/content/terms.ts), as pure text on v3's shell. Static; no closing scene.
export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms that govern your access to and use of near.org and the tools available through it.",
  alternates: { canonical: "/terms" },
  openGraph: og({ url: "/terms" }),
};

export default function TermsPage() {
  return <BlogShell home="/"><LegalPage doc={TERMS} path="/terms" /></BlogShell>;
}
