import { Children, isValidElement, type ReactNode } from "react";
import { Cell, Row } from "./Grid";

// Cards (FeatureCard, LinkCard or MediaCard) on the ruled grid, as a list. One row of as many columns as cards, or cols={n} (2–4) to wrap into
// rows of n (Community's 12 channels: rows of 4). Four columns go to two under 1100 px, fewer stack under 860 px.
export function CardRow({ children, label, cols, className, reveal = true }: { children: ReactNode; label?: string; cols?: 2 | 3 | 4; className?: string; reveal?: boolean }) {
  const items = Children.toArray(children).filter(isValidElement);
  const n = cols ?? items.length;
  return (
    <Row as="ul" cols={n} stack={n > 3 ? 1100 : 860} aria-label={label} reveal={reveal} className={[cols && items.length > cols && `ui-row--wrap${cols}`, className].filter(Boolean).join(" ") || undefined}>
      {items.map((c) => <Cell as="li" key={c.key}>{c}</Cell>)}
    </Row>
  );
}
