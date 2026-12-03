"use client";
// News from NEAR's list beside the covers (Dec 3): it shows as many posts as fit whole in the covers' height, never one cut in half. The list's cell is
// size-contained to the covers' rows (proof-deeper.css / protocol-final.css, "News from NEAR's shape"), so its height is set; this hides the tiles that
// would run past its bottom, again on every resize. Where the list is not contained (tablet, phone: it sits under the covers) CSS caps it instead and
// this lets every tile show. Drop it in the section: it finds its own section and renders nothing.
import { useEffect, useRef } from "react";

const OUT = "data-fit-out";

function fit(cell: HTMLElement) {
  const tiles = Array.from(cell.querySelectorAll<HTMLElement>(".l-tile"));
  tiles.forEach((t) => t.removeAttribute(OUT));
  if (!getComputedStyle(cell).contain.includes("size")) return;
  const bottom = cell.getBoundingClientRect().bottom - parseFloat(getComputedStyle(cell).paddingBottom || "0");
  let out = false;
  for (const t of tiles) {
    if (out || t.getBoundingClientRect().bottom > bottom + 1) { out = true; t.setAttribute(OUT, ""); }
  }
}

export function FitTiles() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const sec = ref.current?.closest("section");
    if (!sec) return;
    const cells = Array.from(sec.querySelectorAll<HTMLElement>(".l-list-cell"));
    const run = () => cells.forEach(fit);
    const ro = new ResizeObserver(run);
    cells.forEach((c) => ro.observe(c));
    document.fonts?.ready.then(run).catch(() => {});
    run();
    return () => { ro.disconnect(); cells.forEach((c) => c.querySelectorAll(`[${OUT}]`).forEach((t) => t.removeAttribute(OUT))); };
  }, []);
  return <i ref={ref} hidden aria-hidden="true" />;
}
