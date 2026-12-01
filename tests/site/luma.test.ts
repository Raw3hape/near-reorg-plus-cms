import { describe, expect, it } from "vitest";
import { dateOf, fromIcs, fromJson, icsEvents, kindOf, pick } from "@/lib/events/luma";

describe("luma events", () => {
  it("names the kind from the title", () => {
    expect(kindOf("Agents & Intents Hackathon")).toBe("Hackathon");
    expect(kindOf("NEAR Networking Mixer @ Blockchain Life Dubai")).toBe("Meetup");
    expect(kindOf("NEAR Builder Night Lisbon")).toBe("Builder night");
    expect(kindOf("Chain Signatures Workshop")).toBe("Workshop");
    expect(kindOf("Something else")).toBe("Event");
  });

  it("dates an event in its own time zone", () => {
    expect(dateOf("2026-12-01T16:30:00.000Z", "Asia/Seoul")).toEqual({ date: "Dec 2", dateIso: "2026-12-02" });
    expect(dateOf("2026-12-01T16:30:00.000Z", "Not/AZone")).toEqual({ date: "Dec 1", dateIso: "2026-12-01" });
  });

  it("maps the calendar JSON, keeping Latin place names only", () => {
    const out = fromJson([
      { event: { name: "NEAR Networking Mixer @ Blockchain Life Dubai", start_at: "2026-12-02T13:00:00.000Z", timezone: "Asia/Dubai", url: "near-dubai",
        geo_address_info: { city: "دبي", country: "United Arab Emirates" } } },
      { event: { name: "Online Office Hours", start_at: "2026-12-03T13:00:00.000Z", url: "oh", location_type: "online" } },
      { event: { name: "No url" } },
    ]);
    expect(out).toEqual([
      { title: "NEAR Networking Mixer @ Blockchain Life Dubai", city: "United Arab Emirates", date: "Dec 2", dateIso: "2026-12-02", kind: "Meetup", href: "https://luma.com/near-dubai" },
      { title: "Online Office Hours", city: "Online", date: "Dec 3", dateIso: "2026-12-03", kind: "Workshop", href: "https://luma.com/oh" },
    ]);
  });

  it("reads the iCal feed: future events only, soonest first, unfolded", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT", "DTSTART:20270116T090000Z", "SUMMARY:NEAR Winter Hackathon", "DESCRIPTION:Get up-to-date information at: https://luma.com/winter", " hack\\n\\nHosted by NEAR",
      "LOCATION:Gangnam-gu\\, Seoul\\, South Korea", "END:VEVENT",
      "BEGIN:VEVENT", "DTSTART:20231109T083000Z", "SUMMARY:Old breakfast", "END:VEVENT",
      "BEGIN:VEVENT", "DTSTART:20261210T180000Z", "SUMMARY:Berlin meetup", "LOCATION:https://zoom.us/j/1", "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const out = fromIcs(ics, Date.parse("2026-12-01T00:00:00Z"));
    expect(out.map((e) => [e.title, e.city, e.date, e.kind, e.href])).toEqual([
      ["Berlin meetup", "Online", "Dec 10", "Meetup", "https://luma.com/NEAR-community"],
      ["NEAR Winter Hackathon", "South Korea", "Jan 16", "Hackathon", "https://luma.com/winterhack"],
    ]);
  });

  it("adds the three latest past events when fewer than four are coming", () => {
    const ev = (title: string) => ({ title, city: "", date: "Dec 1", dateIso: "2026-12-01", kind: "Event", href: "https://luma.com/" + title });
    const past = ["p1", "p2", "p3", "p4"].map(ev);
    const few = pick({ upcoming: ["u1", "u2"].map(ev), past }, 6);
    expect(few.upcoming.map((e) => e.title)).toEqual(["u1", "u2"]);
    expect(few.past.map((e) => [e.title, e.past])).toEqual([["p1", true], ["p2", true], ["p3", true]]);
    const many = pick({ upcoming: ["u1", "u2", "u3", "u4", "u5", "u6", "u7"].map(ev), past }, 6);
    expect([many.upcoming.length, many.past.length]).toEqual([6, 0]);
  });

  it("splits the iCal feed into upcoming and past (most recent first)", () => {
    const ics = ["BEGIN:VEVENT", "DTSTART:20231109T083000Z", "SUMMARY:Older", "END:VEVENT",
      "BEGIN:VEVENT", "DTSTART:20261111T180000Z", "SUMMARY:Recent", "END:VEVENT",
      "BEGIN:VEVENT", "DTSTART:20261202T130000Z", "SUMMARY:Next", "END:VEVENT"].join("\n");
    const { upcoming, past } = icsEvents(ics, Date.parse("2026-12-01T00:00:00Z"));
    expect(upcoming.map((e) => e.title)).toEqual(["Next"]);
    expect(past.map((e) => e.title)).toEqual(["Recent", "Older"]);
  });
});
