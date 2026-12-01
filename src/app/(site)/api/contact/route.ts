import { siteOrigin } from "@/lib/site";
import { cleanContact } from "@/lib/contact/form";
import { readBody } from "@/lib/contact/body";
import { saveContactMessage, screenContact } from "@/lib/contact/store";

// POST /api/contact: the contact form (components/contact/Contact.tsx) saves a message here (ContactMessage). Public. No limits for
// people: it never answers 429, and a person never gets a fake success for a message that was not saved. In this order, and only the
// last step touches the database:
//   1. same origin (a browser always sends Origin on a fetch POST): the Host header, or the site's own address behind a proxy;
//   2. a JSON body of at most 10 KB (a full message is under 7 KB), with its length declared, read only up to that and only for 5 s
//      (lib/contact/body.ts; 408 past it, which the form retries, then offers email);
//   3. the form's own rules (lib/contact/form.ts), which the form checks first: 400 with the field errors. A bot that filled the
//      honeypot (ct_extra, a field people never see) gets 201 instead, and nothing is saved;
//   4. screening in memory (lib/contact/store.ts): spam (the honeypot, no page token (ct_token), bursts, many links …) is saved and
//      marked for the CMS's Spam view; duplicates and floods that do not look like a person are dropped (201, not written);
//   5. the write. Under a flood only priority messages are written; one that cannot be, past the hard cap, gets 503 (the form's email
//      fallback), never a fake 201.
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

/** X-Real-IP, or the last X-Forwarded-For hop; same rule as the CMS's clientIp. Railway's edge sets X-Real-IP to the client's address
 *  (docs.railway.com/networking/public-networking/specs-and-limits). */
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
    const text = await readBody(req, MAX_BYTES);
    if (text === "timeout") return reply(408, { error: "The message took too long to arrive" });
    if (text === "too-large") return reply(413, { error: "Message too large" });
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return reply(400, { error: "Invalid JSON" }); }

    const fields = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const trap = fields.ct_extra;
    const honeypot = typeof trap === "string" ? trap.trim() !== "" : trap !== undefined && trap !== null;

    const clean = cleanContact(raw);
    if (!clean.ok) return honeypot ? reply(201, { ok: true }) : reply(400, { errors: clean.errors });

    const verdict = screenContact(clean.value, clientIp(req), { honeypot, token: fields.ct_token });
    if (!verdict.drop && (await saveContactMessage(clean.value, verdict)) === "unavailable") {
      return reply(503, { error: "Could not send your message" }, { "Retry-After": "60" });
    }
    return reply(201, { ok: true });
  } catch (error) {
    // never log what was sent: Prisma's messages can quote the data, so only the error's kind and code
    const e = error as { name?: string; code?: string };
    console.error("[contact] could not save a message:", e?.name ?? "Error", e?.code ?? "");
    return reply(500, { error: "Could not send your message" });
  }
}
