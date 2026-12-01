import { connection } from "next/server";
import { issueContactToken } from "@/lib/contact/token";

// GET /api/contact/token: the contact form's page token (lib/contact/token.ts), fetched when the form mounts, so /contact itself stays
// static. ?prev=<an older token> keeps that page's start time (the form refreshes a token older than 90 minutes before sending).
// Costs one HMAC; never cached. Not a barrier: the endpoint that saves messages accepts a message without a token (as spam).
export async function GET(req: Request) {
  await connection();
  const prev = new URL(req.url).searchParams.get("prev");
  return Response.json({ token: issueContactToken(Date.now(), prev) }, { headers: { "Cache-Control": "no-store" } });
}
