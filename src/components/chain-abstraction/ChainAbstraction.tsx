// near.org/chain-abstraction: a port of near-homepage-directions.vercel.app/chain-abstraction onto our shell (the route wraps it in v3's BlogShell and
// closes with ./CaClose). It is built from the Protocol page's pieces (the hero, the plates and their build: ../protocol/final; the dark pinned chapter,
// the buttons and links, Go deeper's markup: ../protocol/b; the ruled grid: v3/proof-deeper), plus its own sections (.ca-*, ./chain-abstraction.css).
// From the top:
//   1 hero: the h1 (the small label), the headline (an h2 at display size), the line and the button | the Figma isometric (./HeroIso.tsx: it arrives
//     after the page transition, draws in, then loops);
//   2 why: three cards, each a small plate over its heading and line;
//   3 Unlocks (light gray): the heading | a photo; then the plate pinned (sticky) beside the three capabilities, the plate changing state with the step
//     nearest the view's 60 % line;
//   4 the chapter (dark, pinned): the primitive underneath, three steps on the lanes (lock and mint, the MPC signers, native transactions on every chain);
//   5 system: the four-layer plate | the heading and a legend whose lines light their layer; the line on the system | a photo;
//   6 the rails (dark): four figures (35 chains as a count, the last cell open), the growth line, the products;
//   7 next: the scene of one account from today to tomorrow | the copy; 8 builders: the copy | a photo; 9 Go deeper: the CMS's newest posts (lib/blog/deeper.ts,
//     read by the route), the reference's items filling any gap.
// Copy: ./content.ts. Drawings: ./drawings.ts. Motion: ./motion.ts (CaRoot runs it). A server component: only CaRoot runs in the browser.
import { Acc, Arrow, Btn, ext, isExt, More, Spacer } from "../protocol/b/parts";
import { BUILD, CHAPTER, DEEPER, HERO, NEXT, RAILS, SYSTEM, UNLOCKS, WHY } from "./content";
import type { DeeperEntry } from "@/lib/blog/deeper";
import { SYSTEM as SYSTEM_ART, UNLOCKS as UNLOCKS_ART, WHY_1, WHY_2, WHY_3 } from "./drawings";
import { CaRoot } from "./CaRoot";
import { HeroIso } from "./HeroIso";
import { FitTiles } from "../v3/proof-deeper/FitTiles";
import "../v3/proof-deeper/proof-deeper.css";
import "../protocol/b/protocol-b.css";
import "../protocol/final/protocol-final.css";
import "./chain-abstraction.css";

type Drawing = { w: number; h: number; svg: string };

/** a plate, inlined (its box keeps the drawing's proportion before it paints) */
const Art = ({ id, d, className = "", state }: { id: string; d: Drawing; className?: string; state?: string }) => (
  <figure className={`pf-art ${className}`} data-art={id} data-state={state} style={{ aspectRatio: `${d.w} / ${d.h}` }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: d.svg }} />
);

/** a 16:9 photo cell (the ruled grid's photo plate) */
const Photo = ({ p }: { p: { src: string; alt: string } }) => (
  // eslint-disable-next-line @next/next/no-img-element -- the grid's photo plate (l-ph), lazy and decoded off the main thread, as the homepage's
  <div className="l-ph ca-ph ca-ph--169" data-ph=""><img className="l-img" src={p.src} alt={p.alt} loading="lazy" decoding="async" width={1600} height={900} /></div>
);

const WHY_ART = [WHY_1, WHY_2, WHY_3];

/** `deeper`: Go deeper's items, the first two as covers (one without a photo takes the reference's) and the rest as rows (the route reads them:
 *  lib/blog/deeper.ts); none: the reference's own */
export function ChainAbstraction({ deeper = [] }: { deeper?: readonly DeeperEntry[] }) {
  const covers = deeper.slice(0, 2).map((it, i) => ({ ...it, img: (i === 0 ? it.imgWide : it.imgSquare) ?? it.img }));   // the post's 16:9 / 1:1 cut, else its cover
  const rows = deeper.slice(2);
  return (
    <CaRoot>
      {/* ───────────── 1 · hero */}
      <section className="pf-hero ca-hero" aria-labelledby="ca-h1">
        <div className="pf-hero__text">
          <h1 id="ca-h1" className="pf-h1 ca-h1" data-h1="">{HERO.name}</h1>
          <h2 className="pf-sub ca-hero__h" data-in=""><Acc h={HERO.h} a={HERO.accent} /></h2>
          <div className="pf-hero__end">
            <p className="pf-hero__lede" data-in="">{HERO.body}</p>
            <p data-in=""><Btn l={HERO.cta} /></p>
          </div>
        </div>
        <div className="pf-hero__art"><HeroIso /></div>
      </section>

      {/* ───────────── 2 · why */}
      <section className="l-sec ca-why" aria-label={WHY.label}>
        <Spacer />
        <div className="l-row ca-why__row" data-row="">
          {WHY.items.map((it, i) => (
            <article key={it.k} className="l-cell ca-card" aria-labelledby={`ca-why-${it.k}`}>
              <Art id={`why-${i + 1}`} d={WHY_ART[i]} className="ca-card__art" />
              <h2 id={`ca-why-${it.k}`} className="ca-card__h" data-rv="">{it.h}</h2>
              <p className="ca-card__b" data-rv="">{it.b}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ───────────── 3 · Unlocks: the plate stays (sticky) while the steps pass; the step at the view's 60 % line sets its state */}
      <section id="unlocks" className="l-sec ca-unl" aria-labelledby="ca-unl-t">
        <Spacer after />
        <div className="ca-gray">
          <div className="l-row ca-unl__head" data-row="">
            <div className="l-cell ca-unl__h"><h2 id="ca-unl-t" className="l-h2 pf-h2" data-split=""><Acc h={UNLOCKS.h} a={UNLOCKS.accent} /></h2></div>
            <div className="l-cell ca-unl__ph"><Photo p={UNLOCKS.photo} /></div>
          </div>
          <div className="l-row ca-unl__row" data-row="" data-steps="">
            <div className="l-cell ca-unl__art">
              <div className="ca-unl__stick"><Art id="unlocks" d={UNLOCKS_ART} className="ca-art--unl" state="1" /></div>
            </div>
            <ol className="l-cell ca-unl__list">
              {UNLOCKS.steps.map((s, i) => (
                <li key={s.id} id={s.id} className={`ca-unl__step${i === 0 ? " is-on" : ""}`} data-s={i + 1} aria-label={s.name}>
                  <h3 className="ca-unl__t" data-rv="">{s.h}</h3>
                  <p className="pf-body ca-unl__b" data-rv="">{s.body}</p>
                  <p className="ca-unl__a" data-rv=""><More l={s.link} /></p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ───────────── 4 · the chapter (the Protocol page's dark band and pinned stage, with its own scenes: ./scenes.ts) */}
      <section id="signatures" className="l-sec pb-band ca-chap" aria-labelledby="ca-ch-t" data-nav-tone="dark" data-ui-tone="dark">
        <div className="pb-band__intro">
          <h2 id="ca-ch-t" className="l-h2 pb-h2" data-split=""><Acc h={CHAPTER.h} a={CHAPTER.accent} /></h2>
          <p className="l-lede" data-up="">{CHAPTER.lede}</p>
        </div>
        <div className="pb-stage" data-stage="">
          <ol className="pb-idx" aria-label="The steps of this section">
            {CHAPTER.steps.map((s, i) => (
              <li key={s.n} className="pb-idx__i" data-of={i}>
                <i className="pb-idx__dot" aria-hidden="true" />
                <p><a className="pb-idx__go ca-idx__go" href={`#ca-step-${i + 1}`} data-go={i}><b>{s.idx}</b></a></p>
              </li>
            ))}
          </ol>
          <div className="pb-stage__main">
            <div className="pb-steps">
              {CHAPTER.steps.map((s, i) => (
                <article key={s.n} id={`ca-step-${i + 1}`} className="pb-step ca-step" data-step={i} aria-labelledby={`ca-st-${i + 1}`}>
                  <p className="pb-step__n" aria-hidden="true">{s.n}</p>
                  <h3 id={`ca-st-${i + 1}`} className="pb-step__h ca-step__h">{s.h}</h3>
                  <p className="pb-step__sub ca-step__sub">{s.sub}</p>
                  {s.link && <p className="pb-step__a"><More l={s.link} /></p>}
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

      {/* ───────────── 5 · system: a legend line (hover or focus) lights its layer of the plate, and a layer its line */}
      <section id="system" className="l-sec ca-sys" aria-labelledby="ca-sys-t">
        <Spacer />
        <div className="l-row ca-sys__row" data-row="" data-parts="">
          <div className="l-cell ca-sys__art"><Art id="system" d={SYSTEM_ART} className="ca-art--sys" /></div>
          <div className="l-cell ca-sys__text">
            <h2 id="ca-sys-t" className="l-h2 pf-h2" data-split=""><Acc h={SYSTEM.h} a={SYSTEM.accent} /></h2>
            <ul className="ca-leg" data-rv="">
              {SYSTEM.legend.map((l, i) => <li key={i} className="ca-leg__i" data-part-link={i + 1} tabIndex={0}>{l}</li>)}
            </ul>
            <p className="pf-body ca-sys__rest" data-rv="">{SYSTEM.rest}</p>
          </div>
        </div>
        <div className="l-row ca-sys__row2" data-row="">
          <div className="l-cell ca-sys__real"><p className="ca-real" data-rv="">{SYSTEM.real}</p></div>
          <div className="l-cell ca-sys__ph"><Photo p={SYSTEM.photo} /></div>
        </div>
      </section>

      {/* ───────────── 6 · the rails (dark) */}
      <section id="proof" className="l-sec ca-rails ca-rails--dark" aria-labelledby="ca-rails-t" data-nav-tone="dark" data-ui-tone="dark">
        <Spacer after />
        <div className="ca-dark">
          <div className="l-row ca-rails__head" data-row="">
            <div className="l-cell"><h2 id="ca-rails-t" className="l-h2 pf-h2" data-split=""><Acc h={RAILS.h} a={RAILS.accent} /></h2></div>
          </div>
          <ul className="l-row ca-rails__row" data-row="" aria-label="Figures">
            {RAILS.figs.map((f) => (
              <li key={f.c} className="l-cell ca-rails__col">
                <p className="pf-num ca-num" data-rv="">{f.n}{f.u && <span className="pf-num__u">{f.u}</span>}</p>
                <p className="pf-lab ca-rails__c" data-rv="">{f.c}</p>
                {/* the chains as cells: NEAR's is the mint one, the last one open (more to come) */}
                {f.count && (
                  <i className="pf-count ca-count" aria-hidden="true">
                    {Array.from({ length: f.count }, (_, i) => <i key={i} className={i === 0 ? "is-mark" : i === f.count! - 1 ? "is-open" : undefined} style={{ ["--i" as string]: i }} />)}
                  </i>
                )}
              </li>
            ))}
          </ul>
          <div className="l-row ca-rails__traj" data-row="">
            <div className="l-cell">
              <i className="ca-traj" aria-hidden="true">
                {RAILS.traj.map((x, i) => <b key={x} className={i === RAILS.traj.length - 1 ? "is-now" : undefined} style={{ ["--x" as string]: `${x}%`, ["--i" as string]: i }} />)}
              </i>
              <p className="ca-traj__t" data-rv="">{RAILS.trajText}</p>
            </div>
          </div>
          <div className="l-row ca-rails__eco" data-row="">
            <div className="l-cell ca-eco__l"><p className="ca-lead ca-eco__lead" data-rv="">{RAILS.ecoLead}</p></div>
            <div className="l-cell ca-eco__r"><p className="ca-eco__names" data-rv="">{RAILS.ecoNames}</p></div>
          </div>
        </div>
      </section>

      {/* ───────────── 7 · next: one account, today to tomorrow (./scenes.ts createNext) */}
      <section id="next" className="l-sec ca-next" aria-labelledby="ca-next-t">
        <Spacer />
        <div className="l-row ca-next__row" data-row="">
          <div className="l-cell ca-next__art">
            <figure className="ca-next__fig" data-rv="">
              <canvas className="ca-next__cv" data-scene="next" aria-hidden="true" />
              <figcaption className="sr-only">{NEXT.scene}</figcaption>
            </figure>
          </div>
          <div className="l-cell ca-next__a">
            <h2 id="ca-next-t" className="l-h2 pf-h2" data-split=""><Acc h={NEXT.h} a={NEXT.accent} /></h2>
            <p className="ca-lead ca-next__lede" data-rv="">{NEXT.lede}</p>
            {NEXT.body.map((p, i) => <p key={i} className="pf-body ca-next__p" data-rv="">{p}</p>)}
          </div>
        </div>
      </section>

      {/* ───────────── 8 · builders */}
      <section id="build" className="l-sec ca-build" aria-labelledby="ca-build-t">
        <Spacer />
        <div className="l-row ca-build__row" data-row="">
          <div className="l-cell ca-build__text">
            <h2 id="ca-build-t" className="l-h2 pf-h2" data-split=""><Acc h={BUILD.h} a={BUILD.accent} /></h2>
            <p className="ca-lead ca-build__lede" data-rv="">{BUILD.lede}</p>
            <p className="pf-body" data-rv="">{BUILD.body}</p>
          </div>
          <div className="l-cell ca-build__ph"><Photo p={BUILD.photo} /></div>
        </div>
      </section>

      {/* ───────────── 9 · Go deeper (the Protocol page's markup): the CMS's newest posts */}
      {deeper.length > 0 && <section className="l-sec pb-deeper" aria-labelledby="ca-gd-t">
        <Spacer />
        <div className="l-row l-head pb-head" data-row="">
          <div className="l-cell l-head__cell"><div><h2 id="ca-gd-t" className="l-h2 pb-h2" data-split=""><Acc h={DEEPER.h} a={DEEPER.accent} /></h2></div></div>
        </div>
        <div className="l-row pb-deeper__row" data-row="">
          {covers.map((it) => (
            <div key={it.href} className="l-cell l-feat-cell">
              <article className="l-feat">
                <a className="l-feat__a" href={it.href} {...ext(it.href)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the homepage's Go deeper covers, as its own markup */}
                  <div className="l-ph l-feat__ph" data-ph="">{it.img && <img className="l-img" src={it.img} alt="" loading="lazy" decoding="async" />}</div>
                  <span className="l-feat__body">
                    <span className="l-meta t-label">{it.label ?? "Read"}</span>
                    <span className="l-feat__t">{it.title}{isExt(it.href) && <span className="sr-only"> (another site)</span>}</span>
                    {it.body && <span className="l-feat__src">{it.body}</span>}
                  </span>
                </a>
              </article>
            </div>
          ))}
          <div className="l-cell l-list-cell">
            <ol className="l-tiles" aria-label="More deep dives">
              {rows.map((it, j) => (
                <li key={it.href} className="l-tile" style={{ ["--j" as string]: j }}>
                  <a className="l-tile__a" href={it.href} {...ext(it.href)}>
                    <i className="l-glyph" data-icon="deeper-read" aria-hidden="true" /><span className="l-tile__meta t-label">{it.label ?? "Read"}</span>
                    <span className="l-tile__t">{it.title}{isExt(it.href) && <span className="sr-only"> (another site)</span>}</span>
                    {it.body && <span className="l-tile__src">{it.body}</span>}
                    <span className="l-tile__go" aria-hidden="true"><Arrow /></span>
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <FitTiles />
      </section>}
    </CaRoot>
  );
}
