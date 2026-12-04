// The revenue band's figures: revenue.near.org's own series (lib/figures.ts, a snapshot until the dashboard has an endpoint).
// Monthly net revenue in $K (oldest first); the chart scales them so they add up to TOTAL (its cumulative line ends there).
import { REVENUE } from "@/lib/figures";

export const REV = {
  total: REVENUE.total,      // $M, all time
  capture: REVENUE.capture,  // % of total fees captured as net revenue, last 30 days
  net30: REVENUE.net30,      // $M, last 30 days
  fees30: REVENUE.fees30,    // $M, last 30 days
  monthly: [...REVENUE.monthly],
  axisL: [725, 1400, 2200, 2900],          // the bars' scale, $K (top = the last tick)
  axisR: [4, 8, 12, 16],                   // the cumulative line's scale, $M (top = the last tick)
  href: "/economics",  // the dashboard is /economics (confirmed Dec 3)
};

export const fmtK = (k: number) => (k >= 1000 ? `$${(k / 1000).toFixed(1)}M` : `$${Math.round(k)}K`);
