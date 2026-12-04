// Regenerates /design-system's data (src/components/design-system/data): every text style the menu's pages render, measured in the browser at 1440, 768
// and 390 px (type-audit.json), every Kepler accent against the text it sits in (kepler-audit.json), and where the font sizes come from in the files those pages load (token-audit.json).
// Run with the dev server up (BASE=http://localhost:3300 by default) and Playwright installed: node scripts/design-system-audit.mjs
// Playwright is not a dependency here; point PLAYWRIGHT at any install's index.mjs (e.g. PLAYWRIGHT=../other-repo/node_modules/playwright/index.mjs).
import fs from "node:fs";
import path from "node:path";
const { chromium } = await import(process.env.PLAYWRIGHT ? path.resolve(process.env.PLAYWRIGHT) : "playwright");
const SRC = path.resolve(import.meta.dirname, "../src") + "/";
const OUT = SRC + "components/design-system/data/";

// ── 1 · measure in the browser
const BASE = process.env.BASE ?? "http://localhost:3300";
let pages = ["/", "/protocol", "/chain-abstraction", "/quantum-security", "/economics", "/community", "/near-foundation", "/history", "/research", "/solutions", "/brand", "/blog", "/analytics", "/contact", "/terms", "/privacy", "/cookies"];
const b = await chromium.launch();
const out = [];
for (const w of [1440, 768, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  if (w === 1440) {
    await p.goto(BASE + "/blog", { waitUntil: "networkidle" });
    const post = await p.evaluate(() => [...document.querySelectorAll('a[href^="/blog/"]')].map(a => a.getAttribute("href")).find(h => h.split("/").length === 3));
    if (post) pages.push(post);
  }
  for (const path of pages) {
    try { await p.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }); } catch (e) { console.error(path, e.message); continue; }
    const h = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 800) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(60); }
    const rows = await p.evaluate(() => {
      const res = [];
      // Kepler accents: the rules that set them (the ones that apply at this width) and the text they sit in
      const KP = ["font-family", "font-size", "font-weight", "letter-spacing", "line-height"];
      const css = [];
      const walk = (list) => { for (const r of list) {
        if (r.media && !matchMedia(r.media.mediaText).matches) continue;
        if (r.selectorText && KP.some((k) => r.style.getPropertyValue(k))) css.push(r);
        else if (r.cssRules) walk(r.cssRules);
      } };
      for (const ss of document.styleSheets) { try { walk(ss.cssRules); } catch { /* cross-origin */ } }
      const isK = (n) => /kepler/i.test(getComputedStyle(n).fontFamily.split(",")[0]);
      const kepler = (el) => {
        const chain = []; let n = el;
        while (n.parentElement && isK(n)) { chain.push(n); n = n.parentElement; }
        const rules = [];
        for (const r of css) {
          if (!chain.some((c) => { try { return c.matches(r.selectorText); } catch { return false; } })) continue;
          const decl = KP.filter((k) => r.style.getPropertyValue(k)).map((k) => `${k}: ${r.style.getPropertyValue(k)}`).join("; ");
          if (!rules.includes(r.selectorText + " { " + decl + " }")) rules.push(r.selectorText + " { " + decl + " }");
        }
        const last = chain[chain.length - 1];
        while (n.parentElement && n.textContent.trim() === last.textContent.trim()) n = n.parentElement; // skip word wrappers
        const pcs = getComputedStyle(n);
        return { pfs: parseFloat(pcs.fontSize), ptag: n.tagName.toLowerCase(), pcls: (typeof n.className === "string" ? n.className : "").split(" ")[0],
          ptext: n.textContent.replace(/\s+/g, " ").trim().slice(0, 120), atext: chain[chain.length - 1].textContent.replace(/\s+/g, " ").trim(),
          acls: (typeof chain[chain.length - 1].className === "string" ? chain[chain.length - 1].className : "").split(" ")[0], rawlh: getComputedStyle(chain[chain.length - 1]).lineHeight, rules: rules.slice(-6) };
      };
      const all = document.querySelectorAll("body *");
      for (const el of all) {
        if (el.closest("svg, script, style, noscript, [aria-hidden=true] svg, .sp-root, #siteping")) continue;
        const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").replace(/\s+/g, " ").trim();
        if (!own) continue;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        const r = el.getBoundingClientRect(); if (r.width === 0 && r.height === 0) continue;
        if (el.classList.contains("sr-only")) continue;
        // walk up to the nearest component-ish ancestor with a class for context
        let sec = el.closest("section, header, footer, nav, main > div, article");
        const secId = sec ? (sec.id || (typeof sec.className === "string" ? sec.className.split(" ")[0] : "") || sec.tagName.toLowerCase()) : "";
        const heading = el.closest("h1,h2,h3,h4,h5,h6");
        const btn = el.closest("button, a[class*=btn], a[class*=button], a[class*=Button], [role=button], .cta, [class*=cta]");
        res.push({
          tag: el.tagName.toLowerCase(), h: heading ? heading.tagName.toLowerCase() : "", btn: !!btn,
          cls: (typeof el.className === "string" ? el.className : "").slice(0, 80),
          sec: secId.slice(0, 40),
          fs: parseFloat(cs.fontSize), lh: cs.lineHeight, ls: cs.letterSpacing, fw: cs.fontWeight, fst: cs.fontStyle,
          ff: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(), tt: cs.textTransform,
          text: own.slice(0, 60),
          k: /kepler/i.test(cs.fontFamily.split(",")[0]) ? kepler(el) : undefined,
        });
      }
      return res;
    });
    for (const r of rows) out.push({ page: path, w, ...r });
    console.error(w, path, rows.length);
  }
  await ctx.close();
}
await b.close();
const rows = out;

// ── 2 · group into styles

const fam = f => /mono/i.test(f) ? "mono" : /kepler/i.test(f) ? "kepler" : /book/i.test(f) ? "book" : /montreal/i.test(f) ? "regular" : f;
const role = r => {
  if (fam(r.ff) === "kepler") return "accent";
  if (/^h[1-6]$/.test(r.h)) return r.h;
  if (r.btn) return "button";
  if (r.tt === "uppercase" || fam(r.ff) === "mono") return "label";
  if (r.fs >= 26) return "display";
  if (r.fs > 18) return "lede";
  if (r.fs >= 15.5) return "body";
  if (r.fs >= 13.5) return "small";
  return "caption";
};
const r1 = x => Math.round(x * 10) / 10, r3 = x => Math.round(x * 1000) / 1000;
const m = new Map();
for (const r of rows) { const k = [r.page, r.tag, r.cls, r.text].join("|"); if (!m.has(k)) m.set(k, {}); m.get(k)[r.w] = r; }
const agg = {};
for (const v of m.values()) {
  const d = v[1440] || v[768] || v[390], tab = v[768], ph = v[390];
  const ro = role(d);
  const lh = parseFloat(d.lh), ls = d.ls === "normal" ? 0 : parseFloat(d.ls);
  const it = { d: v[1440] ? r1(v[1440].fs) : null, t: tab ? r1(tab.fs) : null, m: ph ? r1(ph.fs) : null, fam: fam(d.ff), w: +d.fw, i: d.fst === "italic", up: d.tt === "uppercase",
    tr: r3(ls / d.fs), lh: lh ? Math.round(lh / d.fs * 100) / 100 : null };
  const sig = [it.d, it.t, it.m, it.fam, it.w, it.i, it.up, it.tr, it.lh].join("|");
  agg[ro] ??= {}; const a = (agg[ro][sig] ??= { ...it, n: 0, pages: new Set(), ex: [] });
  a.n++; a.pages.add(d.page);
  if (a.ex.length < 3 && !a.ex.some(e => e.page === d.page)) a.ex.push({ page: d.page, cls: d.cls.split(" ")[0], text: d.text.slice(0, 48) });
}
const ORDER = ["h1", "h2", "display", "accent", "h3", "h4", "lede", "body", "small", "button", "label", "caption"];
const typeOut = ORDER.filter(r => agg[r]).map(r => ({ role: r, variants: Object.values(agg[r]).map(a => ({ ...a, pages: [...a.pages] })).sort((a, b) => b.n - a.n || (b.d ?? 0) - (a.d ?? 0)) }));
fs.writeFileSync(OUT + "type-audit.json", JSON.stringify({ measured: new Date().toISOString().slice(0, 10), widths: [1440, 768, 390], pages: [...new Set(rows.map(r => r.page))], roles: typeOut }));

// ── 2b · the Kepler accent: one row per use (page + the element it sits in), its size against that element's at each width

const kUse = new Map();
for (const r of rows) {
  if (!r.k) continue;
  // one element per word or per letter (the home hero spells its word letter by letter): key letters on their element, then spell them out
  const letter = r.text.length === 1, word = letter ? "" : r.text.length < r.k.atext.length ? r.text : r.k.atext;
  const key = [r.page, r.k.pcls, r.k.acls, word].join("|");
  const u = kUse.get(key) ?? { page: r.page, ptag: r.k.ptag, pcls: r.k.pcls, acls: r.k.acls, ptext: r.k.ptext, atext: word.slice(0, 60), w: +r.fw, sizes: {}, rules: [] };
  if (letter && r.w === 1440) u.atext += r.text;
  u.sizes[r.w] = { a: r1(r.fs), p: r1(r.k.pfs), tr: r3((r.ls === "normal" ? 0 : parseFloat(r.ls)) / r.fs), lh: r.k.rawlh === "normal" ? "normal" : r3(parseFloat(r.k.rawlh) / r.fs) };
  if (r.w === 1440 || !u.rules.length) u.rules = r.k.rules;
  kUse.set(key, u);
}
const kOut = [...kUse.values()].map(u => {
  const s = u.sizes[1440] ?? u.sizes[768] ?? u.sizes[390];
  const kind = /face|spec/.test(u.acls) ? "specimen" : u.atext.split(" ").length > 5 ? "text" : "accent";
  return { ...u, ratio: Math.round((s.a / s.p) * 100) / 100, tr: s.tr, lh: s.lh, kind };
}).sort((a, b) => a.kind.localeCompare(b.kind) || b.ratio - a.ratio || a.page.localeCompare(b.page));
fs.writeFileSync(OUT + "kepler-audit.json", JSON.stringify({ measured: new Date().toISOString().slice(0, 10), uses: kOut }));

// ── 3 · the files the pages load

const routes = ["page.tsx", "protocol", "chain-abstraction", "quantum-security", "economics", "community", "near-foundation", "history", "research", "solutions", "brand", "blog", "blog/[slug]", "analytics", "contact", "terms", "privacy", "cookies"];
const entries = routes.map(r => r.endsWith(".tsx") ? SRC + "app/(site)/" + r : SRC + "app/(site)/" + r + "/page.tsx").concat([SRC + "app/(site)/layout.tsx"]);
const exts = ["", ".tsx", ".ts", ".css", "/index.tsx", "/index.ts"];
const resolve = (from, spec) => {
  let base;
  if (spec.startsWith("@/")) base = SRC + spec.slice(2); else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec); else return null;
  for (const e of exts) { const p = base + e; if (fs.existsSync(p) && fs.statSync(p).isFile()) return p; }
  return null;
};
const seen = new Set(); const byPage = {};
const visit = (f, acc) => {
  if (acc.has(f)) return; acc.add(f); seen.add(f);
  if (f.endsWith(".css")) { const s = fs.readFileSync(f, "utf8"); for (const m of s.matchAll(/@import\s+["']([^"']+)["']/g)) { const r = resolve(f, m[1]); if (r) visit(r, acc); } return; }
  const s = fs.readFileSync(f, "utf8");
  for (const m of s.matchAll(/(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) { const r = resolve(f, m[1] || m[2] || m[3]); if (r) visit(r, acc); }
};
for (const e of entries) { const acc = new Set(); visit(e, acc); byPage[e.replace(SRC + "app/(site)/", "")] = [...acc].filter(f => f.includes("/components/")).map(f => f.replace(SRC, "")); }
const files = [...seen].filter(f => f.includes("/components/") || f.includes("/styles/")).map(f => f.replace(SRC, "")).sort();


// ── 4 · where the sizes come from


const defs = {}; const groups = {}; const literals = {};
for (const rel of files) {
  if (!/\.(css|tsx?)$/.test(rel)) continue;
  const src = fs.readFileSync(SRC + rel, "utf8"); const g = rel.split("/")[0] === "styles" ? "tokens" : rel.split("/")[1].replace(/\.(tsx?|css)$/, "");
  const st = (groups[g] ??= { group: g, total: 0, global: 0, local: 0, literal: 0, relative: 0 });
  for (const m of src.matchAll(/font-?[sS]ize\s*:\s*([^;}"\n]+)/g)) {
    const v = m[1].trim().replace(/\s*!important/, ""); if (!v || /^\$\{/.test(v)) continue; st.total++;
    if (/var\(--text-/.test(v)) st.global++; else if (/var\(--/.test(v)) st.local++; else if (/^[\d.]+em$|^inherit|%$|^1em/.test(v)) st.relative++; else { st.literal++; literals[v] = (literals[v] || 0) + 1; }
  }
  for (const m of src.matchAll(/(--(?:t|text|fs|type|size)-[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const name = m[1], v = m[2].trim();
    if (/-(lh|tr|w)$/.test(name) || !/clamp|rem|px/.test(v)) continue;
    (defs[name] ??= []).push({ v, at: `${rel}:${src.slice(0, m.index).split("\n").length}` });
  }
}
const tokens = Object.entries(defs).map(([name, l]) => ({ name, values: [...new Set(l.map(x => x.v))].length, defs: l })).sort((a, b) => b.defs.length - a.defs.length || a.name.localeCompare(b.name));
const lits = Object.entries(literals).sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ v, n }));
const dirs = Object.values(groups).filter(g => g.total).sort((a, b) => b.total - a.total);
fs.writeFileSync(OUT + "token-audit.json", JSON.stringify({ dirs, tokens, literals: lits }));
console.log("wrote", OUT);
