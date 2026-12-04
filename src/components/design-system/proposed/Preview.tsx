"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FAM_CSS, type Fam } from "../scale";

// One page-like composition (hero, figures, a section with cards, a step, the close) set twice: in the most common style per role today and in the
// proposed roles. Each frame is laid out at its true width (390, 768, 1440 or 1920) and shrunk to fit with CSS zoom; the sizes use cqi, so they follow the
// frame's width exactly as the page's vw sizes follow the window.

export type Look = { size: string; fam: Fam; w: number; lh: number; tr: number; upper?: boolean };
export type Looks = Record<string, Look>;

const WIDTHS = [{ w: 390, label: "Phone 390" }, { w: 768, label: "Tablet 768" }, { w: 1440, label: "Desktop 1440" }, { w: 1920, label: "Wide 1920" }];
const MODES = [{ k: "today", label: "Before" }, { k: "proposed", label: "The scale" }, { k: "both", label: "Side by side" }] as const;

const st = (l: Look, extra?: CSSProperties): CSSProperties => ({
  fontFamily: FAM_CSS[l.fam], fontSize: l.size, fontWeight: l.w, lineHeight: l.lh, letterSpacing: `${l.tr}em`, textTransform: l.upper ? "uppercase" : "none", margin: 0, ...extra,
});

function Acc({ accent, children }: { accent: { factor: number; tr: number }; children: ReactNode }) {
  return <span style={{ fontFamily: FAM_CSS.kepler, fontStyle: "italic", fontWeight: 500, fontSize: `${accent.factor}em`, letterSpacing: `${accent.tr}em`, lineHeight: 0 }}>{children}</span>;
}

function Composition({ looks, accent }: { looks: Looks; accent: { factor: number; tr: number } }) {
  const L = (k: string) => looks[k];
  return (
    <div className="pv-page">
      <section className="pv-hero">
        <p style={st(L("label"), { color: "var(--ink-2)" })}>Protocol</p>
        <h1 style={st(L("h1"), { marginTop: "0.4em", maxWidth: "11em" })}>An economy that grows <Acc accent={accent}>stronger</Acc></h1>
        <p style={st(L("lede"), { marginTop: "1em", maxWidth: "34em" })}>Every transaction burns part of its fee, so the network gets scarcer the more it is used. One account, every chain, no bridges.</p>
        <div className="pv-btns">
          <span className="pv-btn" style={st(L("button"))}>Get started</span>
          <span className="pv-btn pv-btn--2" style={st(L("button"))}>Read the docs</span>
        </div>
      </section>
      <div className="pv-figs">
        {[["1.2 s", "to finality"], ["$0.001", "a transaction"], ["46M", "accounts"]].map(([v, c]) => (
          <div key={c}><p style={st(L("h2"))}>{v}</p><p style={st(L("caption"), { marginTop: "0.5em", color: "var(--ink-2)" })}>{c}</p></div>
        ))}
      </div>
      <section className="pv-sec">
        <h2 style={st(L("h2"), { maxWidth: "12em" })}>Real usage, real <Acc accent={accent}>revenue</Acc></h2>
        <p style={st(L("body"), { marginTop: "1em", maxWidth: "36em" })}>Validators stake NEAR to produce blocks and earn rewards. Fees are split between the contract that earned them and the protocol, which burns its share.</p>
        <div className="pv-cards">
          {["Chain signatures", "Intents", "Shade agents"].map((t) => (
            <div key={t} className="pv-card">
              <h3 style={st(L("h4"))}>{t}</h3>
              <p style={st(L("small"), { marginTop: "0.6em", color: "var(--ink-2)" })}>Sign on any chain from one NEAR account, with keys no single node holds.</p>
              <p style={st(L("button"), { marginTop: "1em" })}>Learn more →</p>
            </div>
          ))}
        </div>
      </section>
      <section className="pv-sec pv-step">
        <p style={st(L("mono"), { color: "var(--ink-2)" })}>02 / 04</p>
        <h3 style={st(L("h3lg"), { marginTop: "0.4em" })}>Settled in one block</h3>
        <h4 style={st(L("h3"), { marginTop: "0.8em" })}>The settlement asset</h4>
        <p style={st(L("body"), { marginTop: "0.6em", maxWidth: "36em" })}>Intents resolve against a solver network and settle on NEAR, whichever chain the assets live on.</p>
      </section>
      <section className="pv-close">
        <p style={st(L("display"))}>Built for <Acc accent={accent}>you</Acc></p>
        <p style={st(L("caption"), { marginTop: "2em", color: "var(--on-dark-2)" })}>Source: NEAR Blocks, Dec 2026 · sample copy</p>
      </section>
    </div>
  );
}

function Frame({ width, looks, accent, fit, title }: { width: number; looks: Looks; accent: { factor: number; tr: number }; fit: number; title: string }) {
  const zoom = Math.min(1, fit / width);
  return (
    <figure className="pv-fig">
      <figcaption className="ds-meta">{title} · {width} px{zoom < 1 ? ` · shown at ${Math.round(zoom * 100)}%` : ""}</figcaption>
      <div className="pv-frame" style={{ width, zoom } as CSSProperties}><Composition looks={looks} accent={accent} /></div>
    </figure>
  );
}

export function Preview({ today, proposed, accentToday, accentProposed }: { today: Looks; proposed: Looks; accentToday: { factor: number; tr: number }; accentProposed: { factor: number; tr: number } }) {
  const [w, setW] = useState(1440);
  const [mode, setMode] = useState<(typeof MODES)[number]["k"]>("both");
  const box = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(1200);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setAvail(e.contentRect.width));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const two = mode === "both" && avail >= 700; // side by side only where two frames fit; stacked on phones
  const fit = two ? (avail - 24) / 2 : avail;

  return (
    <div className="pv">
      <div className="ds-bar" role="group" aria-label="Preview">
        <div className="ds-seg" role="radiogroup" aria-label="Screen width">
          {WIDTHS.map((x) => <button key={x.w} type="button" role="radio" aria-checked={w === x.w} onClick={() => setW(x.w)}>{x.label}</button>)}
        </div>
        <div className="ds-seg" role="radiogroup" aria-label="Type">
          {MODES.map((x) => <button key={x.k} type="button" role="radio" aria-checked={mode === x.k} onClick={() => setMode(x.k)}>{x.label}</button>)}
        </div>
      </div>
      <div ref={box} className={`pv-frames${two ? " pv-frames--2" : ""}`}>
        {mode !== "proposed" && <Frame width={w} looks={today} accent={accentToday} fit={fit} title="Before: the most common style per role" />}
        {mode !== "today" && <Frame width={w} looks={proposed} accent={accentProposed} fit={fit} title="The scale: nine steps, thirteen roles" />}
      </div>
    </div>
  );
}
