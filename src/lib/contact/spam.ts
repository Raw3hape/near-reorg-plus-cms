// What makes a contact message spam. Spam is never refused: it is saved with spam = true and a reason (short codes, comma separated in
// ContactMessage.spamReason), and the CMS sorts it into its own view (src/cms/lib/messages.ts; its labels for these codes are in
// src/cms/components/messages/MessagesClient.tsx, since the CMS and the site never import each other). No server imports.

export const SPAM_REASONS = ["honeypot", "no-token", "too-fast", "burst", "surge", "links", "markup", "name-link", "manual"] as const;
export type SpamReason = (typeof SPAM_REASONS)[number];

/** more links than this in the message is spam: a person pasting two or three references is fine */
export const MAX_LINKS = 3;

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
// <a href=…> or [url=…] / [link=…]: forum spam kits; nobody types these in a contact form
const MARKUP = /<a\s[^>]*href\s*=|\[(?:url|link)\s*=/i;
const NAME_LINK = /https?:\/\/|www\.|<a\s/i;

/** the content checks (the rate ones live in lib/contact/store.ts); cheap, and none should fire on a normal message */
export function contentSignals(v: { name: string; message: string }): SpamReason[] {
  const out: SpamReason[] = [];
  if ((v.message.match(LINK)?.length ?? 0) > MAX_LINKS) out.push("links");
  if (MARKUP.test(v.message)) out.push("markup");
  if (NAME_LINK.test(v.name)) out.push("name-link");
  return out;
}
