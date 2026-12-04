import type { Metadata } from "next";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { Library } from "@/components/design-system/library/Library";

// /design-system/components: the shared components (components/ui) built from the patterns the site repeats most, shown live with the site's copy
// (components/design-system/library). A working page for the team: not in the menu, the sitemap or search.
export const metadata: Metadata = {
  title: "Design system: components",
  robots: { index: false, follow: false },
};

export default function DesignSystemComponentsPage() {
  return <BlogShell home="/"><Library /></BlogShell>;
}
