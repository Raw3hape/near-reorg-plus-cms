import type { Metadata } from "next";
import { og } from "@/lib/site";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { BrandX } from "@/components/brand/x/BrandX";
import { CLOSE, HERO } from "@/components/brand/content";
import { CloseScene } from "@/components/shared/CloseScene";

// near.org/brand, version X: "MVP", the one in the menu ("Brand · Logos and guidelines") (components/brand/x), the best of A, B and C made calm in the X
// pages' hand, on v3's shell, closing with the homepage's scene, the ruled grid running down into it. Copy: components/brand/content.ts.
export const metadata: Metadata = {
  title: "Brand",
  description: HERO.sub,
  alternates: { canonical: "/brand" },
  openGraph: og({ url: "/brand" }),
};

export default function BrandPage() {
  return <BlogShell home="/"><BrandX /><CloseScene sub={CLOSE.sub} primary={CLOSE.primary} secondary={CLOSE.secondary} ruled /></BlogShell>;
}
