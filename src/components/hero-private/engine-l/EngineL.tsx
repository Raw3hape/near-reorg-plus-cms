"use client";
// Hero study "Engine L", privacy as a cipher machine: an isometric encryption machine in three.js (./scene.ts; its parts ./machine.ts, ./parts.ts;
// glyphs ./ascii.ts; materials ./materials.ts). A reel of tape printed with legible ASCII feeds its mouth, five rotor drums step and scramble it, the
// ciphered stream crosses a glass conduit into a sealed chamber with the green core, and one green proof cube drops out onto a tray.
// `?mat=glass|metal` (glass by default): paper-white bodies with clear NEAR-green glass, or brushed aluminium and graphite with the engraving lit
// green. `?exit=seal|cipher` (seal by default): the machine closes and compresses into a green cube that lands on the h1's square, or a wave of
// ciphered ASCII runs out from it across the hero right into the next section.
// Like Pillar D (../pillar-d/PillarGlass.tsx), the canvas covers the whole hero (.hp), not just .hp__art, so nothing is ever clipped: a wrapper inside
// .hp__art pushed out to the hero's edges (the scene sets its offsets as it measures). The scene's code is its own chunk, fetched as soon as this module
// loads; nothing shows until its first frame. Its scroll: one trigger on the hero, "top top" → "bottom top", progress 0..1 into the scene. Layout:
// ./engine-l.css (scoped to data-v="l"). No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./engine-l.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function EngineL() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null;
    let scene: { setProgress(p: number): void; dispose(): void } | null = null;
    const q = new URLSearchParams(location.search);
    const mat = q.get("mat") === "metal" ? "metal" : "glass", exit = q.get("exit") === "cipher" ? "cipher" : "seal";
    hp.dataset.mat = mat; hp.dataset.exit = exit;
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        const s = await mod.mount(canvas, { hp, art, wrap, copy: hp.querySelector<HTMLElement>(".hp__copy") }, { reduced: prefersReduced(), mat, exit });
        if (dead) { s.dispose(); return; }
        scene = s;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: "bottom top",
          onUpdate: (e) => s.setProgress(e.progress), onRefresh: (e) => s.setProgress(e.progress),
        });
        s.setProgress(st.progress);
      } catch (e) {
        console.warn("[hero-private engine-l] no scene:", e);   // no WebGL: the hero stays without its drawing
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
