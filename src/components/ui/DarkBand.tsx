import type { ReactNode } from "react";
import "./system.css";

// A dark section: ink ground, paper text, and the two flags the rest of the site reads (the header turns light over it, buttons and links take their
// dark tone). Replaces data-nav-tone="dark" + data-ui-tone="dark" set by hand on ex-dark, bx-dark, cmx-legion, sx-sp, pb-band and ca-rails--dark.
export function DarkBand({ children, id, labelledBy, className }: { children: ReactNode; id?: string; labelledBy?: string; className?: string }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={["ui-dark-band", className].filter(Boolean).join(" ")} data-nav-tone="dark" data-ui-tone="dark">
      {children}
    </section>
  );
}
