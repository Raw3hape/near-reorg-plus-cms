// The site's figures, in one place, so pages stop disagreeing (they said $20B+, $24B+ and $38B+ for the same Intents volume).
// A static snapshot read from the live sources below on AS_OF. Not live yet: the Intents and revenue dashboard teams are being asked for
// endpoints; when they exist, these become fetched values and this file their fallback.
//
// Sources (Dec 4, 2026):
//   revenue.near.org          Intents volume, fees, confidential TVL, users, monthly net revenue (its page embeds the series)
//   api.llama.fi              DefiLlama near-intents volume and fees (cross-check, and the 24h / 30d changes)
//   api.coingecko.com         NEAR price, 24h and 30d change
//   api.nearblocks.io/v1/stats  block time (0.566 s measured), nodes online, total transactions
//   rpc.mainnet.near.org      shard count (EXPERIMENTAL_protocol_config: 10)
//   1click.chaindefuser.com/v0/tokens  chains (39) and assets (234) NEAR Intents supports
//   status.near.org           60-day uptime per service

export const AS_OF = "2026-12-04";

export const INTENTS = {
  volume: "$42B+",          // all time, routed and settled: $42.53B (revenue.near.org); DefiLlama $40.93B
  volumeN: 42,              // $B, for copy that counts up
  fees: "$68.5M",           // all-time gross fees: $68.54M (revenue.near.org); DefiLlama $67.80M
  tvl: "$140.6M",           // confidential TVL now (revenue.near.org)
  users30d: "1.01M",        // unique users, last 30 days (revenue.near.org)
  chains: "35+",            // 39 blockchains in the 1Click token list
  assets: "230+",           // 234 tokens in the 1Click token list
  swaps: "25M+",            // [[TBD: unverified]] no public source without an Intents explorer key
} as const;

/** net revenue, from revenue.near.org's revenueSeries and totalFeesSeries */
export const REVENUE = {
  total: 13.39,             // $M, all time (Aug 2025 → Dec 4, 2026)
  net30: 2.13,              // $M, Nov 5 → Dec 4 (December so far + 26/30 of November)
  fees30: 9.02,             // $M, gross fees, same 30 days
  capture: 24,              // % of fees kept as net revenue, last 30 days (the dashboard's three mechanisms add up to 24.1%)
  /** each month's net revenue, $K, oldest first: Aug 2025 → Dec 2026 (December so far) */
  monthly: [28, 29, 296, 605, 256, 526, 430, 395, 401, 824, 943, 654, 871, 2209, 2538, 1907, 474],
  /** each month's capture rate, %: Sep 2025 → Dec 2026 (December so far) */
  captureFrom: "Sep 2025",
  captureTo: "Dec 2026",
  captureMonthly: [4, 12, 8, 6, 12, 10, 11, 12, 27, 29, 20, 22, 29, 40, 24, 27],
} as const;

export const NETWORK = {
  years: "6+",              // mainnet since 2020
  yearsWord: "six",
  uptime: "100%",
  tps: "1M+",
  blockMs: 600,             // by design; 566 ms measured (NearBlocks)
  finality: "1.2s",
  shards: 10,
  fee: "<$0.002",           // [[TBD: unverified]] average transaction fee; NearBlocks' chart API (v1) was retired Nov 22, 2026
  price: "$3.22",
  nodes: 340,
} as const;
