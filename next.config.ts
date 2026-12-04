import type { NextConfig } from "next";
import { MOVED_POSTS } from "./src/cms/lib/posts/removed";

const nextConfig: NextConfig = {
  cacheComponents: true,
  devIndicators: false,
  partialPrefetching: true,
  // app/global-not-found.tsx: one 404 (the site's, /404-a's design) for URLs no route matches. Needed because (site) and (cms) are separate root layouts.
  experimental: { globalNotFound: true },
  // A confidential work in progress: until launch every response asks search engines not to index it (with app/robots.ts and the site layout's meta
  // robots). At launch (SITE_INDEXABLE=true, src/lib/site.ts) only the explorations, the CMS and the API keep the header (src/lib/site.ts NEVER_INDEXED).
  // Security headers for the site's routes; /admin and /api/admin get theirs from src/proxy.ts, which stays the only source there. No
  // Content-Security-Policy (embeds: YouTube, Luma, the films). X-Frame-Options only stops other sites framing ours.
  async headers() {
    const security = {
      source: "/:path((?!admin(?:/|$)|api/admin(?:/|$)).*)",
      headers: [
        { key: "Strict-Transport-Security", value: "max-age=31536000" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    };
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
    if (process.env.SITE_INDEXABLE !== "true") return [security, { source: "/:path*", headers: noindex }];
    return [security, ...["/admin/:path*", "/api/:path*", "/cms/:path*", "/r/:path*", "/extra", "/extra/:path*", "/design-system", "/design-system/:path*", "/index", "/home-v:n", "/post-:v(a|b|c|d|v)", "/blog-index-:v", "/analytics-:v", "/community-:v", "/history-:v", "/economics-:v", "/solutions-:v", "/research-:v", "/brand-:v", "/foundation-:v"]
      .map((source) => ({ source, headers: noindex }))];
  },
  // Old addresses of pages that moved: Foundation E is the Foundation page now (/near-foundation; versions A–D and F were removed), the blog's directions A–L were removed (J is /blog), and so were homes v1–v6 (v7 is "/") and the first Analytics C; History was /about (A and B are /history-a, -b). Since Nov 19, 2026 the menu's Analytics, Economics, History, Community, Solutions and Research are the X versions at the plain addresses (/<page>-x leads there); the versions they replaced are back at their letters (Analytics C /analytics-c, Economics A /economics-a, History C /history-c, Community B /community-b)
  async redirects() {
    return [
      { source: "/foundation", destination: "/near-foundation", permanent: true },
      { source: "/foundation-:v([a-f])", destination: "/near-foundation", permanent: true },
      { source: "/blog-:v([a-l])", destination: "/blog", permanent: true },
      { source: "/about", destination: "/history", permanent: true },
      { source: "/about-c", destination: "/history-c", permanent: true },
      { source: "/about-:v(a|b)", destination: "/history-:v", permanent: true },
      // the MVP versions X are the menu's pages now, at the plain addresses; their -x addresses still lead to them (not permanent: still exploring)
      { source: "/:page(analytics|community|history|economics|solutions|research)-x", destination: "/:page", permanent: false },
      { source: "/home-v:v([1-6])", destination: "/", permanent: true },
      { source: "/home-v:v([1-6])/:path*", destination: "/", permanent: true },
      // posts removed in the rebuild that have a close equivalent: one 301 straight to it, also from the old .html address (the rest answer
      // 410 in src/proxy.ts; the list is src/cms/lib/posts/removed.ts). Before the .html rule below, so that address is a single hop too.
      ...Object.entries(MOVED_POSTS).flatMap(([from, to]) => [`/blog/${from}`, `/blog/${from}.html`]
        .map((source) => ({ source, destination: `/blog/${to}`, statusCode: 301 as const }))),
      // the previous CMS's post addresses (near.org/blog/<slug>.html), still linked from around the web
      { source: "/blog/:slug([^/.]+)\\.html", destination: "/blog/:slug", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        // Tailwind for global CSS only: CSS Modules (*.module.css) keep their scoped class names.
        condition: { all: [{ not: "foreign" }, { not: { path: /\.module\.css$/ } }] },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
