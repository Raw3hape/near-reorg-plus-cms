import type { ReactNode } from "react";
import { Button } from "./Button";
import { CardShell, type CardLink, type CardSize } from "./CardShell";
import { TextLink } from "./TextLink";

// A card led by a picture or a live figure instead of an icon: the media takes the card's width, then the words, then anything else
// (a <Stat>, a bar chart, a list) and one action at the bottom. Replaces ca-card (drawing on top) and anx-card (icon, figure, bars, pill).
//   media     the drawing on top (an <svg>, <img> or <figure>: centred, up to 300 px; any other node takes the full width)
//   icon      a glyph instead (--ui-icon), when the card leads with its figure (Analytics)
//   children  what comes after the body: <Stat>, bars, a service list …
//   link      a text link, or cta for the outline pill (only one of the two)
export type MediaCardProps = { title: string; body?: ReactNode; kicker?: string; media?: ReactNode; icon?: ReactNode; children?: ReactNode; size?: CardSize; as?: "h3" | "h4" }
  & ({ link?: CardLink; cta?: never } | { cta?: CardLink; link?: never });

export function MediaCard({ title, body, kicker, media, icon, children, link, cta, size, as }: MediaCardProps) {
  const foot = cta ? <Button href={cta.href} external={cta.external} variant="secondary" size="md">{cta.label}</Button>
    : link ? <TextLink href={link.href} external={link.external}>{link.label}</TextLink> : undefined;
  return (
    <CardShell className="ui-mcard" size={size} heading={as} kicker={kicker} title={title} body={body}
      top={media ? <div className="ui-mcard__media">{media}</div> : icon && <div className="ui-card__ic" aria-hidden="true">{icon}</div>}
      extra={children && <div className="ui-mcard__x">{children}</div>} foot={foot} />
  );
}
