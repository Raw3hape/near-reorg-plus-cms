// The type tokens as they stood before the scale (styles/tokens.css on Dec 3, 2026), kept for the Before view and its frozen audit.
// The live scale is src/design-system/type.ts.
// Every size is a CSS clamp(min, a rem + b vw, max); `at()` resolves one at a viewport width so the page can compare it with what was measured.

import { FAM_NAME, FONT, type Fam } from "@/design-system/type";
export type { Fam };

/** px of a clamp() at a viewport width (1rem = 16px) */
export function at(clamp: string, width: number): number {
  const m = clamp.match(/clamp\(\s*([\d.]+)(rem|px)\s*,\s*([\d.]+)(rem|px)\s*\+\s*([\d.]+)vw\s*,\s*([\d.]+)(rem|px)\s*\)/);
  if (!m) {
    const f = clamp.match(/^([\d.]+)(rem|px)$/);
    return f ? +f[1] * (f[2] === "rem" ? 16 : 1) : NaN;
  }
  const px = (v: string, u: string) => +v * (u === "rem" ? 16 : 1);
  const lo = px(m[1], m[2]), base = px(m[3], m[4]), vw = +m[5], hi = px(m[6], m[7]);
  return Math.round(Math.min(hi, Math.max(lo, base + (vw * width) / 100)) * 10) / 10;
}

/** the global tokens styles/tokens.css had on Dec 3, 2026 (now aliases of the roles in styles/type.css) */
export const TOKENS: { name: string; value: string; use: string }[] = [
  { name: "--text-display", value: "clamp(3rem, 1.514rem + 6.095vw, 7rem)", use: "Display (no page uses it directly)" },
  { name: "--text-page-h1", value: "clamp(2.75rem, 1.2rem + 4.2vw, 5.75rem)", use: "Every page hero's h1" },
  { name: "--text-h1", value: "clamp(2.75rem, 1.914rem + 3.429vw, 5rem)", use: "h1 (older)" },
  { name: "--text-h2", value: "clamp(2.25rem, 0.9625rem + 5.291vw, 3.5rem)", use: "Section h2" },
  { name: "--text-h3", value: "clamp(1.5rem, 1.314rem + 0.762vw, 2rem)", use: "h3" },
  { name: "--text-h4", value: "clamp(1.125rem, 0.996rem + 0.529vw, 1.25rem)", use: "h4" },
  { name: "--text-title-editorial", value: "clamp(1.5rem, 1.221rem + 1.143vw, 2.25rem)", use: "Editorial title" },
  { name: "--text-lede", value: "clamp(1.125rem, 0.911rem + 0.446vw, 1.3125rem)", use: "Lede" },
  { name: "--text-body", value: "clamp(1rem, 0.929rem + 0.149vw, 1.0625rem)", use: "Body" },
  { name: "--text-small", value: "clamp(0.875rem, 0.83rem + 0.19vw, 0.9375rem)", use: "Small" },
  { name: "--text-mono", value: "clamp(0.8125rem, 0.76rem + 0.19vw, 0.9375rem)", use: "Mono" },
  { name: "--text-button", value: "0.9375rem", use: "Button" },
  { name: "--text-label", value: "0.8125rem", use: "Label (uppercase)" },
  { name: "--text-caption", value: "0.8125rem", use: "Caption" },
];

/** the token measured sizes (1440 / 768 / 390 px) match, if any (within half a pixel at each width) */
export function matchToken(d: number | null, t: number | null, m: number | null): string | null {
  for (const tok of TOKENS) {
    const okD = d == null || Math.abs(at(tok.value, 1440) - d) < 0.6;
    const okT = t == null || Math.abs(at(tok.value, 768) - t) < 0.6;
    const okM = m == null || Math.abs(at(tok.value, 390) - m) < 0.6;
    if (okD && okT && okM) return tok.name;
  }
  return null;
}

/** the faces, from the one source */
export const FAM_CSS = FONT;
export { FAM_NAME };
