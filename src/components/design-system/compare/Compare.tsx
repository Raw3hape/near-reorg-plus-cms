import type { ReactNode } from "react";
import before from "../data/baseline/type-audit.json";
import keplerBefore from "../data/baseline/kepler-audit.json";
import now from "../data/type-audit.json";
import keplerNow from "../data/kepler-audit.json";
import { at, type Fam } from "../scale";
import { DsSwitch } from "../DsSwitch";
import { ACCENT, fluid, role, step, STEPS } from "@/design-system/type";
import { COMPONENTS, KEPLER_PICKS } from "./components";
import { CompareView, type Group, type Style, type W } from "./CompareView";
import { CloseScene } from "@/components/shared/CloseScene";
import "../design-system.css";

// /design-system/compare: the components whose type was broken, copy by copy as measured before the scale (data/baseline, Dec 3), next to the
// same copy as measured on the site now (data/, `scripts/design-system-audit.mjs`). Both sides are rebuilt from the measured computed styles (most
// of these sections are private to their page and can't be imported alone). Above them, how far off the scale each page was and is.

type V = { d: number | null; t?: number | null; m: number | null; fam: string; w: number; up: boolean; tr: number; lh: number | null; n: number; pages: string[]; ex: { page: string; cls: string; text: string }[] };
type Audit = { measured: string; pages: string[]; roles: { role: string; variants: V[] }[] };
const B = before as Audit, N = now as Audit;
const fam = (f: string): Fam => (["book", "regular", "kepler", "mono"].includes(f) ? (f as Fam) : "regular");
const WS: W[] = ["1440", "768", "390"];
const styleOf = (v: V): Style => ({ px: { "1440": v.d, "768": v.t ?? null, "390": v.m }, fam: fam(v.fam), w: v.w, lh: v.lh, tr: v.tr, up: v.up });

/** a role at the three widths: where a copy wasn't measured now (the audit keeps three examples per style), the scale says what it gets */
function target(name: string, acc?: { before: string; word: string }): Style {
  const x = role(name), s = step(x.step), v = fluid(s.min, s.max);
  const px = Object.fromEntries(WS.map((w) => [w, at(v, +w)])) as Record<W, number>;
  return { px, fam: x.fam, w: x.w, lh: x.lh, tr: x.tr, up: x.upper,
    acc: acc && { ...acc, px: Object.fromEntries(WS.map((w) => [w, Math.round(px[w] * ACCENT.factor * 10) / 10])) as Record<W, number>, tr: ACCENT.tr, lh: String(ACCENT.lh) } };
}
const findNow = (cls: string, page: string, text: string) => {
  for (const r of N.roles) for (const v of r.variants) if (v.ex.some((e) => e.cls === cls && e.page === page && (!text || e.text === text))) return v;
  for (const r of N.roles) for (const v of r.variants) if (v.ex.some((e) => e.cls === cls && e.page === page)) return v;
  return null;
};

// ── how far off the scale: a style is on it when its sizes at 1440, 768 and 390 are one step's (±0.6 px)
const stepPx = STEPS.map((s) => { const v = fluid(s.min, s.max); return { d: at(v, 1440), t: at(v, 768), m: at(v, 390) }; });
const onScale = (v: V) => stepPx.some((s) => (v.d == null || Math.abs(s.d - v.d) < 0.6) && (v.t == null || Math.abs(s.t! - v.t) < 0.6) && (v.m == null || Math.abs(s.m - v.m) < 0.6));
function tally(a: Audit) {
  const per: Record<string, { off: number; sizes: Set<number> }> = {};
  for (const p of a.pages) per[p] = { off: 0, sizes: new Set() };
  for (const r of a.roles) for (const v of r.variants) {
    if (r.role === "accent") continue;
    for (const p of v.pages) { per[p] ??= { off: 0, sizes: new Set() }; if (v.d) per[p].sizes.add(v.d); if (!onScale(v)) per[p].off++; }
  }
  return per;
}
const tB = tally(B), tN = tally(N);
/** distinct desktop sizes, Kepler included (as on the Before view) */
const sizes = (a: Audit, skipHome = false) => new Set(a.roles.flatMap((r) => r.variants.filter((v) => !skipHome || v.pages.some((p) => p !== "/")).map((v) => v.d)).filter((d) => d != null)).size;

const missing: string[] = [];
const groups: Group[] = COMPONENTS.map((c) => ({
  id: c.id, name: c.name, problem: c.problem, fix: c.fix,
  rows: c.picks.flatMap((p) => {
    for (const v of B.roles.find((r) => r.role === p.role)?.variants ?? []) {
      if (p.d && v.d !== p.d) continue;
      const e = v.ex.find((x) => x.cls === p.cls && (!p.page || x.page === p.page) && (!p.text || x.text.startsWith(p.text)));
      if (!e) continue;
      const n = e.cls ? findNow(e.cls, e.page, e.text) : null;
      return [{ where: e.page, cls: e.cls, text: e.text, note: p.note, today: styleOf(v), fixed: n ? styleOf(n) : target(p.to), to: n ? `now · ${p.to}` : `${p.to} (not re-measured)` }];
    }
    missing.push(`${c.id}: ${p.cls}`);
    return [];
  }),
}));

// the Kepler accent: the heading it sits in and the word, measured before and now
type KU = { page: string; ptext: string; atext: string; kind: string; ratio: number; tr: number; lh: number | string; sizes: Record<string, { a: number; p: number }> };
const kB = (keplerBefore.uses as KU[]).filter((u) => u.kind === "accent"), kN = (keplerNow.uses as KU[]).filter((u) => u.kind === "accent");
const kStyle = (u: KU, before: string, word: string, w: number): Style => {
  const p = (x: W) => u.sizes[x]?.p ?? null, a = (x: W) => u.sizes[x]?.a;
  return { px: { "1440": p("1440"), "768": p("768"), "390": p("390") }, fam: "book", w, lh: 0.98, tr: -0.035,
    acc: { before, word, px: { "1440": a("1440"), "768": a("768"), "390": a("390") } as Partial<Record<W, number>>, tr: u.tr, lh: String(u.lh) } };
};
groups.push({
  id: "kepler", name: "Kepler accent", problem: "The accent word was 1.18, 1.24, 1.3 or 1.37 times its heading, with three trackings and three line heights.",
  fix: "One .accent rule: 1.18em of whatever heading it sits in.",
  rows: KEPLER_PICKS.flatMap((k) => {
    const u = kB.find((x) => x.page === k.page && x.atext === k.word);
    if (!u) { missing.push(`kepler: ${k.word}`); return []; }
    const word = u.atext === "bydesign" ? "by design" : u.atext;
    const i = u.ptext.indexOf(u.atext);
    const lead = (i > 0 ? u.ptext.slice(0, i) : u.ptext.split(" ").slice(0, 3).join(" ")).trim().split(" ").slice(-3).join(" ");
    const n = kN.find((x) => x.page === k.page && x.atext === k.word);
    return [{ where: u.page, cls: "accent", text: `${lead} ${word}`, today: kStyle(u, lead, word, u.page === "/community" ? 400 : 500),
      fixed: n ? kStyle(n, lead, word, 500) : target(k.to, { before: lead, word }), to: n ? `now · ${k.to} + .accent` : `${k.to} + .accent (not re-measured)` }];
  }),
});
if (missing.length) console.warn("[design-system/compare] picks not found:", missing.join(", "));

function Section({ id, n, title, lede, children }: { id: string; n: string; title: ReactNode; lede?: ReactNode; children: ReactNode }) {
  return (
    <section className="ds-sec" id={id} aria-labelledby={`${id}-h`}>
      <div className="ds-sec__head"><span className="ds-eyebrow">{n}</span><h2 id={`${id}-h`}>{title}</h2>{lede && <p className="ds-lede">{lede}</p>}</div>
      {children}
    </section>
  );
}

export function Compare() {
  const copies = groups.reduce((n, g) => n + g.rows.length, 0);
  const pages = B.pages.filter((p) => tN[p]);
  const offB = pages.reduce((n, p) => n + tB[p].off, 0), offN = pages.reduce((n, p) => n + tN[p].off, 0);
  return (
    <div className="ds">
      <nav className="ds-nav" aria-label="Sections">
        <DsSwitch current="compare" />
        <a href="#progress">By page</a>
        {groups.map((g) => <a key={g.id} href={`#${g.id}`}>{g.name}</a>)}
      </nav>
      <main className="ds-main">
        <header className="ds-hero" id="summary">
          <span className="ds-eyebrow">Design system · before ({B.measured}) / now ({N.measured})</span>
          <h1>From <em>{sizes(B)}</em> font sizes to the scale&apos;s nine.</h1>
          <p className="ds-lede">Every page in the menu measured in the browser before the type scale and again now, and {copies} copies of the components
            whose type was broken, side by side. What is still off is on purpose: Brand&apos;s type specimens and figure signs sized against their number.</p>
          <dl className="ds-figs">
            <div><dt>Desktop sizes, all pages</dt><dd>{sizes(B)}<small> → {sizes(N)}</small></dd></div>
            <div><dt>Without the home</dt><dd>{sizes(B, true)}<small> → {sizes(N, true)}</small></dd></div>
            <div><dt>Styles off the scale</dt><dd>{offB}<small> → {offN}</small></dd></div>
            <div><dt>Kepler looks</dt><dd>{new Set(kB.map((u) => `${u.ratio}|${u.tr}`)).size}<small> → {new Set(kN.map((u) => `${u.ratio}|${u.tr}`)).size}</small></dd><p>one .accent rule</p></div>
          </dl>
        </header>
        <Section id="progress" n="01" title="By page" lede="Styles off the scale on each page (a style is a distinct size, face, weight and tracking; it is on the scale when its sizes at 1440, 768 and 390 are one step's).">
          <div className="ds-scroll">
            <table className="ds-table">
              <thead><tr><th>Page</th><th>Off the scale before</th><th>Now</th><th>Desktop sizes before</th><th>Now</th></tr></thead>
              <tbody>{pages.sort((a, b) => tB[b].off - tB[a].off).map((p) => (
                <tr key={p}>
                  <td><a href={p}>{p}</a></td>
                  <td className="ds-num">{tB[p].off}</td>
                  <td className="ds-num">{tN[p].off ? <span className="ds-off">{tN[p].off}</span> : <span className="ds-ok">0</span>}</td>
                  <td className="ds-num">{tB[p].sizes.size}</td><td className="ds-num">{tN[p].sizes.size}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Section>
        <Section id="grid" n="02" title="Before and now" lede="Each row is one page's copy: on the left as it was measured before the scale, on the right as it measures now. Anything marked on the left is what changed.">
          <CompareView groups={groups} />
        </Section>
      </main>
      <CloseScene sub="Each of these reads one role now. Next: one component each." primary={{ label: "See the scale", href: "/design-system/proposed" }}
        secondary={{ label: "Before", href: "/design-system" }} ruled />
    </div>
  );
}
