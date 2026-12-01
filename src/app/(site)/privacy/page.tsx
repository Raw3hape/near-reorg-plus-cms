import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { LegalPage } from "@/components/legal/LegalPage";
import { PRIVACY } from "@/components/legal/content/privacy";

// near.org/privacy (Privacy Policy): NEAR's official text (components/legal/content/privacy.ts), as pure text on v3's shell. Static; no closing scene.
export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Discovery Domain Ltd and its service providers collect, use and disclose information when you use near.org, its apps and tools, and your privacy rights.",
  alternates: { canonical: "/privacy" },
  openGraph: og({ url: "/privacy" }),
};

export default function PrivacyPage() {
  return <BlogShell home="/"><LegalPage doc={PRIVACY} path="/privacy" /></BlogShell>;
}
