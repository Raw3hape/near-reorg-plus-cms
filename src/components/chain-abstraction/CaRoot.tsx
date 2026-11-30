"use client";
// Chain Abstraction's root: the one client piece of the page body. It holds the page (rendered on the server: the drawings' SVG never ships as script)
// and runs its motion (./motion.ts) once the markup is in the DOM. Classes: the Protocol page's (.pr-b, .pr-f) and its own (.ca).
import { useRef, type ReactNode } from "react";
import { useScrollMotion } from "@/lib/motion/scroll";
import { mount } from "./motion";

export function CaRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollMotion(ref, mount);
  return <div ref={ref} className="l-page pr-b pr-f ca">{children}</div>;
}
