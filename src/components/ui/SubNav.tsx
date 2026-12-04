import type { ReactNode } from "react";
import "./system.css";

// Links between sibling pages, drawn like tabs: the page you are on is marked (aria-current="page") and every other choice is a plain link.
// Replaces lg-docs (Terms / Privacy / Cookies). Renders on the server; no script. Same look as Filter and Tabs, but these go somewhere.
//   items    { label, href }
//   current  the href of the page you are on
//   variant  title (--type-h3 with the green dot) | pill (chips)
//   label    names the <nav> ("Legal")
export type SubNavProps = { items: { label: ReactNode; href: string }[]; current: string; label: string; variant?: "title" | "pill" };

export function SubNav({ items, current, label, variant = "pill" }: SubNavProps) {
  return (
    <nav aria-label={label}>
      <ul className={`ui-tabs ui-tabs--${variant} ui-subnav`}>
        {items.map((it) => (
          <li key={it.href}>
            <a href={it.href} aria-current={it.href === current ? "page" : undefined} className={variant === "pill" ? "ui-chip t-button" : "ui-tab t-h3"}>
              {variant === "title" && <span className="ui-tab__dot" aria-hidden="true" />}{it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
