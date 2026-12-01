"use client";
// near.org/brand, version X · "MVP": the final Brand page, after the X pages (Research, Economics, History): the best of A (the files on plates, the do and
// don't plates drawn on the real marks, swatches that copy their hex), B (the isometric hand) and C (large specimens, the voice on the dark band), made calm.
// No eyebrows, no index numbers, no rules near the header: the hero sits on bare paper, the homepage's ruled grid (proof-deeper.css) starts with the
// second section. From the top:
//   1 hero: the H1, the subhead, the two actions | the brand kit on a plinth (HeroIso.tsx), off the grid;
//   2 logo (#logos), on the grid: the head row; the logo on paper | the mark on ink; the files as ruled rows (a small plate, the name and use, the file and
//     its size, an SVG download); then do | don't, each line beside a small plate drawn on the real file;
//   3 color: the head row; the neutrals, then the greens, each swatch a button that copies its hex (read from the page's own CSS variables);
//   4 type: the head row; the two faces as large specimens on the site's own font variables;
//   5 voice, on the dark band (off the grid, a spacer row on each side): the rules, then the naming table (right | wrong);
//   6 icons and drawings, on the grid: the head row; the line icons (v3/header/icons.ts, mounted by the grid's motion); the drawing style (StyleIso.tsx) |
//     its four traits;
//   7 the close: the homepage's scene (shared/CloseScene, ruled), after this component in the route (app/(site)/brand/page.tsx): the contact line.
// Copy and files: ../content.ts and public/brand/ (no press kit zip exists: each SVG downloads on its own). Local labels only: L, ICONS, DRAW, the sizes.
/* eslint-disable @next/next/no-img-element -- the brand files are SVGs shown exactly as they download (next/image leaves SVG alone); the one photo is a small WebP */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useScrollMotion } from "@/lib/motion/scroll";
import { COLOR, HERO, LOGOS, TYPE, VOICE, type Asset, type Swatch } from "../content";
import { Acc, Btn, Spacer } from "../../protocol/b/parts";
import { mount } from "./motion";
import { HeroIso } from "./HeroIso";
import { StyleIso } from "./StyleIso";
import "../../v3/proof-deeper/proof-deeper.css";
import "./brand-x.css";

/** local labels (the content file has none for these) */
const L = {
  files: "Files", download: "SVG", copy: "Copy", copied: "Copied", do: "Do", dont: "Don't", right: "Write", wrong: "Not", naming: "Naming",
  cuts: { montreal: "Book for text, Regular for headings and the interface" } as Record<string, string>,
};
/** the files in public/brand/: content.ts's six, plus the app icon (icon_tile.svg, the mark on a black rounded tile) */
const FILES: Asset[] = [...LOGOS.assets, { k: "tile", name: "App icon", desc: "The mark on a rounded tile, for app stores and profiles", src: "/brand/icon_tile.svg" }];
/** each SVG's viewBox size, shown as a spec */
const SIZE: Record<string, string> = { logo: "1656 × 567", "logo-rev": "1656 × 567", wordmark: "981 × 255", icon: "639 × 639", "icon-rev": "639 × 639", token: "1080 × 1080", tile: "639 × 639" };
/** each swatch's CSS variable on the page (proof-deeper.css .l-page): the hex shown is read from it */
const VAR: Record<string, string> = { paper: "--paper-0", "paper-1": "--paper-1", "paper-2": "--paper-2", ink: "--ink", graphite: "--graphite", green: "--emerald", "green-text": "--green-text" };
const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789";
/** the site's line icons (public/nav/icons), a selection */
const ICONS = [
  { k: "near-protocol", t: "Protocol" }, { k: "near-intents", t: "Intents" }, { k: "near-ai", t: "NEAR AI" }, { k: "chain-abstraction", t: "Chain Abstraction" },
  { k: "quantum-security", t: "Quantum Security" }, { k: "economics", t: "Economics" }, { k: "governance", t: "Governance" }, { k: "history", t: "History" },
  { k: "research", t: "Research" }, { k: "analytics", t: "Analytics" }, { k: "docs", t: "Docs" }, { k: "brand", t: "Brand" },
];
/** icons and drawings: the section's copy (what the site's own drawings and icons share) */
const DRAW = {
  h: "Icons and drawings",
  intro: "The site's line icons and isometric drawings share one hand: fine ink lines on paper, with a single point of green.",
  traits: [
    { t: "White tops, grey sides", b: "Light planes only: white on top, two soft greys on the sides." },
    { t: "Ink hairlines", b: "One thin ink line for every edge, at every size." },
    { t: "One green", b: "A single green accent per drawing or icon, on what matters." },
    { t: "Isometric", b: "Drawn at 30°, so every piece reads as part of one system." },
  ],
};

const file = (src: string) => src.split("/").pop() ?? src;
const asset = (k: string) => LOGOS.assets.find((a) => a.k === k) as Asset;

/** a download glyph: the arrow into a tray */
const Dl = () => <svg className="bx-dl__i" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M2.5 13.5h11" /></svg>;
/** a tick or a cross, drawn */
const Mark = ({ ok }: { ok: boolean }) => (
  <svg className={`bx-mk${ok ? " bx-mk--ok" : ""}`} viewBox="0 0 12 12" aria-hidden="true" focusable="false">{ok ? <path d="M2.5 6.4 5 8.8l4.5-5.6" /> : <path d="M3 3l6 6M9 3 3 9" />}</svg>
);

/** a plate: a file on paper (or on ink) */
function Plate({ a, className = "", children }: { a?: Asset; className?: string; children?: ReactNode }) {
  return (
    <div className={`bx-plate${a?.dark ? " bx-plate--ink" : ""} ${className}`}>
      {children ?? (a && <img className={`bx-plate__img bx-img--${a.k}`} src={a.src} alt="" draggable={false} />)}
    </div>
  );
}
/* the small plates beside the do and don't lines, in their order (content.ts LOGOS.dos / donts) */
const DO_FIG = [
  <Plate key="room" className="bx-fig"><span className="bx-room"><img src={asset("logo").src} alt="" /></span></Plate>,
  <Plate key="asis" className="bx-fig" a={asset("logo")} />,
  <Plate key="rev" className="bx-fig" a={asset("logo-rev")} />,
];
const DONT_FIG = [
  <Plate key="side" className="bx-fig"><span className="bx-side"><img src={asset("icon").src} alt="" /><img src={asset("wordmark").src} alt="" /></span></Plate>,
  <Plate key="stretch" className="bx-fig"><img className="bx-stretch" src={asset("logo").src} alt="" /></Plate>,
  <Plate key="busy" className="bx-fig bx-fig--busy">
    <img className="bx-busy__ph" src="/v3/bleed-ridges.webp" alt="" loading="lazy" decoding="async" />
    <img className="bx-busy__logo" src={asset("logo").src} alt="" />
  </Plate>,
];

export function BrandX() {
  const ref = useRef<HTMLDivElement>(null);
  useScrollMotion(ref, mount);

  /* the hexes, from the page's own CSS variables (content.ts's values until then; they match) */
  const [hex, setHex] = useState<Record<string, string>>(() => Object.fromEntries(COLOR.swatches.map((s) => [s.k, s.hex])));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const cs = getComputedStyle(el), out: Record<string, string> = {};
    COLOR.swatches.forEach((s) => { const v = cs.getPropertyValue(VAR[s.k]).trim(); out[s.k] = /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : s.hex; });
    setHex(out);
  }, []);

  /* copy a hex: the swatch says "Copied" for a moment, the live region says it once */
  const [copied, setCopied] = useState<string | null>(null);
  const [say, setSay] = useState("");
  const tRef = useRef(0);
  useEffect(() => () => clearTimeout(tRef.current), []);
  const onCopy = async (s: Swatch) => {
    clearTimeout(tRef.current);
    const v = hex[s.k];
    try {
      await navigator.clipboard.writeText(v);
      setCopied(s.k); setSay(`${L.copied} ${v}`);
    } catch {
      // no clipboard (an insecure origin, a refused permission): select the hex, so it can be copied by hand
      const el = document.getElementById(`bx-hex-${s.k}`);
      if (el) { const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel?.removeAllRanges(); sel?.addRange(r); }
      setCopied(null); setSay("");
    }
    tRef.current = window.setTimeout(() => { setCopied(null); setSay(""); }, 1800);
  };

  const neutrals = COLOR.swatches.filter((s) => !s.k.startsWith("green"));
  const greens = COLOR.swatches.filter((s) => s.k.startsWith("green"));
  const logo = asset("logo"), markRev = asset("icon-rev");

  const sw = (s: Swatch, i: number) => (
    <li key={s.k} className={`l-cell bx-sw${s.dark ? " bx-sw--dark" : ""}`} style={{ ["--j" as string]: i }}>
      <button type="button" className="bx-sw__b" onClick={() => onCopy(s)} data-copied={copied === s.k ? "" : undefined}
        aria-label={`${L.copy} ${s.name}, ${hex[s.k]}`}>
        <span className="bx-sw__chip" style={{ background: `var(${VAR[s.k]})` }}><span className="bx-sw__go" aria-hidden="true">{copied === s.k ? L.copied : L.copy}</span></span>
        <span className="bx-sw__n">{s.name}</span>
        <span className="bx-sw__hex" id={`bx-hex-${s.k}`}>{hex[s.k]}</span>
        <span className="bx-sw__r">{s.role}</span>
      </button>
    </li>
  );

  return (
    <div ref={ref} className="l-page br-x">
      {/* ───────────── 1 · hero: the type | the brand kit, off the grid (bare paper) */}
      <section className="l-sec bx-hero" aria-labelledby="bx-h1">
        <div className="l-row bx-plain bx-hero__row" data-row="">
          <div className="l-cell bx-hero__c">
            <h1 id="bx-h1" className="bx-h1" data-h1=""><Acc h={HERO.h1} a={HERO.accent} /></h1>
            <p className="bx-sub" data-in="">{HERO.sub}</p>
            <p className="bx-acts" data-in="">
              <Btn l={HERO.primary} />
              <Btn l={HERO.secondary} line />
            </p>
          </div>
          {/* [[TBD: graphic by Ali]] the hero's drawing: the brand kit on a plinth (a placeholder in the site's isometric hand) */}
          <div className="l-cell bx-hero__art"><HeroIso /></div>
        </div>
      </section>

      {/* ───────────── 2 · logo: the head row, the two covers, the files, do | don't */}
      <section className="l-sec bx-sec bx-logo" id={LOGOS.id} aria-labelledby="bx-lg-t">
        <div className="l-row bx-head" data-row="">
          <div className="l-cell"><h2 id="bx-lg-t" className="l-h2 l-h2--m" data-split="">{LOGOS.h}</h2></div>
          <div className="l-cell bx-head__end"><p className="l-lede" data-rv="">{LOGOS.intro}</p></div>
        </div>
        <div className="l-row bx-cover" data-row="">
          <figure className="l-cell bx-cover__c">
            <img className="bx-cover__logo" src={logo.src} alt={`${logo.name}: ${logo.desc}`} />
          </figure>
          <figure className="l-cell bx-cover__c bx-cover__c--ink">
            <img className="bx-cover__mark" src={markRev.src} alt={`${markRev.name}: ${markRev.desc}`} />
          </figure>
        </div>
        <h3 className="sr-only">{L.files}</h3>
        <ul className="bx-files">
          {FILES.map((a) => (
            <li key={a.k} className="l-row bx-file" data-row="">
              <div className="l-cell bx-file__fig"><Plate a={a} className="bx-file__plate" /></div>
              <div className="l-cell bx-file__txt">
                <p className="bx-file__n" data-rv="">{a.name}</p>
                <p className="bx-file__d" data-rv="">{a.desc}</p>
              </div>
              <div className="l-cell bx-file__meta">
                <p className="bx-file__f" data-rv=""><span>{file(a.src)}</span><span>{SIZE[a.k]}</span></p>
                <a className="bx-dl" href={a.src} download={file(a.src)} aria-label={`Download ${a.name} (${L.download}, ${file(a.src)})`} data-rv="">
                  <Dl /><span>{L.download}</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
        <div className="l-row bx-rules" data-row="">
          {([[L.do, LOGOS.dos, DO_FIG, true], [L.dont, LOGOS.donts, DONT_FIG, false]] as const).map(([label, list, figs, ok]) => (
            <div key={label} className={`l-cell bx-rule${ok ? "" : " bx-rule--no"}`}>
              <h3 className="bx-rule__h"><Mark ok={ok} />{label}</h3>
              <ul className="bx-rule__l">
                {list.map((t, i) => (
                  <li key={t} className="bx-rule__i" style={{ ["--j" as string]: i }}>{figs[i]}<p className="bx-rule__t">{t}</p></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ───────────── 3 · color: the head row, the neutrals, the greens */}
      <section className="l-sec bx-sec bx-color" aria-labelledby="bx-cl-t">
        <div className="l-row bx-head" data-row="">
          <div className="l-cell"><h2 id="bx-cl-t" className="l-h2 l-h2--m" data-split="">{COLOR.h}</h2></div>
          <div className="l-cell bx-head__end"><p className="l-lede" data-rv="">{COLOR.intro}</p></div>
        </div>
        <ul className="l-row bx-sws bx-sws--n" data-row="">{neutrals.map((s, i) => sw(s, i))}</ul>
        <ul className="l-row bx-sws bx-sws--g" data-row="">{greens.map((s, i) => sw(s, i))}</ul>
        <p className="sr-only" role="status" aria-live="polite">{say}</p>
      </section>

      {/* ───────────── 4 · type: the head row, the two faces */}
      <section className="l-sec bx-sec bx-type" aria-labelledby="bx-ty-t">
        <div className="l-row bx-head" data-row="">
          <div className="l-cell"><h2 id="bx-ty-t" className="l-h2 l-h2--m" data-split="">{TYPE.h}</h2></div>
          <div className="l-cell bx-head__end"><p className="l-lede" data-rv="">{TYPE.intro}</p></div>
        </div>
        {TYPE.faces.map((fc) => (
          <div key={fc.k} className={`l-row bx-face bx-face--${fc.k}`} data-row="">
            <div className="l-cell bx-face__meta">
              <h3 className="bx-face__n" data-rv="">{fc.name}</h3>
              <p className="bx-face__r" data-rv="">{fc.role}</p>
              {L.cuts[fc.k] && <p className="bx-face__c" data-rv="">{L.cuts[fc.k]}</p>}
            </div>
            <div className="l-cell bx-face__spec">
              <p className="bx-face__s" data-rv="">{fc.sample}</p>
              <p className="bx-face__g" aria-hidden="true" data-rv="">{GLYPHS}</p>
            </div>
          </div>
        ))}
        <Spacer />
      </section>

      {/* ───────────── 5 · voice, on the dark band (off the grid): the head, the rules, the naming table */}
      <section className="l-sec bx-sec bx-dark bx-voice" aria-labelledby="bx-vo-t" data-nav-tone="dark">
        <div className="l-row bx-plain bx-head" data-row="">
          <div className="l-cell"><h2 id="bx-vo-t" className="l-h2" data-split="">{VOICE.h}</h2></div>
          <div className="l-cell bx-head__end"><p className="l-lede" data-rv="">{VOICE.intro}</p></div>
        </div>
        <ol className="l-row bx-plain bx-vr" data-row="">
          {VOICE.rules.map((r, i) => (
            <li key={r.title} className="l-cell bx-vr__i" style={{ ["--j" as string]: i }}>
              <h3 className="bx-vr__t">{r.title}</h3>
              <p className="bx-vr__b">{r.body}</p>
            </li>
          ))}
        </ol>
        <div className="l-row bx-plain bx-names" data-row="">
          <div className="l-cell">
            <table className="bx-nm">
              <caption className="sr-only">{L.naming}</caption>
              <thead><tr><th scope="col"><Mark ok />{L.right}</th><th scope="col"><Mark ok={false} />{L.wrong}</th></tr></thead>
              <tbody>
                {VOICE.naming.map((n) => (
                  <tr key={n.right}>
                    <th scope="row">{n.right}</th>
                    <td>{n.wrong.split(", ").map((w, i, all) => <span key={w}><s>{w}</s>{i < all.length - 1 && <span className="bx-nm__sep">, </span>}</span>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ───────────── 6 · icons and drawings, on the grid: the head row, the icons, the style | its traits */}
      <section className="l-sec bx-sec bx-draw" aria-labelledby="bx-dr-t">
        <Spacer after />
        <div className="l-row bx-head" data-row="">
          <div className="l-cell"><h2 id="bx-dr-t" className="l-h2 l-h2--m" data-split=""><Acc h={DRAW.h} a="drawings" /></h2></div>
          <div className="l-cell bx-head__end"><p className="l-lede" data-rv="">{DRAW.intro}</p></div>
        </div>
        <ul className="l-row bx-icons" data-row="">
          {ICONS.map((ic, i) => (
            <li key={ic.k} className="l-cell bx-icon" style={{ ["--j" as string]: i }}>
              <i className="l-ic bx-icon__i" data-icon={ic.k} data-icon-size="40" aria-hidden="true" />
              <span className="bx-icon__t">{ic.t}</span>
            </li>
          ))}
        </ul>
        <div className="l-row bx-style" data-row="">
          {/* [[TBD: graphic by Ali]] the drawing style as a small specimen (a placeholder in the site's isometric hand) */}
          <div className="l-cell bx-style__fig"><StyleIso /></div>
          <ul className="l-cell bx-traits">
            {DRAW.traits.map((t) => (
              <li key={t.t} className="bx-trait"><h3 className="bx-trait__t" data-rv="">{t.t}</h3><p className="bx-trait__b" data-rv="">{t.b}</p></li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
