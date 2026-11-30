"use client";
// Hero study "Relay M", privacy as a relay through three floors: an isometric technical drawing in three.js (./scene.ts; the assembly ./build.ts;
// glyphs ./ascii.ts; looks ./materials.ts; the cipher wave ./cipher.ts). PUBLIC terminals send legible text down rails to a glass shaft; up it, on
// the SHIELDED floor, it scrambles and runs a mix-net through frosted rooms; on the SEALED floor it goes into a vault; one green proof leaves by the
// beacon on the roof. `?mat=glass|metal` (glass by default): white parts with clear green glass, or brushed aluminium with smoked glass.
// `?exit=seal|cipher` (seal by default): the relay folds down into a green cube that lands on the h1's square, or a wave of ciphered ASCII runs out
// from it as the hero leaves.
// Like Vault J (../vault-j/VaultJ.tsx), the canvas covers the whole hero (.hp), not just .hp__art, so nothing is ever clipped: a wrapper inside
// .hp__art pushed out to the hero's edges (the scene sets its offsets as it measures). The scene's code is its own chunk, fetched as soon as this
// module loads; nothing shows until its first frame. Its scroll: one trigger from the hero's top at the top through the hold AND the hero leaving
// (seal plays over the hold; cipher's wave runs as the hero leaves, so the next section comes up right behind it), mapped to 0..1 over the hold
// and 1..2 beyond it; phones (no hold): over the hero leaving. Layout: ./relay-m.css. No WebGL: nothing is drawn and the hero stays clean.
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReduced } from "@/lib/motion/scroll";
import "./relay-m.css";

gsap.registerPlugin(ScrollTrigger);
const load = typeof window !== "undefined" ? import("./scene") : null;
load?.catch(() => {});

export function RelayM() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, wrap = canvas?.parentElement, art = wrap?.parentElement, hp = canvas?.closest<HTMLElement>(".hp");
    if (!canvas || !wrap || !art || !hp || !load) return;
    let dead = false, st: ScrollTrigger | null = null;
    let scene: { setProgress(p: number): void; dispose(): void } | null = null;
    const q = new URLSearchParams(location.search);
    const mat = q.get("mat") === "metal" ? "metal" : "glass", exit = q.get("exit") === "cipher" ? "cipher" : "seal";
    hp.dataset.mat = mat; hp.dataset.exit = exit;
    const hold = () => Math.max(0, (hp.parentElement?.offsetHeight ?? 0) - hp.offsetHeight);
    (async () => {
      try {
        const mod = await load;
        if (dead) return;
        const s = await mod.mount(canvas, { hp, art, wrap, copy: hp.querySelector<HTMLElement>(".hp__copy") }, { reduced: prefersReduced(), mat, exit });
        if (dead) { s.dispose(); return; }
        scene = s;
        // progress: 0..1 over the hold, 1..2 as the hero leaves (phones: no hold, the hero leaving maps onto 0..1.8)
        const map = (e: ScrollTrigger) => {
          const h = hold(), span = h + hp.offsetHeight, y = e.progress * span;
          return h > 40 ? y / h : (y / Math.max(1, hp.offsetHeight)) * 1.8;
        };
        // not the scrub() helper: it reads a trigger starting at scroll 0 (this one) as done
        st = ScrollTrigger.create({
          trigger: hp, start: "top top", end: () => `+=${hold() + hp.offsetHeight}`,
          onUpdate: (e) => s.setProgress(map(e)), onRefresh: (e) => s.setProgress(map(e)),
        });
        s.setProgress(map(st));
      } catch (e) {
        console.warn("[hero-private relay-m] no scene:", e);   // no WebGL: the hero stays without its drawing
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
