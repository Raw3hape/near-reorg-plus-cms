import "server-only";

/**
 * A slow body holds a connection open (slowloris): a browser sends the form's ≤10 KB at once, even on a poor mobile network, so a body
 * that has not fully arrived after 5 seconds is dropped (408; the form retries once, then offers to send the message by email).
 */
export const BODY_DEADLINE_MS = 5_000;

/** the body as text; "too-large" as soon as it passes `max` bytes (whatever Content-Length said), "timeout" past the deadline */
export async function readBody(req: Request, max: number, deadlineMs = BODY_DEADLINE_MS): Promise<string | "too-large" | "timeout"> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"timeout">((done) => { timer = setTimeout(() => done("timeout"), deadlineMs); });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const next = await Promise.race([reader.read(), late]);
      if (next === "timeout") { void reader.cancel().catch(() => {}); return "timeout"; }
      if (next.done) break;
      size += next.value.byteLength;
      if (size > max) { void reader.cancel().catch(() => {}); return "too-large"; }
      chunks.push(next.value);
    }
  } finally {
    clearTimeout(timer);
  }
  return Buffer.concat(chunks).toString("utf8");
}
