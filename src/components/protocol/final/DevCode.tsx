"use client";
// The developers band's row (Dec 4, Lawrence's P7 «have these type on» and P8 «are these supposed to cycle through changing what we see?»): the code
// window | the three points as a quiet control. One point is active at a time (ARIA tabs: the points are tabs, the window is their panel); the window
// types the active point's snippet (./code.ts) on when it comes into view, at ~34 characters a second (indentation lands at once), holds, then the
// next point comes up. They advance by themselves only while the window is in view and nobody has chosen one; a click, a tap or the keyboard
// (arrows, Home, End) picks a point, retypes its code and stops the cycle for good. Hover or focus inside pauses it. The full code is always in the
// DOM as text (the untyped part is transparent: nothing moves while it types; screen readers read it whole). Reduced motion: every snippet complete,
// no cycle. No script: the first point, its code complete.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { prefersReduced } from "@/lib/motion/scroll";
import { CODE_LINES, hl, SNIPPETS } from "./code";

type Item = { k: string; name: string; body: string };
const CPS = 34, HOLD = 4.2;   // characters a second; seconds the finished code stays before the next point
/** reduced motion, read on the client; the server (and hydration) renders the still state: every snippet complete */
const noSub = () => () => {};
const useStill = () => useSyncExternalStore(noSub, prefersReduced, () => true);
/** rows a line takes when the window wraps (phones: pre-wrap, its continuation rows hung 2 characters past the line's own indentation), greedy at
 *  spaces, a long word broken anywhere */
const indent = (ln: string) => ln.length - ln.trimStart().length;
function wrapRows(line: string, first: number, cont: number) {
  let rows = 1, cap = first, used = 0;
  for (const w of line.split(/(?<= )/)) {
    const vis = w.replace(/ +$/, "").length;
    if (used + vis > cap && used > 0) { rows++; cap = cont; used = 0; }
    let rest = vis;
    while (rest > cap) { rest -= cap; rows++; cap = cont; }
    used += rest + (w.length - vis);
  }
  return rows;
}

export function DevCode({ items, cta }: { items: readonly Item[]; cta: ReactNode }) {
  const [on, setOn] = useState(0);
  const [n, setN] = useState(0);                          // characters typed (shown whole while still)
  const [auto, setAuto] = useState(true);                 // the cycle runs until someone picks a point
  const [hold, setHold] = useState(false);                // paused by hover or focus inside
  const [seen, setSeen] = useState(false);                // the window is in view
  const still = useStill();                               // reduced motion, the server, no script: complete, no cycle
  const [rows, setRows] = useState(CODE_LINES);           // the window's height in rows: the longest snippet, wrapped where it wraps
  const pre = useRef<HTMLPreElement>(null);
  const win = useRef<HTMLElement>(null), tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const snip = SNIPPETS.find((s) => s.k === items[on]?.k) ?? SNIPPETS[on] ?? SNIPPETS[0];
  const len = snip.code.length;

  useEffect(() => {
    const el = win.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the window holds the longest snippet as it is set here: one row a line where lines never wrap (desktop), its wrapped rows on a phone
  useEffect(() => {
    const el = pre.current; if (!el) return;
    const measure = () => {
      const t = el.querySelector<HTMLElement>(".pf-code__t"); if (!t) return;
      const cs = getComputedStyle(t);
      if (cs.whiteSpace === "pre") { setRows(CODE_LINES); return; }
      const probe = document.createElement("span");
      probe.textContent = "0".repeat(20); probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;text-indent:0";
      t.appendChild(probe); const ch = probe.getBoundingClientRect().width / 20; probe.remove();
      if (!ch) return;
      const full = Math.max(4, Math.floor((t.clientWidth - parseFloat(cs.paddingRight)) / ch));   // a row's characters, from the line's left edge
      setRows(Math.max(...SNIPPETS.map((sn) => sn.code.split("\n").reduce((a, ln) => a + wrapRows(ln, full, Math.max(1, full - indent(ln) - 2)), 0))));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // typing: a frame loop while in view, the tab visible and the code not complete
  useEffect(() => {
    if (still || !seen || n >= len) return;
    let raf = 0, last = 0, acc = 0, cur = n;
    const code = snip.code;
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (document.hidden) { last = now; return; }
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      acc += dt * CPS;
      let moved = false;
      while (acc >= 1 && cur < code.length) {
        // a new line's indentation lands at once; the end of a line costs a short pause
        const ch = code[cur];
        acc -= ch === "\n" ? 4 : 1;
        cur++;
        if (ch === "\n") while (code[cur] === " ") cur++;
        moved = true;
      }
      if (moved) setN(cur);
      if (cur >= code.length) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // n is read once as the starting point: the loop owns it while it runs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, seen, on, len]);

  // the cycle: the next point once the code has stood complete for HOLD seconds
  useEffect(() => {
    if (still || !auto || hold || !seen || n < len) return;
    const t = window.setTimeout(() => { setOn((i) => (i + 1) % items.length); setN(0); }, HOLD * 1000);
    return () => clearTimeout(t);
  }, [still, auto, hold, seen, n, len, items.length]);

  const pick = useCallback((i: number, focus = false) => {
    setAuto(false);
    if (focus) tabs.current[i]?.focus();
    if (i === on) return;
    setOn(i);
    setN(0);
  }, [on]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const last = items.length - 1;
    const to = { ArrowDown: on + 1, ArrowRight: on + 1, ArrowUp: on - 1, ArrowLeft: on - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to < 0 ? last : to > last ? 0 : to, true);
  };

  // the code, split at the typing point (the rest stays in place, transparent)
  const shown = still ? len : Math.min(n, len), lines = snip.code.split("\n");
  const starts = lines.map((_, i) => lines.slice(0, i).reduce((a, l) => a + l.length + 1, 0));
  const caretLine = starts.reduce((c, st, i) => (st <= shown ? i : c), 0);
  const done = shown >= len;

  return (
    <>
      <div className="l-cell pf-code__cell">
        <figure ref={win} className="pf-code" data-rv="" id="pf-code-panel" role="tabpanel" aria-labelledby={`pf-code-tab-${on}`}>
          <figcaption className="pf-code__bar"><i /><i /><i /><span className="pf-code__file" aria-hidden="true">{snip.file}</span><span className="sr-only">{snip.desc}</span></figcaption>
          <pre ref={pre} className="pf-code__pre" style={{ ["--lines" as string]: rows }}><code>{lines.map((ln, i) => {
            const start = starts[i];
            const vis = Math.max(0, Math.min(ln.length, shown - start)), reached = start <= shown;
            let at = 0;
            const parts = hl(ln).flatMap((p, j) => {
              const a = at; at += p.t.length;
              const cls = p.c ? `pf-t-${p.c}` : undefined;
              if (a + p.t.length <= vis) return [<span key={j} className={cls}>{p.t}</span>];
              if (a >= vis) return [<span key={j} className={`pf-code__rest${cls ? ` ${cls}` : ""}`}>{p.t}</span>];
              return [<span key={`${j}a`} className={cls}>{p.t.slice(0, vis - a)}</span>, <span key={`${j}b`} className={`pf-code__rest${cls ? ` ${cls}` : ""}`}>{p.t.slice(vis - a)}</span>];
            });
            const caret = i === caretLine && !still;
            // the caret sits at the typing point: before the transparent rest of its line, zero width so nothing shifts
            const cut = parts.findIndex((p) => String(p.props.className ?? "").includes("pf-code__rest"));
            if (caret) parts.splice(cut < 0 ? parts.length : cut, 0, <i key="caret" className={`pf-code__caret${done ? " is-done" : ""}`} aria-hidden="true" />);
            return (
              <span key={`${snip.k}-${i}`} className={`pf-code__ln${reached ? "" : " is-ahead"}`} style={{ ["--ind" as string]: indent(ln) }}>
                <span className="pf-code__no" aria-hidden="true">{i + 1}</span>
                <span className="pf-code__t">{parts}{"\n"}</span>
              </span>
            );
          })}</code></pre>
        </figure>
      </div>
      <div className="l-cell pf-dev__side">
        {/* the three points: one active at a time, a hairline filling as its code types */}
        <div className="pf-feats pf-feats--tabs" role="tablist" aria-label="Code examples" aria-orientation="vertical" onKeyDown={onKey}
          onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
          {items.map((it, i) => (
            <button key={it.k} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`pf-code-tab-${i}`} aria-selected={i === on} aria-controls="pf-code-panel"
              tabIndex={i === on ? 0 : -1} className={`pf-feats__i${i === on ? " is-on" : ""}`} data-rv="" onClick={() => pick(i)}
              style={i === on ? { ["--fill" as string]: still ? 1 : (shown / len).toFixed(3) } : undefined}>
              <span className="pf-feats__t">{it.name}</span> <span className="pf-feats__b">{it.body}</span>
            </button>
          ))}
        </div>
        <p data-rv="">{cta}</p>
      </div>
    </>
  );
}
