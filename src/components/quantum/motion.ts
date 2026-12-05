// /quantum-security's motion (the reference page's, on our pieces):
//   - the homepage's ruled grid does the arrivals (../v3/proof-deeper/motion.ts);
//   - the h1 rises word by word on load, each [data-split] heading as it arrives (SplitText); the hero's [data-in] lines follow; [data-up] rises;
//   - the hero's drawing is not here: it arrives after the page transition, draws itself in and runs its own loop (./HeroLattice.tsx, ./hero-live.ts);
//   - the chapter (desktop, motion on): the stage pins for 0.9 screen per step and the scroll drives one scene (scenes.ts) through the threat, the
//     rotation and mainnet; the step's copy and the index follow, a hairline shows how far along it is; a click on an index item scrolls to its step.
//     Phones and short screens: the steps stacked, the first two scenes looping their own step, the third built by the scroll. Reduced motion: each
//     step's finished frame;
//   - Beyond accounts (./BeyondIso.tsx): while on screen, mint dots run out along the spokes and a soft ring leaves the account now and then; the
//     surface in focus lights its top, cycling every few seconds, or the one whose text is under the pointer (the list item carries .is-on);
//   - the roadmap: the /history timeline draws its line in from the left, stage after stage, once it arrives (.is-in on .qs-tl).
//   Reduced motion: Beyond holds a still frame (the pointer still moves the focus), the timeline is drawn.
import { SplitText } from "gsap/SplitText";
import type { MotionCtx } from "@/lib/motion/scroll";
import { smooth as smoothScroll } from "@/lib/motion/smooth";
import { mount as gridMount } from "../v3/proof-deeper/motion";
import { faces, stage, type Stage } from "../protocol/b/stage";
import { atProgress, createChapter, loopU, stepParams } from "./scenes";
import { collect, geo, paint } from "./BeyondIso";

export function mount(root: HTMLElement, ctx: MotionCtx) {
  const { reduced, gsap, ScrollTrigger } = ctx;
  const grid = gridMount(root, ctx);
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll<T>(s)];
  const { mono, sans } = faces(root);
  const stages: Stage[] = [], splits: SplitText[] = [];
  let dead = false;

  /* ── the headings and the hero's lines ── */
  if (!reduced) {
    gsap.registerPlugin(SplitText);
    const h1 = $("[data-h1]");
    if (h1) { const s = SplitText.create(h1, { type: "words", wordsClass: "pb-w" }); splits.push(s); gsap.from(s.words, { yPercent: 40, autoAlpha: 0, duration: 1.1, ease: "expo.out", stagger: 0.07, delay: 0.1 }); }
    $$("[data-split]").forEach((h) => {
      const s = SplitText.create(h, { type: "words", wordsClass: "pb-w" }); splits.push(s);
      gsap.from(s.words, { yPercent: 40, autoAlpha: 0, duration: 1, ease: "expo.out", stagger: 0.06, scrollTrigger: { trigger: h, start: "top 90%", once: true } });
    });
    $$("[data-in]").forEach((el, i) => {
      el.style.setProperty("--d", `${(0.4 + i * 0.12).toFixed(2)}s`);
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!dead) el.classList.add("is-in"); }));
    });
    $$("[data-up]").forEach((el) => ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => el.classList.add("is-in") }));
  }

  /* ── 2 · the chapter ── */
  const band = $(".pb-band"), stageEl = $("[data-stage]");
  let mm: gsap.MatchMedia | null = null;
  // phones: steps 1 and 2 loop their own run; step 3 (live on mainnet) builds with the scroll instead, from the moment its scene's top enters the
  // screen's lower third to when it stands a little above the middle, so the lanes are drawn while the scene is centred (E2E fix pass: on its own
  // clock the lower half stayed empty until the scene reached the top) and unbuild on the way back; the blocks and the "now" line keep running
  const stacked = (into: Stage[], still: boolean, triggers: ScrollTrigger[] = []) => $$<HTMLCanvasElement>("canvas[data-scene='step']", band ?? root).forEach((cv) => {
    const i = Number(cv.dataset.step) || 0, draw = createChapter({ mono, sans });
    if (still || i < 2) { into.push(stage(cv, (c, w, h, t) => draw(c, w, h, t, stepParams(i, still ? 1 : loopU(t))), { reduced: still, still: 11 })); return; }
    let target = 0, cur = 0;
    triggers.push(ScrollTrigger.create({ trigger: cv, start: "top bottom", end: "top 40%", onUpdate: (s) => { target = s.progress; }, onRefresh: (s) => { target = s.progress; } }));
    into.push(stage(cv, (c, w, h, t, dt) => {
      cur += (target - cur) * Math.min(1, dt * 4 || 1);   // the scene eases after the scroll, never jumps
      draw(c, w, h, t, stepParams(i, cur));
    }, { reduced: false }));
  });
  if (band && stageEl) {
    if (reduced) stacked(stages, true);
    else {
      mm = gsap.matchMedia();
      mm.add({ pin: "(min-width: 960px) and (min-height: 600px)", stack: "(max-width: 959px), (max-height: 599px)" }, (cx) => {
        const local: Stage[] = [];
        if (cx.conditions?.stack) {
          const sts: ScrollTrigger[] = [];
          stacked(local, false, sts);
          return () => { sts.forEach((s) => s.kill()); local.forEach((s) => s.destroy()); };
        }
        band.classList.add("is-pinned");
        const steps = $$(".pb-step", band), idx = $$(".pb-idx__i", band), bar = $("[data-bar]", band);
        const of = steps.map((s) => (s.dataset.of ?? "").split(" ").filter(Boolean).map(Number));
        const cv = $<HTMLCanvasElement>("canvas[data-scene='chapter']", band);
        let target = 0, cur = 0, on = -1;
        const show = (i: number) => {
          if (i === on) return; on = i;
          steps.forEach((s, j) => { s.classList.toggle("is-on", j === i); s.toggleAttribute("inert", j !== i); });
          idx.forEach((el, j) => el.classList.toggle("is-on", of[i].includes(j)));
        };
        show(0);
        // an index item scrolls to its step's share of the pin (just under halfway into it, where the step holds)
        const go = (e: Event) => {
          const i = Number((e.currentTarget as HTMLElement).closest<HTMLElement>("[data-i]")?.dataset.i ?? 0);
          e.preventDefault();
          const y = st.start + (st.end - st.start) * ((i + 0.451) / steps.length), s = smoothScroll();
          if (s) s.scrollTo(y); else window.scrollTo({ top: y, behavior: "smooth" });
        };
        const links = $$(".qs-idx__go", band);
        links.forEach((a) => a.addEventListener("click", go));
        const draw = createChapter({ mono, sans });
        if (cv) local.push(stage(cv, (c, w, h, t, dt) => {
          cur += (target - cur) * Math.min(1, dt * 5 || 1);   // the scene eases after the scroll, never jumps
          draw(c, w, h, t, atProgress(cur, steps.length).params);
        }, { reduced: false, margin: "0px" }));
        const st = ScrollTrigger.create({
          trigger: stageEl, start: "top top", end: () => "+=" + Math.round(innerHeight * 0.9 * steps.length), pin: true, pinSpacing: true, anticipatePin: 1,
          onUpdate: (s) => { target = s.progress; show(atProgress(s.progress, steps.length).on); if (bar) bar.style.transform = `scaleX(${s.progress.toFixed(4)})`; },
          onRefresh: (s) => { target = s.progress; },
        });
        return () => {
          st.kill();
          links.forEach((a) => a.removeEventListener("click", go));
          local.forEach((s) => s.destroy());
          band.classList.remove("is-pinned");
          steps.forEach((s) => { s.classList.remove("is-on"); s.removeAttribute("inert"); });
          idx.forEach((el) => el.classList.remove("is-on"));
        };
      });
    }
  }

  /* ── 3 · Beyond accounts: the isometric account and its three surfaces ── */
  const bySvg = $<SVGSVGElement>(".qs-by-art"), byItems = $$("[data-by]");
  let byStop = () => {};
  if (bySvg) {
    const el = collect(bySvg), n = byItems.length || 3, w = [1, 0, 0];
    let focus = 0, hold = -1, since = 0, time = 0, alive = false;
    const set = (i: number) => {
      if (i === focus) return;
      focus = i; since = 0;
      byItems.forEach((li, j) => li.classList.toggle("is-on", j === i));
      if (reduced) { w.forEach((_, j) => { w[j] = j === i ? 1 : 0; }); paint(el, geo(0, w)); }
    };
    const enter = (e: Event) => { hold = Number((e.currentTarget as HTMLElement).dataset.by) || 0; set(hold); };
    const leave = () => { hold = -1; since = 0; };
    const on = ["pointerenter", "focusin"], off = ["pointerleave", "focusout"];   // the pointer or the keyboard picks the surface
    byItems.forEach((li) => { on.forEach((e) => li.addEventListener(e, enter)); off.forEach((e) => li.addEventListener(e, leave)); });
    paint(el, geo(0, w));
    let st: ScrollTrigger | null = null;
    const tick = (_t: number, dt: number) => {
      if (!alive) return;
      const s = Math.min(0.05, dt / 1000);
      time += s;
      if (hold < 0 && (since += s) > 4.2) set((focus + 1) % n);
      const k = 1 - Math.pow(0.92, dt / 16.7);   // the light eases from one surface to the next
      w.forEach((v, j) => { w[j] = v + ((j === focus ? 1 : 0) - v) * k; });
      paint(el, geo(time, w));
    };
    if (!reduced) {
      st = ScrollTrigger.create({ trigger: bySvg, start: "top bottom", end: "bottom top", onToggle: (x) => { alive = x.isActive; }, onRefresh: () => { alive = ScrollTrigger.isInViewport(bySvg); } });
      gsap.ticker.add(tick);
    }
    byStop = () => {
      gsap.ticker.remove(tick); st?.kill();
      byItems.forEach((li, j) => { on.forEach((e) => li.removeEventListener(e, enter)); off.forEach((e) => li.removeEventListener(e, leave)); li.classList.toggle("is-on", j === 0); });
    };
  }

  /* ── 4 · the roadmap: the timeline draws in once it arrives ── */
  const tl = $(".qs-tl");
  if (tl && !reduced) ScrollTrigger.create({ trigger: tl, start: "top 85%", once: true, onEnter: () => tl.classList.add("is-in") });

  return () => {
    dead = true;
    stages.forEach((s) => s.destroy()); splits.forEach((s) => s.revert()); mm?.revert(); byStop(); tl?.classList.remove("is-in");
    $$("[data-in], [data-up]").forEach((el) => el.classList.remove("is-in"));
    if (typeof grid === "function") grid();
  };
}
