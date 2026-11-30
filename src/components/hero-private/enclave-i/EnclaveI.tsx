"use client";
// Hero study "Enclave I": a secure enclave chip (four stacked slabs round a green core) made of ASCII, in three.js (./scene.ts; the ASCII
// ./glyphs.ts; materials ./materials.ts; post ./post.ts; the cipher exit's page overlay ./cipher.ts). Like Pillar D (../pillar-d/PillarGlass.tsx)
// its canvas covers the whole hero (.hp), not just .hp__art, so nothing is ever clipped: a wrapper inside .hp__art pushed out to the hero's
// edges (the scene sets its offsets as it measures). The scene's code (with three.js) is its own chunk, fetched as soon as this module loads (in
// parallel with hydration); nothing shows until its first frame. Its scroll: one trigger on the hero, "top top" → "bottom top", progress 0..1.
// The h1's words (v7's Cycle, untouched) are followed through the DOM: a MutationObserver on .ph__cy reads which .ph__w carries data-on (each
// word sends a burst of legible text; "by design" charges the chip).
// Switches: `?mat=glass|metal` (glass by default), `?exit=seal|cipher` (seal by default). Layout: ./enclave-i.css. No WebGL: the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./enclave-i.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function EnclaveI() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null, mo: MutationObserver | null = null;
    let scene: { setProgress(p: number): void; word(i: number): void; dispose(): void } | null = null;
    const q = new URLSearchParams(location.search);
    const mat = q.get("mat") === "metal" ? "metal" : "glass", exit = q.get("exit") === "cipher" ? "cipher" : "seal";
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        scene = mod.mount(canvas, { hp, art, wrap, sq: hp.querySelector<HTMLElement>(".ph__sq") }, { reduced: prefersReduced(), mat, exit });
        const s = scene;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: "bottom top",
          onUpdate: (v) => s.setProgress(v.progress), onRefresh: (v) => s.setProgress(v.progress),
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
        console.warn("[hero-private enclave-i] no scene:", e);   // no WebGL: the hero stays without its drawing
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
