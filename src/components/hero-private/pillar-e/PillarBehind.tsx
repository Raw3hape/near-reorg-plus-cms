"use client";
// Hero study "Pillar E", behind the glass: Pillar D's drawing in three.js (./scene.ts; geometry ./pillar.ts; look ./fx.ts; the data and its diffusion
// ./glass.ts), bigger and bleeding off the right edge (./pillar-e.css), with a slab of its frosted glass standing in front of the copy's right edge and
// three sheets of the same glass rising over the hero as the page moves on to the rail (./veil.ts, DOM layers the scene adds to .hp). Like D, its
// canvas covers the whole hero (a wrapper inside .hp__art pushed out to the hero's edges; the scene sets its offsets as it measures). The scene's code
// (with three.js) is its own chunk, fetched as soon as this module loads; nothing shows until its first frame. Its scroll: one trigger on the hero,
// "top top" → "bottom top", progress 0..1 into the scene. The h1's words (v7's Cycle, untouched) are followed through the DOM: a MutationObserver on
// .ph__cy reads which .ph__w carries data-on and tells the scene (each word sends a packet up the chain; "by design" seals the core).
// No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./pillar-e.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function PillarBehind() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null, mo: MutationObserver | null = null;
    let scene: { setProgress(p: number): void; word(i: number): void; dispose(): void } | null = null;
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        scene = mod.mount(canvas, { hp, art, wrap }, { reduced: prefersReduced(), glyph: "abstract" });
        const s = scene;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: "bottom top",
          onUpdate: (q) => s.setProgress(q.progress), onRefresh: (q) => s.setProgress(q.progress),
        });
        s.setProgress(st.progress);
        // the h1's word: its index among the cycle's words, each time it changes
        const cy = hp.querySelector(".ph__cy");
        if (cy) {
          const words = [...cy.querySelectorAll(".ph__w")];
          const read = () => { const i = words.findIndex((w) => w.hasAttribute("data-on")); if (i >= 0) s.word(i); };
          mo = new MutationObserver(read);
          mo.observe(cy, { subtree: true, attributes: true, attributeFilter: ["data-on"] });
          read();
        }
      } catch (e) {
        console.warn("[hero-private pillar-e] no scene:", e);   // no WebGL: the hero stays without its drawing
      }
    })();
    return () => { dead = true; mo?.disconnect(); st?.kill(); scene?.dispose(); scene = null; canvas.style.opacity = "0"; };
  }, []);
  return (
    <div style={{ position: "absolute", pointerEvents: "none", left: 0, top: 0, width: "100%", height: "100%" }}>
      <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%", opacity: 0 }} />
    </div>
  );
}
