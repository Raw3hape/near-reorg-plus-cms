import "server-only";
// The NEAR community calendar on Luma (luma.com/NEAR-community), read on the server for /community's events list. Two public sources, no key:
//   1. Luma's calendar JSON (api.lu.ma/calendar/get-items): what luma.com itself reads; undocumented, so it may change without notice.
//   2. the calendar's public iCal feed (api.lu.ma/ics/get): stable, but plain text (no cover, the place as one address line).
// [[TBD: API key]] Neither is the official API: a Luma API key (docs/sample-data.md) would make this reliable. The JSON is tried first, the feed if it fails; the result is cached ("use cache") for about an hour under the "luma-events" tag. `null` when
// neither answers, so the page can fall back to its own listing.
import { cacheLife, cacheTag } from "next/cache";
import type { Event } from "@/components/community/content";

export const LUMA_CALENDAR = "cal-Nrz4EsmLDjXvjPp";
export const LUMA_URL = "https://luma.com/NEAR-community";
// Luma answers 429 to requests without a browser-like user agent
const HEADERS = { "user-agent": "Mozilla/5.0 (compatible; near-site)" };

/** the kind shown under the title, from the event's name (Luma has no type field) */
export function kindOf(name: string): string {
  if (/hackathon|hack\b|buildathon/i.test(name)) return "Hackathon";
  if (/builder'?s? night/i.test(name)) return "Builder night";
  if (/workshop|bootcamp|office hours|masterclass/i.test(name)) return "Workshop";
  if (/meetup|mixer|networking|happy hour|drinks|social|breakfast|brunch|dinner/i.test(name)) return "Meetup";
  if (/summit|conference|forum|nearcon/i.test(name)) return "Conference";
  return "Event";
}

/** "Dec 2" and "2026-12-02", in the event's own time zone (a 01:00 start in Seoul is that day there) */
export function dateOf(startIso: string, tz?: string): { date: string; dateIso: string } {
  const d = new Date(startIso);
  const zone = tz && isZone(tz) ? tz : "UTC";
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: zone }).format(d);
  const dateIso = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: zone }).format(d);
  return { date, dateIso };
}
const isZone = (tz: string) => { try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; } };

// a place name worth printing: Latin script only (Luma gives some cities in the local script, e.g. Dubai as "دبي"), else the country
const latin = (s?: string | null) => (s && /^[\p{Script=Latin}\p{N}\s.,'’()-]+$/u.test(s.trim()) ? s.trim() : "");

/* ───────────────────────── 1 · the calendar JSON ───────────────────────── */
type LumaGeo = { city?: string; city_state?: string; country?: string; full_address?: string } | null;
type LumaEntry = { event?: { name?: string; start_at?: string; timezone?: string; url?: string; location_type?: string; geo_address_info?: LumaGeo } };

export function fromJson(entries: LumaEntry[]): Event[] {
  return entries.flatMap(({ event: e }) => {
    if (!e?.name || !e.start_at || !e.url) return [];
    const g = e.geo_address_info;
    const city = e.location_type === "online" ? "Online" : latin(g?.city) || latin(g?.country) || "";
    return [{ title: e.name.trim(), city, ...dateOf(e.start_at, e.timezone), kind: kindOf(e.name), href: `https://luma.com/${e.url}` }];
  });
}

// "future": soonest first; "past": most recent first
async function viaJson(period: "future" | "past", limit: number): Promise<Event[]> {
  const url = `https://api.lu.ma/calendar/get-items?calendar_api_id=${LUMA_CALENDAR}&period=${period}&pagination_limit=${limit}`;
  const r = await fetch(url, { headers: { ...HEADERS, accept: "application/json" } });
  if (!r.ok) throw new Error(`luma json ${r.status}`);
  const body = (await r.json()) as { entries?: LumaEntry[] };
  if (!Array.isArray(body.entries)) throw new Error("luma json: no entries");
  return fromJson(body.entries);
}

/* ───────────────────────── 2 · the iCal feed ───────────────────────── */
// unescapes an iCal text value (RFC 5545 3.3.11)
const icsText = (v: string) => v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
// "20261202T130000Z" → ISO
const icsDate = (v: string) => {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(v.trim());
  if (!m) return null;
  const [, y, mo, d, h = "00", mi = "00", s = "00"] = m;
  return `${y}-${mo}-${d}T${h}:${mi}:${s}Z`;
};

/** the feed's upcoming events (soonest first) and past ones (most recent first) */
export function icsEvents(ics: string, now = Date.now()): Calendar {
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);   // unfold, then one property per line
  const out: (Event & { at: number })[] = [];
  let cur: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") { cur = {}; continue; }
    if (line === "END:VEVENT") {
      const e = cur; cur = null;
      const start = e?.DTSTART && icsDate(e.DTSTART), name = e?.SUMMARY && icsText(e.SUMMARY);
      if (!e || !start || !name || e.STATUS === "CANCELLED") continue;
      const at = Date.parse(start);
      if (Number.isNaN(at)) continue;
      const href = /https:\/\/(?:luma\.com|lu\.ma)\/[\w-]+/.exec(icsText(e.DESCRIPTION ?? ""))?.[0] ?? LUMA_URL;
      const loc = icsText(e.LOCATION ?? "");
      // a luma.com link stands in for an address the host keeps private until you register: no place then, rather than "Online"
      const city = !loc || /^https?:\/\/(?:luma\.com|lu\.ma)\//.test(loc) ? "" : /^https?:/.test(loc) ? "Online" : latin(loc.split(",").pop());
      out.push({ title: name.trim(), city, ...dateOf(start), kind: kindOf(name), href, at });
    }
    if (!cur) continue;
    const i = line.indexOf(":"); if (i < 0) continue;
    const key = line.slice(0, i).split(";")[0];   // DTSTART;TZID=… → DTSTART
    cur[key] = line.slice(i + 1);
  }
  const strip = (e: Event & { at: number }): Event => { const { at, ...rest } = e; void at; return rest; };
  return {
    upcoming: out.filter((e) => e.at >= now).sort((a, b) => a.at - b.at).map(strip),
    past: out.filter((e) => e.at < now).sort((a, b) => b.at - a.at).map(strip),
  };
}
/** the feed's upcoming events, soonest first */
export const fromIcs = (ics: string, now = Date.now()) => icsEvents(ics, now).upcoming;

async function viaIcs(): Promise<Calendar> {
  const r = await fetch(`https://api.lu.ma/ics/get?entity=calendar&id=${LUMA_CALENDAR}`, { headers: HEADERS });
  if (!r.ok) throw new Error(`luma ics ${r.status}`);
  return icsEvents(await r.text());
}

export type Calendar = { upcoming: Event[]; past: Event[] };
/** below this many upcoming events, the list also shows the most recent past ones */
export const FEW = 4;
export const PAST = 3;

/** keeps `limit` upcoming events; when there are fewer than FEW, the PAST most recent past events too (tagged `past`), else none */
export function pick({ upcoming, past }: Calendar, limit: number): Calendar {
  const up = upcoming.slice(0, limit);
  return { upcoming: up, past: up.length < FEW ? past.slice(0, PAST).map((e) => ({ ...e, past: true as const })) : [] };
}

/** the calendar's next `limit` events and, when they are few, its latest past ones; null when Luma can't be read */
export async function lumaEvents(limit = 6): Promise<Calendar | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("luma-events");
  try {
    const upcoming = await viaJson("future", limit);
    let past = upcoming.length < FEW ? await viaJson("past", PAST) : [];
    // the JSON's past page can come back short (two where the feed has more): topped up from the feed, without repeats
    if (upcoming.length < FEW && past.length < PAST) {
      const seen = new Set(past.map((e) => e.title.toLowerCase()));
      try { past = [...past, ...(await viaIcs()).past.filter((e) => !seen.has(e.title.toLowerCase()))]; }
      catch (e) { console.error("[community] Luma iCal feed could not be read for the past events", e); }
    }
    return pick({ upcoming, past }, limit);
  } catch (e) { console.error("[community] Luma JSON could not be read; trying the iCal feed", e); }
  try { return pick(await viaIcs(), limit); }
  catch (e) { console.error("[community] Luma iCal feed could not be read; showing the page's own listing", e); }
  return null;
}
