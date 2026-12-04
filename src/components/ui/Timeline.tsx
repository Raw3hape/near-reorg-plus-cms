import type { ReactNode } from "react";
import "./system.css";

// Milestones or phases in order along one rail, read sideways: each with when it happened (or its phase), a title and a line. Replaces hx-rail
// (History, 2017 → now) and the QS roadmap (Live now → On the horizon). Steps to follow are Steps, not this.
//   items   { when, datetime?, title?, body?, status? }  when: "2021" or "In progress"; datetime makes it a <time>
//   status  done (ink dot) | now (green dot, the current one) | next (open dot, muted): leave out for a plain history
//   label / labelledBy  names the region; it scrolls sideways under the finger and the arrow keys (it takes focus) when it does not fit
export type TimelineItem = { when: string; datetime?: string; title?: string; body?: ReactNode; status?: "done" | "now" | "next" };
export type TimelineProps = { items: TimelineItem[]; label?: string; labelledBy?: string; as?: "h3" | "h4" };

export function Timeline({ items, label, labelledBy, as: H = "h3" }: TimelineProps) {
  return (
    <div className="ui-tl" role="region" tabIndex={0} aria-label={labelledBy ? undefined : label} aria-labelledby={labelledBy}>
      <ol className="ui-tl__track">
        {items.map((it) => (
          <li key={it.when + (it.title ?? "")} className={`ui-tl__i${it.status ? ` is-${it.status}` : ""}`} aria-current={it.status === "now" ? "step" : undefined}>
            <p className="ui-tl__when t-label">{it.datetime ? <time dateTime={it.datetime}>{it.when}</time> : it.when}</p>
            <i className="ui-tl__dot" aria-hidden="true" />
            {it.title && <H className="ui-tl__t t-h4">{it.title}</H>}
            {it.body && <p className="ui-tl__b t-small">{it.body}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
