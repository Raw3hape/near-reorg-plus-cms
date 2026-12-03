import "server-only";
// Go deeper's posts, for every page that lists articles under it (/, /protocol, /chain-abstraction, /quantum-security): the CMS's newest live PUBLIC
// posts (./posts.ts, cached under the CMS's tags), each to its own page (/blog/<slug>) with its photo, title and excerpt. A route that reads them is
// rendered on request (the database is not reachable at build). Fewer than `n` and the section shows fewer; none (or the database out of reach) and it is not shown: nothing hard-coded fills it.
import type { Post } from "@/components/v3/blog/data";
import type { DeeperItem } from "@/components/protocol/b/parts";
import { cardType, longDate, postHref } from "./article";
import { getLivePosts } from "./posts";

/** a Go deeper item; `label` (optional): its kind as the cell shows it (/blog's categories: "Blog", "Press", "Watch") */
export type DeeperEntry = DeeperItem & { label?: string };
/** a CMS post as Go deeper lists it: the item, plus its type (story / read / watch, as the blog index types it) and its publish date */
export type DeeperPost = DeeperEntry & { type: Post["type"]; date: string };

const LABEL: Record<Post["type"], string> = { read: "Blog", story: "Press", watch: "Watch" };   // /blog's categories

/** the `n` newest live PUBLIC posts; none when the database is out of reach (`where`: the page, for the log) */
export async function latestPosts(n: number, where = "Go deeper"): Promise<DeeperPost[]> {
  try {
    return (await getLivePosts()).slice(0, n).map((p) => {
      const type = cardType(p);
      return { href: postHref(p.slug), title: p.title, body: p.excerpt?.trim() ?? "", img: p.image?.src ?? null, imgWide: p.cuts?.wide?.src ?? null, imgSquare: p.cuts?.square?.src ?? null, type, label: LABEL[type], date: longDate(p.publishedAt) };
    });
  } catch (e) {
    console.error(`[${where}] Go deeper: the CMS posts could not be read; showing the page's own items`, e);
    return [];
  }
}
