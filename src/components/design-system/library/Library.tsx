import type { ReactNode } from "react";
import { Accent, CardRow, Cell, DarkBand, Eyebrow, Faq, FeatureCard, LinkCard, ListRow, ListRows, MediaCard, PageHero, Row, SectionHead, Spacer, Stat, StatRow, Statement, Steps, SubNav, Tabs, Filter, Timeline } from "@/components/ui";
import { HeroIso } from "@/components/history/x/HeroIso";
import { FAQ, HERO as COMMUNITY_HERO, SOCIALS, STATS, WAYS } from "@/components/community/content";
import { NIGHTSHADE, PRIVATE_SHARD, PROOF, RESHARDING } from "@/components/protocol/content";
import { CENTER } from "@/components/economics/content";
import { MORE } from "@/components/research/content";
import { SOLUTIONS } from "@/components/solutions/content";
import { WHY } from "@/components/chain-abstraction/content";
import { WHY_1, WHY_2, WHY_3 } from "@/components/chain-abstraction/drawings";
import { REVENUE } from "@/components/analytics/content";
import { MILESTONES } from "@/components/history/content";
import { ROADMAP } from "@/components/quantum/content";
import { DsSwitch } from "../DsSwitch";
import { INVENTORY, PRINCIPLES } from "./inventory";
import { CloseScene } from "@/components/shared/CloseScene";
import "../design-system.css";

// /design-system/components: the shared components (components/ui), built once from the patterns the site repeats most and shown here with the
// site's own copy (community/content.ts, protocol/content.ts). No page uses them yet; they replace the copies once they are agreed here.

function Section({ id, n, title, lede, children }: { id: string; n: string; title: ReactNode; lede?: ReactNode; children: ReactNode }) {
  return (
    <section className="ds-sec" id={id} aria-labelledby={`${id}-h`}>
      <div className="ds-sec__head"><span className="ds-eyebrow">{n}</span><h2 id={`${id}-h`}>{title}</h2>{lede && <p className="ds-lede">{lede}</p>}</div>
      {children}
    </section>
  );
}

const byId = Object.fromEntries(INVENTORY.map((e) => [e.id, e]));

/** one component: what it is, what it replaces, its props, the live demo and how to use it */
function Spec({ id, children, dark }: { id: string; children: ReactNode; dark?: boolean }) {
  const e = byId[id], rank = INVENTORY.indexOf(e) + 1;
  return (
    <article className="lib-c" id={`c-${id}`} aria-labelledby={`c-${id}-h`}>
      <header className="lib-c__head">
        <div>
          <span className="ds-eyebrow">#{rank} · {e.copies} copies on {e.pages} pages</span>
          <h3 id={`c-${id}-h`}>{e.name} <code>&lt;{e.component.split(" · ")[0]}&gt;</code></h3>
          <p className="ds-meta"><code>src/components/{e.file}</code> · replaces {e.replaces}</p>
        </div>
      </header>
      <div className={`lib-stage${dark ? " lib-stage--dark" : ""}`}>{children}</div>
      <div className="ds-cols lib-c__doc">
        <div className="ds-scroll">
          <table className="ds-table lib-props">
            <thead><tr><th>Prop</th><th>Type</th><th>What it does</th></tr></thead>
            <tbody>{e.props.map(([n, t, d]) => <tr key={n}><td><code>{n}</code></td><td><code>{t}</code></td><td className="ds-meta">{d}</td></tr>)}</tbody>
          </table>
        </div>
        <pre className="ds-code"><code>{e.usage}</code></pre>
      </div>
    </article>
  );
}

// the site's line icons, as plain images (public/nav/icons; the pages draw them in with header/icons.ts)
// eslint-disable-next-line @next/next/no-img-element -- a 44 px static glyph
const Glyph = ({ name }: { name: string }) => <img src={`/nav/icons/${name}.svg`} alt="" width={44} height={44} />;
const isExt = (h: string) => /^https?:/.test(h);
const Drawing = ({ d }: { d: { svg: string } }) => <figure dangerouslySetInnerHTML={{ __html: d.svg }} />;
const JOB_ICON: Record<string, string> = { settlement: "chain-abstraction", unit: "economics", coordination: "governance" };
const MORE_ICON: Record<string, string> = { "/blog": "blog", "/history": "history" };
const SOCIAL_ICONS = new Set(["x", "discord", "telegram", "github", "reddit", "youtube", "linkedin", "instagram", "tiktok"]);
const SOL_ICON: Record<string, string> = { payments: "near-com", agentic: "near-ai", defi: "chain-abstraction", treasury: "economics", ai: "quantum-security" };

/** the revenue card's small bar chart (sample trend from analytics/content.ts) */
function Bars({ v }: { v: number[] }) {
  const max = Math.max(...v);
  return (
    <svg className="lib-bars" viewBox={`0 0 ${v.length * 10} 40`} preserveAspectRatio="none" aria-hidden="true">
      {v.map((n, i) => <rect key={i} x={i * 10 + 3} y={40 - (n / max) * 38} width={4} height={(n / max) * 38} />)}
    </svg>
  );
}

const steps = [
  { kicker: "Scalable sharding", title: NIGHTSHADE.h, sub: NIGHTSHADE.sub, body: NIGHTSHADE.body },
  { kicker: "Scalable sharding", title: RESHARDING.h, sub: RESHARDING.sub, body: RESHARDING.body },
  { kicker: "Confidential execution", title: PRIVATE_SHARD.h, sub: PRIVATE_SHARD.sub, body: PRIVATE_SHARD.body },
];

export function Library() {
  const copies = INVENTORY.reduce((n, e) => n + e.copies, 0);
  return (
    <div className="ds">
      <nav className="ds-nav" aria-label="Sections">
        <DsSwitch current="components" />
        <a href="#ranking">Most repeated</a><a href="#principles">How they are built</a>
        {INVENTORY.map((e) => <a key={e.id} href={`#c-${e.id}`}>{e.name}</a>)}
      </nav>
      <main className="ds-main">
        <header className="ds-hero" id="summary">
          <span className="ds-eyebrow">Design system · components · not on the pages yet</span>
          <h1><em>{copies}</em> copies, rebuilt as {INVENTORY.length} components.</h1>
          <p className="ds-lede">The pieces the site redraws on page after page, each built once in components/ui, on the type scale and the global tokens,
            and shown here with the site&apos;s own copy. The pages still use their copies: these replace them once they are agreed here.</p>
          <dl className="ds-figs">
            <div><dt>Patterns</dt><dd>{INVENTORY.length}</dd></div>
            <div><dt>Copies on the site</dt><dd>{copies}</dd></div>
            <div><dt>Client components</dt><dd>3</dd><p>Filter, Tabs and Steps&apos; step tracker; the rest render on the server</p></div>
            <div><dt>Font sizes set in components</dt><dd>0</dd><p>every one is a role</p></div>
          </dl>
        </header>

        <Section id="ranking" n="01" title="Most repeated" lede="Counted in the code of the menu's pages: how many separate copies of the same piece exist, and on how many pages. Ordered by copies; the four card components stay together.">
          <div className="ds-scroll">
            <table className="ds-table">
              <thead><tr><th>#</th><th>Pattern</th><th>Copies</th><th>Pages</th><th>Component</th><th>Replaces</th></tr></thead>
              <tbody>{INVENTORY.map((e, i) => (
                <tr key={e.id}>
                  <td className="ds-num">{i + 1}</td><td><a href={`#c-${e.id}`}><b>{e.name}</b></a></td>
                  <td className="ds-num">{e.copies}</td><td className="ds-num">{e.pages}</td>
                  <td><code>{e.component}</code></td><td className="ds-meta">{e.replaces}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="ds-meta lib-note">Already shared and not rebuilt here: Button and TextLink (components/ui), CloseScene (shared), Go deeper (protocol/b/parts Deeper, which LinkCard can replace). Cards are four components, not one with options: a card that is a link, a card led by a picture and a row in a list each have their own markup, focus and phone layout.</p>
        </Section>

        <Section id="principles" n="02" title="How they are built" lede="The rules every component here follows, so they drop into any page and change in one place.">
          <ol className="lib-principles">{PRINCIPLES.map(([t, d]) => <li key={t}><b>{t}</b><p className="ds-meta">{d}</p></li>)}</ol>
        </Section>

        <Section id="library" n="03" title="The components" lede="Each live, with the site's real copy, its props and how a page would use it.">
          <div className="lib-list">
            <Spec id="hero">
              <PageHero id="demo-hero" title={COMMUNITY_HERO.h1} accent="web" square lede={COMMUNITY_HERO.sub} primary={COMMUNITY_HERO.primary} secondary={COMMUNITY_HERO.secondary} art={<HeroIso />} />
            </Spec>
            <Spec id="card">
              <CardRow>
                {WAYS.slice(0, 4).map((w) => <FeatureCard key={w.t} title={w.t} body={w.b} link={w.href ? { label: w.cta, href: w.href, external: true } : undefined} />)}
              </CardRow>
              <Spacer size="sm" />
              <CardRow label="NEAR's three jobs">
                {CENTER.jobs.map((j) => <FeatureCard key={j.k} size="lg" icon={<Glyph name={JOB_ICON[j.k]} />} title={j.title} body={j.body} meta={j.more} />)}
              </CardRow>
            </Spec>
            <Spec id="linkcard">
              <CardRow cols={4} label="NEAR on social">
                {SOCIALS.filter((x) => SOCIAL_ICONS.has(x.icon ?? x.key)).map((x) => <LinkCard key={x.key} icon={<Glyph name={x.icon ?? x.key} />} title={x.name} body={x.line} cta={x.cta} href={x.href} external />)}
              </CardRow>
              <Spacer size="sm" />
              <CardRow label="Keep reading">
                {MORE.links.map((l) => <LinkCard key={l.href} title={l.label} body={l.desc} cta={l.cta} href={l.href} external={isExt(l.href)} icon={<Glyph name={MORE_ICON[l.href] ?? "docs"} />} />)}
              </CardRow>
            </Spec>
            <Spec id="mediacard">
              <CardRow label={WHY.label}>
                {WHY.items.map((it, i) => <MediaCard key={it.k} media={<Drawing d={[WHY_1, WHY_2, WHY_3][i]} />} title={it.h} body={it.b} />)}
              </CardRow>
              <Spacer size="sm" />
              <Row cols={2}><Cell>
                <MediaCard size="lg" icon={<Glyph name="economics" />} title={REVENUE.h} body={REVENUE.body} cta={{ label: REVENUE.cta, href: REVENUE.href, external: true }}>
                  <Stat value={REVENUE.metric.value} caption={REVENUE.metric.label} note="Sample figure" />
                  <Bars v={REVENUE.spark} />
                </MediaCard>
              </Cell><Cell /></Row>
            </Spec>
            <Spec id="listrow">
              <ListRows label="Solutions">
                {SOLUTIONS.items.slice(0, 3).map((x) => <ListRow key={x.k} title={x.title} body={x.body} icon={<Glyph name={SOL_ICON[x.k]} />}
                  meta={x.builders.length ? x.builders.join(" · ") : undefined} link={{ ...x.link, external: isExt(x.link.href) }} />)}
              </ListRows>
            </Spec>
            <Spec id="section">
              <SectionHead id="demo-sec" title="Where the community meets" accent="meets" lede="Hackathons, meetups, and builder nights happening around the world." />
              <Spacer size="sm" />
              <SectionHead id="demo-sec2" layout="stack" eyebrow="Protocol" title="Built for AI scale from day one" accent="day one" lede="A machine-speed economy needs three properties at once. NEAR ships all three today." />
            </Spec>
            <Spec id="accent">
              <p className="t-h1 lib-flush"><Accent text="NEAR is private by design" accent="by design" square /></p>
              <p className="t-h2 lib-flush"><Accent text="Real usage, real revenue" accent="revenue" /></p>
              <p className="t-h3 lib-flush"><Accent text="Own your data." accent="data." /></p>
            </Spec>
            <Spec id="eyebrow">
              <div className="lib-row"><Eyebrow>On this page</Eyebrow><Eyebrow tone="ink">Protocol</Eyebrow><Eyebrow index="01" tone="green">Scalable sharding</Eyebrow><Eyebrow dot tone="ink">Live</Eyebrow></div>
            </Spec>
            <Spec id="stat">
              <StatRow items={STATS.map((s) => ({ value: s.value, caption: s.label }))} />
              <Spacer size="sm" />
              <StatRow size="proof" items={PROOF.slice(2, 7).map((p) => { const [v, u] = p.value.split(" "); return { value: v, unit: u, caption: p.label }; })} />
              <Spacer size="sm" />
              <Row cols="5fr 7fr"><Cell><Stat size="hero" value="$11.61M" unit="USD" caption="NEAR is earning revenue, in real time." note="Sample figure" /></Cell><Cell /></Row>
            </Spec>
            <Spec id="statement">
              <Statement text="AI is the frontend. Blockchain is the backend. NEAR is the full stack." accent="full stack." />
              <div style={{ height: 40 }} />
              <Statement size="xl" text="Before the world knew what it needed, NEAR was already building it" accent="building" />
            </Spec>
            <Spec id="grid">
              <Row cols="7fr 5fr"><Cell><Eyebrow>Cell · 7fr</Eyebrow></Cell><Cell><Eyebrow>Cell · 5fr</Eyebrow></Cell></Row>
              <Row cols={3}><Cell><Eyebrow>1 / 3</Eyebrow></Cell><Cell><Eyebrow>2 / 3</Eyebrow></Cell><Cell><Eyebrow>3 / 3</Eyebrow></Cell></Row>
              <Spacer />
            </Spec>
            <Spec id="dark" dark>
              <DarkBand labelledBy="demo-dark-h">
                <SectionHead id="demo-dark-h" title="Join the Legion" accent="Legion" lede="The people building NEAR, everywhere." />
                <StatRow items={STATS.slice(0, 3).map((s) => ({ value: s.value, caption: s.label }))} />
              </DarkBand>
            </Spec>
            <Spec id="steps">
              <Steps art={<HeroIso />} steps={steps} />
              <Spacer size="sm" />
              <Steps side="right" art={[WHY_1, WHY_2, WHY_3].map((d, i) => <Drawing key={i} d={d} />)}
                steps={WHY.items.map((it) => ({ kicker: "Chain abstraction", title: it.h, body: it.b }))} />
            </Spec>
            <Spec id="timeline">
              <h4 id="demo-tl-h" className="ds-eyebrow">History · from 2017 to now</h4>
              <Timeline labelledBy="demo-tl-h" items={MILESTONES.map((m) => ({ when: m.year, datetime: m.year, title: m.title, body: m.body }))} />
              <Spacer size="sm" />
              <h4 id="demo-rm-h" className="ds-eyebrow">{ROADMAP.h}</h4>
              <Timeline labelledBy="demo-rm-h" items={ROADMAP.cols.map((c, i) => ({ when: c.t.replace(/\.$/, ""), body: c.b, status: i === 0 ? "now" : "next" }))} />
            </Spec>
            <Spec id="faq">
              <Faq items={FAQ.slice(0, 5)} openFirst name="demo-faq" />
              <p className="ds-meta lib-note">The answers are the community page&apos;s placeholders (content.ts marks them sample).</p>
            </Spec>
            <Spec id="filter">
              <Filter label="Post type (title)" variant="title" items={[{ id: "all", label: "All" }, { id: "blog", label: "Blog" }, { id: "press", label: "Press" }, { id: "watch", label: "Watch" }]} />
              <div style={{ height: 24 }} />
              <Filter label="Topic (chips)" items={[{ id: "ai", label: "NEAR AI", count: 8 }, { id: "intents", label: "NEAR Intents", count: 6 }, { id: "privacy", label: "Privacy", count: 4 }, { id: "agents", label: "Agents", count: 3 }]} />
            </Spec>
            <Spec id="tabs">
              <Tabs label="NEAR's three jobs" items={CENTER.jobs.map((j) => ({ id: j.k, label: j.title.replace(/^The (.)/, (_, c: string) => c.toUpperCase()),
                panel: <Row cols={2}><Cell><FeatureCard size="lg" icon={<Glyph name={JOB_ICON[j.k]} />} title={j.title} body={j.body} meta={j.more} /></Cell><Cell /></Row> }))} />
              <p className="ds-meta lib-note">Try ← → Home End once a tab has focus.</p>
            </Spec>
            <Spec id="subnav">
              <SubNav label="Legal" current="/privacy" items={[{ label: "Terms of Use", href: "/terms" }, { label: "Privacy Policy", href: "/privacy" }, { label: "Cookie Policy", href: "/cookies" }]} />
            </Spec>
          </div>
        </Section>
      </main>
      <CloseScene sub="Agree them here, then each page swaps its copy for the component." primary={{ label: "See the scale", href: "/design-system/proposed" }}
        secondary={{ label: "Most repeated", href: "#ranking" }} ruled />
    </div>
  );
}
