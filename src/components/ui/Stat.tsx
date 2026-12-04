import type { ReactNode } from "react";
import { Cell, Row } from "./Grid";
import "./system.css";

// A figure: the value, its unit and what it counts. Replaces l-fig (Protocol, Solutions, QS, ProofDeeper), ex-fact, cmx-stat, anx-stat,
// anx-rev__num and pf-num, which drew their numbers at seven sizes.
//   size  row (--type-h2: a row of figures, the default) | hero (--type-h1: one figure that leads a section) | proof (--type-h3-lg: proof rows of 5–6)
//   unit  set after the value, smaller and muted ("ms", "TPS", "USD")
//   note  the line under the caption (a source, a date)
// StatRow lays figures out in one ruled row, one cell each.
export type StatProps = { value: string; unit?: string; caption: ReactNode; note?: ReactNode; size?: "row" | "hero" | "proof" };

export function Stat({ value, unit, caption, note, size = "row" }: StatProps) {
  const role = size === "hero" ? "t-h1" : size === "proof" ? "t-h3-lg" : "t-h2";
  return (
    <div className={`ui-stat ui-stat--${size}`}>
      <p className={`ui-stat__v ${role}`}>{value}{unit && <span className="ui-stat__u t-small">{unit}</span>}</p>
      <p className="ui-stat__c t-small">{caption}</p>
      {note && <p className="ui-stat__n t-caption">{note}</p>}
    </div>
  );
}

export function StatRow({ items, size = "row" }: { items: StatProps[]; size?: StatProps["size"] }) {
  return (
    <Row as="ul" cols={items.length} className="ui-stats" stack={items.length > 3 ? 1100 : 860}>
      {items.map((s) => <Cell as="li" key={s.value + String(s.caption)}><Stat {...s} size={s.size ?? size} /></Cell>)}
    </Row>
  );
}
