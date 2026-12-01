import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { LegalPage } from "@/components/legal/LegalPage";
import { COOKIES } from "@/components/legal/content/cookies";

// near.org/cookies (Cookie Policy): NEAR's official text (components/legal/content/cookies.ts), as pure text on v3's shell. Static; no closing scene.
export const metadata: Metadata = {
  title: "Cookie Policy",
  description: "How near.org uses cookies and similar technologies, what they are for, and how you can manage them.",
  alternates: { canonical: "/cookies" },
  openGraph: og({ url: "/cookies" }),
};

export default function CookiesPage() {
  return <BlogShell home="/"><LegalPage doc={COOKIES} path="/cookies" /></BlogShell>;
}
