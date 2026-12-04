// /design-system/compare: the components whose type is broken today, each copy as it was measured on its page (data/type-audit.json,
// data/kepler-audit.json) next to the same text in the one proposed role (proposed/proposal.ts). Picks are by the class the audit recorded.

export type Pick = { role: string; cls: string; page?: string; d?: number; text?: string; to: string; note?: string };
export type Comp = { id: string; name: string; problem: string; fix: string; picks: Pick[] };

export const COMPONENTS: Comp[] = [
  { id: "hero", name: "Page hero H1", problem: "Seven pages, one job, and the H1 changes weight (400 or 500), line height (0.96–1.6), tracking and, on legal and the home, size.",
    fix: "<PageHero> sets --type-h1 on every page.", picks: [
      { role: "h1", cls: "pf-h1", page: "/protocol", to: "--type-h1" },
      { role: "h1", cls: "cmx-h1", to: "--type-h1" },
      { role: "h1", cls: "hx-h1", to: "--type-h1" },
      { role: "h1", cls: "lg-h1", page: "/terms", to: "--type-h1" },
      { role: "h1", cls: "bj-h1", to: "--type-h1", note: "Line height 1.6 and no tracking: set like body text" },
      { role: "h1", cls: "ph__l", to: "--type-h1", note: "The home (components/v1): the only H1 that shrinks to 32 on phones" },
    ] },
  { id: "section", name: "Section heading H2", problem: "The same section heading at 56, 71 and 49.5 px on desktop, and three weights of tracking.",
    fix: "<SectionHead> sets --type-h2; the legal page's headings are a level down (--type-h3).", picks: [
      { role: "h2", cls: "l-h2", page: "/protocol", to: "--type-h2" },
      { role: "h2", cls: "cmx-h2", to: "--type-h2" },
      { role: "h2", cls: "pf-sub", page: "/protocol", to: "--type-h2" },
      { role: "h2", cls: "rail__s", to: "--type-h2" },
      { role: "h2", cls: "pb-h2__t", to: "--type-h2" },
      { role: "h2", cls: "lg-h2", page: "/terms", to: "--type-h3" },
    ] },
  { id: "stat", name: "Big figures", problem: "Every page draws its numbers its own way: from 38.6 to 86 px on desktop, with two Count components.",
    fix: "<Stat> sets the value in --type-h2 (the hero's figures in --type-h1), the caption in --type-caption.", picks: [
      { role: "display", cls: "pf-num", page: "/protocol", to: "--type-h2" },
      { role: "display", cls: "l-fig__n", d: 38.6, to: "--type-h2" },
      { role: "display", cls: "l-fig__n", d: 40, page: "/solutions", to: "--type-h2" },
      { role: "display", cls: "cnt__live", d: 49.8, to: "--type-h2" },
      { role: "display", cls: "ex-fact__v", to: "--type-h2" },
      { role: "display", cls: "", page: "/community", text: "2,000+", to: "--type-h2" },
      { role: "display", cls: "hx-st__y", to: "--type-h1", note: "History's years" },
    ] },
  { id: "statement", name: "Statement", problem: "The one-line statements between sections: seven sizes between 27.5 and 82.6 px.",
    fix: "<Statement size=\"lg\"> sets --type-h3-lg; the rare big one (size=\"display\") --type-h2.", picks: [
      { role: "display", cls: "ex-statement", to: "--type-h3-lg" },
      { role: "display", cls: "fb-tr__pull", to: "--type-h3-lg" },
      { role: "display", cls: "ca-real", to: "--type-h3-lg" },
      { role: "display", cls: "ex-lead__t", to: "--type-h3-lg" },
      { role: "h2", cls: "fe-small__l", to: "--type-h2" },
      { role: "h2", cls: "l-display", to: "--type-h2" },
    ] },
  { id: "step", name: "Step title", problem: "The titles of the sticky steps: 49.3 px on Protocol, 40.6 on Chain Abstraction, 38.9 on Quantum Security, 32 on Economics.",
    fix: "<StickySteps> sets --type-h3-lg.", picks: [
      { role: "h3", cls: "pb-step__h", page: "/protocol", to: "--type-h3-lg" },
      { role: "h3", cls: "pb-step__h", page: "/chain-abstraction", to: "--type-h3-lg" },
      { role: "h3", cls: "pb-step__h", page: "/quantum-security", to: "--type-h3-lg" },
      { role: "h3", cls: "ca-unl__t", to: "--type-h3-lg" },
      { role: "h3", cls: "ex-so__t", to: "--type-h3-lg" },
      { role: "h3", cls: "ex-st__t", to: "--type-h3-lg" },
      { role: "h3", cls: "hx-st__t", to: "--type-h3-lg" },
    ] },
  { id: "card", name: "Card title", problem: "Ten card styles; their titles run from 21 to 33 px, in Book or Regular, at 400 or 500.",
    fix: "<Card> sets --type-h4; the large feature card --type-h3.", picks: [
      { role: "h3", cls: "rvd-h3", to: "--type-h4" },
      { role: "h3", cls: "be-card__title", to: "--type-h4" },
      { role: "h2", cls: "ca-card__h", to: "--type-h4" },
      { role: "h3", cls: "cmx-way__t", to: "--type-h4" },
      { role: "h3", cls: "ex-job__t", to: "--type-h3" },
      { role: "h2", cls: "pb-card__h", page: "/protocol", to: "--type-h3" },
      { role: "h3", cls: "l-gi__name", to: "--type-h3" },
      { role: "h3", cls: "ff-h3", to: "--type-h3", note: "Same size on every screen" },
    ] },
  { id: "tabs", name: "Tabs and pills", problem: "The blog's tabs are set like a heading (48 px), the home's at 15 and 20 px, the pills at 14–15.",
    fix: "<Tabs> and <Chip> set --type-button.", picks: [
      { role: "button", cls: "be-tb", to: "--type-button" },
      { role: "button", cls: "stk-tabName", to: "--type-button" },
      { role: "button", cls: "l-tab", to: "--type-button" },
      { role: "button", cls: "be-pill", to: "--type-button" },
    ] },
  { id: "label", name: "Eyebrows and labels", problem: "Uppercase labels at 10.5, 11, 12 and 13 px, in two faces, with tracking from 0.06 to 0.12em.",
    fix: "One --type-label (13 px, 0.06em); mono only where the label is code or a number.", picks: [
      { role: "label", cls: "l-meta", page: "/protocol", to: "--type-label" },
      { role: "label", cls: "pb-step__n", page: "/protocol", to: "--type-label" },
      { role: "label", cls: "t-label", to: "--type-label" },
      { role: "label", cls: "rvd-gauge__l", to: "--type-label" },
      { role: "label", cls: "cmx-ev__past-h", to: "--type-label" },
      { role: "label", cls: "", page: "/analytics", text: "16 wks ago", to: "--type-label" },
    ] },
];

/** the Kepler accent: each look measured today (kepler-audit.json, matched by page and word) against the one rule */
export const KEPLER_PICKS: { page: string; word: string; to: string }[] = [
  { page: "/protocol", word: "economy", to: "--type-h2" },
  { page: "/economics", word: "stronger", to: "--type-h1" },
  { page: "/analytics", word: "numbers", to: "--type-h1" },
  { page: "/community", word: "web", to: "--type-h1" },
  { page: "/community", word: "Legion", to: "--type-h2" },
  { page: "/community", word: "meets", to: "--type-h2" },
  { page: "/", word: "bydesign", to: "--type-h1" },
];
