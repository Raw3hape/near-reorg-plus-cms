// The homepage's Stack turns in 3D as it forms (D337). Lawrence, 2 Dec 2026: "they just rotate to the original angle of rotation as all the pieces come
// down (the rotation happens while it forms). once the pieces all land, we are at the original rotation position and no more rotation happens at all."
// So the turn runs on the build's own clock, not the scroll: from YAW.from as the pillar starts to drop, to the drawing's own pose (45°), nearly there
// as the last ring's outline lands (FORM_MS later) and settling with a long ease-out (TURN_MS, D338); then it holds 45° whatever the scroll does (the rings filling on their rows don't turn it).
// Gone (every piece taken away, scrolled back above the band, and faded), it is back at YAW.from for the next time it forms. Reduced motion: 45°.
// Before (D334–D336): it turned with the scroll, r44's way, 12° (22°) → 45° → 58° (68°) across the pinned band. The turn itself (camera and lights
// orbiting together, the pointer found on the 3D model) is as D334 made it: ./matte/gl.ts, ./matte/pick.ts.

/* from: the start (D336: "start more counter rotated", 12°); rest: the drawing's own pose */
export const YAW = { from: 12, rest: 45 } as const;
/* the band's pin (v1/stack/motion.ts: 1.8 screens, from the band's top at the screen's top) and when it pins (StackArtV7's PINNED) */
export const PIN = 1.8;
/* the rings fill on the pin's progress (0: pinned, 1: the pin ends), each with its row (StackArtV7, D335) */
export const RINGS = [0.255, 0.505, 0.755] as const;
/* the rings' outlines (D335): the first at two thirds of the pillar's drop (5 x 88 ms + .88 s = 1.32 s), the others .2 s apart; a ring fills no sooner
   than .42 s after its outline came */
export const WIRE = { at: 880, gap: 200, fill: 420 } as const;
/* formed: the last outline landed (its drop .96 s: stack-v7.css), 2.24 s after the pillar started */
export const FORM_MS = WIRE.at + 2 * WIRE.gap + 960;

/* the turn's own length and curve (Lawrence, 2 Dec: "have it have an ease out of the rotation" as it settles at 45°): it starts gently with the pillar
   and slows over a long tail, cubic-bezier(.3, 0, .1, 1), running .9 s past the forming, so most of it is done as the last outline lands and the last
   few degrees glide into 45° (D338). Before: a smoothstep that stopped exactly as it formed. */
export const TURN_MS = FORM_MS + 900;
export const TURN_EASE = [0.3, 0, 0.1, 1] as const;

/* cubic-bezier(x1, y1, x2, y2) at progress t, as CSS draws it: solve x(u) = t for u (Newton, then bisection), return y(u) */
function bezier(t: number, [x1, y1, x2, y2]: readonly [number, number, number, number]): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (u: number) => ((ax * u + bx) * u + cx) * u, dX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;
  let u = t;
  for (let i = 0; i < 8; i++) { const e = X(u) - t, d = dX(u); if (Math.abs(e) < 1e-7) break; if (Math.abs(d) < 1e-6) break; u -= e / d; }
  if (!(u >= 0 && u <= 1) || Math.abs(X(u) - t) > 1e-6) { let lo = 0, hi = 1; u = t; for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; if (X(u) < t) lo = u; else hi = u; } }
  return ((ay * u + by) * u + cy) * u;
}

/** the turn, in degrees, ms after the pillar started to drop (null: not formed, nothing there) */
export function yawForming(ms: number | null): number {
  if (ms === null) return YAW.from;
  return YAW.from + (YAW.rest - YAW.from) * bezier(ms / TURN_MS, TURN_EASE);
}

/* by the drawing's svg: its build's clock (StackArtV7 puts it here, StackMatteV7 reads it), ms since the pillar started to drop, null while nothing is there */
export const FORMS = new WeakMap<SVGSVGElement, () => number | null>();
