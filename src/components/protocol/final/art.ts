// The final Protocol page: the motion of the Vercel page's drawings (stack-kit r41, js/motion/motion.js §4, ported to the page's markup). Look:
// protocol-final.css (under .pr-f[data-motion], set by the grid's motion unless reduced motion). The hero's drawing is not one of these: it arrives
// after the page transition, draws itself in and runs its own ambient loop (./HeroShards.tsx, ./hero-shards-live.ts).
//   - the build: as a drawing arrives (its top past 90 % of the view) its outlines draw on (pathLength 1), the floor and the dashed grid fade in, the
//     details and faces follow, the dots last; the mint marks (.hi) are there from the first frame. A drawing already above the view (a reload
//     mid-page) is simply finished;
//   - the quantum key's dashed arc runs (its dashes flow from the key well to the classical key) while it is in view (CSS, .is-run).
import type { MotionCtx } from "@/lib/motion/scroll";

const W_OUT = 0.9;   // a stroke at or above this width is an outline (theirs: outlines ≈ 0.8–1.06, details ≈ 0.3–0.55)
const per = (n: number, total: number, max: number) => Math.min(max, total / Math.max(1, n));
const fx = (v: number) => v.toFixed(3) + "s";
const t = (el: Element, d: number, dur?: number) => {
  const s = (el as SVGElement).style; s.setProperty("--d", fx(d)); if (dur != null) s.setProperty("--t", fx(dur));
};

/** the build's timing (theirs, the plain branch): each class of mark gets its delay (--d) and duration (--t); returns when the build ends, in s */
function plan(fig: HTMLElement, svg: SVGSVGElement) {
  const $$ = (s: string) => [...svg.querySelectorAll<SVGElement>(s)];
  const lines = $$(".ln:not(.dsh)");
  lines.forEach((p) => p.setAttribute("pathLength", "1"));
  const out: SVGElement[] = [], det: SVGElement[] = [];
  lines.forEach((p) => ((parseFloat(p.getAttribute("stroke-width") || "1") || 1) >= W_OUT ? out : det).push(p));
  const fl = $$(".fl"), dsh = $$(".dsh"), fc = $$(".fc:not(.hi)"), dt = $$(".dt"), hi = $$(".hi");
  fl.forEach((f) => t(f, 0, 0.6));
  dsh.forEach((f, i) => t(f, 0.12 + i * 0.05, 0.6));
  const so = per(out.length, 0.45, 0.08);
  out.forEach((p, i) => t(p, 0.05 + i * so, 0.75));
  const sd = per(det.length, 0.3, 0.05);
  det.forEach((p, i) => t(p, 0.5 + i * sd, 0.5));
  const sf = per(fc.length, 0.35, 0.03);
  fc.forEach((f, i) => t(f, 0.55 + i * sf, 0.55));
  const st = per(dt.length, 0.3, 0.012);
  dt.forEach((f, i) => t(f, 0.8 + i * st, 0.4));
  return Math.max(1.05 + hi.length * 0.08 + 0.6, 0.05 + so * out.length + 0.75, 0.55 + sf * fc.length + 0.55);
}

export function mountArt(root: HTMLElement, { reduced }: MotionCtx) {
  const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = root) => [...el.querySelectorAll<T>(s)];
  const timers: number[] = [], observers: IntersectionObserver[] = [];
  const later = (fn: () => void, ms: number) => { timers.push(window.setTimeout(fn, ms)); };
  const figs = $$<HTMLElement>("figure[data-art]");

  /* ── the build ── */
  const finish = (fig: HTMLElement) => {
    fig.classList.remove("m-arm", "m-in");
    fig.querySelectorAll("[pathLength]").forEach((p) => p.removeAttribute("pathLength"));
    fig.dataset.m = "done";
    fig.dispatchEvent(new CustomEvent("art:drawn"));
  };
  if (reduced) figs.forEach((f) => { f.dataset.m = "done"; });
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const fig = e.target as HTMLElement; io.unobserve(fig);
      void fig.getBoundingClientRect();   // the armed state is committed before the play
      fig.classList.add("m-in");
      later(() => finish(fig), (Number(fig.dataset.mEnd) || 1.6) * 1000 + 120);
    }), { rootMargin: "0px 0px -10% 0px" });
    observers.push(io);
    figs.forEach((fig) => {
      const svg = fig.querySelector<SVGSVGElement>(":scope > svg"); if (!svg) return;
      if (fig.getBoundingClientRect().bottom < 0) { fig.dataset.m = "done"; return; }   // already above the view: finished
      fig.dataset.mEnd = plan(fig, svg).toFixed(2);
      fig.classList.add("m-arm");
      io.observe(fig);
    });
  }

  /* ── the quantum key's arc runs while in view ── */
  const q = root.querySelector<HTMLElement>("figure[data-art='quantum']");
  if (q && !reduced) {
    const io = new IntersectionObserver(([e]) => q.classList.toggle("is-run", e.isIntersecting), { rootMargin: "10% 0px" });
    io.observe(q); observers.push(io);
  }

  return () => {
    timers.forEach((x) => clearTimeout(x)); observers.forEach((o) => o.disconnect());
    figs.forEach((f) => { finish(f); delete f.dataset.m; delete f.dataset.mEnd; });
  };
}
