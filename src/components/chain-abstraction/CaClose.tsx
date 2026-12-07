"use client";
// Chain Abstraction's close: the shared scene (shared/CloseScene: "NEAR belongs to you" and the page's line and button) over the reference's ground "e"
// (streams joining one river, a bright morning): its still, and its loop playing over it on the scene's plate while it is near the view (motion allowed
// only). The wrapper (.r43c, display: contents) carries the ground's tone and framing (./chain-abstraction.css).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseScene, type CloseLink } from "@/components/shared/CloseScene";

const GROUND = { still: "/r43/close/close-e.webp", video: "/r43/close/close-e.mp4", pos: "50% 88%" };

export function CaClose({ sub, primary }: { sub: string; primary: CloseLink }) {
  const ref = useRef<HTMLDivElement>(null), vid = useRef<HTMLVideoElement>(null);
  const [plate, setPlate] = useState<HTMLElement | null>(null);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setPlate(el.querySelector<HTMLElement>(".l-close__ph .l-plate"));
    const mq = matchMedia("(prefers-reduced-motion: reduce)"), sync = () => setMoving(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  // the loop plays only near the view
  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    // its file is fetched only a screen and a half ahead of the close (Dec 7: fetched with the page, its 4 MB held up the hero's drawing); till then the
    // still under it shows
    let inView = false;
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView && v.getAttribute("src")) v.play().catch(() => {}); else v.pause(); }, { rootMargin: "200px" });
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || v.getAttribute("src")) return;
      v.preload = "auto";
      v.src = GROUND.video;
      if (inView) v.play().catch(() => {});
      near.disconnect();
    }, { rootMargin: "150% 0px" });
    io.observe(v);
    near.observe(v);
    return () => { near.disconnect(); io.disconnect(); };
  }, [plate, moving]);
  return (
    <div ref={ref} className="r43c r43c--light" data-ground="e" style={{ ["--r43c-pos" as string]: GROUND.pos }}>
      <CloseScene photo={GROUND.still} sub={sub} primary={primary} ruled />
      {plate && moving && createPortal(
        <video ref={vid} className="l-img r43c__vid" muted loop playsInline preload="none" aria-hidden="true" />,
        plate,
      )}
    </div>
  );
}
