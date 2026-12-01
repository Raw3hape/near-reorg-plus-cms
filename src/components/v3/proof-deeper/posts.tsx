"use client";
// Go deeper's CMS posts for ProofDeeper. A route that reads them (lib/blog/deeper.ts: latestPosts) wraps its page in DeeperPostsProvider, so a page built
// elsewhere (the homepage's V7Page) lists them without passing them down; ProofDeeper with no provider above it keeps its own static items.
import { createContext, useContext, type ReactNode } from "react";
import type { DeeperPost } from "@/lib/blog/deeper";

const Posts = createContext<readonly DeeperPost[] | null>(null);

export function DeeperPostsProvider({ posts, children }: { posts: readonly DeeperPost[]; children: ReactNode }) {
  return <Posts value={posts}>{children}</Posts>;
}

/** the posts provided above, or null (none provided: the static items) */
export const useDeeperPosts = () => useContext(Posts);
