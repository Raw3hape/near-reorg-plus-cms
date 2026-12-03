"use client";
// The isometric drawings' ambient loops (the Dec 2 review: every hero / section drawing moves on its own, softly, in a seamless loop; no scroll, no pointer).
// One shared requestAnimationFrame drives every mounted loop. A loop only advances while its drawing is on screen and the tab is visible; its clock is
// its own (paused time is not counted), so it picks up where it stopped instead of jumping. Each loop has a period T: frame(t) gets t in [0, T), and
// frame(0) must equal frame(T) (write the motion with cyc()/wave() below, or phases that end where they start). With reduced motion nothing runs: the
// server-rendered SVG, which is the Figma art as drawn, is the one static state.
import { useEffect, type RefObject } from "react";

export type Loop = {
  /** the loop's period in seconds */
  T: number;
  /** draw the drawing at t seconds into the loop (0 <= t < T) */
  frame(t: number): void;
  /** put the drawing back as drawn (called on dispose and when reduced motion turns on) */
  reset?(): void;
};

type Entry = { loop: Loop; el: Element; on: boolean; t: number };
const live = new Set<Entry>();
let raf = 0, last = 0;

function tick(now: number) {
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;   // a long frame (tab switch, debugger) counts as 0.1 s at most
  last = now;
  let any = false;
  for (const e of live) {
    if (!e.on) continue;
    any = true;
    e.t = (e.t + dt) % e.loop.T;
    e.loop.frame(e.t);
  }
  raf = any ? requestAnimationFrame(tick) : 0;
  if (!any) last = 0;
}
function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } }

let vis = false;
function watchVisibility() {
  if (vis) return; vis = true;
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; } else wake(); });
}

const reduced = () => prefersReducedMotion();

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-rm");

/** runs `loop` on `el` (from its frame(0)) while `el` is on screen; returns the stop. ArrivingIso starts its loop with it once the drawing has drawn in. */
export function runLoop(el: Element, loop: Loop): () => void {
  watchVisibility();
  const e: Entry = { loop, el, on: false, t: 0 };
  live.add(e);
  loop.frame(0);
  const io = new IntersectionObserver(([en]) => { e.on = en.isIntersecting; if (e.on) wake(); }, { rootMargin: "120px 0px" });
  io.observe(el);
  return () => { io.disconnect(); live.delete(e); loop.reset?.(); };
}

/** runs `make(root)`'s loop while `ref`'s element is on screen. `make` is called once, after mount, with the element (query your groups in it). */
export function useLoop<E extends Element>(ref: RefObject<E | null>, make: (root: E) => Loop | null) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    const loop = make(el);
    if (!loop) return;
    return runLoop(el, loop);
    // `make` is a module-level function in every caller; it never changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}

/* ─────────────── loop-safe helpers (all periodic in T, so frame(0) === frame(T)) ─────────────── */
const TAU = Math.PI * 2;
/** the loop's phase 0..1, shifted by `ph` (0..1) and running `k` whole times per loop */
export const cyc = (t: number, T: number, ph = 0, k = 1) => (((t / T) * k + ph) % 1 + 1) % 1;
/** a smooth wave -1..1 with `k` whole periods per loop, offset by `ph` (0..1) */
export const wave = (t: number, T: number, ph = 0, k = 1) => Math.sin(TAU * ((t / T) * k + ph));
/** a soft bump 0..1..0 over the phase window [a, b] of a 0..1 phase p (0 outside it); with a > b the window wraps round 1 */
export function bump(p: number, a: number, b: number) {
  const span = b > a ? b - a : 1 - a + b;
  let u = p - a; if (u < 0) u += 1;
  if (u > span) return 0;
  return Math.sin(Math.PI * (u / span)) ** 2;
}
/** 0..1 as p crosses [a, b] (clamped, eased in-out) */
export const ramp = (p: number, a: number, b: number) => { const u = Math.min(1, Math.max(0, (p - a) / (b - a))); return u * u * (3 - 2 * u); };
/** writes a transform only when it changed (string compare is far cheaper than a style recalc) */
export function setT(el: Element | null | undefined, v: string) {
  if (!el) return;
  const s = (el as SVGElement).style;
  if (s.transform !== v) s.transform = v;
}
export function setO(el: Element | null | undefined, v: number) {
  if (!el) return;
  const s = (el as SVGElement).style, o = v.toFixed(3);
  if (s.opacity !== o) s.opacity = o;
}
