"use client";
// /quantum-security's close: the homepage's scene (shared/CloseScene) over the reference's "Conifer forest in mist" (ground d): the still as the scene's
// photo, a looping video of it laid into the same plate once mounted (muted, playing only near the view; never with reduced motion), on a dark ground
// (the headline, line and buttons in paper; the header turns dark over it). Styles: ./quantum.css (.r43c).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CloseScene, type CloseLink } from "@/components/shared/CloseScene";

const STILL = "/r43/close/close-d.webp";
const VIDEO = "/r43/close/close-d.mp4";

export function QsClose({ sub, primary }: { sub: string; primary: CloseLink }) {
  const ref = useRef<HTMLDivElement>(null), vid = useRef<HTMLVideoElement>(null);
  const [plate, setPlate] = useState<HTMLElement | null>(null);
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.querySelector("[data-close]")?.setAttribute("data-nav-tone", "dark");
    setPlate(el.querySelector<HTMLElement>(".l-close__ph .l-plate"));
    const mq = matchMedia("(prefers-reduced-motion: reduce)"), sync = () => setMotion(!mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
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
      v.src = VIDEO;
      if (inView) v.play().catch(() => {});
      near.disconnect();
    }, { rootMargin: "150% 0px" });
    io.observe(v);
    near.observe(v);
    return () => { near.disconnect(); io.disconnect(); };
  }, [plate, motion]);
  return (
    <div ref={ref} className="r43c r43c--dark" data-ground="d" data-ui-tone="dark" style={{ ["--r43c-pos" as string]: "50% 100%" }}>
      <CloseScene photo={STILL} sub={sub} primary={primary} ruled />
      {plate && motion && createPortal(
        <video ref={vid} className="l-img r43c__vid" muted loop playsInline preload="none" aria-hidden="true" />,
        plate,
      )}
    </div>
  );
}
