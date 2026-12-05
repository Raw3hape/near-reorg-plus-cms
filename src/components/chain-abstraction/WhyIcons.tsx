// Chain Abstraction, the three cards under the hero (C3 · C4, Dec 3 review: «an icon here instead», example /community «Bring your ideas to life»):
// three line icons drawn in the site's icon hand (public/nav/icons: a 24-unit box, ink hairlines with round ends, one small mint element), set in the
// shared FeatureCard's icon slot (components/ui, --ui-icon). New icons, so they live here and not in public/nav/icons (a shared folder); ./motion.ts
// draws them as Community's do: they rest as dots along their lines, the dots join into lines as the row arrives, the mint comes last.
//   place  one account holding everything: a frame with four holdings in it, one of them mint
//   move   one move: a single hop over the steps it used to take, from one point to the other, landing on mint
//   next   what's next: one rail, a person on it today and an agent (the mint eye) on it tomorrow
const ICONS = {
  place: (
    <>
      <rect className="ca-ic-ln" x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <rect className="ca-ic-ln" x="7" y="8" width="4" height="3.5" rx="0.6" />
      <rect className="ca-ic-ln" x="13" y="8" width="4" height="3.5" rx="0.6" />
      <rect className="ca-ic-ln" x="7" y="13.5" width="4" height="3.5" rx="0.6" />
      <rect className="ca-ic-g" x="13" y="13.5" width="4" height="3.5" rx="0.6" />
    </>
  ),
  move: (
    <>
      <circle className="ca-ic-ln" cx="4" cy="16" r="1.75" />
      <path className="ca-ic-ln" d="M5.3 14.4C7.6 3.4 16.4 3.4 18.7 14.4" />
      <path className="ca-ic-ln" d="M7.5 19.5h1.5M11.25 19.5h1.5M15 19.5h1.5" />
      <circle className="ca-ic-g" cx="20" cy="16" r="1.75" />
    </>
  ),
  next: (
    <>
      <path className="ca-ic-ln" d="M2.5 19.5h19" />
      <circle className="ca-ic-ln" cx="7" cy="8.5" r="2.25" />
      <path className="ca-ic-ln" d="M3.25 16.5c.6-3.6 2-5.25 3.75-5.25s3.15 1.65 3.75 5.25" />
      <rect className="ca-ic-ln" x="13.5" y="8" width="7" height="8.5" rx="1.2" />
      <path className="ca-ic-ln" d="M17 8V5.5" />
      <circle className="ca-ic-g" cx="17" cy="12" r="1.25" />
    </>
  ),
} as const;

export type WhyKey = keyof typeof ICONS;

export function WhyIcon({ k }: { k: string }) {
  const body = ICONS[k as WhyKey];
  if (!body) return null;
  return <svg className="ca-ic" data-ca-ic="" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">{body}</svg>;
}
