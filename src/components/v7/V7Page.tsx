// Home v7 (Lawrence001, D153) = home v6 as committed in 5316b50, copied whole so the next changes land here and /home-v6 stays as it was. Its class
// names and attributes are v6's renamed (stk7, s7-, hero--v7, data-scope v7); the comments below still tell v6's history, which this carries.
// Home v6 (Lawrence001) = home v5 with Lawrence's ridges hero (D108): the scroll-scrubbed take j film and its tracked plexus-and-dust layer from home-v2's
// original, in place of v5's still forest photo, with v5's copy. Everything else is v5's: the page keeps html[data-home="v5"], so v5.css applies as it is,
// and the hero's own styles are scoped under .hero--v7 (./v7.css).
import { InlineScript } from "@/components/InlineScript";
import { V1Page } from "@/components/v1/V1Page";
import { V3Header } from "../v3/header/Header";
import { ProofDeeper } from "../v3/proof-deeper/ProofDeeper";
import { V3Footer } from "../v3/footer/Footer";
import { RailV4 } from "../v4/Rail";
import { StackV4 } from "../v4/Stack";
import { V4_DEEPER } from "../v4/content";
import { RevenueD } from "../v4/revenue/d/RevenueD";
import { VoicesOne } from "./voices/VoicesOne";
import { WorldV7, type HeroAlt } from "./World";
import { WorldPrivate } from "./private/WorldPrivate";
import { StackArtV7 } from "./stack/StackArtV7";
import { StackEnterV7 } from "./stack/StackEnterV7";
import { StackIconsV7 } from "./stack/StackIconsV7";
import type { TxKey } from "./tx";
import type { StKey } from "./intro";
import "../v3/buttons.css";
import "../v3/globe.css";
import "../v5/v5.css";
import "../v5/rail-v5.css";
import "../v5/statement-v5.css";
import "./v7.css";
import "./rail-v7.css";

// the lower page's photos: literal black and white with one green accent, after the CMS preview's story pictures (D170: Go deeper, the blog's own; D171: the rest; D177: the voices' crowd filming on a phone, in place of D171's ridges; D180: Origin's whiteboard, the Transformer's architecture as in the paper's
// Figure 1, among 2017-era machines, in place of D171's lab; D213/D214: the close's stack of mail in a band of daylight, its top letter green, in place of
// D199's mailboxes (sized and feathered into the paper by v7.css, not cropped))
const BW = "/images/home/bw";
const PHOTOS = { deeper: "/images/blog", origin: `${BW}/origin-transformer.webp`, ridges: `${BW}/voices-crowd.webp`, meadow: `${BW}/close-mail-light.webp` };
/* Integrate (D206, Lawrence: "integrating on near is building on the blockchain", then "I don't want a phone"): hands at a laptop beside a sketch of an app's parts, not D171's patch panel */
/* Trade (D210, Lawrence picked T1): the same kitchen table, its chart replaced by a green glowing NEAR mark, drawn by the image model from the official icon (paths-trade.webp stays for /solutions-c) */
const PATH_IMG = [`${BW}/paths-trade-near.webp`, `${BW}/paths-integrate-build.webp`, `${BW}/paths-build.webp`];
// D179: Lawrence's title for Origin ("helped invent" in v4's copy, which other versions keep)
const ORIGIN_TITLE = <>Built by the people <span className="l-nb">who invented</span> <span className="l-nb">modern AI</span></>;   // no lone "who" on phones
/* Integrate's two ways in (D209, Lawrence): NEAR Intents and NEAR AI, each to its own site (PRODUCT.md), in place of the one "Integration docs" link */
const PATH_LINKS = [undefined, [{ label: "NEAR Intents", href: "https://intents.near.org" }, { label: "NEAR AI", href: "https://near.ai" }]];
const PATH_HOST = [undefined, "intents.near.org · near.ai"];
const DEEPER = { ...V4_DEEPER, origin: { ...V4_DEEPER.origin, title: ORIGIN_TITLE },
  paths: V4_DEEPER.paths.map((p, i) => ({ ...p, img: PATH_IMG[i] ?? p.img, links: PATH_LINKS[i] ?? p.links, host: PATH_HOST[i] ?? p.host })) };

const ORIGIN_RATIO = "4/3" as const;   /* v5's Origin photo (revenue option A's shape, ../v4/revenue/variants.tsx); the voices are v6's own ("timer": on a clock, not the scroll; D135) */

/** hero: another hero in place of the ridges (the hero options sheet, D155); tx: one of the hero-to-intro transition studies (D109), at /home-v6/<key>; st: one of the intro layout studies (D144), at /home-v6/intro/<key>;
 *  voices: another photo under "What the world is saying about NEAR" (the voices photo studies, D174);
 *  origin: another photo beside "Built by the people who invented modern AI" (the origin photo studies, D179);
 *  close: another picture behind "NEAR belongs to you" (the close studies, D186: photos and all-graphic treatments);
 *  top: "private" (home v8, Lawrence's branch NEAR-is-private-CYCLE, D200): the hero and the intro merged into one type-only section (./private), in place of both;
 *  "privacy" (home v9, branch NEAR-is-privacy-HEADLINE, D202): the same section with one still headline and two sentences under it.
 *  With `top`, the page below is those branches' too: the signed identity in the rail (D189), Origin above Go deeper (D179), the black-and-white photos
 *  (D170, D171), the voices one at a time (D190) and the stack of mail (D214), and the Stack list's animated icons (D204); html[data-v7="priv"] scopes their
 *  styles (./v7.css). Without it: home v7 as on main;
 *  privHero: with `top`, another hero in place of the type-only one (the cycling hero studies, D224; local pages under /home-v7/heroes/cycle);
 *  stackFirst (home v10, D239): the Stack right after the hero, then Real Usage (the revenue band, out of the lower page), then the rail; the rail ends with
 *  no tide (exit "none") and the Stack comes in on its own (no tide to rise under);
 *  turn (the homepage, Lawrence 2 Dec 2026): the Stack's lit drawing turns in 3D with the scroll, as near-homepage-directions r44's tower (./stack/turn.ts) */
export function V7Page({ tx, st, hero, voices, origin, close, top, privHero, stackFirst = false, turn = false }: { tx?: TxKey; st?: StKey; hero?: HeroAlt; voices?: string; origin?: string; close?: string; top?: "private" | "privacy"; privHero?: React.ReactNode; stackFirst?: boolean; turn?: boolean } = {}) {
  const priv = !!top;
  const photos = { ...(priv ? PHOTOS : {}), ...(voices && { ridges: voices }), ...(origin && { origin }), ...(close && { meadow: close }) };
  const deeper = priv
    ? { ...DEEPER, lead: stackFirst ? undefined : <RevenueD flat />, voicesMode: "timer" as const, voicesSlot: <VoicesOne />, originRatio: ORIGIN_RATIO, originFirst: true, scope: "v7", photos }
    : { ...V4_DEEPER, lead: <RevenueD flat />, voicesMode: "timer" as const, originRatio: ORIGIN_RATIO, scope: "v7", photos };
  return (
    <>
      {/* as v5: no globe, and v5's style scope; v8 and v9 (top) also html[data-v7="priv"] */}
      <InlineScript html={`document.documentElement.setAttribute('data-gl','off');document.documentElement.setAttribute('data-home','v5')${priv ? ";document.documentElement.setAttribute('data-v7','priv')" : ""}`} />
      <V1Page v="v3" header={<V3Header home="/" spread stay soft />} world={top ? (privHero ?? <WorldPrivate copy={top === "privacy" ? "privacy" : "cycle"} />) : <WorldV7 tx={tx} st={st} hero={hero} />}
        stackFirst={stackFirst} between={stackFirst ? <div className="l-page" data-scope="v7"><RevenueD flat /></div> : undefined}
        rail={<RailV4 exit={stackFirst ? "none" : "wipe"} steps="tiles" beats="split" back="ridges" near="out" square="early" type="even" words="lines" identity={priv ? "sign" : undefined} />}
        stack={<StackV4 still steps stick enter={stackFirst ? undefined : "tide"} icons={priv} art={<><StackArtV7 look="matte" turn={turn} />{!stackFirst && <StackEnterV7 />}{priv && <StackIconsV7 />}</>} />}
        afterStack={<ProofDeeper content={deeper} />} footer={<V3Footer />} />
    </>
  );
}
