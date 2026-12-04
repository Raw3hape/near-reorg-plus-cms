import type { Metadata } from "next";
import { BlogShell } from "@/components/v3/blog/BlogShell";
import { ProposedSystem } from "@/components/design-system/proposed/ProposedSystem";

// /design-system/proposed: the type research and the proposal applied (components/design-system/proposed), the other side of /design-system's switcher.
// A working page for the team: not in the menu, the sitemap or search.
export const metadata: Metadata = {
  title: "Design system: proposal",
  robots: { index: false, follow: false },
};

export default function DesignSystemProposedPage() {
  return <BlogShell home="/"><ProposedSystem /></BlogShell>;
}
