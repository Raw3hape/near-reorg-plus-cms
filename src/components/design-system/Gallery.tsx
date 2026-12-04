import type { ReactNode } from "react";
import { Button, TextLink } from "@/components/ui";
import { Acc, AiAndNearOne, Deeper, Secure } from "@/components/protocol/b/parts";
import { HeroIso } from "@/components/history/x/HeroIso";
import { PAGES, PATTERNS } from "./patterns";
import "@/components/v3/proof-deeper/proof-deeper.css";
import "@/components/protocol/b/protocol-b.css";
import "@/components/protocol/final/protocol-final.css";

// The gallery: the site's real components, imported as the pages import them, so a fix to one shows here and on every page that uses it.
// Only what can stand alone is rendered (most page sections are private to their page component); the rest is listed under Patterns.

function Comp({ name, path, props, used, note, children }: { name: string; path: string; props?: string; used: string; note?: ReactNode; children: ReactNode }) {
  return (
    <article className="ds-comp" id={`c-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`}>
      <div className="ds-comp__head">
        <div><h3>{name}</h3>{note && <p className="ds-meta">{note}</p>}</div>
        <dl className="ds-comp__info">
          <dt>File</dt><dd><code>{path}</code></dd>
          {props && <><dt>Props</dt><dd><code>{props}</code></dd></>}
          <dt>Used on</dt><dd>{used}</dd>
        </dl>
      </div>
      {children}
    </article>
  );
}

const Stage = ({ dark, bleed, label, children }: { dark?: boolean; bleed?: boolean; label?: string; children: ReactNode }) => (
  <div className={`ds-stage${dark ? " ds-stage--dark" : ""}${bleed ? " ds-stage--bleed" : ""}`} data-ui-tone={dark ? "dark" : undefined}>
    {label && <span className="ds-stage__label">{label}</span>}
    {children}
  </div>
);

const STATUS = { shared: "Shared", partly: "Partly shared", none: "Re-built per page" } as const;

export function Gallery() {
  return (
    <div className="ds-gal">
      <Comp name="Button" path="src/components/ui/Button.tsx" props="variant primary | secondary · size lg 48 | md 40 | sm 32 · tone light | dark · icon arrow | ext | none · href · external · full"
        used="Every page (heroes, cards, the close)" note="The site's one pill. Hover: the green dot opens, the arrow relays.">
        <Stage label="paper">
          <Button href="#c-button">Get started</Button>
          <Button href="#c-button" variant="secondary">Read the docs</Button>
          <Button href="https://docs.near.org/" external>Start building</Button>
          <Button href="#c-button" size="md">Medium 40</Button>
          <Button href="#c-button" size="sm" variant="secondary">Small 32</Button>
          <Button disabled>Disabled</Button>
        </Stage>
        <Stage dark label="dark band">
          <Button href="#c-button" tone="dark">Get started</Button>
          <Button href="#c-button" variant="secondary" tone="dark">Read the docs</Button>
          <Button href="#c-button" size="md" tone="dark" icon="none">No icon</Button>
        </Stage>
      </Comp>

      <Comp name="Text link" path="src/components/ui/TextLink.tsx" props="icon arrow | ext | none · inline · size inherit · tone light | dark · href · external"
        used="Heroes' second action, cards, Go deeper, the footer" note="Label and arrow, no box; takes the colour it sits in.">
        <Stage label="paper">
          <TextLink href="#c-text-link">How it works</TextLink>
          <TextLink href="https://nearblocks.io/" external>See the live numbers</TextLink>
          <p style={{ margin: 0, maxWidth: "46ch" }}>Inline in running text: NEAR settles every intent on chain, <TextLink href="#c-text-link" inline>read how</TextLink>, in under a second.</p>
          <span style={{ fontSize: "var(--text-h3)" }}><TextLink href="#c-text-link" size="inherit">Headline-sized link</TextLink></span>
        </Stage>
        <Stage dark label="dark band"><TextLink href="#c-text-link" tone="dark">Explore the Stack</TextLink></Stage>
      </Comp>

      <Comp name="Accent heading" path="src/components/protocol/b/parts.tsx · Acc" props="h (the heading) · a (the word set in Kepler)"
        used="Protocol, Chain Abstraction, Quantum Security, Brand (four other copies exist, see Patterns)" note="The heading's accent word in Kepler Medium Condensed Italic at 1.18em.">
        <div className="l-page pr-b pr-f"><Stage><h2 className="l-h2 pb-h2" style={{ margin: 0 }}><Acc h="An economy that grows stronger the more it's used" a="stronger" /></h2></Stage></div>
      </Comp>

      <Comp name="Feature cards" path="src/components/protocol/b/parts.tsx · AiAndNearOne, Secure" props="none (copy from protocol/content.ts)"
        used="/protocol, /protocol-b" note="Two of the ten card styles on the site (Patterns: Feature card). The dot icons mount with the page's motion, so they are blank here.">
        <Stage bleed><div className="l-page pr-b pr-f"><AiAndNearOne /><Secure /></div></Stage>
      </Comp>

      <Comp name="Go deeper (News from NEAR)" path="src/components/protocol/b/parts.tsx · Deeper" props="items?: { href, title, body, img?, imgWide?, imgSquare? }[] (none: the static list; [] hides it)"
        used="/protocol, /quantum-security (a copy on /chain-abstraction, another on the home)" note="Two covers, then rows. The pages pass the CMS's newest posts; this shows the static list.">
        <Stage bleed><div className="l-page pr-b pr-f"><Deeper /></div></Stage>
      </Comp>

      <Comp name="Iso drawing (arriving)" path="src/components/shared/iso/ArrivingIso.tsx (via history/x/HeroIso)" props="load: () => import(art + loop module) · viewBox · className?"
        used="The heroes of Protocol, CA, QS, Economics, History, Community, Foundation" note="Renders the drawing's box only; the art loads after the page's arrival, draws its lines in, then loops.">
        <Stage><div style={{ width: "min(100%, 560px)", margin: "0 auto" }}><HeroIso /></div></Stage>
      </Comp>

      <Comp name="Header and footer" path="src/components/v3/header/Header.tsx · V3Header, v3/footer/Footer.tsx · V3Footer (through v3/blog/BlogShell)"
        props="V3Header: home, spread?, stay?, soft?" used="Every page" note="Live on this page: the bar at the top and the footer at the bottom. A second copy would repeat their ids.">
        <Stage><TextLink href="#footer">Jump to the footer</TextLink></Stage>
      </Comp>

      <section className="ds-comp" aria-labelledby="ds-pat-h">
        <div className="ds-comp__head"><div><h3 id="ds-pat-h">Patterns to unify</h3><p className="ds-meta">What repeats across the pages, how each copy differs, and the one component it should become. {PATTERNS.filter((p) => p.status === "none").length} of {PATTERNS.length} are rebuilt on each page today.</p></div></div>
        <div className="ds-scroll">
          <table className="ds-table ds-pat">
            <thead><tr><th>Pattern</th><th>Today</th><th>Where it differs</th><th>Proposed component</th><th>Based on</th></tr></thead>
            <tbody>{PATTERNS.map((p) => (
              <tr key={p.name}>
                <td><b>{p.name}</b><div><span className={p.status === "none" ? "ds-off" : "ds-ok"}>{STATUS[p.status]}</span></div></td>
                <td className="ds-meta">{p.today}</td><td className="ds-meta">{p.differs || "—"}</td><td><code>{p.proposal}</code></td><td className="ds-meta">{p.base || "new"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>

      <section className="ds-comp" aria-labelledby="ds-pages-h">
        <div className="ds-comp__head"><div><h3 id="ds-pages-h">What each page renders</h3><p className="ds-meta">Most pages are one component whose sections are private to it, which is why so few pieces can be shown on their own.</p></div></div>
        <div className="ds-scroll">
          <table className="ds-table">
            <thead><tr><th>Page</th><th>Root component (src/components/…)</th><th>Shell</th></tr></thead>
            <tbody>{PAGES.map((p) => <tr key={p.route}><td><a href={p.route.split(" ")[0].replace("[slug]", "")}>{p.route}</a></td><td><code>{p.root}</code></td><td className="ds-meta">{p.shell}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <Comp name="Close" path="src/components/shared/CloseScene.tsx" props="sub · primary { label, href } · secondary? · newsletter? { h, sub, cta } · photo? · ruled?"
        used="Protocol, Economics, Community, History, Research, Solutions, Brand (CaClose and QsClose wrap it)" note="Its ids are fixed, so it can appear once per page: the live one closes this page, below.">
        <Stage><TextLink href="#close">Jump to the close</TextLink></Stage>
      </Comp>
    </div>
  );
}
