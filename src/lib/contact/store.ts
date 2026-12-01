import "server-only";
import { createHash, createHmac } from "node:crypto";
import { db } from "@/lib/blog/db";
import type { ContactInput } from "./form";
import { contentSignals, type SpamReason } from "./spam";
import { checkContactToken } from "./token";

// Saving the contact form (app/(site)/api/contact/route.ts). The rule is: no limits for people, and a person never silently loses a
// message. What looks like spam is saved too, marked (spam, spamReason) for the CMS's Spam view. The only thing guarded is the server:
// under a flood, only what looks like a person ("priority": the first from its address in 10 minutes, a good page token, no spam
// signal of its own) is still written; the rest is answered exactly like a success and not written ("shed"), so a bot learns nothing.
// Past a hard cap even priority stops, and that one is told (503: the form offers to send it by email instead).
// Every count lives in this instance's memory (no database round trip per request). With several instances they are approximate,
// which is fine: they only sort messages and shed floods.

/** classification: still saved, still 201 */
export const SPAM_RULES = {
  // more than 5 from one address in 10 minutes: a person writes one, maybe a correction or two
  burst: { limit: 5, ms: 10 * 60_000 },
  // more than 100 in an hour on this instance: the form gets a few a day; a surge is a campaign or a botnet
  surge: { limit: 100, ms: 60 * 60_000 },
} as const;

/**
 * Load shedding. Set far above anything people do, even behind one address (an office NAT, an event's wifi after "write to us now" on
 * stage): filling the form takes a minute, so 60 a minute from one address is a script. Priority messages are written through all of
 * it up to the hard cap; past it (3× the breaker: an attack that also gets past the priority test) a priority message gets 503 and the
 * form's email fallback, never a fake success.
 */
export const SHED_RULES = {
  // more from one address in a minute: not written unless priority (it never is: priority is the first in 10 minutes)
  ipPerMinute: 60,
  // the same email and message again within an hour: the first one is saved, so dropping the copy loses nothing (201, not written)
  duplicateMs: 60 * 60_000,
  // the breaker: past this many writes a minute on the instance, only priority messages are written
  writesPerMinute: 600,
  // the hard cap: past this, nothing is written; priority messages get 503
  hardWritesPerMinute: 1_800,
} as const;

/** each in-memory map holds at most this many keys; past it, the oldest window goes first */
export const MAX_KEYS = 10_000;

/** fixed-window counters per key, in memory, with a hard size cap (Map keeps insertion order: a restarted window moves to the end) */
export class WindowCounter {
  private map = new Map<string, { count: number; resetAt: number }>();
  constructor(private windowMs: number, private maxKeys = MAX_KEYS) {}

  /** one more for `key`; returns the count in its current window */
  hit(key: string, now = Date.now()) {
    let entry = this.map.get(key);
    if (!entry || entry.resetAt <= now) {
      if (entry) this.map.delete(key);
      else if (this.map.size >= this.maxKeys) this.map.delete(this.map.keys().next().value!);
      entry = { count: 0, resetAt: now + this.windowMs };
      this.map.set(key, entry);
    }
    return ++entry.count;
  }

  /** the count in `key`'s current window, without counting */
  peek(key: string, now = Date.now()) {
    const entry = this.map.get(key);
    return entry && entry.resetAt > now ? entry.count : 0;
  }

  get size() { return this.map.size; }
}

const perMinute = new WindowCounter(60_000);
const burst = new WindowCounter(SPAM_RULES.burst.ms);
const surge = new WindowCounter(SPAM_RULES.surge.ms, 1);
const seen = new WindowCounter(SHED_RULES.duplicateMs);
const writes = new WindowCounter(60_000, 1);
// messages that could not be written (503, or the database failed): the form's retry of one keeps its priority
const refused = new WindowCounter(SPAM_RULES.burst.ms);

/** the address is never kept as is: a keyed hash (like the CMS's hashIp), or the address itself if AUTH_SECRET is missing */
export function ipKey(ip: string) {
  const secret = process.env.AUTH_SECRET;
  const id = secret ? createHmac("sha256", secret).update(`contact-ip:${ip}`).digest("hex").slice(0, 32) : ip;
  return `contact:ip:${id}`;
}

export type Shed = "ip-rate" | "duplicate" | "breaker" | "hard-cap";
export type Save = { drop: false; priority: boolean; spam: boolean; spamReason: string | null; fingerprint: string };
export type Verdict = { drop: Shed } | Save;

/**
 * What to do with a valid message: drop it (201, not written) or save it, as spam or not, with or without priority. Counts it; writes
 * nothing. `token` is the form's ct_token (lib/contact/token.ts): only a signal, never a reason to refuse.
 */
export function screenContact(v: ContactInput, ip: string | null, sent: { honeypot: boolean; token?: unknown }, now = Date.now()): Verdict {
  const id = ip ? ipKey(ip) : null;
  const flood = id ? perMinute.hit(id, now) > SHED_RULES.ipPerMinute : false;
  const fingerprint = createHash("sha256").update(`${v.email.toLowerCase()}\n${v.message}`).digest("hex");
  if (seen.peek(fingerprint, now)) return shedding("duplicate", now);

  const reasons: SpamReason[] = [];
  if (sent.honeypot) reasons.push("honeypot");
  const token = checkContactToken(sent.token, now);
  if (token === "too-fast") reasons.push("too-fast");
  else if (token !== "ok") reasons.push("no-token");
  const fromIp = id ? burst.hit(id, now) : 1;
  if (fromIp > SPAM_RULES.burst.limit) reasons.push("burst");
  reasons.push(...contentSignals(v));
  // a surge says nothing about this message, so it does not cost it its priority
  const priority = reasons.length === 0 && (fromIp === 1 || refused.peek(fingerprint, now) > 0);
  if (surge.hit("all", now) > SPAM_RULES.surge.limit) reasons.push("surge");

  if (flood && !priority) return shedding("ip-rate", now);
  return { drop: false, priority, spam: reasons.length > 0, spamReason: reasons.length ? reasons.join(",") : null, fingerprint };
}

/**
 * Writes the message, unless the instance is flooded: past the breaker only priority messages are written, past the hard cap none.
 * "saved"; "shed" (answer 201 all the same); "unavailable" (a priority message that could not be written: answer 503). Throws if the
 * database does.
 */
export async function saveContactMessage(v: ContactInput, verdict: Save, now = Date.now()): Promise<"saved" | "shed" | "unavailable"> {
  const written = writes.peek("all", now);
  if (written >= SHED_RULES.hardWritesPerMinute) {
    shedding(verdict.priority ? "hard-cap" : "breaker", now);
    if (!verdict.priority) return "shed";
    refused.hit(verdict.fingerprint, now);
    return "unavailable";
  }
  if (written >= SHED_RULES.writesPerMinute && !verdict.priority) { shedding("breaker", now); return "shed"; }
  writes.hit("all", now);
  try {
    await db.contactMessage.create({
      data: { name: v.name, email: v.email, topic: v.topic, message: v.message, spam: verdict.spam, spamReason: verdict.spamReason },
      select: { id: true },
    });
  } catch (error) {
    refused.hit(verdict.fingerprint, now);
    throw error;
  }
  // only once it is saved: a send that failed must be able to come again (the form retries once)
  seen.hit(verdict.fingerprint, now);
  purgeRateLimits(now);
  return "saved";
}

// One log line per kind and minute, never what was sent: the first of the minute, with how many the last logged minute had.
const shedLog = new Map<Shed, { minute: number; count: number }>();
function shedding(kind: Shed, now: number): { drop: Shed } {
  const minute = Math.floor(now / 60_000);
  const last = shedLog.get(kind);
  if (last?.minute === minute) last.count++;
  else {
    const what = kind === "hard-cap" ? "answered 503, not saved" : "answered as sent, not saved";
    console.warn(`[contact] shedding (${kind}): ${what}${last ? `; ${last.count} in the last logged minute` : ""}`);
    shedLog.set(kind, { minute, count: 1 });
  }
  return { drop: kind };
}
// RateLimit housekeeping (src/cms/lib/rate-limit.ts purgeExpiredRateLimits, which the site cannot import): expired rows of any key,
// at most once every 10 minutes per instance, after a save, never awaited.
const PURGE_EVERY = 10 * 60_000;
let lastPurge = 0;
function purgeRateLimits(now: number) {
  if (now - lastPurge < PURGE_EVERY) return;
  lastPurge = now;
  db.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < now()`.then(() => {}, (error: { name?: string; code?: string }) => {
    console.error("[contact] RateLimit purge failed:", error?.name ?? "Error", error?.code ?? "");
  });
}
