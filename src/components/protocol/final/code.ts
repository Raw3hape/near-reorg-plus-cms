// The developers band's code (Dec 4, Lawrence: «have these type on», «are these supposed to cycle»): one short, real snippet per point of
// DEVELOPERS.items (../content.ts), shown by ./DevCode.tsx. Each is at most 12 lines and uses only APIs we are sure of:
//   lang    a minimal contract in Rust, near-sdk 5 (#[near(contract_state)], #[near] on the impl: the SDK's own README pattern);
//   gasless a meta-transaction: the user signs a DelegateAction, a relayer wraps it in its own transaction, pays and submits it (near-api-js 7,
//           checked against 7.5.3's declarations on Dec 5: Account.createSignedMetaTransaction → { delegateHash, signedDelegate },
//           Account.relayMetaTransaction(signedDelegate); actions.functionCall(method, args, gas: bigint); teraToGas → bigint);
//   earn    an ordinary near-sdk-js contract with a method that is called and burns gas; no comment and no API about earnings (the point's
//           own sentence beside the window says it; a second copy in code would read as protocol behaviour, Dec 5 review E3).
// The JS contract (earn) keeps «Rust or JS» honest across the cycle. Highlighting: a small hand-written pass (hl), no highlighter shipped.
export type Snippet = { k: "lang" | "gasless" | "earn"; file: string; desc: string; code: string };

export const SNIPPETS: Snippet[] = [
  {
    k: "lang", file: "lib.rs", desc: "A minimal NEAR smart contract in Rust (near-sdk)",
    code: [
      "use near_sdk::near;",
      "",
      "#[near(contract_state)]",
      "#[derive(Default)]",
      "pub struct Contract { greeting: String }",
      "",
      "#[near]",
      "impl Contract {",
      "    pub fn get_greeting(&self) -> String {",
      "        self.greeting.clone()",
      "    }",
      "}",
    ].join("\n"),
  },
  {
    k: "gasless", file: "relay.ts", desc: "A gasless transaction in JavaScript: the user signs a meta-transaction and a relayer submits it (near-api-js 7)",
    code: [
      "import { actions, teraToGas } from 'near-api-js';",
      "",
      "// meta-transaction: the user signs, a relayer covers the gas",
      "const { signedDelegate } = await user.createSignedMetaTransaction({",
      "  receiverId: 'game.testnet',",
      "  actions: [actions.functionCall('play', {}, teraToGas(30))],",
      "  blockHeightTtl: 60,",
      "});",
      "await relayer.relayMetaTransaction(signedDelegate);",
    ].join("\n"),
  },
  {
    k: "earn", file: "contract.ts", desc: "A NEAR smart contract in JavaScript (near-sdk-js) with one method that is called and burns gas",
    code: [
      "import { NearBindgen, call, view } from 'near-sdk-js';",
      "",
      "@NearBindgen({})",
      "class Counter {",
      "  count: number = 0;",
      "",
      "  @call({})",
      "  increment(): void { this.count += 1; }",
      "  @view({})",
      "  get_count(): number { return this.count; }",
      "}",
    ].join("\n"),
  },
];

/** the window's height, in lines: the longest snippet (so a switch never moves the page) */
export const CODE_LINES = Math.max(...SNIPPETS.map((s) => s.code.split("\n").length));

/** a line's tokens: comments, strings, attributes and decorators, keywords, types (c: k keyword, s string, d muted, y type) */
export function hl(s: string) {
  const out: { t: string; c?: string }[] = [];
  const re = /(\/\/.*$|'[^']*'|"[^"]*"|#\[[^\]]*\]|@\w+|\b(?:use|pub|struct|impl|fn|self|mut|import|from|class|const|await|return|this)\b|\b(?:String|number|void)\b)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: s.slice(last, m.index) });
    const t = m[0];
    out.push({ t, c: t.startsWith("//") || t[0] === "#" || t[0] === "@" ? "d" : t[0] === "'" || t[0] === '"' ? "s" : /^(String|number|void)$/.test(t) ? "y" : "k" });
    last = m.index + t.length;
  }
  if (last < s.length) out.push({ t: s.slice(last) });
  return out;
}
