import "server-only";
import { createHmac } from "node:crypto";
import { db } from "@/lib/blog/db";
import type { ContactInput } from "./form";

// Saving the contact form (app/(site)/api/contact/route.ts). The site must not import the CMS (src/cms), so the rate limit below is the
// same fixed-window counter as src/cms/lib/rate-limit.ts, on the same RateLimit table, with keys of its own (contact:*).

const PER_IP = { limit: 5, seconds: 10 * 60 };
// A ceiling against floods. The trade-off: someone with many addresses could close the form for an hour; messages are not lost, the
// form says to try again later.
const ALL = { limit: 100, seconds: 60 * 60 };

async function hit(key: string, windowSeconds: number) {
  const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}))
    ON CONFLICT ("key") DO UPDATE SET
      "count"   = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN now() + make_interval(secs => ${windowSeconds}) ELSE "RateLimit"."resetAt" END
    RETURNING "count", "resetAt"`;
  return rows[0];
}

/** the address is never stored as is: a keyed hash (like the CMS's hashIp), or the address itself if AUTH_SECRET is missing */
export function ipKey(ip: string) {
  const secret = process.env.AUTH_SECRET;
  const id = secret ? createHmac("sha256", secret).update(`contact-ip:${ip}`).digest("hex").slice(0, 32) : ip;
  return `contact:ip:${id}`;
}

/** one more message from `ip`: first this address's limit, then (only if it passes, so a blocked address does not use it up) the global one */
export async function limitContact(ip: string | null): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const checks: [string, { limit: number; seconds: number }][] = [...(ip ? [[ipKey(ip), PER_IP] as [string, typeof PER_IP]] : []), ["contact:all", ALL]];
  for (const [key, rule] of checks) {
    const { count, resetAt } = await hit(key, rule.seconds);
    if (count > rule.limit) return { ok: false, retryAfter: Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000)) };
  }
  return { ok: true };
}

export async function saveContactMessage(v: ContactInput) {
  await db.contactMessage.create({ data: { name: v.name, email: v.email, topic: v.topic, message: v.message }, select: { id: true } });
}
