// near.org/quantum-security, ported from the reference page (near-homepage-directions.vercel.app/quantum-security) onto v3's shell. It is built from
// the final Protocol page's pieces (the hero, the proof row, the light run, Go deeper: protocol/final and protocol/b) with its own parts (.qs-*):
//   1 hero: "Quantum security" (the small h1), the headline, the line and the button (down to the roadmap) | the isometric plate (./hero-art.ts),
//     its mint disc orbiting once drawn;
//   2 the proof row: six statements;
//   3 the chapter (dark band): the intro, then a pinned stage driving one canvas scene (./scenes.ts) through three steps: the quantum threat, the single
//     key rotation, post-quantum signing live on mainnet; the index links to each step;
//   4 the light run: One rotation ahead. (photo) · Beyond accounts (the rings) · How is NEAR different (photo, then the table) · the roadmap (the
//     timeline over four columns);
//   5 in the news: a gray band of three press items;
//   6 the FAQ (photo | five questions, the first open) and the upgrade line with its button;
//   7 Go deeper (B's: two covers | the rows): the CMS's newest posts (lib/blog/deeper.ts, read by the route), the reference's four items filling any gap;
//     the close is the route's (./QsClose.tsx).
// Copy: ./content.ts. Motion: ./motion.ts. Styles: protocol B's and final's (the page runs under .pr-b .pr-f) and ./quantum.css (.qs).
import { Acc, Btn, Deeper, More, Spacer, type DeeperItem } from "../protocol/b/parts";
import { AHEAD, BEYOND, CHAPTER, CONTRAST, DEEPER, FAQ, HERO, PRESS, PROOF, ROADMAP, UPGRADE } from "./content";
import { HERO_ART } from "./hero-art";
import { QsRoot } from "./QsRoot";
import "../v3/proof-deeper/proof-deeper.css";
import "../protocol/b/protocol-b.css";
import "../protocol/final/protocol-final.css";
import "./quantum.css";

/** a photo filling its cell (the reference's .l-ph plates) */
const Photo = ({ src, className = "" }: { src: string; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element -- the grid's own photo plate markup (lazy, decoded off the main thread), as the homepage's
  <div className={`l-ph qs-ph ${className}`} data-ph=""><img className="l-img" src={src} alt="" loading="lazy" decoding="async" /></div>
);

/** `deeper`: Go deeper's items (the route reads them: lib/blog/deeper.ts); none: the reference's own */
export function QuantumSecurity({ deeper = DEEPER }: { deeper?: readonly DeeperItem[] }) {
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
          <div className="pf-hero__art">
            <figure className="pf-art pf-art--hero qs-art--hero" data-art="hero" style={{ aspectRatio: `${HERO_ART.w} / ${HERO_ART.h}` }} aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: HERO_ART.svg }} />
          </div>
        </section>

        {/* ───────────── 2 · the proof row */}
        <section className="l-sec pf-top" aria-label="Quantum security at a glance">
          <ul className="l-row l-proof__row pf-proof qs-proof" data-row="">
            <li className="l-green" aria-hidden="true" role="presentation" />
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
                  <p className="pb-step__n" aria-hidden="true">{s.n}</p>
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
            <div className="l-cell qs-ahead__text">
              <h2 id="qs-ah-t" className="l-display qs-ahead__h" data-split=""><Acc h={AHEAD.h} a={AHEAD.a} /></h2>
              <p className="l-lede qs-ahead__lede" data-rv="">{AHEAD.body}</p>
            </div>
            <div className="l-cell qs-ph-cell"><Photo src={AHEAD.img} /></div>
          </div>
        </section>

        <section id="beyond" className="l-sec pf-feat qs-beyond" aria-labelledby="qs-by-t">
          <Spacer />
          <div className="l-row qs-pair" data-row="">
            <div className="l-cell pf-feat__text">
              <h2 id="qs-by-t" className="l-h2 pf-h2" data-split=""><Acc h={BEYOND.h} a={BEYOND.a} /></h2>
              <p className="pf-body qs-body" data-rv="">{BEYOND.body}</p>
              <ul className="pf-feats qs-pts">
                {BEYOND.items.map((it) => <li key={it.t} data-rv=""><span className="pf-feats__t">{it.t}</span> <span className="pf-feats__b">{it.b}</span></li>)}
              </ul>
            </div>
            <div className="l-cell qs-scene-cell">
              <figure className="qs-fig" data-rv="">
                <canvas className="pb-cv qs-cv--layers" data-scene="layers" aria-hidden="true" />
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
          <div className="l-row qs-rm__line" data-row="">
            <div className="l-cell qs-rm__cv-cell"><canvas className="pb-cv qs-cv--roadmap" data-scene="roadmap" aria-hidden="true" /></div>
          </div>
          <ol className="l-row qs-rm__cols" data-row="">
            {ROADMAP.cols.map((c, i) => (
              <li key={c.t} className={`l-cell qs-rm__col${i === 0 ? " is-now" : ""}`} data-rv=""><b className="qs-rm__t">{c.t}</b> <span className="qs-rm__b">{c.b}</span></li>
            ))}
          </ol>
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
        <div className="qs-gray">
          <div className="l-row l-head pb-head qs-press__head" data-row="">
            <div className="l-cell l-head__cell">
              <div>
                <h2 id="qs-pr-t" className="l-h2 pb-h2" data-split="">{PRESS.h}</h2>
                <p className="pb-sub pb-head__sub" data-rv="">{PRESS.sub}</p>
              </div>
            </div>
          </div>
          <ul className="l-row qs-press__row" data-row="">
            {PRESS.items.map((it) => (
              <li key={it.n} className="l-cell qs-press__i">
                <p className="pf-num qs-press__n" data-rv="" aria-hidden="true">{it.n}<span className="pf-num__u">{it.u}</span></p>
                <p className="qs-press__t" data-rv=""><b>{it.src}</b> {it.sep}{it.t}</p>
                <p className="qs-press__a" data-rv=""><More l={it.link} /></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────────── 6 · the FAQ and the upgrade line */}
      <div className="pf-light">
        <section id="faq" className="l-sec qs-faq" aria-labelledby="qs-fq-t">
          <Spacer after />
          <div className="l-row qs-faq__row" data-row="">
            <div className="l-cell qs-faq__h">
              <h2 id="qs-fq-t" className="l-h2 pf-h2" data-split=""><Acc h={FAQ.h} a={FAQ.a} /></h2>
              <Photo src={FAQ.img} className="qs-faq__ph" />
            </div>
            <div className="l-cell qs-faq__list">
              {FAQ.items.map((it, i) => (
                <details key={it.q} className="qs-q" data-rv="" open={i === 0}>
                  <summary className="qs-q__s">
                    <span className="qs-q__i" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
                    <span className="qs-q__t">{it.q}</span>
                    <span className="qs-q__pm" aria-hidden="true"><i /><i /></span>
                  </summary>
                  <div className="qs-q__a"><p>{it.a}</p></div>
                </details>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="pf-light">
        <section className="l-sec qs-up" aria-labelledby="qs-up-t">
          <Spacer after />
          <div className="l-row qs-up__row" data-row="">
            <div className="l-cell qs-up__text"><h2 id="qs-up-t" className="l-h2 pb-h2 qs-up__h" data-split=""><Acc h={UPGRADE.h} a={UPGRADE.a} /></h2></div>
            <div className="l-cell qs-up__act" data-rv=""><Btn l={UPGRADE.cta} /></div>
          </div>
        </section>
      </div>

      {/* ───────────── 7 · Go deeper: the CMS's newest posts */}
      <Deeper items={deeper} />
    </QsRoot>
  );
}
