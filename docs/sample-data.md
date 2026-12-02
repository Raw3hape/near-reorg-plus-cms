# Sample data on the site (Dec 2, 2026)

The "Sample figures / Sample listings / Sample answers" tags and the "live data is not connected yet" notes were removed from the live pages
(design review, Dec 1). The data behind them is **still sample data**: shaped like the real thing, not up to date, and not read from any
source. It stays flagged in code (`sample: true` in the content files) so it can be found again.

**To show real numbers, a source has to be requested first** (an API, an endpoint, a key, or a signed-off figure from the owning team).
Nothing below is wired to a feed except the Luma events.

## /analytics (`src/components/analytics/x`, data in `src/components/analytics/content.ts`)

| What | Where in `content.ts` | State | Source to request |
|---|---|---|---|
| Total Fees Generated ($11.6M), Intents Confidential TVL ($412M), Shards online (9), NEAR Price ($2.84), and their 24h / 30d changes | `STATS` (`sample: true`) | Sample | Revenue dashboard API (revenue.near.org), a price feed, Intents TVL endpoint |
| Intents all-time volume ($38B+) | `STATS` (`sample: false`) | Site copy, static | Intents API, to keep it current |
| Protocol revenue share (62%) and its 16-week bars | `REVENUE.metric`, `REVENUE.spark` | Sample | Revenue dashboard API |
| Network status, 60-day uptime strips | `STATUS`, `days()` | Sample (deterministic) | status.near.org API |

## /community (`src/components/community/x`, data in `src/components/community/content.ts`)

| What | Where | State | Source to request |
|---|---|---|---|
| The four figures: 2,000+ contributors, 80+ countries, 120+ builder groups, 300+ events / year | `STATS` (`sample: true`) | Sample | Signed-off numbers from the community / marketing team |
| Events list | `lib/events/luma.ts` | **Live** (Luma calendar, cached hourly). `EVENTS` in `content.ts` (`sample: true`) only shows if Luma can't be read | — |
| FAQ answers | `FAQ` (`sample: true`) | Placeholder answers; the questions are final | Final answers from the community team |
| Legion line ("3,600 members across 100+ countries.") | `LEGION.stat` | Real, but out of date: the review asks for 3.6K+ active members, 126+ active countries | Confirmed figures (pending change) |

## Static figures from the copy doc (not sample, not live)

These come from the content doc and are correct as written, but they don't update on their own. Making them live also needs a source.

- /solutions (`solutions/content.ts`): $24B+ cross-chain volume, 30+ chains, 180+ assets (NEAR Intents API).
- /protocol (`protocol/content.ts`): uptime, TPS, block time, finality, shards, average fee (an RPC / explorer API).
- /economics: no figures on purpose; "See the live numbers" links out to revenue.near.org.

## The exploration versions

`/analytics-a…e` and `/community-a…c` (on /extra) still show their sample tags; they are not linked from the menu.
