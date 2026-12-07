// Chain Abstraction's copy (near-homepage-directions.vercel.app/chain-abstraction, verbatim). Read by ChainAbstraction.tsx and the route.
import { AS_OF, INTENTS } from "@/lib/figures";

export type Link = { label: string; href: string };

export const META = {
  title: "Infrastructure for Everything That Transacts",
  description: "Chain abstraction makes every chain feel like one. Hold, swap, and move any asset across 35+ chains from a single account. You set the outcome; NEAR handles the rest.",
};

export const HERO = {
  name: "Chain Abstraction",
  h: "Infrastructure for everything that transacts",   // sentence case, no accent (Dec 3 review, C2)
  accent: "",
  body: "Chain abstraction makes every chain feel like one. Hold, swap, and move any asset across 35+ chains from a single account. You set the outcome; NEAR handles the rest.",
  cta: { label: "Start building", href: "https://docs.near.org/" } as Link,
};

/** the three cards under the hero (their icons: WhyIcons.tsx, by `k`) */
export const WHY = {
  label: "Why chain abstraction matters",
  items: [
    { k: "place", h: "Your whole onchain life, in one place", b: "One account holds everything and reaches everything needed." },
    { k: "move", h: "Do it in one move", b: "What used to take six steps takes one. No bridging, wrapping, or checking gas." },
    { k: "next", h: "Built for what's next", b: "People use it today; the same rails are ready for the agents that will transact on your behalf tomorrow." },
  ],
};

export const UNLOCKS = {
  h: "What chain abstraction unlocks",
  accent: "unlocks",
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

/** the dark chapter: the pinned stage with the three steps (their scene: scenes.ts createSignatures; `scene` is its caption for screen readers).
 *  No kickers over the steps (Dec 3 review, C8: «lose eyebrows») */
export const CHAPTER = {
  h: "The primitive underneath it all",
  accent: "underneath",
  lede: "The three capabilities above share one foundation.",
  steps: [
    {
      idx: "Most cross-chain systems move assets", h: "Most cross-chain systems move assets,",
      sub: "they lock a token on one chain and mint a copy on another.",
      scene: "Two lanes stand for two chains. The dot on the first goes hollow and is boxed in, locked; a dashed arc crosses to the second lane, where a dashed dot appears: a copy, not the original.",
    },
    {
      idx: "Chain Signatures move authority instead", h: "Chain Signatures move authority instead:",
      sub: "a NEAR account can directly sign and execute real transactions on other networks, no wrapped tokens or bridges in between.",
      scene: "One green point sits above five lanes, five chains. Green reaches down each lane in turn and that lane's own dot lights where it already is; nothing crosses between the lanes.",
    },
    {
      idx: "It's the cryptographic breakthrough", h: "It's the cryptographic breakthrough",
      sub: "that makes the single account, the swaps, and the native asset movement possible, and the part nothing else quite replicates.",
      link: { label: "Chain Signatures overview", href: "https://docs.near.org/chain-abstraction/chain-signatures" } as Link,
      scene: "Eight small dots on a ring close in on the center; only when five have arrived together does the green point exist, and then it reaches down nine lanes, nine chains, lighting each lane's own dot. No single dot is ever the whole.",
    },
  ] as { idx: string; h: string; sub: string; link?: Link; scene: string }[],
};

export const SYSTEM = {
  // C11 (Lawrence, FigJam + call 3 Dec 22:38): "one system" now belongs to the NEAR stack ("Four layers. One system."), so this
  // heading reads "One account. Every chain." with chain in italics. It repeats the first Unlocks title on purpose (his call).
  h: "One account. Every chain.",
  accent: "chain.",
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

/** the growth line's points ($B, month): the client's earlier milestones as written, then today's all-time volume from figures.ts */
const TRAJ: { b: number; at: string }[] = [
  { b: 5, at: "2025-11" }, { b: 10, at: "2026-01" }, { b: 20, at: "2026-06" },
  { b: INTENTS.volumeN, at: AS_OF.slice(0, 7) },
];
const month = (at: string) => Number(at.slice(0, 4)) * 12 + Number(at.slice(5, 7)) - 1;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthName = (at: string) => `${MONTHS[Number(at.slice(5, 7)) - 1]} ${at.slice(0, 4)}`;

export const RAILS = {
  h: "Already the rails for cross-chain value",
  accent: "",   // no italics (Dec 3 review, C13)
  figs: [
    { n: `$${INTENTS.volumeN}B`, u: "+", c: "All-time cross-chain volume" },
    { n: INTENTS.swaps.replace(/\+$/, ""), u: "+", c: "Swaps executed" },   // figures.ts: "25M+"
    { n: INTENTS.chains.replace(/\+$/, ""), u: "+", c: "Chains connected" },  // figures.ts: "35+"
    { n: "<$0.01", u: "", c: "Typical swap fee" },
  ] as { n: string; u: string; c: string }[],
  /** the growth line: each point at its place in time; the last is the figure above it (figures.ts, as of AS_OF) */
  traj: TRAJ.map((p) => Math.round(((month(p.at) - month(TRAJ[0].at)) / (month(TRAJ[TRAJ.length - 1].at) - month(TRAJ[0].at))) * 10000) / 100),
  trajText: `Growth trajectory: ${TRAJ.map((p) => `$${p.b}B (${monthName(p.at)})`).join(" → ")}.`,
  ecoLead: "Built into the products people already use:",
  ecoNames: "Ledger, HOT Wallet, Infinex, SWEAT, Rhea Finance, and every major NEAR wallet.",
};

export const NEXT = {
  h: "Built for what transacts next",
  accent: "",   // Montreal only (Dec 3 review)
  lede: "Today, people use this. They swap, move, and hold across chains from one account without touching a bridge.",
  body: [
    "But the harder problem chain abstraction solves isn't convenience, it's continuity. As software begins to act on our behalf, discovering, deciding, and transacting across networks without us, it needs an identity that persists and authority that travels with it. Not asset mobility. Economic agency: the ability to act anywhere, from one account, over time.",
    "That's the same infrastructure. The account that simplifies crypto for a person today is the account an agent operates through tomorrow. Nothing gets rebuilt. The foundation was always the point.",
  ],
  scene: "One account runs as one rail from today to tomorrow: today a person operates it, now and then sending a transaction down to one of four networks; tomorrow an agent operates the same account, far more often. The rail is never rebuilt.",
};

export const BUILD = {
  h: "For builders: write once, reach everywhere",
  accent: "",   // Montreal only (Dec 3 review)
  lede: "Your logic lives on NEAR. Your reach doesn't stop there.",
  body: "A single smart contract can manage Bitcoin liquidity, execute Ethereum transactions, and coordinate assets across Solana, XRP, and 30+ other networks, from one execution environment, without deploying separately to each.",
  photo: { src: "/r43/ca/ca-build.webp", alt: "A small green glass cube on pale gray, fine glass threads fanning out from it, each tipped with green" },
};

/** Go deeper's heading; its posts are the CMS's (the route reads them: lib/blog/deeper.ts), nothing hard-coded */
export const DEEPER = { h: "News from NEAR", accent: "News" };

export const CLOSE = {
  sub: "The complexity moves off the user and onto the infrastructure, which is exactly where it belongs.",
  primary: { label: "Start building", href: "https://docs.near.org/" } as Link,
};
