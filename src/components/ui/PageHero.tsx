import type { ReactNode } from "react";
import { Accent } from "./Accent";
import { Button } from "./Button";
import { Eyebrow } from "./Eyebrow";
import { TextLink } from "./TextLink";
import "./system.css";

// The top of a page: H1 (--type-h1, its Kepler word), the lede, up to two actions and the drawing. Replaces pf-hero (Protocol, CA, QS), ex-hero,
// hx-hero, rx-hero, sx-hero, bx-hero, cmx-hero, anx-hero, fb-hero and the text-only be-head, ct-about, lg-hero.
//   primary    the ink pill; secondary: a text link beside it (the site's pairing); both { label, href, external? }
//   art        the drawing (an ArrivingIso hero, an <img>); without it the text takes the full width
//   name       the page's name over the H1 when the H1 is a sentence (Protocol: "Protocol" / "The settlement layer …")
type Action = { label: string; href: string; external?: boolean };
export type PageHeroProps = { title: string; accent?: string | string[]; square?: boolean; name?: string; lede?: ReactNode; primary?: Action; secondary?: Action; art?: ReactNode; id?: string };

export function PageHero({ title, accent, square, name, lede, primary, secondary, art, id = "hero-h" }: PageHeroProps) {
  return (
    <header className={`ui-hero${art ? "" : " ui-hero--text"}`}>
      <div className="ui-hero__text">
        {name && <Eyebrow as="p" tone="ink" className="ui-hero__name">{name}</Eyebrow>}
        <h1 id={id} className="ui-hero__h t-h1"><Accent text={title} accent={accent} square={square} /></h1>
        {lede && <p className="ui-hero__lede t-lede">{lede}</p>}
        {(primary || secondary) && (
          <div className="ui-hero__actions">
            {primary && <Button href={primary.href} external={primary.external}>{primary.label}</Button>}
            {secondary && <TextLink href={secondary.href} external={secondary.external}>{secondary.label}</TextLink>}
          </div>
        )}
      </div>
      {art && <div className="ui-hero__art">{art}</div>}
    </header>
  );
}
