import type { ReactNode } from "react";
import { Relay } from "./Button";
import { CardShell } from "./CardShell";

// A card that is one link: the whole surface goes to one place. The icon sits on the title's line; under them the line of text, and at the
// bottom what you get there ("@NEARProtocol", "Join server") with → (or ↗ when it leaves the site). Nothing inside may be another link.
// Replaces cmx-ch (Community, "Join the conversation") and rx-ln (Research, "Keep reading"); fits Go deeper's tiles.
//   icon      the glyph beside the title (--ui-icon: 40 px, 32 on phones)
//   cta       the label beside the arrow, drawn as TextLink (L3): hovering anywhere on the card runs its rule in and relays the arrow;
//             without it the arrow stands alone
//   external  opens in a new tab and says so to screen readers
export type LinkCardProps = { title: string; body?: ReactNode; href: string; cta?: string; external?: boolean; icon?: ReactNode; as?: "h3" | "h4" };

export function LinkCard({ title, body, href, cta, external, icon, as = "h3" }: LinkCardProps) {
  return (
    <CardShell as="a" href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={`ui-lcard${icon ? "" : " ui-lcard--plain"}`} heading={as} data-ui-host=""
      top={icon && <span className="ui-lcard__ic" aria-hidden="true">{icon}</span>}
      title={<>{title}{external && <span className="ui-sr"> (opens in a new tab)</span>}</>} body={body}
      foot={<span className="ui-link ui-lcard__go">{cta && <span className="ui-link__t">{cta}</span>}<Relay ext={external} /></span>} />
  );
}
