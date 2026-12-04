import type { ElementType, ReactNode } from "react";
import { Eyebrow } from "./Eyebrow";
import "./system.css";

// Internal: the frame every card shares (FeatureCard, LinkCard, MediaCard). Not exported from components/ui, so no page builds a card by hand.
// Order: top (icon or media) → kicker → title → body → extra → foot; the foot is pushed to the bottom so a row of cards lines up.
//   size  md (--type-h4 title, --type-small body: rows of 3–4) | lg (--type-h3 title, --type-body body: rows of 2–3)
export type CardSize = "md" | "lg";
export type CardLink = { label: string; href: string; external?: boolean };
type ShellProps = {
  as?: ElementType; className?: string; size?: CardSize; heading?: "h2" | "h3" | "h4"; sub?: ReactNode;
  top?: ReactNode; kicker?: string; title: ReactNode; body?: ReactNode; extra?: ReactNode; foot?: ReactNode;
  [attr: `aria-${string}` | `data-${string}`]: string | undefined;
} & { href?: string; target?: string; rel?: string };

export function CardShell({ as: Tag = "article", className, size = "md", heading: H = "h3", top, kicker, title, sub, body, extra, foot, ...rest }: ShellProps) {
  return (
    <Tag className={["ui-card", `ui-card--${size}`, className].filter(Boolean).join(" ")} {...rest}>
      {top}
      {kicker && <Eyebrow as="p">{kicker}</Eyebrow>}
      <H className={`ui-card__t ${size === "lg" ? "t-h3" : "t-h4"}`}>{title}</H>
      {sub && <p className="ui-card__s t-h4">{sub}</p>}
      {body && <p className={`ui-card__b ${size === "lg" ? "t-body" : "t-small"}`}>{body}</p>}
      {extra}
      {foot && <div className="ui-card__a">{foot}</div>}
    </Tag>
  );
}
