"use client";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { FAM_CSS, FAM_NAME, type Fam } from "../scale";

// The before/now grid: each copy of a component as measured before the scale, next to the same copy as measured now, at the width picked.
// Values that changed are marked on the before side.

export type W = "1440" | "768" | "390";
export type Style = { px: Partial<Record<W, number | null>>; fam: Fam; w: number; lh: number | null; tr: number; up?: boolean; acc?: { before: string; word: string; px: Partial<Record<W, number>>; tr: number; lh: string } };
export type Row = { where: string; cls: string; text: string; note?: string; today: Style; fixed: Style; to: string };
export type Group = { id: string; name: string; problem: string; fix: string; rows: Row[] };

const WIDTHS: { w: W; label: string }[] = [{ w: "1440", label: "Desktop 1440" }, { w: "768", label: "Tablet 768" }, { w: "390", label: "Phone 390" }];
const r1 = (n: number) => Math.round(n * 10) / 10;
const PHONE = "(max-width: 599px)";
const onPhoneChange = (cb: () => void) => { const m = matchMedia(PHONE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };

function Specimen({ s, w, text }: { s: Style; w: W; text: string }) {
  const size = s.px[w] ?? s.px["1440"] ?? 16;
  const st: CSSProperties = { fontFamily: FAM_CSS[s.fam], fontSize: `${size}px`, fontWeight: s.w, lineHeight: s.lh ?? 1.2, letterSpacing: `${s.tr}em`, textTransform: s.up ? "uppercase" : "none" };
  if (s.acc) {
    const a = s.acc;
    return <p className="cmp-spec" style={st}>{a.before && <>{a.before} </>}<span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${a.px[w] ?? size}px`, letterSpacing: `${a.tr}em`, lineHeight: a.lh }}>{a.word}</span></p>;
  }
  return <p className="cmp-spec" style={st}>{text}</p>;
}

function Meta({ s, against: f, w, fixed }: { s: Style; against: Style; w: W; fixed?: boolean }) {
  const size = s.px[w], fsize = f.px[w];
  const bad = (x: boolean) => (!fixed && x ? "cmp-bad" : undefined);
  const items: [string, boolean][] = [
    [size == null ? "not shown" : `${r1(size)} px`, size != null && fsize != null && Math.abs(size - fsize) > 0.6],
    [`${FAM_NAME[s.fam]} ${s.w}`, s.fam !== f.fam || s.w !== f.w],
    [`LH ${s.lh ?? "normal"}`, s.lh == null || f.lh == null || Math.abs(s.lh - f.lh) > 0.02],
    [`${s.tr}em`, Math.abs(s.tr - f.tr) > 0.003],
  ];
  if (s.acc) items.push([`Kepler ${r1((s.acc.px[w] ?? 0) / (size ?? 1))}em`, !!f.acc && Math.abs((s.acc.px[w] ?? 0) / (size ?? 1) - (f.acc.px[w] ?? 0) / (fsize ?? 1)) > 0.02]);
  return <p className="cmp-meta">{items.map(([t, b]) => <span key={t} className={bad(b)}>{t}</span>)}</p>;
}

export function CompareView({ groups }: { groups: Group[] }) {
  // until a width is picked: the phone width on a phone (an 80 px desktop heading can't sit on a phone screen), desktop elsewhere
  const phone = useSyncExternalStore(onPhoneChange, () => matchMedia(PHONE).matches, () => false);
  const [picked, setW] = useState<W | null>(null);
  const w: W = picked ?? (phone ? "390" : "1440");
  return (
    <div className="cmp">
      <div className="ds-bar cmp-bar" role="group" aria-label="Width">
        <div className="ds-seg" role="radiogroup" aria-label="Screen width">
          {WIDTHS.map((x) => <button key={x.w} type="button" role="radio" aria-checked={w === x.w} onClick={() => setW(x.w)}>{x.label}</button>)}
        </div>
        <p className="ds-meta">Sizes as measured at that width, before and now. <span className="cmp-bad">Marked</span>: what changed.</p>
      </div>
      {groups.map((g) => {
        const sizes = new Set(g.rows.map((r) => r.today.px[w]).filter((x) => x != null).map((x) => r1(x!))).size;
        const looks = new Set(g.rows.map((r) => `${r.today.fam}${r.today.w}|${r.today.lh}|${r.today.tr}`)).size;
        const fixedSizes = new Set(g.rows.map((r) => r1(r.fixed.px[w] ?? 0))).size;
        return (
          <section key={g.id} className="cmp-g" id={g.id} aria-labelledby={`${g.id}-h`}>
            <header className="cmp-g__h">
              <div><h3 id={`${g.id}-h`}>{g.name}</h3><p className="ds-meta">{g.problem}</p></div>
              <dl className="cmp-tally">
                <div><dt>Before</dt><dd><b>{sizes}</b> sizes · <b>{looks}</b> styles</dd></div>
                <div><dt>Now</dt><dd><b>{fixedSizes}</b> {fixedSizes === 1 ? "size" : "sizes"} · {g.fix}</dd></div>
              </dl>
            </header>
            <div className="cmp-cols" aria-hidden="true"><span>Before</span><span>Now</span></div>
            {g.rows.map((r) => (
              <div key={r.where + r.cls + r.text} className="cmp-row">
                <div className="cmp-cell" data-label="Before">
                  <p className="cmp-where"><a href={r.where}>{r.where}</a> <code>.{r.cls || "—"}</code></p>
                  <Specimen s={r.today} w={w} text={r.text} />
                  <Meta s={r.today} against={r.fixed} w={w} />
                  {r.note && <p className="ds-meta">{r.note}</p>}
                </div>
                <div className="cmp-cell cmp-cell--fix" data-label="Now">
                  <p className="cmp-where"><code>{r.to}</code></p>
                  <Specimen s={r.fixed} w={w} text={r.text} />
                  <Meta s={r.fixed} against={r.fixed} w={w} fixed />
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}
