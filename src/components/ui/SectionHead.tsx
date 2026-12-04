import type { ReactNode } from "react";
import { Accent } from "./Accent";
import { Eyebrow } from "./Eyebrow";
import { Cell, Row } from "./Grid";
import "./system.css";

// The head of a section: heading (--type-h2, with its Kepler word) and the lede that frames it. Replaces nine h2 classes (l-h2, l-h2--m, pf-h2,
// pb-h2, sx-h2, rx-h2, anx-h2, cmx-h2, fb-h2), two lede classes and the head rows (l-head, ex-head, sx-head, anx-head).
//   layout  split: heading left, lede at the bottom right, in two ruled cells (the site's default) | stack: one under the other
//   as      the heading level (h2 by default; h3 inside a sub-section). The look stays --type-h2: level is outline, not size
//   id      the heading's id, for aria-labelledby on the section
export type SectionHeadProps = { title: string; accent?: string | string[]; lede?: ReactNode; eyebrow?: string; layout?: "split" | "stack"; as?: "h2" | "h3"; id?: string; children?: ReactNode };

export function SectionHead({ title, accent, lede, eyebrow, layout = "split", as: H = "h2", id, children }: SectionHeadProps) {
  const heading = (
    <>
      {eyebrow && <Eyebrow as="p" className="ui-head__eyebrow">{eyebrow}</Eyebrow>}
      <H id={id} className="ui-head__h t-h2"><Accent text={title} accent={accent} /></H>
    </>
  );
  if (layout === "stack" || !lede) {
    return <Row className="ui-head"><Cell>{heading}{lede && <p className="ui-head__lede t-lede">{lede}</p>}{children}</Cell></Row>;
  }
  return (
    <Row className="ui-head" cols="7fr 5fr">
      <Cell>{heading}</Cell>
      <Cell className="ui-head__end"><p className="ui-head__lede t-lede">{lede}</p>{children}</Cell>
    </Row>
  );
}
