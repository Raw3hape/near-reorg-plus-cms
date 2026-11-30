"use client";
// Hero study "Prism H", the cipher prism (encryption as refraction): a large hexagonal block on a faint field of ASCII; legible messages flow in
// along the floor, scramble at its outline, only green ciphers live under it, one green proof comes out the far side. The scene (three.js) is
// ./scene.ts, its object and materials ./prism.ts, its ASCII ./ascii.ts, the cipher exit's overlay ./cipher.ts; layout ./prism-h.css.
// `?mat=glass|metal` (glass by default: traced refraction of the floor through thick green glass; metal: brushed gunmetal with engraved ASCII lit
// green), `?exit=seal|cipher` (seal by default: the prism compresses into a green cube that lands on the h1's square; cipher: a wave of ciphered
// glyphs sweeps the art away). Like Pillar D (../pillar-d/PillarGlass.tsx), its canvas covers the whole hero (.hp), not just .hp__art, so nothing is
// clipped in the exits: a wrapper inside .hp__art pushed out to the hero's edges (the scene sets its offsets as it measures). The scene's chunk is
// fetched as soon as this module loads (in parallel with hydration); nothing shows until its first frame. Its scroll: one trigger on the hero,
// "top top" → "bottom top", progress 0..1 into the scene. No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./prism-h.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function PrismH() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null;
    let scene: { setProgress(p: number): void; dispose(): void } | null = null;
    const q = new URLSearchParams(location.search);
    const mat = q.get("mat") === "metal" ? "metal" : "glass";
    const exit = q.get("exit") === "cipher" ? "cipher" : "seal";
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        scene = mod.mount(canvas, { hp, art, wrap, sq: hp.querySelector<HTMLElement>(".ph__sq"), copy: hp.querySelector<HTMLElement>(".hp__copy") }, { reduced: prefersReduced(), mat, exit });
        const s = scene;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: "bottom top",
          onUpdate: (e) => s.setProgress(e.progress), onRefresh: (e) => s.setProgress(e.progress),
        });
        s.setProgress(st.progress);
      } catch (e) {
        console.warn("[hero-private prism-h] no scene:", e);   // no WebGL: the hero stays without its drawing
      }
    })();
    return () => { dead = true; st?.kill(); scene?.dispose(); scene = null; canvas.style.opacity = "0"; };
  }, []);
  return (
    <div style={{ position: "absolute", pointerEvents: "none", left: 0, top: 0, width: "100%", height: "100%" }}>
      <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%", opacity: 0 }} />
    </div>
  );
}
