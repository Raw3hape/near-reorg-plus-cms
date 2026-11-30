// Hero study "Pillar F"'s hand-off: the column's last edge (the scene thins the column to one 1.5 px ink line down the middle of the hero as the
// hold ends) carried on as the page's own line, then landed on the rail's. A fixed hairline (a div on <body>, under the site header) takes over from
// the canvas at the end of the hold (setProgress 0.9 → 0.95, while the scene fades its own out, 0.93 → 0.985: they overlap, never a gap) and stays as
// the hero scrolls away: from the top of the screen down to the rail's line (rail/layer.ts draws it on a canvas at .rs__rail's height, in INK
// #1C1917, its two runs closing in from the edges to the node at the middle, 50 % of its stage). Read each frame: the rail's height and its centre.
// As the rail's section rises to its pin, the hairline drains down into the node's point (its top falls to the line), and is gone once the rail
// pins: the column has become the rail's line. Everything is a function of the scroll, so it plays back the same way. Reduced motion and
// phones (< 1000 px): never shown.
export type Handoff = { setProgress(p: number): void; dispose(): void };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const INK = "#1c1917", LW = 1.5;

export function handoff(hp: HTMLElement, reduced: boolean): Handoff {
  const el = document.createElement("div");
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed", left: "0", top: "0", width: `${LW}px`, height: "0", background: INK, pointerEvents: "none", zIndex: "60",
    display: "none", opacity: "0", willChange: "transform, height, opacity",
  });
  document.body.appendChild(el);
  let p = 0, raf = 0, shown = false;
  const hide = () => { if (shown) { el.style.display = "none"; shown = false; } };
  const update = () => {
    raf = 0;
    // phones (no hold: the hero scrolls straight away, the column inside its box): the column just thins and leaves with the hero
    const a = reduced || window.innerWidth < 1000 ? 0 : smooth(0.9, 0.95, p);
    if (a <= 0.001) return hide();
    const vh = window.innerHeight, hr = hp.getBoundingClientRect();
    const xHero = hr.left + hr.width / 2;
    // the rail: its line's height on screen, its height inside its stage (where it rests once pinned), the stage's centre
    const rail = document.querySelector<HTMLElement>("#layer .rs__rail");
    let ry = Infinity, local = vh * 0.62, xRail = xHero;
    if (rail?.parentElement) {
      const rr = rail.getBoundingClientRect(), sr = rail.parentElement.getBoundingClientRect();
      ry = rr.top; local = rr.top - sr.top; xRail = sr.left + sr.width / 2;
    }
    // it drains as the rail's line rises from the bottom of the screen to its pinned height
    const dr = Number.isFinite(ry) ? clamp((vh - ry) / Math.max(1, vh - local)) : 0;
    const bottom = Math.min(vh, ry + 1), top = Number.isFinite(ry) ? ry * sineIO(dr) : 0;
    if (bottom - top < 0.5 || dr >= 1) return hide();
    const x = xHero + (xRail - xHero) * dr;
    if (!shown) { el.style.display = "block"; shown = true; }
    el.style.transform = `translate3d(${(x - LW / 2).toFixed(2)}px, ${top.toFixed(2)}px, 0)`;
    el.style.height = `${(bottom - top).toFixed(2)}px`;
    el.style.opacity = a.toFixed(3);
  };
  const req = () => { if (!raf) raf = requestAnimationFrame(update); };
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  return {
    setProgress(q: number) { p = clamp(q); req(); },
    dispose() { cancelAnimationFrame(raf); window.removeEventListener("scroll", req); window.removeEventListener("resize", req); el.remove(); },
  };
}
