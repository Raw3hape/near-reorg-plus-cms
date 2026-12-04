import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import "./system.css";

// Questions that open in place: native <details>, so it works without JavaScript, is keyboard-ready and the browser's find-in-page opens the answer.
// Replaces qs-q (QS), cmx-qa (Community) and lg-toc-m (legal).
//   items      { q, a }; a may hold links and lists
//   openFirst  the first answer starts open
//   name       questions sharing a name open one at a time (the exclusive accordion); leave it out to let several stay open
//   numbered   01, 02 … before each question (QS)
//   reveal     the system entrance: the questions rise in as the list arrives (on by default)
export type FaqProps = { items: { q: string; a: ReactNode }[]; openFirst?: boolean; name?: string; numbered?: boolean; reveal?: boolean };

export function Faq({ items, openFirst, name, numbered, reveal = true }: FaqProps) {
  return (
    <div className="ui-faq">
      {items.map((it, i) => (
        <details key={it.q} className="ui-qa" name={name} open={openFirst && i === 0}>
          <summary className="ui-qa__q">{numbered && <span className="ui-qa__n t-label" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>}<span className="ui-qa__t t-h4">{it.q}</span><span className="ui-qa__x" aria-hidden="true" /></summary>
          <div className="ui-qa__a t-body">{it.a}</div>
        </details>
      ))}
      {reveal && <Reveal />}
    </div>
  );
}
