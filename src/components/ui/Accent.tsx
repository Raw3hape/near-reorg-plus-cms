import type { ReactNode } from "react";
import "./system.css";

// A line of text with its accent word(s) set in Kepler (the one .accent rule in styles/type.css: 1.18em, weight 500, -0.02em).
// Replaces Acc (protocol/b/parts), the copies in history/x, economics/x and community/x, Words (foundation/e, analytics/x) and the hand-written
// <span class="accent"> on Blog, ProofDeeper and Analytics.
//   text    the whole line, as one string (so it reads and translates as one sentence)
//   accent  the word(s) to set in Kepler; each is matched once, in order. Missing words are ignored (the text still renders)
//   square  ends the line with the green square (the brand's full stop)
export type AccentProps = { text: string; accent?: string | string[]; square?: boolean };

export function Accent({ text, accent, square }: AccentProps) {
  const words = (Array.isArray(accent) ? accent : accent ? [accent] : []).filter(Boolean);
  const parts: ReactNode[] = [];
  let rest = text;
  for (const [i, w] of words.entries()) {
    const at = rest.indexOf(w);
    if (at < 0) continue;
    if (at) parts.push(rest.slice(0, at));
    parts.push(<span key={i} className="accent">{w}</span>);
    rest = rest.slice(at + w.length);
  }
  if (rest) parts.push(rest);
  return <>{parts}{square && <span className="ui-sq" aria-hidden="true" />}</>;
}
