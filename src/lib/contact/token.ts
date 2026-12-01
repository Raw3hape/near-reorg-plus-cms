import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// The contact form's page token (GET /api/contact/token, sent back as ct_token): it shows the message came from someone who loaded
// /contact, without cookies or friction. Never a barrier: a missing, bad or expired token only marks the message as spam ("no-token"),
// and one sent too soon after the page opened marks it "too-fast" (lib/contact/store.ts). Signed with AUTH_SECRET, so every instance
// accepts the others' tokens.
//   v1.<issued>.<started>.<nonce>.<sig>: issued is when this token was made (it expires TOKEN_TTL_MS later); started is when the page
//   first got one, carried over when the form refreshes an old token (?prev=), so a page left open overnight keeps its real fill time.

/** a token is good for 2 hours; the form asks for a fresh one after 90 minutes (lib/contact/form.ts TOKEN_REFRESH_MS) */
export const TOKEN_TTL_MS = 2 * 60 * 60_000;
/** sent sooner than this after the page got its first token: nobody fills four fields that fast */
export const MIN_FILL_MS = 2_000;
// tokens from an instance whose clock runs ahead are fine up to this much
const SKEW_MS = 60_000;

// without AUTH_SECRET (local only), a key of this process's own: tokens are then good on this instance only
const fallbackKey = randomBytes(32).toString("hex");
const sign = (payload: string) =>
  createHmac("sha256", process.env.AUTH_SECRET || fallbackKey).update(`contact-token:${payload}`).digest("base64url");

type Parsed = { issued: number; started: number };

function parse(token: unknown, now: number): Parsed | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== "v1" || !/^[0-9a-f]{32}$/.test(parts[3])) return null;
  const issued = Number(parts[1]), started = Number(parts[2]);
  if (!Number.isSafeInteger(issued) || !Number.isSafeInteger(started) || started > issued || issued > now + SKEW_MS) return null;
  const expected = Buffer.from(sign(parts.slice(0, 4).join(".")));
  const given = Buffer.from(parts[4]);
  return expected.length === given.length && timingSafeEqual(expected, given) ? { issued, started } : null;
}

/** a new token; with `prev` (an earlier one with a good signature, expired or not) it keeps that page's start */
export function issueContactToken(now = Date.now(), prev?: string | null) {
  const started = Math.min(parse(prev, now)?.started ?? now, now);
  const payload = `v1.${now}.${started}.${randomBytes(16).toString("hex")}`;
  return `${payload}.${sign(payload)}`;
}

export type TokenCheck = "ok" | "too-fast" | "expired" | "invalid" | "missing";

export function checkContactToken(token: unknown, now = Date.now()): TokenCheck {
  if (token === undefined || token === null || token === "") return "missing";
  const parsed = parse(token, now);
  if (!parsed) return "invalid";
  if (now - parsed.issued > TOKEN_TTL_MS) return "expired";
  if (now - parsed.started < MIN_FILL_MS) return "too-fast";
  return "ok";
}
