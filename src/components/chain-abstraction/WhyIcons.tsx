// Chain Abstraction, the three cards under the hero (C3 · C4, Dec 3 review: «an icon here instead», example /community «Bring your ideas to life»).
// Round 47 (the call, Lawrence 19:45: «the icons, because they do the dots on the hover»): the cards now carry the site's own line icons exactly as
// /community does: an <i data-icon> in the shared FeatureCard's icon slot, rendered and moved by the site's icon module (../v3/header/icons.ts, mounted
// for the whole page by ../v3/proof-deeper/motion.ts and styled by proof-deeper.css): it rests as dots, draws into lines as it comes into view, the mint
// last, and folds back to dots and redraws when the icon is hovered or focused. No copy of that behaviour lives here any more.
// The icons are the site set's (public/nav/icons/ca-*.svg), drawn for these cards by the same module as /community (round 47, V6):
//   place  «Your whole onchain life, in one place»  ca-place: one account holding everything, four holdings, one mint
//   move   «Do it in one move»                       ca-move: a single hop over the steps it used to take, landing on mint
//   next   «Built for what's next»                   ca-next: one rail, a person on it today and an agent tomorrow
const ICON: Record<string, string> = { place: "ca-place", move: "ca-move", next: "ca-next" };

export function WhyIcon({ k }: { k: string }) {
  const name = ICON[k];
  return name ? <i data-icon={name} /> : null;
}
