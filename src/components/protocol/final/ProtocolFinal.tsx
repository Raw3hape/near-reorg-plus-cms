// near.org/protocol, the final page (Nov 25, 2026): a mix of two versions, laid out after the team's Figma collage (the guide where they differ).
//   V = the Vercel page (near-homepage-directions.vercel.app/protocol, stack-kit r41): isometric plates, the hero's index, a dark run of sections;
//   B = our version B (../b, now at /protocol-b): the live lanes on canvas, the pinned chapter.
// From the top:
//   1 hero (V, bare paper): the h1 "Protocol" (the small label), the headline (an h2 at display size), the line and the button | the shards drawing
//     (Figma 1279:9272: lanes of cubes settling into one chain; ./HeroShards.tsx: it arrives after the transition and the words,
//     draws in, then runs its own ambient loop);
//   2 the proof (V): the green rule and six figures, the ruled grid's first row, sitting right on the dark band;
//   3 the chapter (B): the dark band, "Built for AI scale from day one", the three properties, the pinned lanes through Nightshade 3.0, dynamic
//     resharding and the private shard (B's band without its quantum step: quantum is V's section below, and the index links to it);
//   4 Speed. Scale. Access.: /near-foundation's pillars row (Dec 5, Lawrence's P6): three FeatureCards, an icon, the word, the doc's sentence;
//   5 the light run (V's layout, on the page's paper): Quantum security (the key visual: one key rotation) | Chain Signatures (one account, many chains) on the ruled grid,
//     then A blockchain for developers (the editor | the three points and the button);
//   6 the AI layer | NEAR One, then Secure NEAR. Evolve NEAR. (B);
//   7 Go deeper (B's: two covers | the rows): the CMS's newest posts (lib/blog/deeper.ts, read by the route), the doc's items filling any gap;
//   8 the close: the homepage's scene (shared/CloseScene, in the route) and the footer.
// Copy: ../content.ts (the doc, verbatim). Drawings: ./drawings.ts. Motion: ./motion.ts (B's, plus ./art.ts). Styles: B's (../b/protocol-b.css, the
// page runs under .pr-b too) and ./protocol-final.css (.pr-f). A server component: only FinalRoot runs in the browser.
import { CHAIN_SIGNATURES, DEVELOPERS, HERO, QUANTUM, SPEED } from "../content";
import { CardRow, FeatureCard } from "@/components/ui";
import { Acc, AiAndNearOne, Band, Btn, Deeper, isExt, Secure, Spacer, type DeeperItem } from "../b/parts";
import { DevCode } from "./DevCode";
import { QUANTUM as QUANTUM_ART, SIGNATURES } from "./drawings";
import { FinalRoot } from "./FinalRoot";
import { HeroShards } from "./HeroShards";
import "../../v3/proof-deeper/proof-deeper.css";
import "../b/protocol-b.css";
import "./protocol-final.css";
import { NETWORK } from "@/lib/figures";

/** a drawing, inlined (its box keeps the drawing's proportion before it paints) */
const Art = ({ id, d, className = "" }: { id: string; d: { w: number; h: number; svg: string }; className?: string }) => (
  <figure className={`pf-art ${className}`} data-art={id} style={{ aspectRatio: `${d.w} / ${d.h}` }} aria-hidden="true" dangerouslySetInnerHTML={{ __html: d.svg }} />
);

/** the proof: V's six figures (the doc's values and labels; "100% uptime" carries "5+ years on mainnet" as its line) */
const FIGS = [
  { n: "100%", u: "uptime", c: `${NETWORK.years} years on mainnet` }, { n: "1M+", u: "TPS", c: "Publicly verifiable" }, { n: "600ms", c: "Block time" },
  { n: "1.2s", c: "Finality" }, { n: "10", u: "shards", c: "Plus a private shard" }, { n: "<$0.002", c: "Avg transaction fee" },
];

/** `deeper`: Go deeper's items (the route reads them: lib/blog/deeper.ts) */
export function ProtocolFinal({ deeper }: { deeper: readonly DeeperItem[] }) {
  const [speedLine, scaleLine, accessLine] = SPEED.body.split(/(?<=\.)\s+/);   // the doc's three sentences: speed, scale, access
  return (
    <FinalRoot>
      {/* the first screen: the hero and the proof fill at least the viewport, the figures on its bottom edge, so the dark band starts below the fold */}
      <div className="pf-first">
      {/* ───────────── 1 · hero (V) */}
      <section className="pf-hero" aria-labelledby="pf-h1">
        <div className="pf-hero__text">
          {/* the page's h1 is its name, set as the small label; the headline under it is an h2 at display size (and keeps the h1's word rise) */}
          <h1 id="pf-h1" className="pf-h1" data-h1="">Protocol</h1>
          <h2 className="pf-sub" data-in=""><Acc h={HERO.h1} a="economy" /></h2>
          <div className="pf-hero__end">
            <p className="pf-hero__lede" data-in="">{HERO.body}</p>
            <p data-in=""><Btn l={HERO.cta} /></p>
          </div>
        </div>
        <div className="pf-hero__art"><HeroShards className="pf-art--hero" /></div>
      </section>

      {/* ───────────── 2 · the proof (V): the figures sit right on the dark band (no index row above, no stub below; no green rule over them since
          Dec 4, Lawrence: «No green line», the same on the three Stack pages) */}
      <section className="l-sec pf-top" aria-label="NEAR Protocol at a glance">
        <ul className="l-row l-proof__row pf-proof" data-row="" aria-label="NEAR Protocol in numbers">
          {FIGS.map((f, i) => (
            <li key={f.n} className="l-cell l-fig pf-fig" style={{ ["--i" as string]: i }}>
              <p className="l-fig__v"><span className="l-fig__n">{f.n}</span>{f.u && <span className="l-fig__u">{f.u}</span>}</p>
              <p className="l-fig__c">{f.c}</p>
            </li>
          ))}
        </ul>
      </section>
      </div>

      {/* ───────────── 3 · the chapter (B): Nightshade 3.0, dynamic resharding and the private shard on the lanes; quantum is a section below */}
      <Band steps={["nightshade", "resharding", "private"]} ids elsewhere={{ quantum: "#quantum" }} />

      {/* ───────────── 4 · Speed. Scale. Access. (Dec 5, Lawrence's P6: «a proof point type strip… very different looking… just do an icon»): the
          /near-foundation pillars' row, the shared FeatureCard (icon, title, body) on the system grid. The h2 is read whole ("Speed. Scale.
          Access."), each card titled by its word over the doc's own sentence */}
      <section id="speed" className="l-sec pf-speed" aria-labelledby="pf-sp-t">
        <Spacer after />
        <h2 id="pf-sp-t" className="sr-only">{SPEED.h}</h2>
        <CardRow label={SPEED.h} className="pf-speed__row">
          {[{ t: "Speed.", b: speedLine, ic: "speed" }, { t: "Scale.", b: scaleLine, ic: "scale" }, { t: "Access.", b: accessLine, ic: "memory" }].map((it) => (
            <FeatureCard key={it.ic} size="lg" icon={<i data-icon={it.ic} />} title={it.t} body={it.b} />
          ))}
        </CardRow>
      </section>

      {/* ───────────── 5 · the light run (V's layout): quantum, Chain Signatures, developers */}
      <div className="pf-light">
        <section id="quantum" className="l-sec pf-feat" aria-label={QUANTUM.h}>
          <Spacer />
          <div className="l-row pf-feat__row pf-feat__row--q" data-row="">
            <div className="l-cell pf-feat__text" data-rv="">
              <FeatureCard size="lg" as="h2" title={QUANTUM.h} sub={QUANTUM.sub} body={QUANTUM.body}
                link={{ label: QUANTUM.link.label, href: QUANTUM.link.href, external: isExt(QUANTUM.link.href) }} />
            </div>
            <div className="l-cell pf-feat__art"><Art id="quantum" d={QUANTUM_ART} className="pf-art--q" /></div>
          </div>
        </section>

        <section id="signatures" className="l-sec pf-feat" aria-label={CHAIN_SIGNATURES.h}>
          <Spacer />
          <div className="l-row pf-feat__row pf-feat__row--sig" data-row="">
            <div className="l-cell pf-feat__text" data-rv="">
              <FeatureCard size="lg" as="h2" title={CHAIN_SIGNATURES.h} sub={CHAIN_SIGNATURES.sub} body={CHAIN_SIGNATURES.body}
                link={{ label: CHAIN_SIGNATURES.link.label, href: CHAIN_SIGNATURES.link.href, external: isExt(CHAIN_SIGNATURES.link.href) }} />
            </div>
            <div className="l-cell pf-feat__art pf-sig__art">
              <Art id="signatures" d={SIGNATURES} className="pf-art--sig" />
            </div>
          </div>
        </section>

        <section className="l-sec pf-dev" aria-labelledby="pf-dv-t">
          <Spacer />
          <div className="l-row pf-dev__head" data-row="">
            <div className="l-cell pf-dev__h"><h2 id="pf-dv-t" className="l-h2 pf-h2" data-split="">{DEVELOPERS.h}</h2></div>
            <div className="l-cell pf-dev__lede"><p className="pf-sub" data-rv="">{DEVELOPERS.sub}</p></div>
          </div>
          {/* the code types on and the three points cycle it (Dec 4, Lawrence's P7, P8): ./DevCode.tsx, the one client piece of the row */}
          <div className="l-row pf-dev__row" data-row="">
            <DevCode items={DEVELOPERS.items} cta={<Btn l={DEVELOPERS.cta} />} />
          </div>
        </section>
      </div>

      {/* ───────────── 6 · the AI layer | NEAR One; Secure NEAR. Evolve NEAR. (B) */}
      <AiAndNearOne />
      <Secure />

      {/* ───────────── 7 · Go deeper (B's): the CMS's newest posts */}
      <Deeper items={deeper} />
    </FinalRoot>
  );
}
