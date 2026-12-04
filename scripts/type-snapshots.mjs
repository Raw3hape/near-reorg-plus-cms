// Screenshots of every page in the menu at 390, 768, 1440 and 1920 px, for checking a type change before and after (not committed: pass an
// output folder outside the repo). Also reports pages that scroll sideways. Run with the dev server up:
//   PLAYWRIGHT=../other-repo/node_modules/playwright/index.mjs node scripts/type-snapshots.mjs /tmp/type-before
import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT ? path.resolve(process.env.PLAYWRIGHT) : "playwright");

const OUT = process.argv[2];
if (!OUT) { console.error("usage: node scripts/type-snapshots.mjs <output folder>"); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE ?? "http://localhost:3300";
const PAGES = ["/", "/protocol", "/chain-abstraction", "/quantum-security", "/economics", "/community", "/near-foundation", "/history", "/research", "/solutions",
  "/brand", "/blog", "/analytics", "/contact", "/terms", "/privacy", "/cookies"];
const WIDTHS = [390, 768, 1440, 1920];

const b = await chromium.launch();
const report = [];
for (const w of WIDTHS) {
  const ctx = await b.newContext({ viewport: { width: w, height: 1000 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  const pages = [...PAGES];
  if (w === WIDTHS[0]) {
    await p.goto(BASE + "/blog", { waitUntil: "networkidle" });
    const post = await p.evaluate(() => [...document.querySelectorAll('a[href^="/blog/"]')].map((a) => a.getAttribute("href")).find((h) => h.split("/").length === 3));
    if (post) { PAGES.push(post); pages.push(post); }
  }
  for (const route of pages) {
    try { await p.goto(BASE + route, { waitUntil: "networkidle", timeout: 60000 }); } catch (e) { console.error(route, e.message); continue; }
    const h = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 800) { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(40); }
    await p.evaluate(() => scrollTo(0, 0));
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const name = (route === "/" ? "home" : route.slice(1).replace(/\//g, "_")) + `-${w}.jpg`;
    await p.screenshot({ path: path.join(OUT, name), fullPage: true, type: "jpeg", quality: 60 });
    report.push({ route, w, overflow: over });
    if (over > 0) console.error("overflow", route, w, over);
  }
  await ctx.close();
}
await b.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
console.log("wrote", report.length, "screenshots to", OUT);
