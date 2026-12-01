import "server-only";
// Go deeper's posts, for every page that lists articles under it (/, /protocol, /chain-abstraction, /quantum-security): the CMS's newest live PUBLIC
// posts (./posts.ts, cached under the CMS's tags), each to its own page (/blog/<slug>) with its photo, title and excerpt. A route that reads them is
// rendered on request (the database is not reachable at build). Fewer than `n` (or the database out of reach) and the page's own items fill the rest.
import type { Post } from "@/components/v3/blog/data";
import type { DeeperItem } from "@/components/protocol/b/parts";
import { cardType, longDate, postHref } from "./article";
import { getLivePosts } from "./posts";

/** a Go deeper item; `label` (optional): its kind as the cell shows it ("Read", "Customer story", "Watch") */
export type DeeperEntry = DeeperItem & { label?: string };
/** a CMS post as Go deeper lists it: the item, plus its type (story / read / watch, as the blog index types it) and its publish date */
export type DeeperPost = DeeperEntry & { type: Post["type"]; date: string };

const LABEL: Record<Post["type"], string> = { story: "Customer story", read: "Read", watch: "Watch" };

/** the `n` newest live PUBLIC posts; none when the database is out of reach (`where`: the page, for the log) */
export async function latestPosts(n: number, where = "Go deeper"): Promise<DeeperPost[]> {
  try {
    return (await getLivePosts()).slice(0, n).map((p) => {
      const type = cardType(p);
      return { href: postHref(p.slug), title: p.title, body: p.excerpt?.trim() ?? "", img: p.image?.src ?? null, type, label: LABEL[type], date: longDate(p.publishedAt) };
    });
  } catch (e) {
    console.error(`[${where}] Go deeper: the CMS posts could not be read; showing the page's own items`, e);
    return [];
  }
}

/** `n` items: the newest posts first, then `fill`'s (titles already listed are skipped), so the section always has its covers and rows */
export async function deeperPosts<T extends DeeperEntry>(n: number, fill: readonly T[], where?: string): Promise<(T | DeeperPost)[]> {
  const live = await latestPosts(n, where);
  const titles = new Set(live.map((p) => p.title.toLowerCase()));
  return [...live, ...fill.filter((it) => !titles.has(it.title.toLowerCase())).slice(0, Math.max(0, n - live.length))];
}
