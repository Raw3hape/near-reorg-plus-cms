"use client";
import { useEffect, useRef } from "react";

// The system's entrance, one for every component with reveal (Row, CardRow, ListRow, Faq): renders an inert <template> inside the component's
// root (allowed in <ul>, <ol> and grids, never laid out) and arms that root. A root that is already on screen when the page opens is left
// alone (no flash); one further down waits (ui-rv-wait) and its items rise in, staggered, when it comes into view (ui-rv-in). Without
// JavaScript, or with reduced motion, nothing is ever hidden. Pages keep their own motion; this only touches components/ui.
export function Reveal() {
  const ref = useRef<HTMLTemplateElement>(null);
  useEffect(() => {
    const root = ref.current?.parentElement;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (root.getBoundingClientRect().top < innerHeight * 0.92) return;
    root.classList.add("ui-rv-wait");
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      root.classList.add("ui-rv-in"); io.disconnect();
    }, { rootMargin: "0px 0px -12% 0px" });
    io.observe(root);
    return () => io.disconnect();
  }, []);
  return <template ref={ref} />;
}
