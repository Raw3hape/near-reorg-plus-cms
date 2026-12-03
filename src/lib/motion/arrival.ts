"use client";
// When a hero's isometric may start (Dec 3, 2026): after the page transition (styles/view-transitions.css: the curtain is the browser's and paints the next
// page live, so any heavy work while it rises makes it, and the drawing, stutter), then after the hero's words have come in (their intros wait for the
// transition too: lib/motion/scroll.ts), then in an idle slot. Measured before this: 4–5 frames of 100–200 ms during the curtain on every iso hero.
//   transition ends (window.__vtDone, set on `pagereveal` by the site layout) → TEXT_MS → idle → the drawing loads, draws in, then loops.
// A page opened without a transition (a reload, a link from elsewhere) waits for the words only. Never longer than MAX_MS in all.

/** the hero's words: the intros run ~1.1 s from the transition's end; the drawing comes in as they settle */
const TEXT_MS = 600;
/** however the transition goes, the drawing never waits longer than this */
const MAX_MS = 3200;

let arrival: Promise<void> | null = null, settled: Promise<void> | null = null, shown: Promise<void> | null = null;

/** resolves when the page is shown: at once, or, for a page prerendered by the layout's speculation rules (it loads and mounts unseen, before the click),
 *  when it is activated. Every time limit below counts from here, not from a mount that may have happened seconds before anyone looked. */
export function activated(): Promise<void> {
  if (shown) return shown;
  const d = typeof document === "undefined" ? null : (document as Document & { prerendering?: boolean });
  shown = d?.prerendering ? new Promise<void>((r) => d.addEventListener("prerenderingchange", () => r(), { once: true })) : Promise.resolve();
  return shown;
}

/** resolves once per page when the page transition has ended (at once without one), then an idle slot; never later than 2 s. For work that has to
 *  happen early but not under the rising curtain: the header's first frames, the dot icons' build (v3/header). */
export function afterTransition(): Promise<void> {
  if (settled) return settled;
  const vt = typeof window === "undefined" ? undefined : (window as unknown as { __vtDone?: Promise<void> }).__vtDone;
  settled = vt ? activated().then(() => Promise.race([vt.catch(() => {}).then(idle), wait(2000)])) : Promise.resolve();
  return settled;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const idle = () => new Promise<void>((r) => (typeof requestIdleCallback === "function" ? requestIdleCallback(() => r(), { timeout: 400 }) : setTimeout(r, 32)));

/** resolves once per page, when the hero's drawing may load and draw in */
export function afterArrival(): Promise<void> {
  if (arrival) return arrival;
  const vt = (window as unknown as { __vtDone?: Promise<void> }).__vtDone;
  const steps = (async () => {
    if (vt) await vt.catch(() => {});
    await wait(TEXT_MS);
    await idle();
  })();
  arrival = activated().then(() => Promise.race([steps, wait(MAX_MS)]));
  return arrival;
}
