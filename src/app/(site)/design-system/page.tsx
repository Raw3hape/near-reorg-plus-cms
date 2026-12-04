import type { Metadata } from "next";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { DesignSystem } from "@/components/design-system/DesignSystem";

// /design-system: the site's design system as it stands (tokens, every text style the menu's pages render, the components) and the draft scale to
// correct before any page changes (components/design-system). A working page for the team: not in the menu, the sitemap or search.
export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  return <BlogShell home="/"><DesignSystem /></BlogShell>;
}
