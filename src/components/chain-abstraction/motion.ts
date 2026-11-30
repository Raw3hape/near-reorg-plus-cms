// Chain Abstraction's motion (the reference's, on our pieces). The homepage's ruled grid does the arrivals (../v3/proof-deeper/motion.ts: rows draw in,
// [data-rv] rises, the photo plates); the Protocol page's art (../protocol/final/art.ts) builds every plate as it arrives and lands the count of chains
// cell by cell. On top of it:
//   - the h1 rises word by word on load, each h2 ([data-split]) as it arrives; the hero's [data-in] lines follow the h1; [data-up] rises as it arrives;
//   - Unlocks: the step whose top has passed 60 % of the view is on (the others step back), and the sticky plate shows its state: 1 the account's dots
//     pop in, 2 the route draws and its mark pops, 3 the asset travels along its track. Focus inside a step turns it on too;
//   - System: a legend line (hover or focus) lights its layer of the plate; a layer (hover) lights its line;
//   - next: the scene of one account, today to tomorrow, runs while near the view;
//   - the chapter (desktop, motion on): the stage pins for about 0.9 screen per step; the scroll drives the lanes through lock and mint, the signers,
//     the native landings (blended at each change); the step's copy and the index follow; a hairline shows how far along it is; an index link scrolls
//     to its step's share of the pin. Phones: the steps stacked, each scene running its own step on a loop.
// Reduced motion: no split, no pin, no loop: every plate finished, every scene at a finished frame, the Unlocks states switch without their moves.
import { SplitText } from "gsap/SplitText";
import type { MotionCtx } from "@/lib/motion/scroll";
import { mount as gridMount } from "../v3/proof-deeper/motion";
import { mountArt } from "../protocol/final/art";
import { clamp01, faces, stage, type Stage } from "../protocol/b/stage";
import { atProgress, createNext, createSignatures, NEXT_STILL, STILL, stepParams, type SigClock } from "./scenes";

export function mount(root: HTMLElement, ctx: MotionCtx) {
  const { reduced, gsap, ScrollTrigger } = ctx;
  const grid = gridMount(root, ctx);
  const art = mountArt(root, ctx);
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll<T>(s)];
  const { mono, sans } = faces(root);
  const stages: Stage[] = [], offs: (() => void)[] = [], splits: SplitText[] = [];
  const ac = new AbortController(), on = { signal: ac.signal }, passive = { signal: ac.signal, passive: true };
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

  /* ── Unlocks: the step at the view's 60 % line sets the plate's state ── */
  const unl = $("[data-steps]");
  if (unl) {
    const steps = $$("[data-s]", unl).filter((el) => !el.closest("svg"));
    const fig = $<HTMLElement>("figure[data-art='unlocks']", unl);
    let cur = "";
    const play = (s: string) => {
      const g = fig?.querySelector(`svg [data-s="${s}"]`);
      if (!g || reduced) return;
      if (s === "1") gsap.fromTo(g.querySelectorAll(".dt"), { scale: 0.3, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.5, ease: "back.out(2.2)", stagger: { each: 0.018, from: "start" }, overwrite: true });
      if (s === "2") {
        const route = g.querySelector(".route"), mark = g.querySelector(".hi-ln");
        if (route) gsap.fromTo(route, { strokeDashoffset: 64 }, { strokeDashoffset: 0, duration: 1.1, ease: "power2.out", overwrite: true });
        if (mark) gsap.fromTo(mark, { scale: 0.4, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.55, ease: "back.out(2.4)", delay: 0.45, overwrite: true });
      }
      if (s === "3") {
        const track = g.querySelector<SVGGeometryElement>(".trk"), asset = g.querySelector("[data-asset]");
        if (track && asset) {
          const len = track.getTotalLength(), end = track.getPointAtLength(len), o = { u: 0 };
          gsap.fromTo(o, { u: 0 }, {
            u: 1, duration: 0.95, ease: "power2.inOut", overwrite: true,
            onUpdate: () => { const pt = track.getPointAtLength(o.u * len); asset.setAttribute("transform", `translate(${(pt.x - end.x).toFixed(2)} ${(pt.y - end.y).toFixed(2)})`); },
          });
        }
      }
    };
    const set = (el: HTMLElement) => {
      const s = el.dataset.s || "1";
      if (s === cur) return;
      cur = s;
      if (fig) fig.dataset.state = s;
      steps.forEach((x) => x.classList.toggle("is-on", x === el));
      play(s);
    };
    const pick = () => {
      const line = innerHeight * 0.6;
      let at = steps[0];
      steps.forEach((x) => { if (x.getBoundingClientRect().top <= line) at = x; });
      if (at) set(at);
    };
    let raf = 0;
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; pick(); }); };
    addEventListener("scroll", onScroll, passive);
    addEventListener("resize", onScroll, on);
    unl.addEventListener("focusin", (e) => { const x = steps.find((s) => s.contains(e.target as Node)); if (x) set(x); }, on);
    unl.classList.add("is-live");
    pick();
    offs.push(() => { cancelAnimationFrame(raf); unl.classList.remove("is-live"); });
  }

  /* ── System: a legend line lights its layer, a layer its line ── */
  const parts = $("[data-parts]");
  if (parts) {
    const fig = $<HTMLElement>("figure[data-art='system']", parts);
    const links = $$("[data-part-link]", parts), layers = fig ? $$<SVGElement>("[data-part]", fig) : [];
    const light = (k: string) => {
      links.forEach((l) => l.classList.toggle("is-on", l.dataset.partLink === k));
      fig?.classList.toggle("has-on", !!k);
      layers.forEach((g) => g.classList.toggle("is-on", g.getAttribute("data-part") === k));
    };
    links.forEach((l) => {
      l.addEventListener("pointerenter", () => light(l.dataset.partLink || ""), on);
      l.addEventListener("focus", () => light(l.dataset.partLink || ""), on);
      l.addEventListener("pointerleave", () => light(""), on);
      l.addEventListener("blur", () => light(""), on);
    });
    layers.forEach((g) => {
      g.addEventListener("pointerenter", () => light(g.getAttribute("data-part") || ""), on);
      g.addEventListener("pointerleave", () => light(""), on);
    });
  }

  /* ── next: one account, today to tomorrow ── */
  const nextCv = $<HTMLCanvasElement>("canvas[data-scene='next']");
  if (nextCv) { const draw = createNext({ mono }); stages.push(stage(nextCv, (c, w, h, t) => draw(c, w, h, t), { reduced, still: NEXT_STILL })); }

  /* ── the chapter ── */
  const band = $(".ca-chap"), stageEl = band ? $("[data-stage]", band) : null;
  const scene = (only?: number) => createSignatures({ mono, sans, only });
  let mm: gsap.MatchMedia | null = null;
  if (band && stageEl) {
    const idx = $$(".pb-idx__i", band);
    if (reduced) {
      $$<HTMLCanvasElement>("canvas[data-scene='step']", band).forEach((cv) => {
        const i = Number(cv.dataset.step) || 0, draw = scene(i);
        stages.push(stage(cv, (c, w, h, t) => draw(c, w, h, t, stepParams(i, 1)), { reduced, still: STILL[i] ?? STILL[0] }));
      });
    } else {
      mm = gsap.matchMedia();
      mm.add({ pin: "(min-width: 960px) and (min-height: 600px)", stack: "(max-width: 959px), (max-height: 599px)" }, (cx) => {
        const local: Stage[] = [];
        if (cx.conditions?.stack) {
          // each step on its own, on a 10 s loop (its clocks restart with the loop, so the cycle starts on cue)
          $$<HTMLCanvasElement>("canvas[data-scene='step']", band).forEach((cv) => {
            const i = Number(cv.dataset.step) || 0, draw = scene(i);
            local.push(stage(cv, (c, w, h, t) => {
              const t0 = 10 * Math.floor(t / 10) + 0.8;
              draw(c, w, h, t, stepParams(i, clamp01(((t % 10) - 0.8) / 6)), { req: t0, bridge: t0 });
            }, { reduced: false }));
          });
          return () => local.forEach((s) => s.destroy());
        }
        band.classList.add("is-pinned");
        const steps = $$(".pb-step", band), bar = $("[data-bar]", band), n = steps.length;
        const cv = $<HTMLCanvasElement>("canvas[data-scene='chapter']", band);
        let target = 0, cur = 0, shown = -1, sceneOn = -1;
        const clock: SigClock = { req: 0, bridge: 0 };
        const show = (i: number) => {
          if (i === shown) return; shown = i;
          steps.forEach((s, j) => { s.classList.toggle("is-on", j === i); s.toggleAttribute("inert", j !== i); });
          idx.forEach((el, j) => el.classList.toggle("is-on", j === i));
        };
        show(0);
        const draw = scene();
        if (cv) local.push(stage(cv, (c, w, h, t, dt) => {
          cur += (target - cur) * Math.min(1, dt * 7 || 1);   // the scene eases after the scroll, never jumps
          const a = atProgress(cur, n);
          if (a.on !== sceneOn) {
            // entering a step restarts its cycle: the bridge's on lock and mint, the request's on the signers (not when coming back from the last step)
            if (a.on === 0) clock.bridge = t - 0.15;
            if (a.on === 1 && sceneOn !== 2) clock.req = t - 0.1;
            sceneOn = a.on;
          }
          draw(c, w, h, t, a.params, clock);
        }, { reduced: false, margin: "0px" }));
        const st = ScrollTrigger.create({
          trigger: stageEl, start: "top top", end: () => "+=" + Math.round(innerHeight * 0.9 * n), pin: true, pinSpacing: true, anticipatePin: 1,
          onUpdate: (s) => { target = s.progress; show(atProgress(s.progress, n).on); if (bar) bar.style.transform = `scaleX(${s.progress.toFixed(4)})`; },
          onRefresh: (s) => { target = s.progress; },
        });
        // an index link scrolls to its step's share of the pin
        const go = (e: Event) => {
          const i = Number((e.currentTarget as HTMLElement).dataset.go);
          if (Number.isNaN(i)) return;
          e.preventDefault();
          scrollTo({ top: st.start + (st.end - st.start) * ((i + 0.41) / n), behavior: "smooth" });
        };
        const gos = $$("[data-go]", band);
        gos.forEach((a) => a.addEventListener("click", go));
        return () => {
          gos.forEach((a) => a.removeEventListener("click", go));
          local.forEach((s) => s.destroy());
          band.classList.remove("is-pinned");
          steps.forEach((s) => { s.classList.remove("is-on"); s.removeAttribute("inert"); });
          idx.forEach((el) => el.classList.remove("is-on"));
        };
      });
    }
  }

  return () => {
    dead = true;
    ac.abort();
    stages.forEach((s) => s.destroy()); offs.forEach((o) => o()); splits.forEach((s) => s.revert()); mm?.revert();
    $$("[data-in], [data-up]").forEach((el) => el.classList.remove("is-in"));
    art();
    if (typeof grid === "function") grid();
  };
}
