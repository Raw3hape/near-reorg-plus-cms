// near.org/quantum-security, ported from the reference page (near-homepage-directions.vercel.app/quantum-security) onto v3's shell. It is built from
// the final Protocol page's pieces (the hero, the proof row, the light run, Go deeper: protocol/final and protocol/b) with its own parts (.qs-*):
//   1 hero: "Quantum security" (the small h1), the headline, the line and the button (down to the roadmap) | the lattice behind its glass shield
//     (Figma 1280:185; ./HeroLattice.tsx: it arrives after the transition and the words, draws in, then loops: ./hero-live.ts);
//   2 the proof row: six statements (no green rule over it since round 46, Lawrence Dec 3 «No green line»);
//   3 the chapter (dark band): the intro, then a pinned stage driving one canvas scene (./scenes.ts) through three steps: the quantum threat, the single
//     key rotation, post-quantum signing live on mainnet; the index links to each step;
//   4 the light run: One rotation ahead. (type only) · Beyond accounts (the isometric account and its three surfaces: ./BeyondIso.tsx) · How is
//     NEAR different (the glass cube with the NEAR mark, then the table) · the roadmap (the /history timeline: big stages on one line);
//   5 in the news: three sourced figures in the system's StatRow (as /analytics);
//   6 the FAQ (the /community pattern: heading | questions, no numbers, no photo) and the upgrade line with its button, given room;
//   7 Go deeper (B's: two covers | the rows): the CMS's newest posts (lib/blog/deeper.ts, read by the route), the reference's four items filling any gap;
//     the close is the route's (./QsClose.tsx).
// Copy: ./content.ts. Motion: ./motion.ts. Styles: protocol B's and final's (the page runs under .pr-b .pr-f) and ./quantum.css (.qs).
import { Acc, Btn, Deeper, More, Spacer, type DeeperItem } from "../protocol/b/parts";
import { AHEAD, BEYOND, CHAPTER, CONTRAST, FAQ, HERO, PRESS, PROOF, ROADMAP, UPGRADE } from "./content";
import { BeyondArt } from "./BeyondIso";
import { HeroLattice } from "./HeroLattice";
import { QsRoot } from "./QsRoot";
import { Faq, SectionHead, StatRow } from "@/components/ui";
import "../v3/proof-deeper/proof-deeper.css";
import "../protocol/b/protocol-b.css";
import "../protocol/final/protocol-final.css";
import "./quantum.css";

/** a photo filling its cell (the reference's .l-ph plates) */
const Photo = ({ src }: { src: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- the grid's own photo plate markup (lazy, decoded off the main thread), as the homepage's
  <div className="l-ph qs-ph" data-ph=""><img className="l-img" src={src} alt="" loading="lazy" decoding="async" /></div>
);

/** `deeper`: Go deeper's items (the route reads them: lib/blog/deeper.ts); none: the reference's own */
export function QuantumSecurity({ deeper = [] }: { deeper?: readonly DeeperItem[] }) {
  return (
    <QsRoot>
      <div className="pf-first">
        {/* ───────────── 1 · hero */}
        <section className="pf-hero qs-hero" aria-labelledby="qs-h1">
          <div className="pf-hero__text">
            <h1 id="qs-h1" className="pf-h1 qs-h1" data-h1="">{HERO.h1}</h1>
            <h2 className="pf-sub" data-in=""><Acc h={HERO.h} a={HERO.a} /></h2>
            <div className="pf-hero__end">
              <p className="pf-hero__lede" data-in="">{HERO.body}</p>
              <p className="qs-hero__cta" data-in=""><Btn l={HERO.cta} /></p>
            </div>
          </div>
          <div className="pf-hero__art"><HeroLattice className="pf-art--hero" /></div>
        </section>

        {/* ───────────── 2 · the proof row */}
        <section className="l-sec pf-top" aria-label="Quantum security at a glance">
          <ul className="l-row l-proof__row pf-proof qs-proof" data-row="">
            {PROOF.map((f, i) => (
              <li key={f.v} className="l-cell l-fig pf-fig" style={{ ["--i" as string]: i }}>
                <p className="l-fig__v qs-fig__v">{f.v}</p>
                <p className="l-fig__c">{f.c}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* ───────────── 3 · the chapter */}
      <section className="l-sec pb-band qs-band" aria-labelledby="qs-ch-t" data-nav-tone="dark" data-ui-tone="dark">
        <div className="pb-band__intro">
          <h2 id="qs-ch-t" className="l-h2 pb-h2" data-split=""><Acc h={CHAPTER.h} a={CHAPTER.a} /></h2>
          <p className="l-lede" data-up="">{CHAPTER.body}</p>
        </div>
        <div className="pb-stage" data-stage="">
          <ol className="pb-idx qs-idx" aria-label="The chapter's steps">
            {CHAPTER.steps.map((s, i) => (
              <li key={s.id} className="pb-idx__i" data-i={i}>
                <i className="pb-idx__dot" aria-hidden="true" />
                <p><a className="qs-idx__go" href={`#${s.id}`}><b>{s.h}</b></a></p>
              </li>
            ))}
          </ol>
          <div className="pb-stage__main">
            <div className="pb-steps">
              {CHAPTER.steps.map((s, i) => (
                <article key={s.id} id={s.id} className="pb-step" data-step={i} data-of={i} aria-labelledby={`qs-st-${i}`}>
                  <h3 id={`qs-st-${i}`} className="pb-step__h">{s.h}</h3>
                  <p className="pb-step__b">{s.body}</p>
                  {s.points && (
                    <ul className="qs-step__pts">
                      {s.points.map((pt) => <li key={pt.t}><b>{pt.t}</b> {pt.b}</li>)}
                    </ul>
                  )}
                  <p className="pb-step__a"><More l={s.link} /></p>
                  {/* phones and reduced motion: each step keeps its own scene */}
                  <figure className="pb-step__art">
                    <canvas className="pb-cv pb-cv--step" data-scene="step" data-step={i} aria-hidden="true" />
                    <figcaption className="sr-only">{s.scene}</figcaption>
                  </figure>
                </article>
              ))}
            </div>
            <figure className="pb-stage__art" aria-hidden="true"><canvas className="pb-cv pb-cv--chapter" data-scene="chapter" /></figure>
          </div>
          <div className="pb-stage__bar" aria-hidden="true"><i data-bar="" /></div>
        </div>
      </section>

      {/* ───────────── 4 · the light run */}
      <div className="pf-light">
        <section className="l-sec qs-ahead" aria-labelledby="qs-ah-t">
          <Spacer after />
          <div className="l-row qs-ahead__row" data-row="">
            <div className="l-cell qs-ahead__hc"><h2 id="qs-ah-t" className="l-display qs-ahead__h" data-split=""><Acc h={AHEAD.h} a={AHEAD.a} /></h2></div>
            <div className="l-cell qs-ahead__lc"><p className="l-lede qs-ahead__lede" data-rv="">{AHEAD.body}</p></div>
          </div>
        </section>

        <section id="beyond" className="l-sec pf-feat qs-beyond" aria-labelledby="qs-by-t">
          <Spacer />
          <div className="l-row qs-pair" data-row="">
            <div className="l-cell pf-feat__text">
              <h2 id="qs-by-t" className="l-h2 pf-h2" data-split=""><Acc h={BEYOND.h} a={BEYOND.a} /></h2>
              <p className="pf-body qs-body" data-rv="">{BEYOND.body}</p>
              <ul className="pf-feats qs-pts">
                {BEYOND.items.map((it, i) => (
                  <li key={it.t} className={i === 0 ? "is-on" : undefined} data-by={i} tabIndex={0} data-rv=""><span className="pf-feats__t">{it.t}</span> <span className="pf-feats__b">{it.b}</span></li>
                ))}
              </ul>
            </div>
            <div className="l-cell qs-scene-cell">
              <figure className="qs-fig qs-by" data-rv="">
                <BeyondArt />
                <figcaption className="sr-only">{BEYOND.scene}</figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="contrast" className="l-sec qs-vs" aria-labelledby="qs-vs-t">
          <Spacer />
          <div className="l-row qs-pair qs-pair--head" data-row="">
            <div className="l-cell pf-feat__text">
              <h2 id="qs-vs-t" className="l-h2 pf-h2" data-split=""><Acc h={CONTRAST.h} a={CONTRAST.a} /></h2>
              <p className="pf-body qs-body" data-rv="">{CONTRAST.body}</p>
            </div>
            <div className="l-cell qs-ph-cell"><Photo src={CONTRAST.img} /></div>
          </div>
          <div role="table" aria-label={CONTRAST.h}>
            <div role="row" className="l-row qs-vs__row qs-vs__row--h" data-row="">
              <p role="columnheader" className="l-cell qs-vs__th">{CONTRAST.head[0]}</p>
              <p role="columnheader" className="l-cell qs-vs__th qs-vs__th--near">{CONTRAST.head[1]}</p>
            </div>
            {CONTRAST.rows.map(([alt, near]) => (
              <div key={alt} role="row" className="l-row qs-vs__row" data-row="">
                <p role="cell" className="l-cell qs-vs__alt" data-rv="">{alt}</p>
                <p role="cell" className="l-cell qs-vs__near" data-rv=""><i className="qs-vs__mk" aria-hidden="true" />{near}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="roadmap" className="l-sec qs-rm" aria-labelledby="qs-rm-t">
          <Spacer />
          <div className="l-row qs-pair qs-rm__head" data-row="">
            <div className="l-cell pf-feat__text"><h2 id="qs-rm-t" className="l-h2 pf-h2" data-split=""><Acc h={ROADMAP.h} a={ROADMAP.a} /></h2></div>
            <div className="l-cell qs-rm__side">
              <p className="qs-rm__sub" data-rv="">{ROADMAP.sub}</p>
              <p className="pf-body qs-body" data-rv="">{ROADMAP.body}</p>
            </div>
          </div>
          {/* the /history timeline (history/x: hx-rail): each stage large over one line, a square on the line, its text under it; the live stage in
              mint, the line dashed past the work in progress. Phones: the line scrolls sideways under the finger, snapping to each stage */}
          <div className="l-row qs-tl__row" data-row="">
            <div className="l-cell qs-tl" tabIndex={0} role="region" aria-labelledby="qs-rm-t">
              <ol className="qs-tl__track" data-tl="">
                {ROADMAP.cols.map((c, i) => (
                  <li key={c.t} className={`qs-tl__st${i === 0 ? " is-now" : i > 1 ? " is-next" : ""}`} style={{ ["--i" as string]: i }} aria-current={i === 0 ? "step" : undefined}>
                    <h3 className="qs-tl__y">{c.t}</h3>
                    <div className="qs-tl__body">
                      <i className="qs-tl__dot" aria-hidden="true" />
                      <p className="qs-tl__b">{c.b}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <div className="l-row qs-rm__foot" data-row="">
            <div className="l-cell qs-rm__after">
              <p className="pf-body" data-rv="">{ROADMAP.after}</p>
              <p data-rv=""><More l={ROADMAP.link} /></p>
            </div>
          </div>
        </section>
      </div>

      {/* ───────────── 5 · in the news */}
      <section id="news" className="l-sec qs-press" aria-labelledby="qs-pr-t">
        <Spacer after />
        {/* the system's head and figures (ui/SectionHead, ui/StatRow), as /analytics shows its sourced numbers. Round 47 (the call, Lawrence 10:49 ·
            23:00 · 34:00: one standard for proof points, «titles above, then just the numbers below»), as CA's rails: the source is the title above the
            figure, then what it says and the link (the joining dash goes; no word changed) */}
        <SectionHead id="qs-pr-t" title={PRESS.h} lede={PRESS.sub} />
        <StatRow items={PRESS.items.map((it) => ({
          value: it.n, unit: it.u,
          caption: it.src,   // the StatRow caption's own colour and weight, as CA's rails (r47 fix pass)
          note: <><span className="qs-press__t">{it.t}</span><More l={it.link} /></>,
        }))} />
      </section>

      {/* ───────────── 6 · the FAQ and the upgrade line */}
      <div className="pf-light">
        <section id="faq" className="l-sec qs-faq" aria-labelledby="qs-fq-t">
          <Spacer after />
          {/* the /community FAQ (community/x: cmx-faq): the heading at its size on the left, the questions on the right, no numbers, none open */}
          <div className="l-row" data-row="">
            <div className="l-cell qs-faq__in">
              <div className="qs-faq__head"><h2 id="qs-fq-t" className="qs-faq__h" data-split=""><Acc h={FAQ.h} a={FAQ.a} /></h2></div>
              <div className="qs-faq__list"><Faq items={FAQ.items} name="qs-faq" /></div>
            </div>
          </div>
        </section>
      </div>

      <div className="pf-light">
        <section className="l-sec qs-up" aria-labelledby="qs-up-t">
          <Spacer after />
          <div className="l-row" data-row="">
            <div className="l-cell qs-up__in">
              {/* round 47 (the call, Lawrence 35:55: «add some air on it, maybe put an icon … no crazy animation»): the site's own Quantum Security
                  icon, the one the menu and the footer use (public/nav/icons via v3/header/icons.ts: drawn from dots as it arrives), at the system's
                  icon size */}
              <span className="qs-up__ic" aria-hidden="true" data-rv=""><i data-icon="quantum" /></span>
              <h2 id="qs-up-t" className="l-h2 pb-h2 qs-up__h" data-split=""><Acc h={UPGRADE.h} a={UPGRADE.a} /></h2>
              <p className="qs-up__act" data-rv=""><Btn l={UPGRADE.cta} /></p>
            </div>
          </div>
        </section>
      </div>

      {/* ───────────── 7 · Go deeper: the CMS's newest posts */}
      <Deeper items={deeper} />
    </QsRoot>
  );
}
