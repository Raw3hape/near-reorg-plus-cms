// Takeaways are optional: a blank line, or the editor's own placeholder text ("A key point, in one line (optional)", "Another key point", the
// "(This is optional)" wording) typed or pasted in, is not saved as one. (The site drops the same lines when it reads a post: src/lib/blog/takeaways.ts.)
const PLACEHOLDER = /^(a key point( in one line)?|another key point)( (this is )?optional)?$/
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export const isEmptyTakeaway = (t: string) => { const n = norm(t); return !n || PLACEHOLDER.test(n) }
