import { Accent } from "./Accent";
import "./system.css";

// One sentence that stands between sections. Replaces ex-statement, ex-tie__t, ex-lead__t, fe-small__h, qs-ahead__h, fb-tr__pull, ca-real and
// the home's Voices line, which used seven sizes between 22 and 82 px.
//   size  lg (--type-h3-lg, the default) | xl (--type-h2: the rare one that closes a page's argument)
//   as    p (default) or blockquote (with cite: who said it)
export type StatementProps = { text: string; accent?: string | string[]; size?: "lg" | "xl"; as?: "p" | "blockquote"; cite?: string };

export function Statement({ text, accent, size = "lg", as = "p", cite }: StatementProps) {
  const line = <Accent text={text} accent={accent} />;
  const cls = `ui-statement ${size === "xl" ? "t-h2" : "t-h3-lg"}`;
  if (as === "blockquote") {
    return (
      <figure className="ui-statement__fig">
        <blockquote className={cls}><p>{line}</p></blockquote>
        {cite && <figcaption className="ui-statement__cite t-small">{cite}</figcaption>}
      </figure>
    );
  }
  return <p className={cls}>{line}</p>;
}
