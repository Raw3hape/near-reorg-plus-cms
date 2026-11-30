// /quantum-security's copy, verbatim from the reference page (near-homepage-directions.vercel.app/quantum-security). Each heading's accent word (the
// Kepler italic) is named by `a`; links to another site open in a new tab.
export type Link = { label: string; href: string };

const CLI = "https://docs.near.org/tools/cli#ml-dsa-65-post-quantum-2";
const POST = "https://www.near.org/blog/making-near-protocol-post-quantum-safe";
const ACCOUNTS = "https://docs.near.org/protocol/accounts-contracts/account-model";
const RESEARCH = "https://blog.nearone.org";

export const META = {
  title: "Quantum-Safe Blockchain: Post-Quantum Security on NEAR Protocol · NEAR",
  description: "NEAR is a quantum-safe blockchain with post-quantum signing (FIPS-204 / ML-DSA) live on mainnet. See how NEAR defends against the quantum threat.",
};

export const HERO = {
  h1: "Quantum security",
  h: "Post-quantum security, live on mainnet", a: "mainnet",
  body: "Quantum computing threatens the cryptography that secures every blockchain. NEAR accounts are decoupled from cryptography by design, so upgrading to post-quantum security takes a single key rotation. Post-quantum signing is live on NEAR mainnet today.",
  cta: { label: "See NEAR’s quantum roadmap", href: "#roadmap" },
};

/** the proof row: six statements in place of figures */
export const PROOF = [
  { v: "Post-quantum signing", c: "Live on mainnet" },
  { v: "FIPS-204 (ML-DSA)", c: "NIST-approved scheme" },
  { v: "One transaction", c: "To rotate to quantum-safe keys" },
  { v: "Account-level", c: "Default path, not an opt-in tool" },
  { v: "5+ years", c: "100% mainnet uptime" },
  { v: "Since 2019", c: "Account model designed for quantum safety" },
];

/** the dark chapter: its intro and three pinned steps (the index lists the steps' headings) */
export const CHAPTER = {
  h: "Every blockchain will have to upgrade its cryptography to prepare for the quantum threat.", a: "upgrade",
  body: "NEAR designed accounts so that becoming quantum-safe is a single transaction, not a full migration.",
  steps: [
    {
      id: "qs-threat", n: "Quantum threat", h: "The quantum threat to blockchains",
      body: "Most blockchains derive account ownership from elliptic-curve cryptography. A quantum computer running Shor's algorithm could derive a private key from any address with an exposed public key to steal assets. Bloomberg puts as much as $470 billion of Bitcoin at risk to the quantum threat.",
      link: { label: "How NEAR is preparing for the quantum era", href: POST },
      scene: "Most blockchains' accounts as cells; where an address's public key is exposed, Shor's algorithm derives the private key and the assets slip away.",
    },
    {
      id: "qs-rotation", n: "Single key rotation", h: "NEAR defends against quantum attack through a single key rotation",
      body: "NEAR accounts are decoupled from cryptography, so an account holder can rotate to quantum-safe keys in a single transaction.",
      link: { label: "How the NEAR account model works", href: ACCOUNTS },
      scene: "A NEAR account and its access key are two parts of one record; one transaction rotates the key from Ed25519 to ML-DSA, and the account and its assets stay.",
    },
    {
      id: "qs-live", n: "Live on mainnet", h: "Post-quantum signing, live on mainnet",
      body: "NEAR supports FIPS-204 (ML-DSA), a NIST-approved lattice-based post-quantum signature scheme, at the protocol level. Any account holder rotates to quantum-safe keys through the NEAR CLI.",
      points: [
        { t: "Signature agility.", b: "The protocol already supported EdDSA and ECDSA. A post-quantum scheme extends a model built for multiple signature types." },
        { t: "Account-level by default.", b: "Quantum-safe keys secure the account itself, not a separate vault users opt into." },
        { t: "Live in production.", b: "Post-quantum signing runs on mainnet, not on testnet or in a research demo." },
      ],
      link: { label: "Rotate your keys with the NEAR CLI", href: CLI },
      scene: "Transactions signed with EdDSA, ECDSA and ML-DSA land side by side in mainnet's blocks.",
    },
  ],
};

export const AHEAD = {
  h: "One rotation ahead.", a: "ahead",
  body: "Every blockchain will have to upgrade its cryptography. Only NEAR was architected from day one to become quantum-safe in a single transaction, not a full migration.",
  img: "/r43/qs/qs-ahead.webp",
};

export const BEYOND = {
  h: "Beyond accounts: wallets, cross-chain, and research", a: "Beyond",
  body: "Account-level protection is the first step. NEAR is also extending quantum safety across the surfaces that hold and move assets.",
  items: [
    { t: "Wallets.", b: "NEAR is working with software and hardware wallet builders, such as Ledger, on post-quantum support." },
    { t: "Cross-chain.", b: "The NEAR Intents team is developing quantum-safe Chain Signatures, so users from any chain can hold assets in a quantum-safe environment even if their origin chain is slow to upgrade." },
    { t: "Ownership research.", b: "A zero-knowledge approach lets a user prove they know the seed phrase behind an asset, a contingency for verifying rightful ownership if classical keys break." },
  ],
  scene: "The account at the centre, protected; around it wallets, cross-chain and ownership research, the surfaces NEAR is extending quantum safety to.",
};

export const CONTRAST = {
  h: "How is NEAR different from other quantum-safe chains?", a: "different",
  body: "Most post-quantum protection in production today is narrower than it sounds. On NEAR, quantum safety is a default account-level property, live in production, not an opt-in tool or a roadmap item.",
  img: "/r43/qs/qs-vs.webp",
  head: ["Alternatives", "On NEAR"],
  rows: [
    ["A quantum-safe vault or account users opt into, separate from the default wallet", "Quantum-safe keys secure the account itself, by default"],
    ["Protection for historical chain state or cross-chain proofs, not account balances", "Post-quantum signing protects the balance in the account"],
    ["Native quantum-safe accounts mapped years out, full migration targeting end of decade", "Post-quantum signing live on mainnet today"],
    ["A chain-wide migration to move to a new signature scheme", "A single key rotation, because accounts are decoupled from cryptography"],
  ],
};

export const ROADMAP = {
  h: "NEAR's post-quantum roadmap", a: "roadmap",
  sub: "One future-proof migration, sequenced in public.",
  body: "Securing accounts is step one. Every layer of a live blockchain eventually needs post-quantum protection, and NEAR is sequencing that work so the ecosystem migrates once rather than repeatedly.",
  cols: [
    { t: "Live now.", b: "Post-quantum signing (FIPS-204 / ML-DSA) at the account and protocol level. Rotate through the NEAR CLI." },
    { t: "In progress.", b: "Post-quantum support across software and hardware wallets. Quantum-safe Chain Signatures for cross-chain users on NEAR Intents." },
    { t: "In research.", b: "Zero-knowledge seed-phrase ownership proofs as a quantum contingency." },
    { t: "On the horizon.", b: "Post-quantum consensus, validators, and epoch sync, the deeper protocol layers that complete the migration." },
  ],
  after: "Near One publishes ongoing technical detail on this work as it ships.",
  link: { label: "Follow the research", href: RESEARCH },
};

export const PRESS = {
  h: "Blockchain quantum security in the news",
  sub: "How the industry is covering the quantum threat, and NEAR’s readiness",
  items: [
    { n: "$470", u: "billion", src: "Bloomberg", sep: "— ", t: "as much as $470 billion of Bitcoin could be at risk as quantum computing advances.",
      link: { label: "bloomberg.com", href: "https://www.bloomberg.com/news/articles/2026-07-07/will-quantum-computers-hack-bitcoin-and-other-cryptocurrencies?srnd=homepage-americas" } },
    { n: "7", u: "million BTC", src: "Project Eleven", sep: "— ", t: "research estimating over 7 million BTC in quantum-exposed addresses.",
      link: { label: "bitcoin-risq-list.projecteleven.com", href: "https://bitcoin-risq-list.projecteleven.com/" } },
    { n: "2.13", u: "upgrade", src: "NEAR Protocol Brings Quantum-Safe Signing to Mainnet.", sep: "", t: "With the 2.13 upgrade, NEAR becomes one of the first blockchains to add a NIST-approved post-quantum signature scheme in production.",
      link: { label: "prnewswire.com", href: "https://www.prnewswire.com/news-releases/near-protocol-brings-quantum-safe-signing-to-mainnet-302829646.html" } },
  ],
};

export const FAQ = {
  h: "Quantum security FAQ", a: "FAQ",
  img: "/r43/qs/qs-faq.webp",
  items: [
    { q: "Is NEAR quantum-safe?", a: "Yes. NEAR supports post-quantum signing with FIPS-204 (ML-DSA), a NIST-approved signature scheme, live on mainnet. Any NEAR account holder can rotate to quantum-safe keys in a single transaction." },
    { q: "What is post-quantum cryptography?", a: "Post-quantum cryptography, also called quantum-safe or quantum-resistant cryptography, refers to signature and encryption schemes designed to stay secure against both classical and quantum computers. NEAR uses FIPS-204 (ML-DSA), a lattice-based scheme approved by NIST." },
    { q: "How does NEAR protect against the quantum threat?", a: "NEAR accounts are decoupled from cryptography and controlled through rotatable access keys. Adding a post-quantum signature scheme is a key rotation rather than a chain-wide migration, so account holders upgrade to quantum-safe keys with one transaction while keeping the same account." },
    { q: "What is the quantum threat to cryptocurrency?", a: "A powerful enough quantum computer running Shor's algorithm could derive a private key from an exposed public key and take the assets it controls. Addresses whose public keys are already visible onchain are the most exposed. Galaxy Digital estimates as much as $470 billion of Bitcoin sits in such addresses." },
    { q: "When will quantum computers threaten blockchains?", a: "Estimates vary, but industry and research timelines increasingly cluster around the end of the decade, and Google's 2026 research lowered the resources thought necessary. Because exposed keys can be harvested now and attacked later, security teams recommend migrating before a working attack exists." },
  ],
};

export const UPGRADE = { h: "Upgrade to a quantum-safe account", a: "quantum-safe", cta: { label: "Rotate your keys", href: CLI } };

/** Go deeper: the reference's four static items (the first two as covers, the rest as rows) */
export const DEEPER = [
  { href: POST, title: "Preparing NEAR for the Quantum Computing Era", body: "The post-quantum roadmap.", img: "/images/home/deeper/home-deeper-quantum-readiness-v2.webp" },
  { href: RESEARCH, title: "Follow the research", body: "Near One publishes ongoing technical detail on this work as it ships.", img: "/images/home/deeper/home-deeper-ledger-v2.webp" },
  { href: ACCOUNTS, title: "How the NEAR account model works", body: "", img: null },
  { href: CLI, title: "Rotate your keys with the NEAR CLI", body: "", img: null },
];

export const CLOSE = {
  sub: "Post-quantum signing is live on NEAR mainnet. Rotate your keys today, and read how NEAR is securing the ecosystem for the quantum era.",
  primary: { label: "Read the deep-dive", href: POST },
};
