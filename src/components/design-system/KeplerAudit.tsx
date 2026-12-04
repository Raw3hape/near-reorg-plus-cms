import type { CSSProperties } from "react";
import data from "./data/baseline/kepler-audit.json";
import { ACCENT } from "@/design-system/type";
import { FAM_CSS } from "./scale";

// The Kepler accent as the nav's pages set it today (data/kepler-audit.json, scripts/design-system-audit.mjs): every Kepler word measured against
// the text it sits in, grouped by how it looks (factor, tracking, line height), with the CSS rules that produce it. Above it, the one rule to move to.

type Size = { a: number; p: number; tr: number; lh: number | "normal" };
type Use = {
  page: string; ptag: string; pcls: string; acls: string; ptext: string; atext: string; w: number; sizes: Record<string, Size>;
  rules: string[]; ratio: number; tr: number; lh: number | "normal"; kind: "accent" | "specimen" | "text";
};
const uses = data.uses as Use[];
const accents = uses.filter((u) => u.kind === "accent");
const other = uses.filter((u) => u.kind !== "accent");

// one group per look: what a reader can see (factor, tracking, line height); the weight only lives in the CSS (one file, 500, is loaded)
const groups = [...accents.reduce((m, u) => {
  const k = `${u.ratio}|${u.tr}|${u.lh}`;
  const g = m.get(k) ?? { ratio: u.ratio, tr: u.tr, lh: u.lh, uses: [] as Use[], weights: new Set<number>(), rules: new Set<string>() };
  g.uses.push(u); g.weights.add(u.w); u.rules.forEach((r) => g.rules.add(r));
  return m.set(k, g);
}, new Map<string, { ratio: number; tr: number; lh: number | "normal"; uses: Use[]; weights: Set<number>; rules: Set<string> }>()).values()]
  .sort((a, b) => b.uses.length - a.uses.length);

const RULE = { ratio: 1.18, tr: -0.02, lh: 0 };
const diffs = (g: { ratio: number; tr: number; lh: number | "normal" }) => [
  g.ratio !== RULE.ratio && `factor ${g.ratio}`, g.tr !== RULE.tr && `tracking ${g.tr}em`, g.lh !== RULE.lh && `line height ${g.lh}`,
].filter(Boolean) as string[];

const distinct = <T,>(l: T[]) => [...new Set(l)];
const selectors = distinct(accents.flatMap((u) => u.rules.map((r) => r.split(" {")[0])));

/** the word before + the Kepler word, in the heading's measured 1440 size (capped at 48 px so the word fits; the factor is relative anyway) */
function Specimen({ u, ratio, tr }: { u: Use; ratio: number; tr: number }) {
  const s = u.sizes["1440"] ?? Object.values(u.sizes)[0];
  const i = u.ptext.indexOf(u.atext);
  const before = i > 0 ? u.ptext.slice(0, i).trim().split(" ").slice(-1).join(" ") : "";
  const st: CSSProperties = { fontFamily: FAM_CSS.book, fontSize: `${Math.min(s.p, 48)}px`, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.1 };
  return (
    <span style={st}>
      {before && <>{before} </>}
      <span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${ratio}em`, letterSpacing: `${tr}em` }}>{u.atext.length > 18 ? u.atext.slice(0, 18) + "…" : u.atext}</span>
    </span>
  );
}

export function KeplerAudit() {
  const ratios = distinct(accents.map((u) => u.ratio)).sort();
  const trs = distinct(accents.map((u) => u.tr)).sort();
  const lhs = distinct(accents.map((u) => String(u.lh)));
  const ws = distinct(accents.map((u) => u.w)).sort();
  const off = groups.filter((g) => diffs(g).length).reduce((n, g) => n + g.uses.length, 0);

  return (
    <div className="ds-kep">
      <dl className="ds-figs">
        <div><dt>Kepler words in headings</dt><dd>{accents.length}</dd><p>on {distinct(accents.map((u) => u.page)).length} pages</p></div>
        <div><dt>Size factors</dt><dd>{ratios.length}</dd><p>{ratios.map((r) => `${r}em`).join(" · ")}</p></div>
        <div><dt>Trackings</dt><dd>{trs.length}</dd><p>{trs.map((t) => `${t}em`).join(" · ")}</p></div>
        <div><dt>Line heights</dt><dd>{lhs.length}</dd><p>{lhs.join(" · ")}</p></div>
        <div><dt>Weights in the CSS</dt><dd>{ws.length}</dd><p>{ws.join(" · ")}; all render as 500</p></div>
        <div><dt>CSS selectors that set it</dt><dd>{selectors.length}</dd><p>{off} uses differ from the rule</p></div>
      </dl>

      <div className="ds-cols ds-kep__rule">
        <div>
          <h3 className="ds-h3">The rule (draft)</h3>
          <p className="ds-meta">One face, one rule, everywhere. Only one Kepler file is loaded (KeplerStd-MediumCnItDisp, weight 500, styles/fonts.ts), so a
            300 or 400 in the CSS changes nothing on screen: the browser falls back to the 500. The size follows the heading, so unifying the headings
            (section 06, the proposed scale) unifies Kepler too.</p>
          <pre className="ds-code"><code>{`.accent {
  font-family: var(--font-acc);
  font-style: italic;
  font-weight: 500;
  font-size: var(--type-accent);       /* ${ACCENT.factor}em of the heading */
  letter-spacing: var(--type-accent-tr); /* -0.02em */
  line-height: 0;                       /* never opens the line */
}`}</code></pre>
          <p className="ds-meta">Then delete every page&apos;s own <code>.accent</code> rule ({selectors.length} selectors today) and the line-height patches on the
            word wrappers (<code>.pb-w</code>, <code>.rx-w</code>, <code>.fb-wi</code> …).</p>
        </div>
        <div className="ds-kep__spec">
          {[["H1 · --text-page-h1", "var(--text-page-h1)", "Built for", "you"], ["H2 · --text-h2", "var(--text-h2)", "An economy that grows", "stronger"], ["H3 · --text-h3", "var(--text-h3)", "Settled on", "NEAR"]].map(([label, size, t, a]) => (
            <div key={label}>
              <span className="ds-meta">{label}</span>
              <div style={{ fontFamily: FAM_CSS.book, fontSize: size, fontWeight: 500, letterSpacing: "-0.03em", lineHeight: 1.04 }}>
                {t} <span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${ACCENT.factor}em`, letterSpacing: "-0.02em", lineHeight: 0 }}>{a}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <h3 className="ds-h3">How it is set today</h3>
      <p className="ds-meta">One row per look. The specimen sets the word with that row&apos;s factor and tracking, in its heading&apos;s 1440 px size (capped at 48 px).</p>
      <div className="ds-scroll">
        <table className="ds-table ds-kep__t">
          <thead><tr><th>Specimen</th><th>Factor</th><th>Tracking</th><th>Line height</th><th>Weight in CSS</th><th>Uses</th><th>Against the rule</th><th>Where</th><th>CSS rules</th></tr></thead>
          <tbody>{groups.map((g) => {
            const d = diffs(g);
            const pages = distinct(g.uses.map((u) => u.page));
            return (
              <tr key={`${g.ratio}|${g.tr}|${g.lh}`}>
                <td className="ds-spec"><Specimen u={g.uses[0]} ratio={g.ratio} tr={g.tr} /></td>
                <td className="ds-num">{g.ratio}em</td>
                <td className="ds-num">{g.tr}em</td>
                <td className="ds-num">{g.lh}</td>
                <td className="ds-num">{[...g.weights].join(", ")}</td>
                <td className="ds-num">{g.uses.length}</td>
                <td>{d.length ? d.map((x) => <div key={x}><span className="ds-off">{x}</span></div>) : <span className="ds-ok">matches</span>}</td>
                <td className="ds-where">
                  {pages.slice(0, 6).map((p) => <div key={p}><a href={p}>{p}</a> {distinct(g.uses.filter((u) => u.page === p).map((u) => u.atext)).slice(0, 3).map((w) => `“${w}”`).join(" ")}</div>)}
                  {pages.length > 6 && <div className="ds-more">+{pages.length - 6} more pages</div>}
                </td>
                <td className="ds-where ds-kep__rules">{[...g.rules].map((r) => <code key={r}>{r}</code>)}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>

      <h3 className="ds-h3">Kepler outside headings</h3>
      <p className="ds-meta">Not accents: whole sentences set in Kepler (the post&apos;s dek and pull quote) and the face specimens on Brand. Decide whether
        Kepler may set running text; if it may, it needs its own steps in the scale, not a factor.</p>
      <div className="ds-scroll">
        <table className="ds-table ds-kep__t">
          <thead><tr><th>Specimen</th><th>1440 → 768 → 390</th><th>Tracking · LH</th><th>Weight in CSS</th><th>Where</th><th>CSS rules</th></tr></thead>
          <tbody>{other.map((u) => (
            <tr key={u.page + u.acls + u.atext}>
              <td className="ds-spec"><span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${Math.min(u.sizes["1440"]?.a ?? 40, 56)}px`, letterSpacing: `${u.tr}em`, lineHeight: 1.1 }}>{u.atext.length > 40 ? u.atext.slice(0, 40) + "…" : u.atext}</span></td>
              <td className="ds-num">{u.sizes["1440"]?.a ?? "–"} → {u.sizes["768"]?.a ?? "–"} → {u.sizes["390"]?.a ?? "–"}</td>
              <td className="ds-num">{u.tr}em · {u.lh}</td>
              <td className="ds-num">{u.w}</td>
              <td className="ds-where"><a href={u.page}>{u.page}</a> <code>.{u.acls || u.pcls || "—"}</code><div className="ds-more">{u.kind === "text" ? "running text" : "face specimen"}</div></td>
              <td className="ds-where ds-kep__rules">{u.rules.map((r) => <code key={r}>{r}</code>)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
