"use client";
// Hero study "Pillar G", into the core: Pillar D's drawing, glass and data (../pillar-d) with depth and a cinematic exit (./scene.ts; geometry
// ./pillar.ts; look and post ./fx.ts; the data and its diffusion ./glass.ts). At rest the camera tilts after the cursor, a glass shard drifts out of
// focus in the foreground and the core's green light breathes on the paper; each word of the headline lights a pane, "by design" the core. Over the
// hold (150svh, ./pillar-g.css) the camera dollies through the three panes into the core, whose light opens onto the next section's paper; only the
// h1's green square stays. Like D, its canvas covers the whole hero (a wrapper inside .hp__art pushed out to the hero's edges by the scene). The scene's
// code (with three.js) is its own chunk, fetched as soon as this module loads; nothing shows until its first frame.
// Its scroll: one trigger on the hero's run (.hp-run), from its top at the top for the length of the hold (on phones, with no hold, while the hero
// leaves), progress 0..1 into the scene. No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./pillar-g.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function PillarCore() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    const run = hp?.parentElement;
    if (!canvas || !wrap || !art || !hp || !run || !load) return;
    let dead = false, st: ScrollTrigger | null = null;
    let scene: { setProgress(p: number): void; dispose(): void } | null = null;
    const glyph = new URLSearchParams(location.search).get("glyph") === "hex" ? "hex" : "abstract";
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        scene = mod.mount(canvas, { hp, art, wrap }, { reduced: prefersReduced(), glyph });
        const s = scene;
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done. The hold is the run's spacer (the run's height past the
        // hero's); with none (phones, reduced motion) the hero's own height, as it leaves
        st = ScrollTrigger.create({
          trigger: run, start: "top top",
          end: () => `+=${Math.max(1, run.offsetHeight - hp.offsetHeight > 2 ? run.offsetHeight - hp.offsetHeight : hp.offsetHeight)}`,
          onUpdate: (q) => s.setProgress(q.progress), onRefresh: (q) => s.setProgress(q.progress),
        });
        s.setProgress(st.progress);
      } catch (e) {
        console.warn("[hero-private pillar-g] no scene:", e);   // no WebGL: the hero stays without its drawing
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
