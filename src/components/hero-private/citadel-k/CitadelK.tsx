"use client";
// Hero study "Citadel K", privacy as a district of machines on a circuit board: terminals send legible text along conduits through a shield of
// glass into a sealed enclave; only a green proof comes out (three.js: ./scene.ts; parts ./parts.ts; materials ./materials.ts; glyphs ./ascii.ts;
// screens ./screens.ts). `?mat=glass|metal` (glass by default): paper-white parts with clear green glass, or machined aluminium and graphite with
// engraved ASCII lit green. `?exit=seal|cipher` (seal by default): the citadel closes and flies as a green cube onto the h1's square, or a wave
// of ciphered ASCII runs out from it across the hero and the next section comes up right behind it.
// Like Pillar D (../pillar-d/PillarGlass.tsx), the canvas covers the whole hero (.hp), not just .hp__art, so nothing is ever clipped: a wrapper
// inside .hp__art pushed out to the hero's edges (the scene sets its offsets as it measures). The scene's code is its own chunk, fetched as soon as
// this module loads; nothing shows until its first frame. Its scroll: two progresses into the scene, p over the hero's hold (a trigger on the
// hero, "top top" → "bottom top": the seal) and q over the hold and the hero leaving (a trigger on its run, .hp-run: the cipher wave, so the next
// section arrives right behind it). Layout: ./citadel-k.css (scoped to data-v="k"). No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./citadel-k.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function CitadelK() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    const run = hp?.parentElement;
    if (!canvas || !wrap || !art || !hp || !run || !load) return;
    let dead = false;
    const sts: ScrollTrigger[] = [];
    let scene: { setProgress(p: number, q: number): void; dispose(): void } | null = null;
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
        let p = 0, qq = 0;
        const push = () => s.setProgress(p, qq);
        // not the scrub() helper: it reads a trigger starting at scroll 0 (these) as done
        const a = ScrollTrigger.create({ trigger: hp, start: "top top", end: "bottom top", onUpdate: (e) => { p = e.progress; push(); }, onRefresh: (e) => { p = e.progress; push(); } });
        const b = ScrollTrigger.create({ trigger: run, start: "top top", end: "bottom top", onUpdate: (e) => { qq = e.progress; push(); }, onRefresh: (e) => { qq = e.progress; push(); } });
        sts.push(a, b);
        p = a.progress; qq = b.progress; push();
        if (exit === "cipher") ScrollTrigger.refresh();   // its hold is shorter (./citadel-k.css): the page's other triggers move up
      } catch (e) {
        console.warn("[hero-private citadel-k] no scene:", e);   // no WebGL: the hero stays without its drawing
      }
    })();
    return () => { dead = true; sts.forEach((x) => x.kill()); scene?.dispose(); scene = null; canvas.style.opacity = "0"; };
  }, []);
  return (
    <div style={{ position: "absolute", pointerEvents: "none", left: 0, top: 0, width: "100%", height: "100%" }}>
      <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%", opacity: 0 }} />
    </div>
  );
}
