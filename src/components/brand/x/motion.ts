// Brand X's motion (markup: BrandX.tsx). The homepage's ruled grid does the arrivals (../../v3/proof-deeper/motion.ts: the rows draw in, the + crosshairs land,
// [data-rv] rises, the dot icons draw from dots as they come in); on top of it:
//   - the h1 rises word by word on load, each h2 ([data-split]) as it comes in (SplitText, no masks: the Kepler word's overhang is never clipped); the
//     hero's [data-in] lines follow the h1;
//   - the hero's kit (HeroIso.tsx) builds once as the page opens (the floor, the plinth, the pieces rising onto it, the accents last; whole pieces, nothing
//     half drawn); then, only while it is near the screen, the green thread slides a little out of the palette's stack and back;
//   - the style specimen (StyleIso.tsx) builds the same way once it is well in view;
//   - the cells of the swatch, icon and voice rows rise one after another once their row has drawn (brand-x.css, on the grid's .is-in).
// Reduced motion: none of it; every drawing stands finished.
import { SplitText } from "gsap/SplitText";
import type { MotionCtx } from "@/lib/motion/scroll";
import { mount as gridMount } from "../../v3/proof-deeper/motion";
import { slide } from "./HeroIso";

type G = MotionCtx["gsap"];
const $$ = <T extends Element = SVGElement>(el: ParentNode, s: string) => [...el.querySelectorAll<T>(s)];
const f = (n: number) => (Math.round(n * 100) / 100).toString();

/** a drawing's build: floor, base, pieces rising, accents last */
function build(gsap: G, svg: Element, delay = 0) {
  const floor = $$(svg, ".d-floor"), base = $$(svg, ".d-base"), pieces = $$(svg, ".d-piece"), acc = $$(svg, ".d-o");
  if (floor.length) gsap.set(floor, { opacity: 0 });
  gsap.set(base, { opacity: 0, y: 10 });
  gsap.set(pieces, { opacity: 0, y: 22 });
  gsap.set(acc, { opacity: 0 });
  const tl = gsap.timeline({ paused: true, delay });
  if (floor.length) tl.to(floor, { opacity: 1, duration: 0.8, ease: "power2.out" }, 0);
  tl.to(base, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 0.15)
    .to(pieces, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.14 }, 0.5)
    .to(acc, { opacity: 1, duration: 0.6, ease: "power2.out", stagger: 0.08 }, 1.15);
  return tl;
}

export function mount(root: HTMLElement, ctx: MotionCtx) {
  const { reduced, gsap, ScrollTrigger } = ctx;
  const grid = gridMount(root, ctx);
  const art = root.querySelector<HTMLElement>(".bx-hx-art");
  if (reduced) {
    art?.classList.add("is-ready");
    return () => { art?.classList.remove("is-ready"); if (typeof grid === "function") grid(); };
  }

  gsap.registerPlugin(SplitText);
  let dead = false;
  const splits: SplitText[] = [];
  const h1 = root.querySelector<HTMLElement>("[data-h1]");
  if (h1) {
    const s = SplitText.create(h1, { type: "words", wordsClass: "bx-w" }); splits.push(s);
    gsap.from(s.words, { yPercent: 40, autoAlpha: 0, duration: 1.1, ease: "expo.out", stagger: 0.07, delay: 0.1 });
  }
  root.querySelectorAll<HTMLElement>("[data-split]").forEach((h) => {
    const s = SplitText.create(h, { type: "words", wordsClass: "bx-w" }); splits.push(s);
    gsap.from(s.words, { yPercent: 40, autoAlpha: 0, duration: 1, ease: "expo.out", stagger: 0.06, scrollTrigger: { trigger: h, start: "top 92%", once: true } });
  });
  root.querySelectorAll<HTMLElement>("[data-in]").forEach((el, i) => {
    el.style.setProperty("--d", `${(0.35 + i * 0.1).toFixed(2)}s`);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (!dead) el.classList.add("is-in"); }));
  });

  // the hero's kit: the build, then the thread's slide while it is near the screen
  const tls: gsap.core.Timeline[] = [];
  let io: IntersectionObserver | undefined, tick: ((t: number, dt: number) => void) | undefined;
  const svg = art?.querySelector("svg");
  if (art && svg) {
    const tl = build(gsap, svg, 0.35); tls.push(tl); tl.play();
    art.classList.add("is-ready");
    const thread = svg.querySelector<SVGGElement>(".bx-hx-thread");
    let near = false, time = 0, amp = 0;
    io = new IntersectionObserver(([e]) => { near = e.isIntersecting; }, { rootMargin: "10% 0px" });
    io.observe(art);
    tick = (_t, dt) => {
      if (!near || tl.isActive() || !thread) return;
      time += Math.min(dt, 64) / 1000;
      amp = Math.min(1, amp + 0.01);   // eases in after the build
      const u = (1 - Math.cos(time * 0.9)) / 2;   // 0…1…0, about 7 s a cycle
      const [x, y] = slide(14 * u * amp);
      thread.setAttribute("transform", `translate(${f(x)} ${f(y)})`);
    };
    gsap.ticker.add(tick);
  }
  // the style specimen: built once, as it comes well into view
  $$<SVGSVGElement>(root, "svg[data-draw='']").forEach((s) => {
    const tl = build(gsap, s); tls.push(tl);
    ScrollTrigger.create({ trigger: s, start: "top 85%", once: true, onEnter: () => tl.play() });
  });

  return () => {
    dead = true;
    io?.disconnect(); if (tick) gsap.ticker.remove(tick);
    tls.forEach((t) => t.kill());
    splits.forEach((s) => s.revert());
    art?.classList.remove("is-ready");
    root.querySelectorAll("[data-in]").forEach((el) => el.classList.remove("is-in"));
    if (typeof grid === "function") grid();
  };
}
