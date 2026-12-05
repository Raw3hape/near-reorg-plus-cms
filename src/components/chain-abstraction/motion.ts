// Chain Abstraction's motion (the reference's, on our pieces). The homepage's ruled grid does the arrivals (../v3/proof-deeper/motion.ts: rows draw in,
// [data-rv] rises, the photo plates); the Protocol page's art (../protocol/final/art.ts) builds every plate as it arrives and lands the count of chains
// cell by cell. On top of it:
//   - the h1 rises word by word on load, each h2 ([data-split]) as it arrives; the hero's [data-in] lines follow the h1; [data-up] rises as it arrives;
//   - the three cards' icons (./WhyIcons.tsx) rest as dots and join into lines as they arrive, the mint last; again when their card is hovered;
//   - Unlocks: the step whose top has passed 60 % of the view is on (the others step back), and the isometric beside it (./AccountHub.tsx) eases into
//     that step's state (0 out to every chain and back, 1 a swap through the account, 2 chain to chain), its coins running while it is near the view.
//     Focus inside a step turns it on too;
//   - System: a legend line (hover or focus) lights its layer of the plate; a layer (hover) lights its line;
//   - next: the isometric of one account, today to tomorrow (./NextIso.tsx), runs while near the view;
//   - the chapter (desktop, motion on): the stage pins for about 0.9 screen per step; the scroll drives the scene through lock and mint, the account
//     signing on the chains, the signers sharing the key (each morphing into the next); the step's copy and the index follow; a hairline shows how far
//     along it is; an index link scrolls to its step's share of the pin. Phones: the steps stacked, each scene running its own step on a loop.
// Reduced motion: no split, no pin, no loop: every plate finished, every icon drawn, every scene at a finished frame, the Unlocks states switch as stills.
import { SplitText } from "gsap/SplitText";
import type { MotionCtx } from "@/lib/motion/scroll";
import { mount as gridMount } from "../v3/proof-deeper/motion";
import { mountArt } from "../protocol/final/art";
import { faces, stage, type Stage } from "../protocol/b/stage";
import { atProgress, createSignatures, STILL, stepParams, type SigClock } from "./scenes";
import { collectHub, hubGeo, paintHub } from "./AccountHub";
import { collectNext, nextGeo, paintNext } from "./NextIso";

export function mount(root: HTMLElement, ctx: MotionCtx) {
  const { reduced, gsap, ScrollTrigger } = ctx;
  const grid = gridMount(root, ctx);
  const art = mountArt(root, ctx);
  const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => el.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll<T>(s)];
  const { mono } = faces(root);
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

  /* ── the cards' icons: dots that join into lines, the mint last (Community's way); again on hover ── */
  const icons = $$<SVGSVGElement>("svg[data-ca-ic]");
  if (icons.length) {
    if (reduced) icons.forEach((ic) => ic.classList.add("is-on"));
    else {
      const io = new IntersectionObserver((es) => es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        const ic = e.target as SVGSVGElement;
        ic.style.setProperty("--ic-d", `${(0.15 + icons.indexOf(ic) * 0.12).toFixed(2)}s`);
        ic.classList.add("is-on");
      }), { rootMargin: "0px 0px -12% 0px" });
      icons.forEach((ic) => {
        io.observe(ic);
        const host = ic.closest("li") ?? ic.parentElement;
        let tm = 0;
        host?.addEventListener("pointerenter", () => {
          if (!ic.classList.contains("is-on")) return;
          ic.style.setProperty("--ic-d", "0s");
          ic.classList.add("is-rew"); clearTimeout(tm);
          tm = window.setTimeout(() => ic.classList.toggle("is-rew", false), 220);
        }, on);
      });
      offs.push(() => io.disconnect());
    }
  }

  /* ── Unlocks: the step at the view's 60 % line sets the scene's state ── */
  const unl = $("[data-steps]");
  if (unl) {
    const steps = $$("[data-s]", unl).filter((el) => !el.closest("svg"));
    const svg = $<SVGSVGElement>("figure[data-hub] svg", unl), el = svg ? collectHub(svg) : null;
    let cur = "", target = 0, s = 0, time = 0, near = false;
    const set = (x: HTMLElement) => {
      const k = x.dataset.s || "1";
      if (k === cur) return;
      cur = k; target = Number(k) - 1;
      steps.forEach((y) => y.classList.toggle("is-on", y === x));
      if (reduced && el) paintHub(el, hubGeo(target, 0));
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
    unl.addEventListener("focusin", (e) => { const x = steps.find((y) => y.contains(e.target as Node)); if (x) set(x); }, on);
    unl.classList.add("is-live");
    pick();
    s = target;
    // the scene: eased toward the step's state, its clock running only while it is near the view
    if (el && svg && !reduced) {
      const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; }, { rootMargin: "15% 0px" });
      io.observe(svg);
      const tick = (_t: number, dt: number) => {
        if (!near) return;
        time += dt / 1000;
        s += (target - s) * (1 - Math.pow(0.93, dt / 16.7));
        paintHub(el, hubGeo(s, time));
      };
      gsap.ticker.add(tick);
      offs.push(() => { gsap.ticker.remove(tick); io.disconnect(); });
    } else if (el) paintHub(el, hubGeo(target, 0));
    offs.push(() => { cancelAnimationFrame(raf); unl.classList.toggle("is-live", false); });
    // phones: each step's own plate runs its state while it is near the view (hidden on desktop, so never near there)
    if (!reduced) {
      $$<HTMLElement>("figure[data-hub-m]", unl).forEach((fig) => {
        const msvg = $<SVGSVGElement>("svg", fig), mel = msvg ? collectHub(msvg) : null, k = Number(fig.dataset.hubM);
        if (!mel || !msvg) return;
        let mnear = false, mt = 0;
        const io = new IntersectionObserver(([e]) => { mnear = e.isIntersecting; }, { rootMargin: "10% 0px" });
        io.observe(msvg);
        const tick = (_t: number, dt: number) => { if (!mnear) return; mt += dt / 1000; paintHub(mel, hubGeo(k, mt)); };
        gsap.ticker.add(tick);
        offs.push(() => { gsap.ticker.remove(tick); io.disconnect(); });
      });
    }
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

  /* ── next: one account, today to tomorrow (the markup is its still; the loop runs while near the view) ── */
  const nextSvg = $<SVGSVGElement>("figure[data-next] svg");
  if (nextSvg && !reduced) {
    const el = collectNext(nextSvg);
    let near = false, time = 0;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !near) time = 0.01;   // each time it comes near, the story starts from today
      near = e.isIntersecting;
    }, { rootMargin: "10% 0px" });
    io.observe(nextSvg);
    const tick = (_t: number, dt: number) => { if (!near) return; time += dt / 1000; paintNext(el, nextGeo(time)); };
    gsap.ticker.add(tick);
    offs.push(() => { gsap.ticker.remove(tick); io.disconnect(); paintNext(el, nextGeo(0)); });
  }

  /* ── the chapter ── */
  const band = $(".ca-chap"), stageEl = band ? $("[data-stage]", band) : null;
  const scene = () => createSignatures({ mono });
  let mm: gsap.MatchMedia | null = null;
  if (band && stageEl) {
    const idx = $$(".pb-idx__i", band);
    if (reduced) {
      $$<HTMLCanvasElement>("canvas[data-scene='step']", band).forEach((cv) => {
        const i = Number(cv.dataset.step) || 0, draw = scene();
        stages.push(stage(cv, (c, w, h, t) => draw(c, w, h, t, stepParams(i)), { reduced, still: STILL[i] ?? STILL[0] }));
      });
    } else {
      mm = gsap.matchMedia();
      mm.add({ pin: "(min-width: 960px) and (min-height: 600px)", stack: "(max-width: 959px), (max-height: 599px)" }, (cx) => {
        const local: Stage[] = [];
        if (cx.conditions?.stack) {
          // each step on its own, its cycle looping (the stage's time starts as it nears the view, so the first cycle starts on cue)
          $$<HTMLCanvasElement>("canvas[data-scene='step']", band).forEach((cv) => {
            const i = Number(cv.dataset.step) || 0, draw = scene(), clock: SigClock = { req: 0.5, bridge: 0.5 };
            local.push(stage(cv, (c, w, h, t) => draw(c, w, h, t, stepParams(i), clock), { reduced: false }));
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
