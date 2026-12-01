// A post's takeaways are optional. Blank lines, and the editor's own placeholder text ("A key point, in one line (optional)", "Another key point", and
// the "(This is optional)" wording) typed or pasted in as if it were a takeaway, are not takeaways: the post page then leaves its box out.
const PLACEHOLDER = /^(a key point( in one line)?|another key point)( (this is )?optional)?$/;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** true when the line says nothing: empty, or only placeholder text */
export const isEmptyTakeaway = (t: string) => { const n = norm(t); return !n || PLACEHOLDER.test(n); };

/** the lines worth showing, at most three */
export const cleanTakeaways = (list: string[]) => list.filter((t) => !isEmptyTakeaway(t)).slice(0, 3);
