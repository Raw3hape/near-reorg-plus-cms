// The type proposal behind /design-system/proposed: the research it rests on, the map from every style measured before the change
// (data/baseline/type-audit.json) to the role that replaces it, and the plan. The scale itself lives in src/design-system/type.ts, the one source.

import { ACCENT, MAX_GROWTH, STEPS } from "@/design-system/type";
export { ACCENT, BASE, extend, fluid, MAX_GROWTH, RATIO, role, ROLES, step, STEPS, VW } from "@/design-system/type";
export type { Role, Step } from "@/design-system/type";
export const ACCENT_RULE = ACCENT;
const growth = Math.max(...STEPS.map((s) => s.top / s.min));

/** what the research says and what the proposal does with it */
export const RESEARCH: { title: string; says: string; we: string; src: { t: string; u: string }[] }[] = [
  { title: "Tokens in two layers", says: "Raw values at the bottom (the scale), role tokens on top (display, headline, title, body, label). Components only read the roles, so a role can move to another step without touching them.",
    we: "--step--2 … --step-6 hold the clamp() values; --type-h2 and the other roles read them. Components never read a step or a px value.",
    src: [{ t: "Persona", u: "https://design.withpersona.com/foundations/typography" }, { t: "Primer", u: "https://app.unpkg.com/@primer/primitives@11.10.0/files/DESIGN_TOKENS_GUIDE.md" }, { t: "UX Collective", u: "https://uxdesign.cc/mastering-typography-in-design-systems-with-semantic-tokens-and-responsive-scaling-6ccd598d9f21" }] },
  { title: "A scale small enough to remember", says: "Utopia asks for a system that fits in short-term memory. Material 3 has 15 styles and says most products need fewer.",
    we: "Nine sizes instead of 74, read by thirteen roles.",
    src: [{ t: "Smashing: Meet Utopia", u: "https://smashingmagazine.com/2021/04/designing-developing-fluid-type-space-scales/" }, { t: "Material 3 in Compose", u: "https://developer.android.com/develop/ui/compose/designsystems/material3" }] },
  { title: "Generated, fluid, with less contrast on phones", says: "Set a base and a ratio at a small and a large width; every step is a clamp() between them. A ratio that works on a big screen has too much contrast on a small one.",
    we: "16 px × 1.2 at 390, 18 px × 1.333 at 1440, and on at the same rate to 1920, where it stops. Tablet and every width between follow on their own, with no breakpoint.",
    src: [{ t: "Utopia: clamp", u: "https://utopia.fyi/blog/clamp/" }, { t: "Cloud Four", u: "https://cloudfour.com/thinks/responsive-guide-to-type-sizing/" }, { t: "Spec.fm", u: "https://spec.fm/specifics/type-scale" }] },
  { title: "Each size carries its leading and tracking", says: "Large headings take tight leading (about 1.0–1.2) and negative tracking; body takes 1.4–1.6 and none. Unitless values scale with the user's settings.",
    we: "Each role sets size, face, weight, line height and tracking together, so a heading can't get one without the others.",
    src: [{ t: "EightShapes", u: "https://medium.com/eightshapes-llc/typography-in-design-systems-6ed771432f1e" }, { t: "Figma", u: "https://www.figma.com/best-practices/typography-systems-in-figma/" }] },
  { title: "Fluid type has to survive zoom", says: "Text sized mostly by the viewport can stop browser zoom from reaching 200% (WCAG 1.4.4, failure F94). A clamp() with a rem part and a small slope can pass, if tested.",
    we: `Every step is rem plus vw. No step grows more than ${MAX_GROWTH}× from 390 to 1920 (the largest: ${growth.toFixed(1)}×; display stops there before 1920). Each page is checked at 200% zoom when it moves.`,
    src: [{ t: "W3C 1.4.4", u: "https://www.w3.org/WAI/WCAG21/Understanding/resize-text" }, { t: "W3C F94", u: "https://w3.org/WAI/WCAG21/Techniques/failures/F94.html" }, { t: "Smashing", u: "https://smashingmagazine.com/2023/11/addressing-accessibility-concerns-fluid-type" }, { t: "Adrian Roselli", u: "https://adrianroselli.com/2019/12/responsive-type-and-zoom.html" }] },
  { title: "A second face is matched by its x-height", says: "Faces with different x-heights look bigger or smaller at the same size; size-adjust or font-size-adjust evens them out. A serif italic stands out well inside sans copy.",
    we: "Kepler keeps one rule, relative to its heading (1.18em, to be checked against Montreal's x-height), so it follows the scale with no sizes of its own.",
    src: [{ t: "Chrome: mixed fonts", u: "https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/visually-stable-mixed-fonts" }, { t: "MDN font-size-adjust", u: "https://developer.mozilla.org/docs/Web/CSS/font-size-adjust" }] },
];

/** the measured roles (type-audit.json) and the proposed roles each may move to; the nearest by size at 1440 and 390 wins */
export const CANDIDATES: Record<string, string[]> = {
  h1: ["--type-display", "--type-h1", "--type-h2"],
  h2: ["--type-display", "--type-h1", "--type-h2", "--type-h3-lg", "--type-h3"],
  display: ["--type-display", "--type-h1", "--type-h2", "--type-h3-lg", "--type-h3"],
  h3: ["--type-h3-lg", "--type-h3", "--type-h4"],
  h4: ["--type-h4", "--type-h3"],
  lede: ["--type-lede", "--type-h3"],
  body: ["--type-body", "--type-lede"],
  small: ["--type-small", "--type-body"],
  button: ["--type-button"],
  label: ["--type-label"],
  caption: ["--type-caption", "--type-small"],
};

export const PHASES: { t: string; d: string }[] = [
  { t: "One source", d: "src/design-system/type.ts holds the scale, the roles and the accent; `npm run tokens` writes styles/type.css and a test fails if the two differ." },
  { t: "The before, frozen", d: "The audit taken before the change lives in data/baseline; scripts/type-snapshots.mjs takes every menu page at 390, 768, 1440 and 1920 for checking changes." },
  { t: "Shared pieces", d: "Header, footer, Close, Go deeper, the blog shell, buttons: their local tokens (--t-h2, --t-small …) now point at the roles." },
  { t: "Every page in the menu", d: "~420 font sizes moved onto roles (a codemod by measured size and context, then by hand); @media size switches removed; 18 page-level .accent rules gone." },
  { t: "Locked", d: "The old --text-* and --accent-scale are aliases in type.css; tests/site/type-guard.test.ts fails on any hand-written font size in the menu's CSS." },
];

/** the calls made for the scale, and why */
export const DECISIONS = [
  "Ratio 1.2 on phones → 1.333 on desktop: the closest to the site as it was, with a clear step between every heading level.",
  "The hero H1 takes the scale's 75.8 px at 1440 (it was 79.7): one ratio from H2 to H1, and 92 px at 1920 as before.",
  "Big figures are --type-h2 in rows of stats, --type-h1 in a hero; the proof-row figures --type-h3-lg. Numbers read as data, not decoration.",
  "Kepler is only an accent word. The post's dek is --type-lede and its pull quote --type-h3-lg, in Montreal.",
  "The accent is 1.18em because Montreal Book's x-height measures 1.18× Kepler's: the lowercase lines up.",
  "One role per element: no font-size changes in @media; the fluid steps already shrink.",
  "Tabs on the blog are --type-h3 (they name sections); pills and buttons are --type-button; labels never go under 13 px.",
  "The home's H1 is --type-h1 like every hero (it was a size of its own); on phones its cycling Kepler word takes its own line.",
];
