// The Protocol hero's drawing, loaded after the arrival (HeroShards.tsx renders its box; shared/iso/ArrivingIso.tsx loads this, draws it in, then loops):
// the Figma art (1279:9272, ./hero-shards-art.ts) and its ambient loop: the sharded protocol, many lanes working in parallel and settling into one chain
// (the long block). Self-running, no scroll or pointer (src/lib/motion/loop.ts). One loop of T = 60 s:
//   - the cubes glide along their lanes like a conveyor, every lane at a pace of its own, clearly out of step with its neighbours (Nikita, Dec 7: the
//     lanes read as one synchronised belt and too slow; now the slowest lane runs at 47 drawing units a second, the fastest at 78, ~20 % livelier on
//     average than the Dec 3 loop). Lane k runs LANES[k].laps whole laps of LANES[k].len drawing units per T, so every cube is back on its Figma place
//     at T. A cube fades in at the lane's back end with a small drop onto the slab, and fades out at its front end; past the end it travels hidden for
//     a moment (each lane's own length, so the returns do not line up either) before it comes round again. Cubes on one lane share its pace and never
//     come close enough to overlap, so the drawing's painter's order holds;
//   - a mint cube that reaches its lane's end (the block's edge) settles into the chain: as it fades, its lane's slot on the block lights mint and
//     dims again; on lane 4, the slot with the coin, the coin lifts out of its slot and lands instead. Lane 4 carries two mint cubes, so its coin hops
//     twice a lap; the settles fall where each lane's pace brings them.
// At t = 0 every cube is where Figma has it and nothing is lit, so the art as drawn is the loop's first frame and the reduced-motion still (ArrivingIso).
// The set-up reads only the markup's data attributes (no layout reads).
import { cyc, ramp, setO, setT, type Loop } from "@/lib/motion/loop";
import { HERO_SHARDS as ART } from "./hero-shards-art";

export { ART };

const T = 60;
const C = Math.cos(Math.PI / 6);                 // the lanes run along (C, 0.5) in the drawing
const S0 = 22, SPAN = 478, FADE = 32;            // a cube shows from s = S0 to S0 + SPAN (its centre; the lane is 522.4 long, a cube 53.6)
/** lane k's conveyor: `laps` whole laps of `len` drawing units per T (SPAN shown, the rest hidden); its pace is laps * len / T units a second */
const LANES: { laps: number; len: number }[] = [
  { laps: 0, len: 1 },
  { laps: 6, len: 580 },                         // 58 u/s
  { laps: 7, len: 634 },                         // 74
  { laps: 5, len: 564 },                         // 47
  { laps: 6, len: 640 },                         // 64, the coin's lane
  { laps: 5, len: 624 },                         // 52
  { laps: 8, len: 585 },                         // 78
  { laps: 6, len: 610 },                         // 61
];
const DROP = 10;                                 // how far a cube drops onto the slab as it fades in
const LIFT = 26;                                 // how high the coin lifts out of its slot
const SETTLE_AT = SPAN - FADE / 2;               // a mint cube settles as it is half faded out
const PRE = 0.1, POST = 1.45;                    // its slot's glow (or the coin's hop): from PRE s before the settle to POST s after it

export function make(root: SVGSVGElement): Loop | null {
  const q = (s: string, el: ParentNode = root) => el.querySelector<SVGGElement>(s);
  const cubes = [...root.querySelectorAll<SVGGElement>("[data-cube]")].map((el) => {
    const lane = Number(el.dataset.lane), { laps, len } = LANES[lane] ?? LANES[0];
    return { el, lane, laps, len, v: (laps * len) / T, p0: Number(el.dataset.s) - S0, green: el.dataset.cube === "g", p: 0 };
  });
  if (!cubes.length) return null;
  const lanes = [1, 2, 3, 4, 5, 6, 7].map((k) => ({ slot: q(`[data-n="slot-${k}"] [data-n="slot-glow"]`), settlers: cubes.filter((c) => c.green && c.lane === k) }));
  const coin = q('[data-n="coin"]');
  // a mint cube's settle beat, 0..1..0: from PRE s before it reaches SETTLE_AT to POST s after (u = seconds since it last passed there)
  const beat = (c: (typeof cubes)[number]) => {
    const lap = T / c.laps;
    let u = ((((c.p - SETTLE_AT) % c.len) + c.len) % c.len) / c.v;
    if (u > lap - PRE) u -= lap;
    return u < -PRE || u > POST ? 0 : Math.sin(Math.PI * ((u + PRE) / (PRE + POST))) ** 2;
  };

  return {
    T,
    frame(t) {
      for (const c of cubes) {
        const p = (c.p = c.len * cyc(t, T, c.p0 / c.len, c.laps));
        if (p > SPAN) { setO(c.el, 0); continue; }
        const inn = ramp(p, 0, FADE), d = p - c.p0;
        setO(c.el, inn * (1 - ramp(p, SPAN - FADE, SPAN)));
        setT(c.el, `translate(${(C * d).toFixed(2)}px, ${(0.5 * d - DROP * (1 - inn)).toFixed(2)}px)`);
      }
      let lift = 0;
      lanes.forEach((l, i) => {
        let s = 0;
        for (const c of l.settlers) s += beat(c);
        if (i === 3) lift = Math.min(1, s); else setO(l.slot, Math.min(1, s) * 0.9);
      });
      setT(coin, `translate(0px, ${(-LIFT * lift).toFixed(2)}px)`);
    },
    // back to the art as drawn, so a second mount (React's dev double effect) starts from the same markup
    reset() { root.innerHTML = ART.svg; },
  };
}
