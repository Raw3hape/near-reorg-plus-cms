// /quantum-security's motion (the reference page's, on our pieces):
//   - the homepage's ruled grid does the arrivals (../v3/proof-deeper/motion.ts) and protocol/final's drawings build as they arrive (art.ts);
//   - the h1 rises word by word on load, each [data-split] heading as it arrives (SplitText); the hero's [data-in] lines follow; [data-up] rises;
//   - the hero's plate: once drawn and while in view, its mint disc orbits the dashed ring (16 s a turn) and the ring's dashes run (CSS, .is-run);
//   - the chapter (desktop, motion on): the stage pins for 0.9 screen per step and the scroll drives one scene (scenes.ts) through the threat, the
//     rotation and mainnet; the step's copy and the index follow, a hairline shows how far along it is; a click on an index item scrolls to its step.
//     Phones and short screens: the steps stacked, each scene looping its own step. Reduced motion: each step's finished frame;
//   - Beyond's rings and the roadmap's timeline run while near the view.
import { SplitText } from "gsap/SplitText";
import type { MotionCtx } from "@/lib/motion/scroll";
import { smooth as smoothScroll } from "@/lib/motion/smooth";
import { mount as gridMount } from "../v3/proof-deeper/motion";
import { mountArt } from "../protocol/final/art";
import { faces, stage, type Stage } from "../protocol/b/stage";
import { atProgress, createChapter, createLayers, createRoadmap, loopU, stepParams } from "./scenes";

export function mount(root: HTMLElement, ctx: MotionCtx) {
  const { reduced, gsap, ScrollTrigger } = ctx;
  const grid = gridMount(root, ctx);
  const art = mountArt(root, ctx);
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll<T>(s)];
  const { mono, sans } = faces(root);
  const stages: Stage[] = [], offs: (() => void)[] = [], splits: SplitText[] = [];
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

  /* ── 1 · the hero's orbit ── */
  const hero = $("figure[data-art='hero']"), orbit = hero?.querySelector<SVGElement>("[data-orbit]"), disc = hero?.querySelector<SVGElement>("[data-disc]");
  if (hero && orbit && disc && !reduced) {
    const d = orbit.dataset, rx = +(d.rx ?? 0), ry = +(d.ry ?? 0), a0 = +(d.a0 ?? 0);
    let raf = 0, t0 = 0, running = false, seen = false;
    const frame = (now: number) => {
      if (!t0) t0 = now;
      const a = a0 + ((now - t0) / 16000) * Math.PI * 2;
      // the disc is drawn at angle a0: move it by the difference
      disc.setAttribute("transform", `translate(${(rx * Math.cos(a) - rx * Math.cos(a0)).toFixed(2)} ${(ry * Math.sin(a) - ry * Math.sin(a0)).toFixed(2)})`);
      raf = requestAnimationFrame(frame);
    };
    const sync = () => {
      const on = seen && hero.dataset.m === "done" && !document.hidden;
      if (on === running) return;
      running = on;
      hero.classList.toggle("is-run", on);
      if (on) { t0 = 0; raf = requestAnimationFrame(frame); } else cancelAnimationFrame(raf);
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); });
    io.observe(hero);
    hero.addEventListener("art:drawn", sync);
    document.addEventListener("visibilitychange", sync);
    offs.push(() => {
      io.disconnect(); hero.removeEventListener("art:drawn", sync); document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(raf); disc.removeAttribute("transform"); hero.classList.remove("is-run");
    });
  }

  /* ── 2 · the chapter ── */
  const band = $(".pb-band"), stageEl = $("[data-stage]");
  let mm: gsap.MatchMedia | null = null;
  const stacked = (into: Stage[], still: boolean) => $$<HTMLCanvasElement>("canvas[data-scene='step']", band ?? root).forEach((cv) => {
    const i = Number(cv.dataset.step) || 0, draw = createChapter({ mono, sans });
    into.push(stage(cv, (c, w, h, t) => draw(c, w, h, t, stepParams(i, still ? 1 : loopU(t))), { reduced: still, still: 11 }));
  });
  if (band && stageEl) {
    if (reduced) stacked(stages, true);
    else {
      mm = gsap.matchMedia();
      mm.add({ pin: "(min-width: 960px) and (min-height: 600px)", stack: "(max-width: 959px), (max-height: 599px)" }, (cx) => {
        const local: Stage[] = [];
        if (cx.conditions?.stack) { stacked(local, false); return () => local.forEach((s) => s.destroy()); }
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
          cur += (target - cur) * Math.min(1, dt * 7 || 1);   // the scene eases after the scroll, never jumps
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

  /* ── 3 · Beyond accounts' rings ── */
  const layersCv = $<HTMLCanvasElement>("canvas[data-scene='layers']");
  if (layersCv) { const draw = createLayers({ mono, sans }); stages.push(stage(layersCv, (c, w, h, t) => draw(c, w, h, t + 1.2), { reduced, still: 2.2 })); }

  /* ── 4 · the roadmap's timeline (its stops at the columns' text inset) ── */
  const roadCv = $<HTMLCanvasElement>("canvas[data-scene='roadmap']");
  if (roadCv) {
    const firstCol = $(".qs-rm__cols > .l-cell");
    const draw = createRoadmap({ mono, sans, inset: () => (firstCol && parseFloat(getComputedStyle(firstCol).paddingLeft)) || 24 });
    stages.push(stage(roadCv, draw, { reduced, still: 3.6 }));
  }

  return () => {
    dead = true;
    stages.forEach((s) => s.destroy()); offs.forEach((o) => o()); splits.forEach((s) => s.revert()); mm?.revert();
    $$("[data-in], [data-up]").forEach((el) => el.classList.remove("is-in"));
    art();
    if (typeof grid === "function") grid();
  };
}
