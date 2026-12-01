// Chain Abstraction's copy (near-homepage-directions.vercel.app/chain-abstraction, verbatim). Read by ChainAbstraction.tsx and the route.
import type { DeeperEntry } from "@/lib/blog/deeper";

export type Link = { label: string; href: string };

export const META = {
  title: "Infrastructure for Everything That Transacts",
  description: "Chain abstraction makes every chain feel like one. Hold, swap, and move any asset across 35+ chains from a single account. You set the outcome; NEAR handles the rest.",
};

export const HERO = {
  name: "Chain Abstraction",
  h: "Infrastructure for Everything That Transacts",
  accent: "Transacts",
  body: "Chain abstraction makes every chain feel like one. Hold, swap, and move any asset across 35+ chains from a single account. You set the outcome; NEAR handles the rest.",
  cta: { label: "Start building", href: "https://docs.near.org/" } as Link,
};

/** the three cards under the hero (their drawings: drawings.ts WHY_1..3) */
export const WHY = {
  label: "Why chain abstraction matters",
  items: [
    { k: "place", h: "Your whole onchain life, in one place", b: "one account holds everything and reaches everything needed." },
    { k: "move", h: "Do it in one move", b: "What used to take six steps takes one. No bridging, wrapping, or checking gas." },
    { k: "next", h: "Built for what's next", b: "people use it today; the same rails are ready for the agents that will transact on your behalf tomorrow." },
  ],
};

export const UNLOCKS = {
  h: "What Chain Abstraction Unlocks",
  accent: "Unlocks",
  photo: { src: "/r43/ca/ca-unlocks.webp", alt: "Above a sea of clouds at dawn, the clouds part onto pale fields below, the edge of the opening traced in a thin green line" },
  steps: [
    {
      id: "accounts", name: "Multi-Chain Accounts", h: "One account. Every chain.",
      body: "Your NEAR account isn't just a NEAR account. It controls assets and apps across 35+ chains from a single login. No separate wallets, no separate seed phrases for every network. One identity, everywhere.",
      link: { label: "How multi-chain accounts work", href: "https://docs.near.org/protocol/accounts-contracts/account-model" } as Link,
    },
    {
      id: "intents", name: "Powered by your Intent", h: "Swap anything for anything",
      body: "Express the outcome you want and solvers compete to deliver the best execution across every connected chain. Swap Bitcoin for NEAR. That's Intents today: financial outcomes, fulfilled automatically. But stating an intent and letting a network deliver it is a general idea, not a financial one, and as Intents grows, so does the range of outcomes it can settle. You define the result; the network finds the route.",
      link: { label: "Explore NEAR Intents", href: "https://intents.near.org" } as Link,
    },
    {
      id: "omnibridge", name: "Omnibridge", h: "Move assets where they need to be",
      body: "Send value across chains natively, without the maze of wrapped tokens and fragile bridge contracts that usually comes with it. Assets move where you need them, and stay recognizably themselves when they arrive.",
      link: { label: "Omnibridge overview", href: "https://docs.near.org/chain-abstraction/omnibridge/overview" } as Link,
    },
  ],
};

/** the dark chapter: the pinned stage with the three steps (their scene: scenes.ts createSignatures; `scene` is its caption for screen readers) */
export const CHAPTER = {
  h: "The primitive underneath it all",
  accent: "underneath",
  lede: "The three capabilities above share one foundation.",
  steps: [
    {
      idx: "Most cross-chain systems move assets", n: "Lock and mint", h: "Most cross-chain systems move assets,",
      sub: "they lock a token on one chain and mint a copy on another.",
      scene: "Two lanes stand for two chains. The dot on the first goes hollow and is boxed in, locked; a dashed arc crosses to the second lane, where a dashed dot appears: a copy, not the original.",
    },
    {
      idx: "Chain Signatures move authority instead", n: "Chain Signatures", h: "Chain Signatures move authority instead:",
      sub: "a NEAR account can directly sign and execute real transactions on other networks, no wrapped tokens or bridges in between.",
      scene: "One green point sits above three lanes. Green reaches down each lane in turn and that lane's own dot lights where it already is; nothing crosses between the lanes.",
    },
    {
      idx: "It's the cryptographic breakthrough", n: "The primitive", h: "It's the cryptographic breakthrough",
      sub: "that makes the single account, the swaps, and the native asset movement possible, and the part nothing else quite replicates.",
      link: { label: "Chain Signatures overview", href: "https://docs.near.org/chain-abstraction/chain-signatures" } as Link,
      scene: "Eight small dots on a ring close in on the center; only when five have arrived together does the green point exist, and then it reaches down four lanes, lighting each lane's own dot. No single dot is ever the whole.",
    },
  ] as { idx: string; n: string; h: string; sub: string; link?: Link; scene: string }[],
};

export const SYSTEM = {
  h: "Four capabilities. One system.",
  accent: "system.",
  legend: [
    "Chain Signatures give one account authority across every chain.",
    "Intents turn a stated outcome into settled execution.",
    "Omnibridge moves assets natively between networks.",
    "Your account ties it into a single identity.",
  ],
  rest: "Each layer makes the others more useful, more chains reachable, more outcomes settleable, more value flowing through one place instead of many.",
  real: "That's chain abstraction fully realized: not a feature bolted onto a blockchain, but a system where the chain stops being something you manage and becomes something you no longer have to think about.",
  photo: { src: "/r43/ca/ca-system.webp", alt: "A smooth frosted-glass pebble on pale gray, one thin green seam running round its edge" },
};

export const RAILS = {
  h: "Already the rails for cross-chain value",
  accent: "cross-chain",
  figs: [
    { n: "$20B", u: "+", c: "all-time cross-chain volume" },
    { n: "25M", u: "+", c: "swaps executed" },
    { n: "35", u: "+", c: "chains connected", count: 35 },
    { n: "<$0.01", u: "", c: "typical swap fee" },
  ] as { n: string; u: string; c: string; count?: number }[],
  /** the growth line: the three points, at their place in time (Nov 2025 → Jun 2026) */
  traj: [0, 28.57, 100],
  trajText: "Growth trajectory: $5B (Nov 2025) → $10B (Jan 2026) → $20B (Jun 2026).",
  ecoLead: "Built into the products people already use:",
  ecoNames: "Ledger, HOT Wallet, Infinex, SWEAT, Rhea Finance, and every major NEAR wallet.",
};

export const NEXT = {
  h: "Built for what transacts next",
  accent: "next",
  lede: "Today, people use this. They swap, move, and hold across chains from one account without touching a bridge.",
  body: [
    "But the harder problem chain abstraction solves isn't convenience, it's continuity. As software begins to act on our behalf, discovering, deciding, and transacting across networks without us, it needs an identity that persists and authority that travels with it. Not asset mobility. Economic agency: the ability to act anywhere, from one account, over time.",
    "That's the same infrastructure. The account that simplifies crypto for a person today is the account an agent operates through tomorrow. Nothing gets rebuilt. The foundation was always the point.",
  ],
  scene: "One account runs from today to tomorrow: today a person operates it, now and then sending a transaction to one of the networks; tomorrow an agent operates the same account, far more often. The account is never rebuilt.",
};

export const BUILD = {
  h: "For builders: write once, reach everywhere",
  accent: "everywhere",
  lede: "Your logic lives on NEAR. Your reach doesn't stop there.",
  body: "A single smart contract can manage Bitcoin liquidity, execute Ethereum transactions, and coordinate assets across Solana, XRP, and 30+ other networks, from one execution environment, without deploying separately to each.",
  photo: { src: "/r43/ca/ca-build.webp", alt: "A small green glass cube on pale gray, fine glass threads fanning out from it, each tipped with green" },
};

/** Go deeper: static, as the reference shows it (two covers, three rows) */
export const DEEPER = {
  h: "Go deeper on NEAR",
  accent: "deeper",
  covers: [
    { href: "https://www.near.org/blog/cross-chain-swaps-near-intents-ledger-wallet", img: "/images/home/deeper/home-deeper-ledger-v2.webp", meta: "Customer story", title: "Ledger Wallet integrates NEAR Intents to power seamless cross-chain swaps", src: "Ledger" },
    { href: "https://www.near.org/blog", img: "/images/home/deeper/home-deeper-zodl-v2.webp", meta: "Customer story", title: "Privacy-first Zcash wallet Zodl uses NEAR Intents to give users cross-chain access", src: "Zodl" },
  ],
  rows: [
    { href: "https://www.near.org/blog/announcing-general-availability-confidential-intents", title: "Confidential Intents: Now Open to All", src: "Confidential execution, generally available." },
    { href: "https://docs.near.org/chain-abstraction/chain-signatures", title: "Chain Signatures overview", src: "" },
    { href: "https://docs.near.org/chain-abstraction/omnibridge/overview", title: "Omnibridge overview", src: "" },
  ],
};
/** the reference's items as one list (the covers, then the rows): what Go deeper shows without the CMS, and what fills it when it has fewer posts */
export const DEEPER_ITEMS: DeeperEntry[] = [
  ...DEEPER.covers.map((it) => ({ href: it.href, title: it.title, body: it.src, img: it.img, label: it.meta })),
  ...DEEPER.rows.map((it) => ({ href: it.href, title: it.title, body: it.src, img: null, label: "Read" })),
];

export const CLOSE = {
  sub: "The complexity moves off the user and onto the infrastructure, which is exactly where it belongs.",
  primary: { label: "Start building", href: "https://docs.near.org/" } as Link,
};
