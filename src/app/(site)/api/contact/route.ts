import { siteOrigin } from "@/lib/site";
import { cleanContact } from "@/lib/contact/form";
import { limitContact, saveContactMessage } from "@/lib/contact/store";

// POST /api/contact: the contact form (components/contact/Contact.tsx) saves a message here (ContactMessage). Public, so it checks in
// this order, and nothing before the rate limit touches the database:
//   1. same origin (a browser always sends Origin on a fetch POST): the Host header, or the site's own address behind a proxy;
//   2. a JSON body of at most 10 KB (a full message is under 7 KB), with its length declared;
//   3. the honeypot (ct_extra, a field people never see): filled in, the answer is the same as a real send, and nothing is saved;
//   4. the form's own rules (lib/contact/form.ts);
//   5. a rate limit per address and a global one (lib/contact/store.ts).
// Nothing that was sent is ever echoed back. Not covered by src/proxy.ts; /api is never indexed (next.config.ts, lib/site.ts).

const MAX_BYTES = 10_000;
const HEADERS = { "Cache-Control": "no-store" };

const reply = (status: number, body: object, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...HEADERS, ...headers } });

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return false;
  let host: string;
  try { host = new URL(origin).host; } catch { return false; }
  // X-Forwarded-Host can be set by the client, so it is never trusted.
  return host === req.headers.get("host") || host === siteOrigin().host;
}

/** X-Real-IP, or the last X-Forwarded-For hop (set by Railway's proxy); same rule as the CMS's clientIp */
function clientIp(req: Request) {
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real;
  const hops = req.headers.get("x-forwarded-for")?.split(",").map((h) => h.trim()).filter(Boolean);
  return hops?.length ? hops[hops.length - 1] : null;
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return reply(403, { error: "Cross-site request blocked" });
  const type = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return reply(415, { error: "Send JSON" });
  const declared = req.headers.get("content-length");
  if (declared === null) return reply(411, { error: "Length required" });
  if (!(Number(declared) <= MAX_BYTES)) return reply(413, { error: "Message too large" });

  try {
    const text = await req.text();
    if (Buffer.byteLength(text) > MAX_BYTES) return reply(413, { error: "Message too large" });
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return reply(400, { error: "Invalid JSON" }); }

    const trap = raw && typeof raw === "object" ? (raw as Record<string, unknown>).ct_extra : undefined;
    if (typeof trap === "string" ? trap.trim() !== "" : trap !== undefined && trap !== null) {
      console.info("[contact] honeypot");
      return reply(201, { ok: true });
    }

    const clean = cleanContact(raw);
    if (!clean.ok) return reply(400, { errors: clean.errors });

    const limit = await limitContact(clientIp(req));
    if (!limit.ok) return reply(429, { error: "Too many messages. Try again later." }, { "Retry-After": String(limit.retryAfter) });

    await saveContactMessage(clean.value);
    return reply(201, { ok: true });
  } catch (error) {
    // never log what was sent: Prisma's messages can quote the data, so only the error's kind and code
    const e = error as { name?: string; code?: string };
    console.error("[contact] could not save a message:", e?.name ?? "Error", e?.code ?? "");
    return reply(500, { error: "Could not send your message" });
  }
}
