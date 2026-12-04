import type { CSSProperties, ElementType, ReactNode } from "react";
import { Reveal } from "./Reveal";
import "./system.css";

// The ruled grid every page is drawn on: a row with a hairline on top and at both sides, its cells split by hairlines. Replaces the hand-written
// l-row / l-cell / l-spacer of Economics, Solutions, Research, Analytics and CloseScene, and Spacer (protocol/b/parts).
//   Row   cols     equal columns (default 1) or a template ("7fr 5fr")
//         stack    the width under which cells stack (default 860: the site's main break)
//         as       section | div | ul (with Cell as="li")
//         reveal   the system entrance: its cells' content rises in, staggered, when the row comes into view (Reveal.tsx)
//   Cell  span     columns it takes
//         pad      default | none (art that runs to the rules) | lg (hero room)
//   Spacer        an empty ruled row, the gap between two sections
type RowProps = { children: ReactNode; cols?: number | string; stack?: 600 | 860 | 1100; as?: ElementType; className?: string; id?: string; "aria-labelledby"?: string; "aria-label"?: string; reveal?: boolean };

export function Row({ children, cols = 1, stack = 860, as: Tag = "div", className, reveal, ...rest }: RowProps) {
  const tpl = typeof cols === "number" ? `repeat(${cols}, minmax(0, 1fr))` : cols.split(/\s+/).map((c) => `minmax(0, ${c})`).join(" ");
  return <Tag className={["ui-row", `ui-row--s${stack}`, className].filter(Boolean).join(" ")} style={{ "--ui-cols": tpl } as CSSProperties} {...rest}>{children}{reveal && <Reveal />}</Tag>;
}

export function Cell({ children, span, pad = "default", as: Tag = "div", className }: { children?: ReactNode; span?: number; pad?: "default" | "none" | "lg"; as?: ElementType; className?: string }) {
  return <Tag className={["ui-cell", pad !== "default" && `ui-cell--${pad}`, className].filter(Boolean).join(" ")} style={span ? { gridColumn: `span ${span}` } : undefined}>{children}</Tag>;
}

export function Spacer({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  return <div className={`ui-row ui-spacer ui-spacer--${size}`} aria-hidden="true" />;
}
