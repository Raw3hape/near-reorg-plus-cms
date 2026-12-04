"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { VIEWBOX, PILLAR, CUBES, INTENTS, COM, AI, COVERS, FRONT, type Box } from "./geometry";
import { TIPS, PRODUCTS } from "./tips";
import { EDGES, UNDER_FRONT, fullEdges, type BoxEdges } from "./edges";
import { StackMatteV7 } from "./StackMatteV7";
import { AI_BAR, PIECES as MODEL } from "./matte/model";
import { PICKERS, type Hit } from "./matte/pick";
import { PIN, RINGS, WIRE, TURN_MS, FORMS } from "./turn";   /* the pin, the rings' landings and the outlines' timing, shared with the turn */
import "./stack-v7.css";

// Home v6's Stack drawing (D124), after the near.org CMS preview's "The NEAR Stack": v1's drawing (same geometry, same greens) with
//   - a cream outline on every face;
//   - the build: the pillar stacks up, six cubes dropping in one after another from the foot up; then the rings, green and outlined throughout, fade up
//     as they drop into place. On the pinned desktop band (D125, D127): nothing while the band comes into frame; once it lands, 01 NEAR Protocol lights and
//     the pillar drops in (a canned run); each ring then comes with its row (02 NEAR Intents, 03 NEAR AI, 04 near.com), and scrolling back takes them away.
//     Elsewhere the whole build plays when the drawing comes into view, and is put away when it goes back below;
//   - hover (mouse): everything else goes dark, its outline showing; the pillar's cubes part, the one under the pointer stays green and the others ghost;
//     an AI product lights with the rest of its ring ghosted; a box beside the pointer (the two outer rings: a pill with the name; the cubes and the
//     AI products: a card, tips.ts). Hovering a row in the list does the same for that layer, without a box.
// The pillar is drawn as v1 draws it (behind, then again over the back of each ring, clipped); while it parts, a third copy in front of everything is
// shown instead, and the rings' front boxes again over it, so the depth holds (D127): the parted cubes ghost at half, showing what is behind them. Reduced motion: no build, no transitions; the hover still works.
const H = PILLAR.height / CUBES;
const off = (i: number) => (i - MID) * GAP;            /* a parted cube's shift */
const GAP = 32, MID = 2.2;                           /* the parted cubes' extra spacing (drawing units) and the cube that stays put: more room goes below (the pillar's top is near the screen's) */

/* coordinates to 0.01 unit: the cube height (644 / 6) printed 107.33333333333333 into every point, ~16 KB of the page's HTML */
const r2 = (n: number) => Math.round(n * 100) / 100;
const cube = (i: number) => {
  const { half: w, rise: r } = PILLAR, y0 = r2(i * H), y1 = r2(y0 + H);
  const a = r2(y0 - r), b = r2(y0 + r), c = r2(y1 + r);
  return [`${-w},${y1} 0,${c} 0,${b} ${-w},${y0}`, `${w},${y1} 0,${c} 0,${b} ${w},${y0}`, `0,${a} ${w},${y0} 0,${b} ${-w},${y0}`];
};
/* a box: its three faces (fill only), then its outline (.s7-e): the faces' real edges, the joints with the rest of its piece left out (edges.ts, D131) */
const FACE = ["s7-l", "s7-r", "s7-t"];
const Faces = ({ b, e }: { b: Box; e: BoxEdges }) => (
  <>{b.map((f, k) => (e.hide[k] ? null : <polygon key={k} className={FACE[k]} points={f} />))}<path className="s7-e" d={e.e.join("")} /></>
);
/* a cube's outline (its silhouette): where the blurred view behind a ghost cube shows */
const sil = (i: number) => {
  const { half: w, rise: r } = PILLAR, y0 = r2(i * H), y1 = r2(y0 + H);
  return `${-w},${y0} 0,${r2(y0 - r)} ${w},${y0} ${w},${y1} 0,${r2(y1 + r)} ${-w},${y1}`;
};
/* the N on the cap: the official mark (public/v1/stack/stack-icon.svg, its glyph centred in a square), its square laid on the cap's top face by the face's own
   two edges, so it sits in the face's plane and centre; ICON, the square's share of the face (D130: 0.98, was v1's 0.82, so the N is about a fifth bigger) */
const ICON = 0.98;
const iconAt = (() => { const a = PILLAR.half * ICON, b = PILLAR.rise * ICON; return `matrix(${a},${b},${-a},${b},0,${-b})`; })();
/* the pillar, bottom cube first (each cube's top face is hidden under the cube above it). The N is part of the top cube in every copy, so it moves, fades and
   ghosts with that copy's cube and can't come apart from it (D130; it was a separate piece on top, which lost the cubes' easing and slid off the cap) */
const Pillar = ({ copy, clip }: { copy: string; clip?: string }) => (
  <g className={`s7-col s7-${copy}`} data-tone="protocol" clipPath={clip ? `url(#${clip})` : undefined}>
    {Array.from({ length: CUBES }, (_, k) => CUBES - 1 - k).map((i) => (
      <g key={i} className="s7-cube" data-cube={i} style={{ "--i": i } as CSSProperties}>
        <Faces b={cube(i) as Box} e={fullEdges(cube(i) as Box)} />
        {i === 0 && <image className="s7-icon" href="/v1/stack/stack-icon.svg" width="1" height="1" transform={iconAt} preserveAspectRatio="xMidYMid meet" />}
      </g>
    ))}
  </g>
);
/* the parted pillar's backdrop (D130): what is behind the pillar, a little blurred, shown only through its cubes (clipped to their outlines, which part with
   them), so what shows through a ghost cube is soft. Behind the pillar: the band and the rings' back boxes (their front boxes are drawn over it, sharp) */
const SOFT = 1.8;   /* the blur, in drawing units (about 1.6 px at 1440; the critic found 1.4 all but invisible at 1x) */
/* the rings' front boxes (FRONT): their faces, and their extent (the backdrop's blur region) */
const FRONT_KEYED = (["intents", "ai", "com"] as const).flatMap((k) => FRONT[k].flatMap((i) => ((k === "ai" ? AI[i].slice(1) : k === "intents" ? INTENTS[i] : COM[i]) as string[]).map((f) => [k, f] as const)));
const FRONT_FACES = FRONT_KEYED.map(([, f]) => f);
const FRONT_BOX = (() => {
  const p = FRONT_FACES.flatMap((f) => f.split(" ").map((q) => q.split(",").map(Number)));
  const pad = 12, x = Math.min(...p.map((q) => q[0])) - pad, y = Math.min(...p.map((q) => q[1])) - pad;
  return { x, y, width: Math.max(...p.map((q) => q[0])) + pad - x, height: Math.max(...p.map((q) => q[1])) + pad - y };
})();
/* under the rings' front boxes (D131): the pillar as it is (a copy that parts and ghosts with the front copy), and the band, softened; seen through a dark
   (see-through) front box, as a ghost cube shows what is behind it. Not the rings' own back boxes: a front box is part of a tube, with no inside of its own
   piece to see (D131 critic); no other ring lies under one */
const Under = () => {
  const [x, y, vw, vh] = VIEWBOX.split(" ").map(Number);
  return (
    <g className="s7-under" clipPath="url(#stk7-under)" aria-hidden="true">
      <g filter="url(#stk7-soft-front)">
        <rect className="s7-see__bg" x={x} y={y} width={vw} height={vh} />
        <Pillar copy="behind" />
      </g>
    </g>
  );
};
/* the NEAR AI ring's extent (its blur's region) */
const AI_BOX = (() => {
  const xs: number[] = [], ys: number[] = [];
  AI.forEach(([, ...b]) => b.forEach((f) => f.split(" ").forEach((pt) => { const [x, y] = pt.split(",").map(Number); xs.push(x); ys.push(y); })));
  const pad = 12, x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return { x, y, width: Math.max(...xs) + pad - x, height: Math.max(...ys) + pad - y };
})();
/* the same behind the NEAR AI ring's ghost products (a product lit, the others ghost at a quarter): what is drawn before the ring (the band, the pillar, NEAR
   Intents), softened, seen only through the ghost boxes (the clip holds every product's boxes; the lit one's are taken out, stack-v7.css) */
const SeenAI = () => {
  const [x, y, vw, vh] = VIEWBOX.split(" ").map(Number);
  return (
    <g className="s7-see-ai" clipPath="url(#stk7-see-ai)" aria-hidden="true">
      <g filter="url(#stk7-soft-ai)">
        <rect className="s7-see__bg" x={x} y={y} width={vw} height={vh} />
        <Pillar copy="seen" />
        <Ring k="intents" />
        <Pillar copy="seen" clip="stk7-cover-intents" />
      </g>
    </g>
  );
};
const Seen = () => {
  const [x, y, vw, vh] = VIEWBOX.split(" ").map(Number);
  const back = (k: keyof typeof FRONT) => BOXES[k].map((_, i) => i).filter((i) => !FRONT[k].includes(i));
  return (
    <g className="s7-see" clipPath="url(#stk7-see)" aria-hidden="true">
      <g filter="url(#stk7-soft)">
        <rect className="s7-see__bg" x={x} y={y} width={vw} height={vh} />
        <Ring k="intents" only={back("intents")} />
        <Ring k="ai" only={back("ai")} />
        <Ring k="com" only={back("com")} />
      </g>
    </g>
  );
};

/* a ring, or some of its boxes (only: indices). NEAR AI's boxes go by product, each product one group (D131: so a ghost product fades as one piece, its
   inside faces and lines hidden; the products don't overlap on screen, so the regrouping keeps the depth) */
const BOXES = { intents: INTENTS, com: COM, ai: AI.map(([, ...b]) => b as Box) };
const SEG = AI.map(([seg]) => seg);
/* a piece's boxes: all their faces first, then all their outlines (D131 critic: drawn box by box, the next box's face covered the end of the outline
   before it, a notch at every joint along a straight edge; the outlines already leave out what the piece's later boxes hide, edges.ts) */
const Ring = ({ k, only, mark }: { k: keyof typeof BOXES; only?: number[]; mark?: boolean }) => {
  const idx = only ?? BOXES[k].map((_, i) => i);
  /* data-box: a NEAR AI box's place in the AI list, so a hover can flash just its bar (D203) */
  const at = (i: number) => ({ className: mark ? fb(k, i) : undefined, mask: mark && UNDER_FRONT[k].includes(i) ? "url(#stk7-nofront)" : undefined, "data-box": k === "ai" ? i : undefined });
  const fill = (i: number) => { const e = EDGES[k][i]; return <g key={i} {...at(i)}>{BOXES[k][i].map((f, j) => (e.hide[j] ? null : <polygon key={j} className={FACE[j]} points={f} />))}</g>; };
  const line = (i: number) => <g key={`e${i}`} {...at(i)}><path className="s7-e" d={EDGES[k][i].e.join("")} /></g>;
  const piece = (ix: number[]) => [...ix.map(fill), ...ix.map(line)];
  return (
    <g className="s7-ring" data-ring={k} data-tone={k}>
      <g className="s7-body">
        {k === "ai" ? [...new Set(idx.map((i) => SEG[i]))].map((seg) => <g key={seg} className="s7-seg" data-seg={seg}>{piece(idx.filter((i) => SEG[i] === seg))}</g>) : piece(idx)}
      </g>
    </g>
  );
};
/* a front box (FRONT): its original hides while the copy over the parted pillar shows, so its outline isn't drawn twice */
const fb = (k: keyof typeof FRONT, i: number) => (FRONT[k].includes(i) ? "s7-fb" : undefined);

/* look: "matte" draws the pieces lit, in three.js, over this drawing (D149: StackMatteV7); "flat", the drawing as it is.
   turn (the homepage): the lit pieces turn about the pillar with the scroll (./turn.ts); this drawing stays the 45° view, so while they turn the pointer
   is looked up on the 3D model (./matte/pick.ts) and the rest of the hover (the light, the box, the parting) runs here as before */
export function StackArtV7({ look = "flat", turn = false }: { look?: "flat" | "matte"; turn?: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null), tipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const svg = svgRef.current, tip = tipRef.current;
    const root = svg?.closest<HTMLElement>("[data-stack]"), art = svg?.parentElement;
    if (!svg || !tip || !root || !art) return;
    const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const PINNED = matchMedia("(min-width: 1280px) and (min-height: 760px)");   /* motion.ts: the band pins and steps through the layers */
    const rings = (["intents", "ai", "com"] as const).map((k) => [...svg.querySelectorAll<SVGGElement>(`.s7-ring[data-ring="${k}"]`)]);   /* each ring and its front boxes' copy (.s7-over) */
    const all = (sel: string) => svg.querySelectorAll<SVGElement>(sel);

    // ---- the build
    let cubesIn = 0, wiresIn = 0, ringsIn = 0, built = false;
    /* a piece coming in (D135): its outline fades up as it drops, its green a beat later and slower (data-new, stack-v7.css); the mark goes once it has */
    const NEW_MS = 1400, newT = new Map<Element, number>();
    const fresh = (e: Element) => {
      e.setAttribute("data-new", ""); window.clearTimeout(newT.get(e));
      newT.set(e, window.setTimeout(() => { e.removeAttribute("data-new"); newT.delete(e); }, NEW_MS));
    };
    const arrive = (e: Element, on: boolean) => { if (on && !e.hasAttribute("data-in")) fresh(e); e.toggleAttribute("data-in", on); };
    let pillarAt = 0;   /* when the pillar's drop began (its first cube) */
    /* the turn's clock (./turn.ts, D337): from when the pillar started to drop, so the stack turns as it forms and holds once formed. Going away and coming
       back while still in sight keeps it formed (no turn back); gone and faded (.5 s after the last cube left), it starts again from the top */
    let formAt = 0, goneAt = -Infinity;
    const GONE_MS = 500;
    const showCubes = (n: number) => {
      const now = performance.now();
      /* (coming back before it had all gone, as if it had run from empty: the outlines keep their place after it, D335 critic) */
      if (n > cubesIn && wiresIn === 0) pillarAt = now - (n - 1) * 88;
      if (cubesIn === 0 && n > 0 && (!formAt || now - goneAt > GONE_MS)) formAt = now;
      if (cubesIn > 0 && n === 0) goneAt = now;
      cubesIn = n; for (let i = 0; i < CUBES; i++) all(`.s7-cube[data-cube="${i}"]`).forEach((e) => arrive(e, i >= CUBES - n));
    };
    const formClock = () => {
      const now = performance.now();
      if (!formAt || (cubesIn === 0 && now - goneAt > GONE_MS)) return null;
      return now - formAt;
    };
    /* a ring (D335, Lawrence): its outline drops in on its own (data-wire), the three one after another, overlapping, from when the pillar's drop is two
       thirds done; each stays an outline (hoverable as it is: D336) until its row is reached, then its green fills in where it is (data-fill). Before, the
       ring dropped in outline first and green straight after, on its row (D135, D203). WIRE: the pillar's drop runs 5 x 88 ms + .88 s = 1.32 s, two thirds
       is .88 s; each outline .2 s after the one before, so three drop at once for a while (a ring's drop is .96 s); a ring fills no sooner than .42 s after
       its outline came, so a quick scroll still shows the outline first (WIRE: ./turn.ts, the turn runs to the last outline's landing) */
    const wiredAt = [0, 0, 0];
    const RING_KEYS = ["intents", "ai", "com"] as const;
    const setRing = (k: number, to: 0 | 1 | 2) => {   /* 0: out, 1: the outline, 2: filled */
      rings[k].forEach((r) => {
        if (to === 1 && !r.hasAttribute("data-in")) wiredAt[k] = performance.now();
        if (to === 2 && r.hasAttribute("data-wire")) fresh(r);   /* the green fills in where it is, at the arrival's pace */
        arrive(r, to > 0); r.toggleAttribute("data-wire", to === 1); r.toggleAttribute("data-fill", to === 2);
      });
      svg.toggleAttribute(`data-has-${RING_KEYS[k]}`, to === 2);
    };
    /* the target, from the scroll. Pinned (desktop: motion.ts pins the band for 1.8 screens and steps the list, a quarter each): nothing while the band comes
       into frame (and no row lit: data-s7-pre); once it lands (the pin starts), 01 NEAR Protocol lights and the pillar drops in, a canned run of its six cubes,
       the three rings' outlines with it (w); then each ring fills just after its row takes over (r: 02 NEAR Intents, 03 NEAR AI, 04 near.com). Scrolling back
       takes them away in the same places (D127): a ring back to its outline, and above the landing, everything.
       Elsewhere: when the drawing comes into view (the observer below), the whole build plays */
    let entered = false, landed = false;
    const target = () => {
      if (!PINNED.matches) { root.removeAttribute("data-s7-pre"); return entered ? { c: CUBES, w: 3, r: 3 } : { c: 0, w: 0, r: 0 }; }
      const p = -root.getBoundingClientRect().top / (PIN * window.innerHeight);
      /* landed at the pin's start (let go a little above it, so a to-and-fro on the line doesn't flicker it), or as soon as the text has settled
         (D135: StackEnterV7's data-s7-settled, while the band is still coming up under it) */
      landed = p >= (landed ? -0.02 : 0) || root.hasAttribute("data-s7-settled");
      root.toggleAttribute("data-s7-pre", !landed);
      if (!landed) return { c: 0, w: 0, r: 0 };
      /* a ring goes only 3 % (about 50 px) back of where it came, so scrolling to and fro on the line doesn't flicker it */
      return { c: CUBES, w: 3, r: RINGS.filter((t, k) => p >= (k < ringsIn ? t - 0.03 : t)).length };
    };
    /* step toward the target one piece at a time (a jump still shows the pieces one by one): building, the cubes, the outlines (on their own clock), then the
       fills; taking away, the fills, the outlines, then the cubes */
    let stepping = 0, raf = 0;
    /* once built, a list row hovered meanwhile (data-hl, written while the pillar was still coming in) lights now */
    const setBuilt = () => { const was = built; built = cubesIn === CUBES; if (built && !was) { if (over && lastMove) onMove(lastMove); else syncHl(); } };
    const sync = () => {
      if (RM) return;
      /* the drawing out of sight (a fling past it): no show to play, go straight to the target */
      const sr = svg.getBoundingClientRect();
      if (sr.bottom < 0 || sr.top > window.innerHeight) {
        window.clearTimeout(stepping); stepping = 0;
        const t = target();
        showCubes(t.c);
        if (t.c) formAt = Math.min(formAt || Infinity, performance.now() - TURN_MS);   /* came in out of sight: formed already, no turn left to see */
        for (let k = 0; k < 3; k++) setRing(k, k < t.r ? 2 : k < t.w ? 1 : 0);
        wiresIn = t.w; ringsIn = t.r;
        setBuilt(); if (!built) setLit(null);
        return;
      }
      /* a step already waiting: it reads the target when it runs, so the scroll doesn't hurry the run (a cube every 88 ms holds while scrolling) */
      if (stepping) return;
      /* when the next outline or fill may come (ms from now): an outline on the pillar's clock, a fill after its outline */
      const wireIn = () => Math.max(pillarAt + WIRE.at + wiresIn * WIRE.gap, wiresIn ? wiredAt[wiresIn - 1] + WIRE.gap : 0) - performance.now();
      const fillIn = () => wiredAt[ringsIn] + WIRE.fill - performance.now();
      const go = () => {
        stepping = 0;
        const t = target();
        let wait = 0;
        if (ringsIn > t.r || (ringsIn > 0 && (wiresIn > t.w || cubesIn > t.c))) { ringsIn--; setRing(ringsIn, 1); }
        else if (wiresIn > t.w || (wiresIn > 0 && cubesIn > t.c)) { wiresIn--; setRing(wiresIn, 0); }
        else if (cubesIn > t.c) showCubes(cubesIn - 1);
        else if (cubesIn < t.c) showCubes(cubesIn + 1);
        else {
          const canFill = ringsIn < t.r && ringsIn < wiresIn, canWire = wiresIn < t.w;
          if (canFill && fillIn() <= 0) { setRing(ringsIn, 2); ringsIn++; }
          else if (canWire && wireIn() <= 0) { setRing(wiresIn, 1); wiresIn++; }
          else if (canFill || canWire) wait = Math.min(canFill ? fillIn() : Infinity, canWire ? wireIn() : Infinity);
          else { setBuilt(); return; }
        }
        setBuilt();
        if (!built) setLit(null);
        if (wait > 0) { stepping = window.setTimeout(go, wait); return; }
        const t2 = target();
        /* the pillar's canned drop: a cube every 88 ms, so each comes in well before the one before it has settled (D203, Lawrence: more overlap, then
           20 % quicker; it was 110, and D129's 190 with a shorter arrival); away at 70. Outlines and fills: when they are due (above), at once if they are */
        if (t2.c !== cubesIn || t2.w !== wiresIn || t2.r !== ringsIn) stepping = window.setTimeout(go, t2.c > cubesIn ? 88 : t2.c < cubesIn || t2.w < wiresIn || t2.r < ringsIn ? 70 : 0);
      };
      go();
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; sync(); }); };

    let io: IntersectionObserver | null = null, near: IntersectionObserver | null = null;
    if (RM) { showCubes(CUBES); built = true; for (let k = 0; k < 3; k++) setRing(k, 2); wiresIn = ringsIn = 3; }
    else {
      /* data-build (the pieces at rest, unbuilt) comes in the server's markup: set here, after the first paint, it started ~350 SVG transitions at once
         (fill, stroke, opacity: none of them composited) on every load, far above the drawing */
      svg.setAttribute("data-build", "");
      FORMS.set(svg, formClock);
      /* unpinned: built when the drawing's top comes 18 % above the screen's foot, put away when it goes back below it (an observer, not a ScrollTrigger:
         this mounts before the pins above it exist, so a trigger's start would be measured thousands of px early) */
      io = new IntersectionObserver(([en]) => {
        if (en.isIntersecting) entered = true; else if (en.boundingClientRect.top > 0) entered = false;
        sync();
      }, { rootMargin: "0px 0px -18% 0px" });
      io.observe(svg);
      /* the scroll is followed only while the band is within a screen and a half (D134: this ran on every scroll of the whole page); leaving, one last sync
         puts the drawing in its state for where the page now is */
      near = new IntersectionObserver(([en]) => {
        if (en.isIntersecting) window.addEventListener("scroll", onScroll, { passive: true });
        else { window.removeEventListener("scroll", onScroll); onScroll(); }
      }, { rootMargin: "150% 0px" });
      near.observe(root);
      window.addEventListener("resize", onScroll);
    }
    const moLayer = new MutationObserver((ms) => { if (ms.some((m) => m.attributeName === "data-hl")) syncHl(); if (ms.some((m) => m.attributeName === "data-s7-settled")) onScroll(); });
    moLayer.observe(root, { attributes: true, attributeFilter: ["data-hl", "data-s7-settled"] });
    const onPin = () => sync();
    PINNED.addEventListener("change", onPin);

    // ---- the highlight
    let spreadAt = 0;   /* when the pillar last began to part (its cubes move for .5 s: stack-v7.css) */
    let unghostT = 0;
    let litKey = "", over = false, lastMove: PointerEvent | null = null;   /* the pointer's last place over the drawing: what to light once built, if it's resting there */
    /* bar: a NEAR AI box hovered (its place in the AI list): only its bar runs hot (D203) */
    function setLit(kind: string | null, sub?: string, bar?: string) {
      const key = kind ? `${kind}:${sub ?? ""}:${bar !== undefined && kind === "ai" ? AI_BAR[+bar].join(".") : ""}` : "";
      if (key === litKey) return; litKey = key;
      /* NEAR AI's ghosts going dark (another piece lit): marked while they change, so they go to the gray in one smooth change (stack-v7.css, D203) */
      /* and the other way: from the dark ring (another piece lit) onto one of them, the other two go straight from the dark to their ghost (data-ghostin) */
      const was = svg!.getAttribute("data-lit");
      clearTimeout(unghostT); svg!.querySelectorAll("[data-unghost], [data-ghostin]").forEach((e) => { e.removeAttribute("data-unghost"); e.removeAttribute("data-ghostin"); });
      const mark = (attr: string, sel: string) => {
        all(sel).forEach((e) => e.setAttribute(attr, ""));
        unghostT = window.setTimeout(() => svg!.querySelectorAll(`[${attr}]`).forEach((e) => e.removeAttribute(attr)), 700);
      };
      if (svg!.hasAttribute("data-seg-lit") && kind && kind !== "ai") mark("data-unghost", ".s7-seg:not([data-on])");
      if (kind === "ai" && sub && was && was !== "ai") mark("data-ghostin", `.s7-seg:not([data-seg="${sub}"])`);
      svg!.querySelectorAll("[data-on]").forEach((e) => e.removeAttribute("data-on"));
      if (kind) svg!.setAttribute("data-lit", kind); else svg!.removeAttribute("data-lit");
      if (kind === "ai" && sub) svg!.setAttribute("data-seg-lit", sub); else svg!.removeAttribute("data-seg-lit");
      if (kind === "cube") all(`.s7-cube[data-cube="${sub}"]`).forEach((e) => e.setAttribute("data-on", ""));
      if (kind === "ai" && sub) all(`.s7-seg[data-seg="${sub}"]`).forEach((e) => e.setAttribute("data-on", ""));
      if (kind === "cube" && !svg!.hasAttribute("data-spread")) spreadAt = performance.now();
      svg!.toggleAttribute("data-spread", kind === "cube");
      /* the newly lit piece runs hot for a moment, then settles to its own green (D130; stack-v7.css s7-hot) */
      svg!.querySelectorAll("[data-hot]").forEach((e) => e.removeAttribute("data-hot"));
      if (!kind || RM) return;
      /* a NEAR AI box: only its bar (D203, Lawrence: hovering one bar flashed every box of its product); its product still lights whole */
      const hot = kind === "cube" ? `.s7-cube[data-cube="${sub}"]` : kind === "col" ? ".s7-col .s7-cube"
        : kind === "ai" && sub && bar !== undefined ? AI_BAR[+bar].map((i) => `.s7-ring[data-ring="ai"] [data-box="${i}"]`).join(",")
        : kind === "ai" && sub ? `.s7-seg[data-seg="${sub}"]` : `.s7-ring[data-ring="${kind}"]`;
      void svg!.getBoundingClientRect();   /* the old state seen, so the same piece lit again runs hot again */
      all(hot).forEach((e) => e.setAttribute("data-hot", ""));
    }
    const onHotEnd = (e: AnimationEvent) => { if (e.animationName === "s7-hot") (e.target as Element).closest("[data-hot]")?.removeAttribute("data-hot"); };
    svg.addEventListener("animationend", onHotEnd);
    /* a row of the list hovered (motion.ts writes the band's data-hl): the same highlight, no box */
    function syncHl() {
      if (over) return;
      const hl = root!.getAttribute("data-hl");
      const k = ["intents", "ai", "com"].indexOf(hl ?? "");
      /* only what has come in: a row for a ring not yet in (or the pillar mid-build) lights nothing, rather than putting the whole drawing out */
      setLit(hl === "protocol" && built ? "col" : k >= 0 && rings[k][0].hasAttribute("data-in") ? hl : null);
    }
    const [vx, vy, vw, vh] = VIEWBOX.split(" ").map(Number);
    const toDrawing = (e: PointerEvent) => { const r = svg.getBoundingClientRect(); return { x: vx + ((e.clientX - r.left) * vw) / r.width, y: vy + ((e.clientY - r.top) * vh) / r.height }; };
    /* while the cubes are parted, the pointer anywhere over the parted column (gaps too) is on its nearest cube, so the column doesn't fold shut in a gap */
    const partedCube = (x: number, y: number) => {
      if (Math.abs(x) > PILLAR.half) return -1;
      const top = -PILLAR.rise + off(0), bottom = PILLAR.height + PILLAR.rise + off(CUBES - 1);
      if (y < top || y > bottom) return -1;
      let best = 0, d = Infinity;
      for (let i = 0; i < CUBES; i++) { const c = i * H + H / 2 + off(i), dd = Math.abs(y - c); if (dd < d) { d = dd; best = i; } }
      return best;
    };
    /* the parted cube whose drawn shape is under a point: its outline at its parted place, the top-most first (the upper cube is drawn over the lower one's
       top face, which its bottom point overlaps) */
    const shownCube = (x: number, y: number) => {
      const ax = Math.abs(x); if (ax > PILLAR.half) return -1;
      const k = PILLAR.rise * (1 - ax / PILLAR.half);
      for (let i = 0; i < CUBES; i++) { const y0 = i * H + off(i); if (y >= y0 - k && y <= y0 + H + k) return i; }
      return -1;
    };
    const hit = (e: PointerEvent): [string, string?, string?] | null => {
      if (svg.hasAttribute("data-spread")) {
        const p = toDrawing(e), lit = litKey.startsWith("cube:") ? Number(litKey.split(":")[1]) : -1;
        /* the lit cube holds while the pointer is anywhere it has been on its way out (unparted to parted), so the end cubes, which move furthest, don't slip
           from under it. Once parted, the pointer on any part of another cube that shows takes it at once (D141, Lawrence: the hold ran on into the next
           cube, so the switch came late); the hold is left only for the gaps */
        const held = lit >= 0 && Math.abs(p.x) <= PILLAR.half && p.y >= lit * H - PILLAR.rise + Math.min(0, off(lit)) && p.y <= (lit + 1) * H + PILLAR.rise + Math.max(0, off(lit));
        const parting = !RM && performance.now() - spreadAt < 520;
        if (held && parting) return ["cube", String(lit)];
        const s = shownCube(p.x, p.y); if (s >= 0) return ["cube", String(s)];
        if (held) return ["cube", String(lit)];
        const i = partedCube(p.x, p.y); if (i >= 0) return ["cube", String(i)];
      }
      const pk = PICKERS.get(svg);
      if (pk) return fromModel(pk(e.clientX, e.clientY));
      const t = e.target instanceof Element ? e.target : null;
      const c = t?.closest<SVGElement>(".s7-cube[data-in]");
      if (c && built) return ["cube", c.dataset.cube];
      const s = t?.closest<SVGElement>(".s7-ring:is([data-fill], [data-wire]) .s7-seg");
      /* each box lights on its own and the others fade, a product or not (Lawrence, D152; D124 lit the whole ring for a box that is no product of its own) */
      if (s) return ["ai", s.dataset.seg, t?.closest<SVGElement>("[data-box]")?.dataset.box];
      const r = t?.closest<SVGElement>(".s7-ring:is([data-fill], [data-wire])");
      if (r) return [r.dataset.ring!];
      return null;
    };
    /* the same from the 3D model (the turning stack): the nearest piece that is in, as the drawing's own hit has it (a cube once the pillar is built; a
       ring once it has come in; a NEAR AI box by its place in the drawing's AI list, for its bar) */
    const RING_OF = ["intents", "ai", "ai", "ai", "com"] as const;
    /* a ring in: filled, or still its outline (D336: an outline is hovered as a filled ring is) */
    const filled = (piece: number) => !!svg.querySelector(`.s7-ring[data-ring="${RING_OF[piece - 6]}"]:is([data-fill], [data-wire])`);
    const fromModel = (hits: Hit[]): [string, string?, string?] | null => {
      for (const { piece, box } of hits) {
        if (piece < CUBES) {
          if (!svg.querySelector(`.s7-cube[data-cube="${piece}"][data-in]`)) continue;
          return built ? ["cube", String(piece)] : null;
        }
        if (!filled(piece)) continue;
        const m = MODEL[piece];
        if (m.seg) return ["ai", m.seg, m.svg?.[box] !== undefined ? String(m.svg[box]) : undefined];
        return [m.key];
      }
      return null;
    };
    /* a ring's own openings, and the narrow space between two rings, hit nothing: the pointer crossing one, from a piece to the next, put the light out and
       back on, a flash (the whole drawing at rest for as long as it took; D152 critic). So while a ring is lit, the pointer over nothing keeps the light as
       it is when it is in a gap: a ring's piece close on one side (34 units) and another across from it (70: the openings are 46 to 47 long, NEAR Intents'
       hole beside the pillar 66). Not beside the drawing: a hold on one side only kept a ring lit 20 to 30 px out into the band; both sides within 34
       dropped the light just past each piece's end, where the far side was still out of reach (D152 critic). Probed along the drawing's three axes, about
       every 11 units; the axis that held last is tried first */
    const NEAR = [12, 23, 34], FAR = [12, 23, 34, 46, 58, 70], AXES = [0, 1, 2, 3, 4, 5].map((i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);
    let lastAxis = 0;
    const nearRing = (e: PointerEvent) => {
      const k = svg.getBoundingClientRect().width / vw;
      const pk = PICKERS.get(svg);
      const ringAt = (x: number, y: number) => {
        if (!pk) return !!document.elementFromPoint(x, y)?.closest(".s7-ring:is([data-fill], [data-wire])");
        const h = pk(x, y)[0];
        return !!h && h.piece >= CUBES && filled(h.piece);
      };
      const side = (dx: number, dy: number, reach: number[]) => reach.some((d) => ringAt(e.clientX + dx * d * k, e.clientY + dy * d * k));
      for (let n = 0; n < AXES.length; n++) {
        const a = (lastAxis + n) % AXES.length, [dx, dy] = AXES[a];
        if ((side(dx, dy, NEAR) && side(-dx, -dy, FAR)) || (side(-dx, -dy, NEAR) && side(dx, dy, FAR))) { lastAxis = a; return true; }
      }
      return false;
    };
    const showTip = (key: string | null, e: PointerEvent) => {
      const d = key ? TIPS[key] : null;
      if (!d) { tip.removeAttribute("data-show"); art.removeAttribute("data-tip"); return; }
      if (tip.dataset.key !== key) {
        tip.dataset.key = key!; tip.dataset.kind = d.kind ?? "card";
        tip.querySelector(".s7-tip__t")!.textContent = d.title;
        const set = (sel: string, text?: string) => { const el = tip.querySelector<HTMLElement>(sel)!; el.textContent = text ?? ""; el.hidden = !text; };
        /* D349 (Lawrence: "keep the green text but lose the secondary white text for all the hover cards"): a box is its title and green line
           only. The white body and facts (D136) stay in tips.ts, unshown. */
        set(".s7-tip__sub", d.sub); set(".s7-tip__body"); set(".s7-tip__facts");
      }
      /* beside the pointer: to its left (D136, Lawrence; D127 had it to the right), 16 px off, centred on it; kept on the screen and under the nav pill.
         Where the left has no room (narrow screens), it goes to the right rather than over the pointer (D136 critic) */
      const a = art.getBoundingClientRect(), w = tip.offsetWidth, ht = tip.offsetHeight, gap = 16, NAV = 80;
      const left = e.clientX - gap - w;
      const x = left >= 8 ? left : Math.min(e.clientX + gap, window.innerWidth - 8 - w);
      const y = Math.max(Math.min(e.clientY - ht / 2, window.innerHeight - 8 - ht), NAV);
      tip.style.transform = `translate(${Math.round(x - a.left)}px, ${Math.round(y - a.top)}px)`;
      tip.setAttribute("data-show", "");
      art.setAttribute("data-tip", "");   /* above the list and the panels, which paint later (D136 critic) */
    };
    /* D336: a ring lit lifts 6 units (stack-v7.css), off the pointer at its lower edge, which put the light out, the ring back down under the pointer,
       the light on again: a flicker (the critic). So while it is lit, it keeps the pointer anywhere it was before it lifted: the point looked up 6 units
       higher, as on the lifted ring */
    const WIRE_LIFT = 6;
    const liftedFrom = (e: PointerEvent) => {
      const kind = litKey.split(":")[0], k = RING_KEYS.indexOf(kind as (typeof RING_KEYS)[number]);
      if (k < 0 || !rings[k][0].hasAttribute("data-in")) return false;
      const y = e.clientY - (WIRE_LIFT * svg.getBoundingClientRect().height) / vh, pk = PICKERS.get(svg);
      if (pk) return fromModel(pk(e.clientX, y))?.[0] === kind;
      return document.elementFromPoint(e.clientX, y)?.closest<SVGElement>(".s7-ring")?.dataset.ring === kind;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      over = true; lastMove = e;
      const h = hit(e);
      if ((!h || h[0] !== litKey.split(":")[0]) && liftedFrom(e)) { if (tip.hasAttribute("data-show")) showTip(tip.dataset.key!, e); return; }   /* held */
      if (!h) {
        if (/^(intents|ai|com):/.test(litKey) && nearRing(e)) { if (tip.hasAttribute("data-show")) showTip(tip.dataset.key!, e); return; }   /* in a gap: held */
        setLit(null); showTip(null, e); return;
      }
      setLit(h[0], h[1], h[2]);
      /* a NEAR AI box that is no product of its own (tips.ts) shows the ring's box (IronClaw is never named, D4) */
      showTip(h[0] === "cube" ? `cube${h[1]}` : h[0] === "ai" && h[1] && !PRODUCTS.has(h[1]) ? "ai" : h[1] ?? h[0], e);
    };
    const onLeave = () => { over = false; lastMove = null; tip.removeAttribute("data-show"); art.removeAttribute("data-tip"); setLit(null); syncHl(); };
    /* on the drawing's box, not the svg: parted, the bottom cube hangs past the svg's box, where the svg takes no pointer (D141b: its last 10–16 px
       didn't light it). The box holds only the svg and the hover box, which takes no pointer */
    art.addEventListener("pointermove", onMove);
    /* the drawing moving under a still pointer (a scroll) gives no pointermove, only pointerover: take it as a move. Otherwise motion.ts's pointerover
       writes data-hl, the row's highlight lights the pillar, the lit pillar takes no pointer, the pointer is "out", the light goes off, and round again,
       every frame (the critic's strobe, D130) */
    art.addEventListener("pointerover", onMove);
    art.addEventListener("pointerleave", onLeave);

    return () => {
      window.clearTimeout(stepping); window.clearTimeout(unghostT); cancelAnimationFrame(raf); io?.disconnect(); moLayer.disconnect(); PINNED.removeEventListener("change", onPin);
      near?.disconnect(); window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll);
      art.removeEventListener("pointermove", onMove); art.removeEventListener("pointerover", onMove); art.removeEventListener("pointerleave", onLeave); svg.removeEventListener("animationend", onHotEnd);
      svg.removeAttribute("data-build"); root.removeAttribute("data-s7-pre"); art.removeAttribute("data-tip"); FORMS.delete(svg);
    };
  }, []);

  return (
    <>
      <svg ref={svgRef} className="stk-iso stk7" viewBox={VIEWBOX} aria-hidden="true" focusable="false" data-iso="" data-build="" data-turn={turn ? "" : undefined} style={{ "--s7-gap": `${GAP}px`, "--s7-mid": MID } as CSSProperties}>
        <defs>
          {(["intents", "ai", "com"] as const).map((k) => (
            <clipPath key={k} id={`stk7-cover-${k}`}>{COVERS[k].map((p, i) => <polygon key={i} points={p} />)}</clipPath>
          ))}
          <clipPath id="stk7-see">{Array.from({ length: CUBES }, (_, i) => <polygon key={i} className="s7-sil" points={sil(i)} style={{ "--i": i } as CSSProperties} />)}</clipPath>
          {/* the rings' front boxes, cut out of the back boxes they cover (UNDER_FRONT) */}
          <mask id="stk7-nofront" maskUnits="userSpaceOnUse" {...(([x, y, width, height]) => ({ x, y, width, height }))(VIEWBOX.split(" ").map(Number))}>
            <rect x="-1000" y="-1000" width="3000" height="3000" fill="#fff" />
            {/* with the faces' own 1 px same-colour edge (stack-v7.css), so no sliver of the back box is under a see-through front box's edge */}
            {FRONT_FACES.map((f, i) => <polygon key={i} points={f} fill="#000" stroke="#000" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
          </mask>
          {/* by ring (data-for): a ring not in yet takes its part out (stack-v7.css), so nothing blurs where it has not arrived (D136) */}
          <clipPath id="stk7-under">{FRONT_KEYED.map(([k, f], i) => <polygon key={i} data-for={k} points={f} />)}</clipPath>
          <filter id="stk7-soft-front" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB" {...FRONT_BOX}><feGaussianBlur stdDeviation={SOFT} /></filter>
          <clipPath id="stk7-see-ai">{AI.map(([seg, ...b], i) => b.map((f, j) => <polygon key={`${i}-${j}`} className="s7-sil-ai" data-for={seg} points={f} />))}</clipPath>
          <filter id="stk7-soft-ai" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB" {...AI_BOX}><feGaussianBlur stdDeviation={SOFT} /></filter>
          {/* the blur's region: the pillar's column, over the whole of its parting */}
          <filter id="stk7-soft" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB" x={-PILLAR.half - 12} y={-PILLAR.rise + off(0) - 12}
            width={2 * PILLAR.half + 24} height={PILLAR.height + 2 * PILLAR.rise + off(CUBES - 1) - off(0) + 24}>
            <feGaussianBlur stdDeviation={SOFT} />
          </filter>
        </defs>
        <Pillar copy="base" />
        <Ring k="intents" mark />
        <Pillar copy="cover" clip="stk7-cover-intents" />
        <SeenAI />
        <Ring k="ai" mark />
        <Pillar copy="cover" clip="stk7-cover-ai" />
        <Ring k="com" mark />
        <Pillar copy="cover" clip="stk7-cover-com" />
        <Seen />
        <Pillar copy="front" />
        {/* the rings' front boxes again, over the parted pillar (shown with it): what is in front of the pillar stays in front while it parts (D127) */}
        <Under />
        <g className="s7-over">
          <Ring k="intents" only={FRONT.intents} />
          <Ring k="ai" only={FRONT.ai} />
          <Ring k="com" only={FRONT.com} />
        </g>
        {/* the hovered cube once more, over everything (the rings' front boxes too): only it shows (D129) */}
        <Pillar copy="top" />
      </svg>
      {look === "matte" && <StackMatteV7 turn={turn} />}
      <div ref={tipRef} className="s7-tip" aria-hidden="true">
        <span className="s7-tip__h"><span className="s7-tip__dot" /><span className="s7-tip__t" /></span>
        <span className="s7-tip__sub" hidden />
        <span className="s7-tip__body" hidden />
        <span className="s7-tip__facts" hidden />
      </div>
    </>
  );
}
