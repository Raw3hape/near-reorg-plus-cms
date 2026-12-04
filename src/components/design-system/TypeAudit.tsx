"use client";
import { useMemo, useState, type CSSProperties } from "react";
import audit from "./data/baseline/type-audit.json";
import { FAM_CSS, FAM_NAME, matchToken, type Fam } from "./scale";

// Every text style the nav's pages render, measured in the browser at 1440, 768 and 390 px (data/type-audit.json, scripts/design-system-audit.mjs).
// One row per distinct style: size at the three widths, face, weight, tracking, line height, how many elements use it and on which pages.

type Variant = { d: number | null; t?: number | null; m: number | null; fam: string; w: number; i: boolean; up: boolean; tr: number; lh: number | null; n: number; pages: string[]; ex: { page: string; cls: string; text: string }[] };
type Role = { role: string; variants: Variant[] };

const ROLE_NAME: Record<string, string> = {
  h1: "H1", h2: "H2", display: "Display text (not a heading)", accent: "Kepler accent", h3: "H3", h4: "H4", lede: "Lede (18–25 px)",
  body: "Body (16–18 px)", small: "Small (14–15 px)", button: "Buttons, tabs and pills", label: "Labels (uppercase or mono)", caption: "Captions (≤ 13 px)",
};
const fam = (f: string): Fam => (["book", "regular", "kepler", "mono"].includes(f) ? (f as Fam) : "regular");

export function TypeAudit() {
  const [page, setPage] = useState("all");
  const [vw, setVw] = useState<"d" | "t" | "m">("d");
  const [offOnly, setOffOnly] = useState(false);
  const roles = useMemo(() => (audit.roles as Role[]).map((r) => ({
    ...r,
    variants: r.variants.filter((v) => (page === "all" || v.pages.includes(page)) && (!offOnly || !matchToken(v.d, v.t ?? null, v.m))),
  })).filter((r) => r.variants.length), [page, offOnly]);

  return (
    <div className="ds-audit">
      <div className="ds-bar" role="group" aria-label="Filters">
        <label className="ds-field">
          <span>Page</span>
          <select id="ds-page" value={page} onChange={(e) => setPage(e.target.value)}>
            <option value="all">All {audit.pages.length} pages</option>
            {audit.pages.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <div className="ds-seg" role="radiogroup" aria-label="Specimen size">
          <button type="button" role="radio" aria-checked={vw === "d"} onClick={() => setVw("d")}>Desktop 1440</button>
          <button type="button" role="radio" aria-checked={vw === "t"} onClick={() => setVw("t")}>Tablet 768</button>
          <button type="button" role="radio" aria-checked={vw === "m"} onClick={() => setVw("m")}>Phone 390</button>
        </div>
        <label className="ds-check"><input id="ds-off" type="checkbox" checked={offOnly} onChange={(e) => setOffOnly(e.target.checked)} /> Only sizes off the token scale</label>
      </div>

      {roles.map((r) => {
        const sizes = new Set(r.variants.map((v) => `${v.d}/${v.t}/${v.m}`)).size;
        const els = r.variants.reduce((s, v) => s + v.n, 0);
        return (
          <section key={r.role} className="ds-role" id={`type-${r.role}`}>
            <header className="ds-role__h">
              <h3>{ROLE_NAME[r.role] ?? r.role}</h3>
              <p><b>{sizes}</b> sizes · <b>{r.variants.length}</b> styles · {els} elements</p>
            </header>
            <div className="ds-scroll">
              <table className="ds-table">
                <thead><tr><th>Specimen</th><th>1440 → 768 → 390</th><th>Face</th><th>Track · LH</th><th>Uses</th><th>Token</th><th>Where</th></tr></thead>
                <tbody>
                  {r.variants.map((v, i) => {
                    const size = v[vw] ?? v.d ?? v.t ?? v.m ?? 16;
                    const tok = matchToken(v.d, v.t ?? null, v.m);
                    const st: CSSProperties = { fontFamily: FAM_CSS[fam(v.fam)], fontSize: `${size}px`, fontWeight: v.w, fontStyle: v.i ? "italic" : "normal",
                      letterSpacing: `${v.tr}em`, textTransform: v.up ? "uppercase" : "none", lineHeight: 1.15 };
                    return (
                      <tr key={i}>
                        <td className="ds-spec"><span style={st}>{v.ex[0]?.text || "Aa"}</span></td>
                        <td className="ds-num">{v.d ?? "–"} → {v.t ?? "–"} → {v.m ?? "–"}</td>
                        <td>{FAM_NAME[fam(v.fam)]} {v.w}{v.up ? " · caps" : ""}</td>
                        <td className="ds-num">{v.tr ? `${v.tr}em` : "0"} · {v.lh ?? "–"}</td>
                        <td className="ds-num">{v.n}</td>
                        <td>{tok ? <code className="ds-ok">{tok}</code> : <span className="ds-off">off scale</span>}</td>
                        <td className="ds-where">
                          {v.ex.map((e) => <div key={e.page}><a href={e.page}>{e.page}</a> <code>.{e.cls || "—"}</code></div>)}
                          {v.pages.length > v.ex.length && <div className="ds-more">+{v.pages.length - v.ex.length} more pages</div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {!roles.length && <p className="ds-empty">Every style on this page sits on the token scale.</p>}
    </div>
  );
}
