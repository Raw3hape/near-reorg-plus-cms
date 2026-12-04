import type { ReactNode } from "react";
import { CardShell, type CardLink, type CardSize } from "./CardShell";
import { TextLink } from "./TextLink";

// A feature: icon, kicker, title, body, an optional note and an optional link pinned to the bottom. The most common card on the site.
// Replaces pb-card, pb-sec__i, ex-so, ex-job (its "more" line is meta), ff-pillar, cmx way.
//   icon  any node (an <img>, an SVG, a data-icon); the system icon size (--ui-icon: 40 px, 32 on phones)
//   sub   a line under the title (--type-h4: pb-card's "Private inference …")
//   meta  a short muted line under the body (who it is for, a caveat)
//   link  a text link; the card itself stays text, so it can hold other links
export type FeatureCardProps = { title: string; sub?: string; body?: ReactNode; kicker?: string; icon?: ReactNode; meta?: ReactNode; link?: CardLink; size?: CardSize; as?: "h2" | "h3" | "h4" };

export function FeatureCard({ title, sub, body, kicker, icon, meta, link, size, as }: FeatureCardProps) {
  return (
    <CardShell size={size} heading={as} kicker={kicker} title={title} sub={sub} body={body}
      top={icon && <div className="ui-card__ic" aria-hidden="true">{icon}</div>}
      extra={meta && <p className="ui-card__m t-small">{meta}</p>}
      foot={link && <TextLink href={link.href} external={link.external}>{link.label}{link.external && <span className="ui-sr"> (opens in a new tab)</span>}</TextLink>} />
  );
}
