// The legal pages' content model (content/*.ts): a document is a title, its "Last updated" date and a list of blocks. Text is plain strings with a light
// inline markup: **bold**, *italic*, [text](href). Emails and bare http(s) URLs in the text are linked when rendered (LegalPage.tsx).
export type Item = string | { text: string; items: Item[] };
/** a table cell: its lines, top to bottom (an empty cell is []) */
export type Cell = string[];
export type Block =
  | { t: "h2" | "h3" | "h4"; text: string }
  | { t: "p"; text: string }
  | { t: "ul"; items: Item[] }
  | { t: "table"; head: string[]; rows: Cell[][] };
export type LegalDoc = { title: string; updated: string; body: Block[] };

export const h2 = (text: string): Block => ({ t: "h2", text });
export const h3 = (text: string): Block => ({ t: "h3", text });
export const h4 = (text: string): Block => ({ t: "h4", text });
export const p = (text: string): Block => ({ t: "p", text });
export const ul = (items: Item[]): Block => ({ t: "ul", items });
/** a list item with a nested list under it */
export const li = (text: string, items: Item[]): Item => ({ text, items });
export const table = (head: string[], rows: Cell[][]): Block => ({ t: "table", head, rows });

/** a heading's anchor: lowercase words joined by hyphens */
export const slug = (s: string) => s.toLowerCase().replace(/\*\*|\[|\]\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
