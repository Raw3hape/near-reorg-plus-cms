"use client";
// /quantum-security's root: the one client piece of the page body. It holds the page (rendered on the server; the hero's drawing arrives on its own,
// ./HeroLattice.tsx) and runs its motion (./motion.ts) once the markup is in the DOM. It runs under protocol B's and final's classes (.pr-b .pr-f) plus its own (.qs).
import { useRef, type ReactNode } from "react";
import { useScrollMotion } from "@/lib/motion/scroll";
import { mount } from "./motion";

export function QsRoot({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollMotion(ref, mount);
  return <div ref={ref} className="l-page pr-b pr-f qs">{children}</div>;
}
