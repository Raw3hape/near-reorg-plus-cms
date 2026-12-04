"use client";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import "./system.css";

// Tabs: each choice shows its own panel in place (the home's Go deeper: Read / Watch / Story). The ARIA tabs pattern: role tablist / tab /
// tabpanel, one tab in the tab order, ← → Home End move between tabs and open them. A choice that only filters a list is Filter; one that goes
// to another page is SubNav.
//   items    { id, label, panel }: the panel is rendered for every tab (hidden when not current), so it is in the HTML and searchable
//   variant  title (--type-h3 with the green dot) | pill (chips)
//   label    names the tab list for screen readers
export type TabsProps = { items: { id: string; label: ReactNode; panel: ReactNode }[]; label: string; variant?: "title" | "pill"; defaultValue?: string };

export function Tabs({ items, label, variant = "title", defaultValue }: TabsProps) {
  const [current, setCurrent] = useState(defaultValue ?? items[0]?.id);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (i: number) => { const n = (i + items.length) % items.length; setCurrent(items[n].id); refs.current[n]?.focus(); };
  const onKey = (e: KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); go(to);
  };
  return (
    <div className="ui-tabset">
      <div className={`ui-tabs ui-tabs--${variant}`} role="tablist" aria-label={label}>
        {items.map((it, i) => {
          const on = it.id === current;
          return (
            <button key={it.id} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" id={`${base}-t-${it.id}`} aria-controls={`${base}-p-${it.id}`}
              aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => setCurrent(it.id)} onKeyDown={(e) => onKey(e, i)}
              className={variant === "pill" ? "ui-chip t-button" : "ui-tab t-h3"}>
              {variant === "title" && <span className="ui-tab__dot" aria-hidden="true" />}{it.label}
            </button>
          );
        })}
      </div>
      {items.map((it) => (
        <div key={it.id} role="tabpanel" id={`${base}-p-${it.id}`} aria-labelledby={`${base}-t-${it.id}`} hidden={it.id !== current} tabIndex={0} className="ui-tabpanel">
          {it.panel}
        </div>
      ))}
    </div>
  );
}
