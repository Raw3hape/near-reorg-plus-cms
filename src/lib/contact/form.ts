// The contact form's rules, shared by the form (components/contact/Contact.tsx, in the browser) and the endpoint that saves it
// (app/(site)/api/contact/route.ts), so both check the same way. No server imports here: a client component loads this file.

export const TOPICS = ["General", "Press", "Partnerships", "Builders", "Other"] as const;
export type Topic = (typeof TOPICS)[number];

/** lengths are counted with .length after trim, like the fields' maxLength */
export const LIMITS = { name: 120, email: 200, messageMin: 10, message: 2000 } as const;

/** name@host.tld, without spaces or the characters that would change a mailto: link (? & # % < > " , ; : / \) */
export const EMAIL = /^[^\s@?&#%<>",;:/\\]+@[^\s@?&#%<>",;:/\\]+\.[^\s@?&#%<>",;:/\\]+$/;

export type Field = "name" | "email" | "message";
export type Errors = Partial<Record<Field | "form", string>>;
export type ContactInput = { name: string; email: string; topic: Topic; message: string };

/** the field checks, with the form's own wording */
export function checkContact(v: { name: string; email: string; message: string }): Errors {
  const e: Errors = {};
  const name = v.name.trim(), email = v.email.trim(), message = v.message.trim();
  if (!name) e.name = "Enter your name.";
  else if (name.length > LIMITS.name) e.name = `Keep your name under ${LIMITS.name} characters.`;
  if (!email) e.email = "Enter your email address.";
  else if (email.length > LIMITS.email || !EMAIL.test(email)) e.email = "Enter a valid email address.";
  if (!message) e.message = "Write a message.";
  else if (message.length < LIMITS.messageMin) e.message = "Add a little more detail: 10 characters or more.";
  else if (message.length > LIMITS.message) e.message = `Keep your message under ${LIMITS.message} characters.`;
  return e;
}

// NUL and the other control characters (C0, DEL, C1); the message keeps its line breaks and tabs.
const CONTROL = /[\u0000-\u001F\u007F-\u009F]/g;
const CONTROL_KEEP_LINES = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
// Bidirectional overrides and isolates, which could make a name or an address read differently in a list.
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;

/**
 * What the endpoint receives, made safe to store: every field must be a string (anything else is an error on that field, never a crash),
 * trimmed, without control characters (the message keeps \n and \t, with \r\n as \n), and the topic one of TOPICS.
 */
export function cleanContact(raw: unknown): { ok: true; value: ContactInput } | { ok: false; errors: Errors } {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const str = (k: string) => (typeof o[k] === "string" ? (o[k] as string) : null);
  const name = str("name"), email = str("email"), message = str("message"), topic = str("topic");
  const value = {
    name: (name ?? "").replace(CONTROL, "").replace(BIDI, "").trim(),
    email: (email ?? "").replace(CONTROL, "").replace(BIDI, "").trim(),
    message: (message ?? "").replace(/\r\n?/g, "\n").replace(CONTROL_KEEP_LINES, "").trim(),
  };
  const errors = checkContact(value);
  const hit = TOPICS.find((t) => t === topic);
  if (!hit) errors.form = "Choose a topic.";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { ...value, topic: hit! } };
}

/** the form asks for a fresh page token (GET /api/contact/token) before sending when its own is older than this: they last 2 hours */
export const TOKEN_REFRESH_MS = 90 * 60_000;

/**
 * Whether a send is worth one more try (a second later) before offering email: no answer at all (null: no connection, or none in 15 s),
 * the body too slow to arrive (408), or a server error or overload (5xx). Field errors (400) and the rest are not.
 */
export const retryable = (status: number | null) => status === null || status === 408 || status >= 500;
