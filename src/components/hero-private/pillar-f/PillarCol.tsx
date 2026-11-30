"use client";
// Hero study "Pillar F", the column is the page: Pillar D's glass pillar (../pillar-d) re-laid round a column at the middle of the hero that splits
// it, the copy on the left (legible), the frame and its glass on the right (private), with depth on the paper (an isometric lattice, the column's
// long shadow) and the headline's cycling words printed as data on the column, stepping up into the core in step with it. During the hold the
// camera travels down the column, which thins to a line and becomes the rail's line below (./handoff.ts). The scene: ./scene.ts (geometry
// ./pillar.ts, look ./fx.ts, data ./glass.ts); layout: ./pillar-f.css (scoped to .hp[data-v="f"]). Like D, its canvas covers the whole hero (a
// wrapper inside .hp__art pushed out to the hero's edges); the scene's chunk is fetched as soon as this module loads; nothing shows until its first
// frame. Its scroll: one trigger on the hero, "top top" → "bottom top", progress 0..1 into the scene and the hand-off. The words: the headline's
// Cycle (../../v7/private/Cycle, read only) is followed through its DOM (data-on on .ph__w). No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import { WORDS } from "../../v7/private/Cycle";
import { handoff } from "./handoff";
import "./pillar-f.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function PillarCol() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null, mo: MutationObserver | null = null;
    let scene: { setProgress(p: number): void; word(i: number): void; dispose(): void } | null = null;
    const reduced = prefersReduced();
    const hand = handoff(hp, reduced);
    // the headline's word: its index among the .ph__w, the one with data-on
    const ws = () => [...hp.querySelectorAll<HTMLElement>(".ph__cy .ph__w")];
    const current = () => ws().findIndex((w) => w.hasAttribute("data-on"));
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        scene = mod.mount(canvas, { hp, art, wrap }, { reduced, glyph: "abstract", words: WORDS, word0: Math.max(0, current()) });
        const s = scene;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: "bottom top",
          onUpdate: (q) => { s.setProgress(q.progress); hand.setProgress(q.progress); },
          onRefresh: (q) => { s.setProgress(q.progress); hand.setProgress(q.progress); },
        });
        s.setProgress(st.progress); hand.setProgress(st.progress);
        let was = current();
        const cy = hp.querySelector(".ph__cy");
        if (cy) {
          mo = new MutationObserver(() => { const i = current(); if (i >= 0 && i !== was) { was = i; s.word(i); } });
          mo.observe(cy, { subtree: true, attributes: true, attributeFilter: ["data-on"] });
        }
      } catch (e) {
        console.warn("[hero-private pillar-f] no scene:", e);   // no WebGL: the hero stays without its drawing
      }
    })();
    return () => { dead = true; st?.kill(); mo?.disconnect(); hand.dispose(); scene?.dispose(); scene = null; canvas.style.opacity = "0"; };
  }, []);
  return (
    <div style={{ position: "absolute", pointerEvents: "none", left: 0, top: 0, width: "100%", height: "100%" }}>
      <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%", opacity: 0 }} />
    </div>
  );
}
