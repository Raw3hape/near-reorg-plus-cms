// Foundation E's motion (markup: FoundationE.tsx). B's for the sections it keeps (../b/motion.ts); new here:
//   · the hero: the headline's words rise and the drawing (the Figma orbit, HeroOrbit.tsx) fades up; it then runs its own ambient loop, whatever the
//     scroll or the pointer do.
//   · "smaller" (desktop): the two lines start the width of the screen and shrink to the left; the text beside them arrives on the right; the section
//     then scrolls on.
// Reduced motion: everything in its final state, still.
import type { Mount, MotionCtx } from "@/lib/motion/scroll";
import { mount as gridMount } from "../../v3/proof-deeper/motion";
import { mountGlass, mountReveals } from "../b/motion";
import { mountOperateE } from "./operate-motion";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const f = (n: number) => n.toFixed(3);

/* ==================================================================== the hero */
// The headline's words rise, the line under them follows, the drawing fades up. The drawing then keeps itself alive (HeroOrbit.tsx, its own loop).
function mountHero(root: HTMLElement, { reduced, gsap }: MotionCtx) {
  const hero = root.querySelector<HTMLElement>(".fe-hero");
  const art = hero?.querySelector<HTMLElement>(".fe-art");
  if (!hero || !art) return;
  const words = Array.from(hero.querySelectorAll<HTMLElement>(".fb-wi")), after = Array.from(hero.querySelectorAll<HTMLElement>("[data-hero-rv]"));
  if (reduced) { hero.classList.add("is-ready"); return () => hero.classList.remove("is-ready"); }

  gsap.set(words, { yPercent: 40, autoAlpha: 0 });   /* unmasked: the words rise a little and fade in, so no letter is ever clipped */
  gsap.set(after, { autoAlpha: 0, y: 18 });
  gsap.set(art, { autoAlpha: 0, y: 24 });
  hero.classList.add("is-ready");
  const tl = gsap.timeline({ delay: 0.1 });
  tl.to(words, { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: "power4.out", stagger: 0.04 }, 0)
    .to(after, { autoAlpha: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.1 }, 0.45)
    .to(art, { autoAlpha: 1, y: 0, duration: 1.4, ease: "power3.out" }, 0.2);
  return () => { tl.kill(); gsap.set(art, { clearProps: "all" }); hero.classList.remove("is-ready"); };
}

/* ==================================================================== smaller */
function mountSmall(root: HTMLElement, { reduced, ScrollTrigger }: MotionCtx) {
  const sec = root.querySelector<HTMLElement>(".fe-small");
  if (!sec || reduced || !matchMedia("(min-width: 860px)").matches) return;
  const stage = sec.querySelector<HTMLElement>(".fe-small__stage")!, h = sec.querySelector<HTMLElement>(".fe-small__h")!, body = sec.querySelector<HTMLElement>(".fe-small__body")!;
  const acc = sec.querySelector<HTMLElement>(".fe-small__acc")!, sq = sec.querySelector<HTMLElement>(".fe-small__sq")!;
  const sns = Array.from(sec.querySelectorAll<HTMLElement>(".fe-sn")), probe = root.querySelector<HTMLElement>(".fb-tr .fb-h2");
  const end = sec.querySelector<HTMLElement>(".fe-small__end")!;   // its rule arrives with its line
  sec.classList.add("is-scene");
  let vh = innerHeight, big = 1, target = 0.5, H = 1, accW = 0;
  const measure = () => {
    vh = stage.clientHeight; h.style.transform = ""; h.style.letterSpacing = "";
    big = parseFloat(getComputedStyle(h).fontSize); H = h.offsetHeight; accW = acc.offsetWidth;
    // the heading it settles into: a section heading's size, and never past the text's column on the right
    const room = body.getBoundingClientRect().left - stage.getBoundingClientRect().left - 48;
    target = Math.min((probe ? parseFloat(getComputedStyle(probe).fontSize) : 56) * 1.1 / big, room / Math.max(1, h.scrollWidth));
  };
  const apply = (p: number) => {
    const e = ease(seg(p, 0.08, 0.5)), s = 1 + (target - 1) * e;
    h.style.letterSpacing = `${f(-0.02 - 0.015 * e)}em`;
    h.style.transform = `translate3d(0, ${((vh - H * s) / 2).toFixed(1)}px, 0) scale(${f(s)})`;
    acc.style.transform = `scale(${f(1 - 0.12 * e)})`;
    sq.style.transform = `translateX(${(-accW * 0.12 * e).toFixed(1)}px) scale(${f(1 - 0.4 * e)})`; sq.style.borderRadius = `${(50 * e).toFixed(1)}%`;
    sns.forEach((el, i) => { el.style.opacity = f(seg(p, 0.38 + i * 0.07, 0.48 + i * 0.07)); });
    end.style.borderTopColor = `rgb(38 38 38 / ${f(0.24 * seg(p, 0.38 + (sns.length - 1) * 0.07, 0.48 + (sns.length - 1) * 0.07))})`;
  };
  ScrollTrigger.create({ trigger: sec, start: "top top", end: "bottom bottom", onUpdate: (s) => apply(s.progress), onRefreshInit: measure, onRefresh: (s) => apply(s.progress) });
  measure(); apply(0);
  return () => { sec.classList.remove("is-scene"); [h, acc, sq, end, ...sns].forEach((el) => el.removeAttribute("style")); };
}

/** every section's motion, under one gsap context (useScrollMotion) */
export const mountAll: Mount = (root, ctx) => {
  const offs = [gridMount(root, ctx), mountHero(root, ctx), mountReveals(root, ctx), mountSmall(root, ctx), mountGlass(root, ctx), mountOperateE(root, ctx)];
  return () => offs.forEach((o) => { if (typeof o === "function") o(); });
};
