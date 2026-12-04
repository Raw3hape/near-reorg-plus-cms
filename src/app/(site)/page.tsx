import type { Metadata } from "next";
import { connection } from "next/server";
import { V7Page } from "@/components/v7/V7Page";
import { DeeperPostsProvider } from "@/components/v3/proof-deeper/posts";
import { latestPosts } from "@/lib/blog/deeper";
import { og } from "@/lib/site";

// The site's first page (since Nov 25, 2026): home v10's cycling hero ("NEAR is private" + the word that rests on "by design") in home v7's order: the
// hero, then the rail ("AI is the frontend…", the side-scrolling section), then the dark Stack, then the lower page (Real Usage leads Go deeper). That
// is V7Page `top` without `stackFirst`, the same page as /home-v8 but for `turn` (Dec 2, 2026): the Stack's drawing turns in 3D with the scroll (r44's tower). Home v10 (Stack second) stays at /home-v10, v9 at /home-v9, v7 at /home-v7.
// Go deeper (v3's ProofDeeper inside V7Page) lists the CMS's newest posts first, handed down by DeeperPostsProvider (V7Page is not ours to change):
// rendered on request as /blog is (the database is not reachable at build), the read cached by the CMS's tags.
export const instant = false;

export default async function Home() {
  await connection();
  const posts = await latestPosts(21, "home");   // up to seven per filter (two covers and five rows); the CMS's posts only
  return <DeeperPostsProvider posts={posts}><V7Page top="private" turn /></DeeperPostsProvider>;
}

const TITLE = "NEAR is private, by design";   // v10's hero: "NEAR is private" + the cycling word that rests on "by design"
const DESCRIPTION = "One account, any chain, private by design. NEAR encrypts your prompts and transactions so you and your agents can think and trade in confidence.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: og({ title: TITLE, description: DESCRIPTION, url: "/" }),
};
