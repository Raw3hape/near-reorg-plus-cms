import type { ReactNode } from "react";
import audit from "../data/baseline/type-audit.json";
import kepler from "../data/baseline/kepler-audit.json";
import { at, FAM_CSS, FAM_NAME, type Fam } from "../scale";
import { DsSwitch } from "../DsSwitch";
import { ACCENT_RULE, BASE, CANDIDATES, DECISIONS, fluid, MAX_GROWTH, PHASES, RATIO, RESEARCH, role, ROLES, step, STEPS, VW } from "./proposal";
import { Preview, type Looks } from "./Preview";
import { CloseScene } from "@/components/shared/CloseScene";
import "../design-system.css";

// /design-system/proposed ("The scale"): the site's type scale, live from src/design-system/type.ts, the research behind it, a page-like composition
// before vs now at each width, where each style measured before went, the Kepler rule, and how it was done.

type V = { d: number | null; t?: number | null; m: number | null; fam: string; w: number; i: boolean; up: boolean; tr: number; lh: number | null; n: number; pages: string[]; ex: { page: string; cls: string; text: string }[] };
const roles = audit.roles as { role: string; variants: V[] }[];
const fam = (f: string): Fam => (["book", "regular", "kepler", "mono"].includes(f) ? (f as Fam) : "regular");
const todaySizes = new Set(roles.flatMap((x) => x.variants.map((v) => v.d)).filter((d) => d != null)).size;

// ── today: the most used style of each measured role, as a clamp between its 390 and 1440 sizes
const most = (r: string, ok: (v: V) => boolean = () => true) => (roles.find((x) => x.role === r)?.variants ?? []).filter((v) => v.d && v.m && ok(v)).sort((a, b) => b.n - a.n)[0];
const look = (v: V | undefined, fb: string) => {
  if (!v) return { size: fb, fam: "regular" as Fam, w: 400, lh: 1.4, tr: 0 };
  return { size: fluid(v.m!, v.d!, "cqi", true), fam: fam(v.fam), w: v.w, lh: v.lh ?? 1.2, tr: v.tr, upper: v.up };
};
const TODAY: Looks = {
  display: look(most("display", (v) => v.d! >= 90) ?? most("display"), "6rem"),
  h1: look(most("h1"), "5rem"), h2: look(most("h2"), "3.5rem"), h3lg: look(most("display", (v) => v.d! >= 26 && v.d! <= 50), "2.5rem"),
  h3: look(most("h3"), "2rem"), h4: look(most("h4"), "1.25rem"), lede: look(most("lede"), "1.25rem"), body: look(most("body"), "1rem"),
  small: look(most("small"), "0.875rem"), button: look(most("button"), "0.9375rem"), label: look(most("label", (v) => v.up), "0.8125rem"),
  caption: look(most("caption"), "0.8125rem"), mono: look(most("label", (v) => v.fam === "mono") ?? most("label"), "0.8125rem"),
};
const P = (name: string) => { const x = role(name), s = step(x.step); return { size: fluid(s.min, s.max, "cqi"), fam: x.fam, w: x.w, lh: x.lh, tr: x.tr, upper: x.upper }; };
const PROPOSED: Looks = {
  display: P("--type-display"), h1: P("--type-h1"), h2: P("--type-h2"), h3lg: P("--type-h3-lg"), h3: P("--type-h3"), h4: P("--type-h4"), lede: P("--type-lede"),
  body: P("--type-body"), small: P("--type-small"), button: P("--type-button"), label: P("--type-label"), caption: P("--type-caption"), mono: P("--type-mono"),
};
const kAcc = (kepler.uses as { kind: string; ratio: number; tr: number; lh: number | string }[]).filter((u) => u.kind === "accent");
const kLooks = new Set(kAcc.map((u) => `${u.ratio}|${u.tr}|${u.lh}`)).size;
const kMost = Object.entries(kAcc.reduce((m, u) => ({ ...m, [`${u.ratio}|${u.tr}`]: (m[`${u.ratio}|${u.tr}`] ?? 0) + 1 }), {} as Record<string, number>)).sort((a, b) => b[1] - a[1])[0][0].split("|").map(Number);

// ── where each style measured today goes: the nearest allowed role by size at 1440 and 390
const dist = (v: V, name: string) => { const s = step(role(name).step); return Math.abs(Math.log((v.d ?? v.m!) / s.max)) + Math.abs(Math.log((v.m ?? v.d!) / s.min)); };
const moves = roles.filter((x) => CANDIDATES[x.role]).flatMap((x) => x.variants.filter((v) => v.d || v.m).map((v) => ({ v, from: x.role, to: CANDIDATES[x.role].reduce((a, b) => (dist(v, b) < dist(v, a) ? b : a)) })));
const byRole = ROLES.map((x) => {
  const l = moves.filter((m) => m.to === x.name); const s = step(x.step);
  const sizes = [...new Map(l.map((m) => [`${m.v.d}/${m.v.m}`, { d: m.v.d, m: m.v.m, n: l.filter((o) => o.v.d === m.v.d && o.v.m === m.v.m).reduce((a, o) => a + o.v.n, 0) }])).values()].sort((a, b) => (b.d ?? 0) - (a.d ?? 0));
  const shift = l.length ? Math.max(...l.map((m) => Math.abs((m.v.d ?? s.max) - s.max))) : 0;
  return { r: x, s, sizes, els: l.reduce((a, m) => a + m.v.n, 0), shift };
});

function Section({ id, n, title, lede, children }: { id: string; n: string; title: ReactNode; lede?: ReactNode; children: ReactNode }) {
  return (
    <section className="ds-sec" id={id} aria-labelledby={`${id}-h`}>
      <div className="ds-sec__head"><span className="ds-eyebrow">{n}</span><h2 id={`${id}-h`}>{title}</h2>{lede && <p className="ds-lede">{lede}</p>}</div>
      {children}
    </section>
  );
}
const px = (v: number) => `${Math.round(v * 10) / 10}`;
/** where a step would reach at 1920 without the growth cap */
const extendRaw = (s: { min: number; max: number }) => s.max + ((s.max - s.min) / (VW.anchor - VW.min)) * (VW.max - VW.anchor) - 0.05;

export function ProposedSystem() {
  return (
    <div className="ds">
      <nav className="ds-nav" aria-label="Sections">
        <DsSwitch current="proposed" />
        <a href="#research">Research</a><a href="#scale">The scale</a><a href="#applied">Applied</a><a href="#map">Where each style goes</a>
        <a href="#kepler">Kepler</a><a href="#plan">How it was done</a>
      </nav>

      <main className="ds-main">
        <header className="ds-hero" id="summary">
          <span className="ds-eyebrow">Design system · type scale · live</span>
          <h1>From <em>{todaySizes}</em> font sizes to nine.</h1>
          <p className="ds-lede">The site&apos;s type: one fluid scale of nine steps, thirteen roles that read it and one rule for the Kepler accent, set the way
            the research on type systems recommends. It lives in one file (src/design-system/type.ts) and every page in the menu reads it; this page reads
            the same file.</p>
          <dl className="ds-figs">
            <div><dt>Sizes before (1440)</dt><dd>{todaySizes}</dd></div>
            <div><dt>Steps proposed</dt><dd>{STEPS.length}</dd><p>{ROLES.length} roles read them</p></div>
            <div><dt>Ratio</dt><dd>{RATIO.min}<small> → {RATIO.max}</small></dd><p>{VW.min} → {VW.anchor} px, growing to {VW.max}</p></div>
            <div><dt>Base</dt><dd>{BASE.min}<small> → {BASE.max} px</small></dd></div>
            <div><dt>Kepler looks</dt><dd>{kLooks}<small> → 1</small></dd></div>
          </dl>
        </header>

        <Section id="research" n="01" title="What the research says" lede="Six findings from design systems, type tools and the accessibility guidelines, and what the proposal does with each.">
          <ol className="pr-research">
            {RESEARCH.map((x, i) => (
              <li key={x.title}>
                <span className="ds-eyebrow">{String(i + 1).padStart(2, "0")}</span>
                <h3>{x.title}</h3>
                <p>{x.says}</p>
                <p className="pr-we"><b>Applied:</b> {x.we}</p>
                <p className="ds-meta">{x.src.map((s, j) => <span key={s.u}>{j ? " · " : ""}<a href={s.u} target="_blank" rel="noreferrer">{s.t}</a></span>)}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="scale" n="02" title="The scale" lede={<>Each step is {BASE.min} px × {RATIO.min}<sup>n</sup> at {VW.min} px and {BASE.max} px × {RATIO.max}<sup>n</sup> at {VW.max} px,
          with a straight line between (Utopia&apos;s method) that keeps its slope up to {VW.max} px, where it stops. The specimens below use the real tokens, so they change as you resize the window.</>}>
          <div className="ds-scroll">
            <table className="ds-table pr-steps">
              <thead><tr><th>Step</th><th>Specimen</th><th>390</th><th>768</th><th>1440</th><th>1920</th><th>Grows</th><th>Roles</th><th>Token</th></tr></thead>
              <tbody>{STEPS.map((s) => {
                const v = fluid(s.min, s.max); const rs = ROLES.filter((x) => x.step === s.n); const r0 = rs[0];
                return (
                  <tr key={s.n}>
                    <td><code>--step-{s.n}</code>{s.note && <div className="ds-meta">{s.note}</div>}{s.top < extendRaw(s) && <div className="ds-meta">held at {MAX_GROWTH}× its phone size (zoom)</div>}</td>
                    <td className="ds-spec"><span style={{ fontFamily: FAM_CSS[r0?.fam ?? "book"], fontSize: v, fontWeight: 500, letterSpacing: `${r0?.tr ?? 0}em`, lineHeight: 1.1 }}>{r0?.sample ?? "Aa"}</span></td>
                    <td className="ds-num">{px(s.min)}</td><td className="ds-num">{px(at(v, 768))}</td><td className="ds-num">{px(s.max)}</td><td className="ds-num">{px(s.top)}</td>
                    <td className="ds-num">{(s.top / s.min).toFixed(2)}×</td>
                    <td>{rs.map((x) => x.label).join(", ")}</td>
                    <td><code className="pr-clamp">{v}</code></td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <h3 className="ds-h3">The roles</h3>
          <p className="ds-meta">What components read. Each sets size, face, weight, line height and tracking together.</p>
          <ol className="ds-steps">
            {ROLES.map((x) => { const s = step(x.step); const v = fluid(s.min, s.max); return (
              <li key={x.name} className="ds-step">
                <div className="ds-step__spec" style={{ fontFamily: FAM_CSS[x.fam], fontSize: v, fontWeight: x.w, letterSpacing: `${x.tr}em`, lineHeight: x.lh, textTransform: x.upper ? "uppercase" : "none" }}>{x.sample}</div>
                <div className="ds-step__meta">
                  <code>{x.name}</code><span className="ds-meta"> = --step-{x.step}</span>
                  <p><b>{x.job}</b></p>
                  <p className="ds-meta"><span className="ds-num">{px(s.min)} / {px(at(v, 768))} / {px(s.max)} / {px(s.top)} px</span> · {FAM_NAME[x.fam]} {x.w} · LH {x.lh} · {x.tr}em{x.upper ? " · caps" : ""}</p>
                </div>
              </li>
            ); })}
          </ol>
        </Section>

        <Section id="applied" n="03" title="Applied" lede="The same composition (a hero, figures, a section of cards, a step, the close) set in the most common style per role before the scale and in the scale's roles. Pick a width; side by side shows both at once.">
          <Preview today={TODAY} proposed={PROPOSED} accentToday={{ factor: kMost[0], tr: kMost[1] }} accentProposed={{ factor: ACCENT_RULE.factor, tr: ACCENT_RULE.tr }} />
          <p className="ds-meta pr-note">The before frame is the kindest reading of the old site: the most used style of each role. The other sizes, the ones that make pages differ from each other, are in the next section.</p>
        </Section>

        <Section id="map" n="04" title="Where each style goes" lede="Every style measured on the menu's pages, moved to the nearest role it may take (a heading stays a heading). Figures are px at 1440 / 390.">
          <div className="ds-scroll">
            <table className="ds-table">
              <thead><tr><th>Proposed role</th><th>1440 / 390</th><th>Sizes it replaced</th><th>Elements</th><th>Largest change at 1440</th></tr></thead>
              <tbody>{byRole.map(({ r: x, s, sizes, els, shift }) => (
                <tr key={x.name}>
                  <td><code>{x.name}</code><div className="ds-meta">{x.label}</div></td>
                  <td className="ds-num">{px(s.max)} / {px(s.min)}</td>
                  <td><ul className="ds-chips">{sizes.map((z) => <li key={`${z.d}/${z.m}`} className={z.d === s.max ? "pr-same" : undefined}><span className="ds-num">{z.d ?? "–"} / {z.m ?? "–"}</span> <span className="ds-meta">×{z.n}</span></li>)}</ul>{!sizes.length && <span className="ds-meta">new: nothing uses it yet</span>}</td>
                  <td className="ds-num">{els}</td>
                  <td className="ds-num">{sizes.length ? `${px(shift)} px` : "–"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="ds-meta pr-note">The mapping is by size alone; a style that changes job when it moves (a stat that becomes an H2) should be checked by eye on its page.</p>
        </Section>

        <Section id="kepler" n="05" title={<>The <em>Kepler</em> accent, applied</>} lede={`One rule, relative to the heading it sits in: ${ACCENT_RULE.factor}em, ${ACCENT_RULE.tr}em, line height ${ACCENT_RULE.lh}, weight ${ACCENT_RULE.w}. On the scale it follows every heading step with no sizes of its own.`}>
          <div className="pr-kep">
            {["--type-display", "--type-h1", "--type-h2", "--type-h3-lg", "--type-h3"].map((n) => { const x = role(n), s = step(x.step); return (
              <div key={n}>
                <span className="ds-meta"><code>{n}</code> · Kepler {px(s.min * ACCENT_RULE.factor)} → {px(s.max * ACCENT_RULE.factor)} → {px(s.top * ACCENT_RULE.factor)} px</span>
                <p style={{ margin: 0, fontFamily: FAM_CSS[x.fam], fontSize: fluid(s.min, s.max), fontWeight: x.w, letterSpacing: `${x.tr}em`, lineHeight: x.lh }}>
                  Real usage, real <span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${ACCENT_RULE.factor}em`, letterSpacing: `${ACCENT_RULE.tr}em`, lineHeight: 0 }}>revenue</span>
                </p>
              </div>
            ); })}
          </div>
          <pre className="ds-code"><code>{`.accent {
  font-family: var(--font-acc);
  font-style: italic;
  font-weight: 500;
  font-size: var(--accent-scale);         /* ${ACCENT_RULE.factor}em: check against Montreal's x-height */
  letter-spacing: var(--tracking-accent); /* ${ACCENT_RULE.tr}em */
  line-height: 0;
}`}</code></pre>
          <p className="ds-meta">Before: {kAcc.length} accents in {kLooks} looks (factors {[...new Set(kAcc.map((u) => u.ratio))].sort().join(", ")}). The audit is on the <a href="/design-system#kepler">Before</a> view.</p>
        </Section>

        <Section id="plan" n="06" title="How it was done" lede="From five places that set type to one file, and the calls made on the way.">
          <div className="ds-cols">
            <div>
              <h3 className="ds-h3">Steps</h3>
              <ol className="pr-phases">{PHASES.map((p) => <li key={p.t}><b>{p.t}</b><p className="ds-meta">{p.d}</p></li>)}</ol>
              <h3 className="ds-h3">Changing the type</h3>
              <pre className="ds-code"><code>{`1. edit src/design-system/type.ts
2. npm run tokens        # writes src/styles/type.css
3. npm test              # type.css matches; no hand-written sizes`}</code></pre>
            </div>
            <div>
              <h3 className="ds-h3">Decisions</h3>
              <ol className="pr-phases">{DECISIONS.map((d) => <li key={d}><p>{d}</p></li>)}</ol>
              <h3 className="ds-h3">Results</h3>
              <ul className="pr-phases">
                <li><p>Sizes on the menu&apos;s pages: {todaySizes} → the nine steps</p></li>
                <li><p>font-size rules on a role: 8% → 100% (the type guard test)</p></li>
                <li><p>Kepler looks: {kLooks} → 1</p></li>
                <li><p>No page scrolls sideways at 390, 768, 1440 or 1920</p></li>
              </ul>
            </div>
          </div>
        </Section>
      </main>
      <CloseScene sub="One file sets the type of every page. Change it there." primary={{ label: "See before / after", href: "/design-system/compare" }}
        secondary={{ label: "The research", href: "#research" }} ruled />
    </div>
  );
}
