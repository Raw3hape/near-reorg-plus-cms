// The site's type: the one source of truth. src/styles/type.css is generated from this file (`npm run tokens`; a test fails if they differ) and
// /design-system documents it from the same import. Change a size, a ratio or a role here, never in CSS.
//
// One fluid scale (Utopia's method): each step is BASE × RATIO^n at 390 px and at 1440 px, joined by a straight line that keeps its slope up to
// 1920 px and stops there, and never grows past MAX_GROWTH × its phone size (200% browser zoom has to stay reachable, WCAG 1.4.4).
// Roles (display, h1 … caption) read the steps and carry their own face, weight, line height and tracking. Components read roles, never steps.
// Self-contained on purpose (no imports): Node runs it directly to write the CSS.

export type Fam = "book" | "regular" | "kepler" | "mono";

/** 390: the phone, where the scale starts · 1440: the second anchor · 1920: where it stops growing */
export const VW = { min: 390, anchor: 1440, max: 1920 } as const;
export const BASE = { min: 16, max: 18 } as const;
export const RATIO = { min: 1.2, max: 1.333 } as const;
export const MAX_GROWTH = 2.5;

const r = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/** the size a line through (390, minPx) and (1440, atPx) reaches at 1920, held to MAX_GROWTH */
export const extend = (minPx: number, atPx: number) => r(Math.min(atPx + ((atPx - minPx) / (VW.anchor - VW.min)) * (VW.max - VW.anchor), minPx * MAX_GROWTH), 1);

/** a clamp() through minPx at 390 and atPx at 1440, in rem plus a viewport unit (vw on the page, cqi inside a preview frame); it keeps growing to
 *  1920 unless `stop` (styles measured only up to 1440) */
export function fluid(minPx: number, atPx: number, unit: "vw" | "cqi" = "vw", stop = false): string {
  if (minPx === atPx) return `${r(minPx / 16, 4)}rem`;
  const slope = (atPx - minPx) / (VW.anchor - VW.min);
  const base = minPx - slope * VW.min;
  const top = stop ? atPx : extend(minPx, atPx);
  return `clamp(${r(minPx / 16, 4)}rem, ${r(base / 16, 4)}rem + ${r(slope * 100, 4)}${unit}, ${r(top / 16, 4)}rem)`;
}

/** min: at 390 · max: at 1440 · top: at 1920 (where it stops) */
export type Step = { n: number; min: number; max: number; top: number; note?: string };
const DRAWN: Omit<Step, "top">[] = [6, 5, 4, 3, 2, 1, 0].map((n) => ({ n, min: r(BASE.min * RATIO.min ** n, 1), max: r(BASE.max * RATIO.max ** n, 1) }));
const BY_HAND: Omit<Step, "top">[] = [
  { n: -1, min: 14, max: 15, note: "set by hand: the ratio gives 13.3 → 13.5" },
  { n: -2, min: 13, max: 13, note: "set by hand: the floor, nothing smaller" },
];
export const STEPS: Step[] = [...DRAWN, ...BY_HAND].map((s) => ({ ...s, top: s.min === s.max ? s.max : extend(s.min, s.max) }));
export const step = (n: number) => STEPS.find((s) => s.n === n)!;

export type Role = { name: string; label: string; step: number; fam: Fam; w: number; lh: number; tr: number; upper?: boolean; job: string; sample: string };
/** the roles the components read: one size, face, weight, line height and tracking each */
export const ROLES: Role[] = [
  { name: "--type-display", label: "Display", step: 6, fam: "book", w: 500, lh: 0.96, tr: -0.035, job: "The Close's line, the biggest statements", sample: "Built for you" },
  { name: "--type-h1", label: "H1", step: 5, fam: "book", w: 500, lh: 0.98, tr: -0.035, job: "Every page hero", sample: "An economy that grows stronger" },
  { name: "--type-h2", label: "H2", step: 4, fam: "book", w: 500, lh: 1.04, tr: -0.025, job: "Section headings, big figures", sample: "Real usage, real revenue" },
  { name: "--type-h3-lg", label: "H3 large", step: 3, fam: "book", w: 500, lh: 1.08, tr: -0.02, job: "Step titles, mid statements", sample: "Settled in one block" },
  { name: "--type-h3", label: "H3", step: 2, fam: "book", w: 500, lh: 1.12, tr: -0.015, job: "Sub-sections, big card titles", sample: "The settlement asset" },
  { name: "--type-h4", label: "H4", step: 1, fam: "regular", w: 500, lh: 1.25, tr: -0.008, job: "Card and feature titles", sample: "Chain signatures" },
  { name: "--type-lede", label: "Lede", step: 1, fam: "regular", w: 400, lh: 1.45, tr: -0.006, job: "The paragraph under a heading", sample: "One account, every chain, no bridges." },
  { name: "--type-body", label: "Body", step: 0, fam: "regular", w: 400, lh: 1.55, tr: 0, job: "Running text", sample: "Validators stake NEAR to produce blocks and earn rewards." },
  { name: "--type-small", label: "Small", step: -1, fam: "regular", w: 400, lh: 1.5, tr: 0, job: "Card copy, notes, the footer", sample: "Fees burn 70% of every transaction." },
  { name: "--type-button", label: "Button", step: -1, fam: "regular", w: 500, lh: 1.2, tr: 0, job: "Buttons, tabs, pills, links in a row", sample: "Get started" },
  { name: "--type-label", label: "Label", step: -2, fam: "regular", w: 500, lh: 1.3, tr: 0.06, upper: true, job: "Eyebrows, kickers (uppercase)", sample: "Protocol" },
  { name: "--type-caption", label: "Caption", step: -2, fam: "regular", w: 400, lh: 1.4, tr: 0, job: "Captions, dates, figure sources", sample: "Source: NEAR Blocks, Dec 2026" },
  { name: "--type-mono", label: "Mono", step: -2, fam: "mono", w: 400, lh: 1.5, tr: 0, job: "Code, step numbers, numbers in tables", sample: "verify(report)" },
];
export const role = (name: string) => ROLES.find((x) => x.name === name)!;

/** the Kepler accent: one rule, relative to whatever it sits in. 1.18 is measured, not chosen: Montreal Book's x-height is 1.18× Kepler's
 *  (51 vs 43.2 units at 100 px, Dec 3, 2026), so at 1.18em the accent's lowercase sits exactly as tall as the heading's */
export const ACCENT = { factor: 1.18, tr: -0.02, lh: 0, w: 500 };

/** the font stacks the roles name (the faces are loaded in styles/fonts.ts) */
export const FONT: Record<Fam, string> = {
  book: "var(--font-montreal-book), var(--font-montreal), ui-sans-serif, system-ui, sans-serif",
  regular: "var(--font-montreal), ui-sans-serif, system-ui, sans-serif",
  kepler: "var(--font-kepler-cn), Georgia, serif",
  mono: "var(--font-montreal-mono), ui-monospace, monospace",
};
export const FAM_NAME: Record<Fam, string> = { book: "Montreal Book", regular: "Montreal Regular", kepler: "Kepler Cond. Italic", mono: "Montreal Mono" };

/** today's global tokens (styles/tokens.css) and the role each now points at, so old names keep working until they are gone */
export const ALIASES: Record<string, string> = {
  "--text-display": "--type-display", "--text-page-h1": "--type-h1", "--text-h1": "--type-h1", "--text-h2": "--type-h2", "--text-h3": "--type-h3",
  "--text-h4": "--type-h4", "--text-title-editorial": "--type-h3", "--text-lede": "--type-lede", "--text-body": "--type-body", "--text-small": "--type-small",
  "--text-mono": "--type-mono", "--text-button": "--type-button", "--text-label": "--type-label", "--text-caption": "--type-caption",
};

/** styles/type.css, written from the above */
export function typeCss(): string {
  const roleVars = ROLES.map((x) => {
    const k = x.name;
    return [`  ${k}: var(--step-${x.step});`, `  ${k}-lh: ${x.lh};`, `  ${k}-tr: ${x.tr}em;`, `  ${k}-w: ${x.w};`, `  ${k}-font: ${FONT[x.fam]};`].join("\n");
  }).join("\n");
  const classes = ROLES.map((x) => {
    const k = x.name, c = k.replace("--type-", ".t-");
    return `${c} { font-family: var(${k}-font); font-size: var(${k}); font-weight: var(${k}-w); line-height: var(${k}-lh); letter-spacing: var(${k}-tr);${x.upper ? " text-transform: uppercase;" : ""} }`;
  }).join("\n");
  return `/* GENERATED from src/design-system/type.ts by \`npm run tokens\`: do not edit by hand (a test checks the two match).
   The type scale: steps (fluid, ${VW.min} → ${VW.anchor} → ${VW.max} px), the roles that read them, one class per role and the Kepler accent. */

:root {
  /* steps: px at ${VW.min} / ${VW.anchor} / ${VW.max} */
${STEPS.map((s) => `  --step-${s.n}: ${fluid(s.min, s.max)}; /* ${s.min} / ${s.max} / ${s.top} */`).join("\n")}

  /* roles: size, line height, tracking, weight, face */
${roleVars}

  /* the Kepler accent, relative to the text it sits in */
  --type-accent: ${ACCENT.factor}em;
  --type-accent-tr: ${ACCENT.tr}em;
  --type-accent-font: ${FONT.kepler};

  /* the tokens before the scale, pointing at their roles */
${Object.entries(ALIASES).map(([a, b]) => `  ${a}: var(${b});`).join("\n")}
  --accent-scale: var(--type-accent);
  --tracking-accent: var(--type-accent-tr);
}

${classes}

/* the accent word: one rule for the whole site (line height 0 keeps it from opening the line; word wrappers that animate set their own) */
.accent { font-family: var(--type-accent-font); font-style: italic; font-weight: ${ACCENT.w}; font-size: var(--type-accent); letter-spacing: var(--type-accent-tr); line-height: ${ACCENT.lh}; }
`;
}
