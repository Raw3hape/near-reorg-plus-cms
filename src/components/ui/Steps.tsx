import type { ReactNode } from "react";
import { Eyebrow } from "./Eyebrow";
import { StepsSync } from "./StepsSync";
import "./system.css";

// Numbered steps beside a drawing that stays in view and follows the step being read. Replaces ex-loop (Economics), Band's pb-steps
// (protocol/b/parts, re-inlined by CA and QS) and ca-unl. A sideways run of dated milestones is a Timeline, not this.
//   steps  { kicker?, title, sub?, body?, link? }: the kicker is the step's label (numbered 01, 02 … automatically)
//   art    one drawing, or one per step:
//            one     pinned; the root carries data-active="1" … so the drawing can change with the step (ex-loop, ca-unl)
//            a list  the pinned frame swaps to the active step's drawing; on phones each step shows its own above its text (pb-steps)
//   side   which side the drawing sits on (left by default)
// The active step also gets aria-current="step". Without JavaScript the first step stays active and everything still reads in order.
export type StepItem = { kicker?: string; title: string; sub?: string; body?: ReactNode; link?: ReactNode };
export type StepsProps = { steps: StepItem[]; art?: ReactNode | ReactNode[]; side?: "left" | "right"; as?: "h3" | "h4"; id?: string };

export function Steps({ steps, art, side = "left", as: H = "h3", id }: StepsProps) {
  const each = Array.isArray(art) ? art : null;
  const cls = ["ui-steps", side === "right" && "ui-steps--right", !art && "ui-steps--bare", each && "ui-steps--each"].filter(Boolean).join(" ");
  return (
    <div className={cls} id={id} data-active="1">
      {art && (
        <div className="ui-steps__art" aria-hidden={each ? true : undefined}>
          <div className="ui-steps__pin">
            {each ? each.map((a, i) => <div key={i} className={`ui-steps__frame${i === 0 ? " is-on" : ""}`}>{a}</div>) : art}
          </div>
        </div>
      )}
      <ol className="ui-steps__list">
        {steps.map((s, i) => (
          <li key={s.title} className="ui-step" aria-current={i === 0 ? "step" : undefined}>
            {each?.[i] && <div className="ui-step__art">{each[i]}</div>}
            <Eyebrow as="p" index={String(i + 1).padStart(2, "0")} tone="green">{s.kicker}</Eyebrow>
            <H className="ui-step__t t-h3-lg">{s.title}</H>
            {s.sub && <p className="ui-step__sub t-h4">{s.sub}</p>}
            {s.body && <p className="ui-step__b t-body">{s.body}</p>}
            {s.link && <div className="ui-step__a">{s.link}</div>}
          </li>
        ))}
      </ol>
      {art && <StepsSync />}
    </div>
  );
}
