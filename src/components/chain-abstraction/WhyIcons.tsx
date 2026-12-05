// Chain Abstraction, the three cards under the hero (C3 · C4, Dec 3 review: «an icon here instead», example /community «Bring your ideas to life»).
// Round 47 (the call, Lawrence 19:45: «the icons, because they do the dots on the hover»): the cards now carry the site's own line icons exactly as
// /community does: an <i data-icon> in the shared FeatureCard's icon slot, rendered and moved by the site's icon module (../v3/header/icons.ts, mounted
// for the whole page by ../v3/proof-deeper/motion.ts and styled by proof-deeper.css): it rests as dots, draws into lines as it comes into view, the mint
// last, and folds back to dots and redraws when the icon is hovered or focused. No copy of that behaviour lives here any more.
// The icons are the set's (public/nav/icons), the nearest in meaning:
//   place  «Your whole onchain life, in one place»  near-com: the account (a person in a ring)
//   move   «Do it in one move»                       chain-abstraction: three ways joining into one point
//   next   «Built for what's next»                   near-ai: the agent's sealed room
// Round 46's three dedicated drawings wait as files in reviews/2026-12-05_r47/shared-request/ (adding them to the set is a shared change; then point
// the map below at "ca-place", "ca-move", "ca-next").
// Round 47: the three Chain Abstraction card icons live in the site set (public/nav/icons/ca-*.svg), drawn by the same module as /community.
const ICON: Record<string, string> = { place: "ca-place", move: "ca-move", next: "ca-next" };

export function WhyIcon({ k }: { k: string }) {
  const name = ICON[k];
  return name ? <i data-icon={name} /> : null;
}
