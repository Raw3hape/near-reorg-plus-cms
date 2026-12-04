import type { ReactNode } from "react";
import "./system.css";

// The small uppercase label over a heading, a step or a card (--type-label: 13 px, 0.06em). Replaces l-meta, pb-step__n, t-label, ff-k, rvd-gauge__l,
// cmx-ev__past-h and the other 10.5–12 px kickers.
//   index  a number before the label, set in mono ("01")
//   dot    a green dot before it (live, current, "new")
//   tone   muted (default) | ink | green
export type EyebrowProps = { children: ReactNode; index?: string; dot?: boolean; tone?: "muted" | "ink" | "green"; as?: "span" | "p" | "div"; className?: string };

export function Eyebrow({ children, index, dot, tone = "muted", as: Tag = "span", className }: EyebrowProps) {
  return (
    <Tag className={["ui-eyebrow t-label", `ui-eyebrow--${tone}`, className].filter(Boolean).join(" ")}>
      {dot && <span className="ui-eyebrow__dot" aria-hidden="true" />}
      {index && <span className="ui-eyebrow__n t-mono">{index}</span>}
      {children}
    </Tag>
  );
}
