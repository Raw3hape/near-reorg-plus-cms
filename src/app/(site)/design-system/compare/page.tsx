import type { Metadata } from "next";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { Compare } from "@/components/design-system/compare/Compare";

// /design-system/compare: the components whose type is broken today next to their fix (components/design-system/compare), the third view of
// /design-system's switcher. A working page for the team: not in the menu, the sitemap or search.
export const metadata: Metadata = {
  title: "Design system: before / after",
  robots: { index: false, follow: false },
};

export default function DesignSystemComparePage() {
  return <BlogShell home="/"><Compare /></BlogShell>;
}
