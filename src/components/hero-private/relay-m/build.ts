// Hero study "Relay M"'s assembly (../relay-m/scene.ts draws and moves it): a three-tier isometric relay, built as a technical drawing, many small
// parts with fine ink outlines. World units; the paper is y = 0, the relay stands on the origin; +X runs down-right on screen, +Z down-left, +Y up.
//   · Tier 0, PUBLIC (y 0 → 0.62): a vented base block under a wide plate; four open desks with terminals at its front edges (their screens carry
//     legible text), rails on the floor to a dock at the foot of the glass shaft, a staircase up from the paper on the left, bollards, screw dots.
//   · Tier 1, SHIELDED (top 2.25): a smaller plate on four corner columns; four frosted-glass rooms (white frames, a rack inside each), mix-net
//     routes between them (green dashes, ./scene.ts), cable trays along its front edges, vents in its fascia.
//   · Tier 2, SEALED (top 3.75): the smallest plate on four columns; the vault in the middle (corner posts, clear green glass sides, a core inside, a
//     finned lid with a hatch), two key modules (a block with a shackle), a duct from the shaft into the vault, the beacon mast on the lid.
//   · The SPINE: a square glass shaft at the front corner from tier 0 to tier 2 (white frames at every floor), the lift the packets ride.
//   · Satellites: small blocks floating round it (cubes, caps, chamfered blocks).
// Every part is a `Part`: a group (its own pivot, so the scene can drop, grow or sink it) holding its meshes merged per material and its outlines
// (the hard edges of its solids; panes get a rectangle). Glass panes facing the camera are drawn in the glass pass (refraction); those facing away
// are opaque, pale (seen through the front ones). Materials come from the scene (./materials.ts), so the look lives there.
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const OPAQ = 1, GLASS = 2, FRONT = 3;
export type MatKind = "body" | "trim" | "dark" | "screw" | "screen" | "green" | "glass" | "frost" | "glassBack" | "frostBack";
export type Mats = Record<MatKind, THREE.Material>;
export type Lines = { ink: LineMaterial; fine: LineMaterial };

/* ── the measures ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export const BASE = { h: 0.4, half: 2.15 };
export const T0 = { half: 2.7, y0: 0.4, y1: 0.62 };           // the plates: half side, bottom, top
export const T1 = { half: 2.2, y0: 2.37, y1: 2.55 };
export const T2 = { half: 1.6, y0: 4.09, y1: 4.27 };
export const SP = { x: 1.15, z: 0.25, half: 0.27 };           // the spine (glass shaft): off the front diagonal, so no column hides it
export const COL01 = 1.98, COL12 = 1.38;                     // the columns' centres (±)
export const VAULT = { half: 0.62, y0: T2.y1 + 0.1, h: 0.82 };
export const CORE = new THREE.Vector3(0, VAULT.y0 + 0.4, 0);
export const LID_TOP = VAULT.y0 + VAULT.h + 0.16;
export const BEACON_TOP = LID_TOP + 0.78;
/** the terminals: centre (x, z) on tier 0, facing +x or +z */
export const TERMS: { x: number; z: number; f: "x" | "z" }[] = [
  { x: 2.2, z: -0.35, f: "x" }, { x: 2.2, z: -1.7, f: "x" }, { x: -0.35, z: 2.2, f: "z" }, { x: -1.7, z: 2.2, f: "z" },
];
/** the shielded rooms on tier 1: centre (x, z), half sizes */
export const ROOMS: { x: number; z: number; hx: number; hz: number }[] = [
  { x: 1.55, z: -0.68, hx: 0.42, hz: 0.48 }, { x: -0.45, z: 1.55, hx: 0.5, hz: 0.42 },
  { x: 1.5, z: -1.78, hx: 0.36, hz: 0.36 }, { x: -1.6, z: 1.5, hx: 0.38, hz: 0.38 },
];
export const ROOM_H = 0.78;
/** the satellites: place, size, kind */
export const SATS: { p: [number, number, number]; s: number; k: "cube" | "cap" | "cham" | "pane" }[] = [
  { p: [3.7, 1.6, -1.2], s: 0.2, k: "cube" }, { p: [2.6, 3.9, -2.6], s: 0.26, k: "cap" }, { p: [-1.6, 5.5, -2.2], s: 0.18, k: "cham" },
  { p: [3.5, 0.9, 1.7], s: 0.16, k: "cube" }, { p: [1.2, 6.0, -1.6], s: 0.15, k: "cube" }, { p: [-2.9, 3.2, -0.4], s: 0.24, k: "cap" },
  { p: [0.4, 3.4, 3.1], s: 0.17, k: "cham" }, { p: [2.9, 3.1, 1.9], s: 0.2, k: "pane" }, { p: [-2.6, 4.8, 1.2], s: 0.15, k: "cube" },
  { p: [1.9, 5.4, 0.6], s: 0.14, k: "pane" },
];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/* ── a part ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Part = { g: THREE.Group; pivot: THREE.Vector3 };
type Opt = { edges?: number | false; rot?: THREE.Euler };
export class Kit {
  private geos = new Map<MatKind, THREE.BufferGeometry[]>();
  private segs: number[] = [];
  private psegs: number[] = [];
  constructor(private mats: Mats, private lines: Lines) {}
  /** a solid (or any mesh) of a kind, placed; its edges sharper than `edges`° outlined */
  add(geo: THREE.BufferGeometry, kind: MatKind, pos: [number, number, number] | THREE.Vector3 = [0, 0, 0], o: Opt = {}) {
    const mx = new THREE.Matrix4().compose(Array.isArray(pos) ? V(...pos) : pos.clone(), new THREE.Quaternion().setFromEuler(o.rot ?? new THREE.Euler()), V(1, 1, 1));
    const ed = o.edges === undefined ? 30 : o.edges;
    if (ed !== false) {
      const e = new THREE.EdgesGeometry(geo, ed), p = e.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); this.segs.push(v.x, v.y, v.z); }
      e.dispose();
    }
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    g.clearGroups(); g.applyMatrix4(mx);
    const a = this.geos.get(kind) ?? []; a.push(g); this.geos.set(kind, a);
    return this;
  }
  /** a box from (x0, y0, z0) to (x1, y1, z1) */
  boxAt(kind: MatKind, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: Opt = {}) {
    return this.add(box(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), kind, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], o);
  }
  /** a glass pane: centre, the axis it faces (outward sign), its two spans (along the other two axes, in x-y-z order) and its thickness */
  pane(c: [number, number, number], axis: "x" | "y" | "z", sign: 1 | -1, a: number, b: number, kind: "glass" | "frost", t = 0.035) {
    const [x, y, z] = c;
    const size = axis === "x" ? [t, a, b] : axis === "y" ? [a, t, b] : [a, b, t];
    const front = sign > 0;   // the camera looks from +x +y +z: an outward +axis face is seen from outside
    this.add(box(size[0], size[1], size[2]), front ? kind : (kind === "glass" ? "glassBack" : "frostBack"), c, { edges: false });
    // its outline: the rectangle on its mid-plane
    const ha = a / 2, hb = b / 2, q: number[][] = [];
    if (axis === "x") q.push([x, y - ha, z - hb], [x, y + ha, z - hb], [x, y + ha, z + hb], [x, y - ha, z + hb]);
    else if (axis === "y") q.push([x - ha, y, z - hb], [x + ha, y, z - hb], [x + ha, y, z + hb], [x - ha, y, z + hb]);
    else q.push([x - ha, y - hb, z], [x + ha, y - hb, z], [x + ha, y + hb, z], [x - ha, y + hb, z]);
    for (let i = 0; i < 4; i++) this.psegs.push(...q[i], ...q[(i + 1) % 4]);
    return this;
  }
  /** a screw dot on a face (n: its outward axis) */
  screw(pos: [number, number, number], n: "x" | "y" | "z", r = 0.032) {
    const rot = n === "y" ? new THREE.Euler() : n === "x" ? new THREE.Euler(0, 0, -Math.PI / 2) : new THREE.Euler(Math.PI / 2, 0, 0);
    this.add(new THREE.CylinderGeometry(r, r, 0.014, 12), "screw", pos, { edges: 40, rot });
    return this;
  }
  /** outline-only segments (flat pairs of points) */
  seg(pts: number[]) { this.segs.push(...pts); return this; }
  done(pivot: THREE.Vector3 = V(0, 0, 0)): Part {
    const g = new THREE.Group(); g.position.copy(pivot);
    const back = new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z);
    for (const [kind, geos] of this.geos) {
      const merged = geos.length > 1 ? mergeGeometries(geos, false)! : geos[0];
      if (geos.length > 1) geos.forEach((x) => x.dispose());
      merged.applyMatrix4(back);
      const mesh = new THREE.Mesh(merged, this.mats[kind]);
      const glass = kind === "glass" || kind === "frost";
      mesh.layers.set(glass ? GLASS : OPAQ);
      mesh.castShadow = !glass && kind !== "glassBack" && kind !== "frostBack" && kind !== "green";
      mesh.receiveShadow = kind === "body" || kind === "trim" || kind === "screen";
      mesh.userData.kind = kind;
      g.add(mesh);
    }
    const mk = (pts: number[], m: LineMaterial, layer: number) => {
      if (!pts.length) return;
      for (let i = 0; i < pts.length; i += 3) { pts[i] -= pivot.x; pts[i + 1] -= pivot.y; pts[i + 2] -= pivot.z; }
      const lg = new LineSegmentsGeometry(); lg.setPositions(pts);
      const l = new LineSegments2(lg, m); l.layers.set(layer); l.renderOrder = 3; l.frustumCulled = false; g.add(l);
    };
    mk(this.segs, this.lines.ink, OPAQ);
    mk(this.psegs, this.lines.fine, FRONT);
    this.geos.clear(); this.segs = []; this.psegs = [];
    return { g, pivot: pivot.clone() };
  }
}

/** a square prism with chamfered vertical edges, centred on (x, z), from y0 to y1 */
export function post(s: number, y0: number, y1: number, c = 0.03) {
  const h = s / 2, sh = new THREE.Shape();
  sh.moveTo(-h + c, -h); sh.lineTo(h - c, -h); sh.lineTo(h, -h + c); sh.lineTo(h, h - c); sh.lineTo(h - c, h); sh.lineTo(-h + c, h); sh.lineTo(-h, h - c); sh.lineTo(-h, -h + c); sh.closePath();
  return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}
/** a plate: a square slab with chamfered corners (top view) */
function plate(half: number, y0: number, y1: number, c = 0.16) {
  return post(half * 2, y0, y1, c);
}

/* ── the relay ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Relay = {
  base: Part; t0: Part; desks: Part[]; stair: Part; dock: Part; cols01: Part[]; t1: Part; rooms: Part[]; trays: Part; cols12: Part[];
  t2: Part; vault: Part; keys: Part[]; duct: Part; beacon: Part; spine: Part; spineFr: Part[]; sats: Part[];
  /** the screens' planes (for the terminals' text): centre, the axis they face */
  screens: { c: THREE.Vector3; f: "x" | "z"; w: number; h: number }[];
};

export function buildRelay(mats: Mats, lines: Lines): Relay {
  const K = () => new Kit(mats, lines);

  /* the base block under tier 0: vents along its two seen faces */
  const base = (() => {
    const k = K();
    k.add(plate(BASE.half, 0, BASE.h, 0.12), "trim");
    for (const f of ["x", "z"] as const) for (let i = 0; i < 14; i++) {
      const u = -1.62 + i * 0.25, y0 = 0.1, y1 = 0.3;
      if (f === "x") k.boxAt("dark", BASE.half - 0.004, y0, u - 0.05, BASE.half + 0.012, y1, u + 0.05, { edges: false });
      else k.boxAt("dark", u - 0.05, y0, BASE.half - 0.004, u + 0.05, y1, BASE.half + 0.012, { edges: false });
    }
    return k.done(V(0, 0, 0));
  })();

  /* tier 0's plate: its fascia's seam, screws at the corners, the rails' grooves */
  const t0 = (() => {
    const k = K();
    k.add(plate(T0.half, T0.y0, T0.y1), "body");
    const h = T0.half - 0.2;
    for (const [x, z] of [[h, h], [h, -h], [-h, h], [-h, -h]]) k.screw([x, T0.y1 + 0.007, z], "y");
    // the fascia: a seam line along its two seen faces
    const ys = T0.y0 + 0.075;
    k.seg([T0.half + 0.002, ys, -T0.half + 0.16, T0.half + 0.002, ys, T0.half - 0.16, -T0.half + 0.16, ys, T0.half + 0.002, T0.half - 0.16, ys, T0.half + 0.002]);
    // floor hatches: a few inset tiles near the front corner
    for (const [x, z] of [[1.7, 1.7], [2.2, 1.0], [1.0, 2.2]]) k.boxAt("trim", x - 0.2, T0.y1, z - 0.2, x + 0.2, T0.y1 + 0.012, z + 0.2);
    // bollards along the left edge, before the stair
    for (const x of [-2.4, -2.05, 1.75, 2.4]) k.add(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), "trim", [x, T0.y1 + 0.08, T0.half - 0.16], { edges: 50 });
    return k.done(V(0, T0.y1, 0));
  })();

  /* the terminals: a desk on two legs, a monitor (bezel, screen, stand), a keyboard plate, a small tower with a green LED */
  const screens: Relay["screens"] = [];
  const desks = TERMS.map(({ x, z, f }) => {
    const k = K(), y = T0.y1;
    const along = (u: number, v: number, yy: number): [number, number, number] => f === "x" ? [x + v, yy, z + u] : [x + u, yy, z + v];
    const bx = (u0: number, v0: number, yy0: number, u1: number, v1: number, yy1: number, kind: MatKind, o: Opt = {}) => {
      const a = along(u0, v0, yy0), b = along(u1, v1, yy1);
      k.boxAt(kind, a[0], a[1], a[2], b[0], b[1], b[2], o);
    };
    bx(-0.42, -0.26, y + 0.3, 0.42, 0.22, y + 0.34, "body");                      // the desk top
    bx(-0.4, -0.2, y, -0.36, 0.16, y + 0.3, "trim"); bx(0.36, -0.2, y, 0.4, 0.16, y + 0.3, "trim");   // legs
    bx(-0.4, -0.2, y, 0.4, -0.16, y + 0.06, "trim", { edges: false });             // the foot bar
    bx(-0.22, -0.03, y + 0.34, 0.22, 0.13, y + 0.355, "trim");                    // the keyboard
    bx(-0.05, -0.2, y + 0.34, 0.05, -0.15, y + 0.44, "trim");                     // the stand
    bx(-0.36, -0.22, y + 0.42, 0.36, -0.17, y + 0.86, "body");                    // the monitor's shell
    bx(-0.33, -0.17, y + 0.45, 0.33, -0.162, y + 0.83, "screen", { edges: false }); // its screen
    bx(0.28, -0.168, y + 0.46, 0.31, -0.16, y + 0.475, "green", { edges: false }); // a power LED
    bx(-0.62, -0.2, y, -0.48, 0.12, y + 0.46, "body");                            // a tower
    bx(-0.6, 0.12, y + 0.38, -0.5, 0.125, y + 0.395, "green", { edges: false });
    for (let i = 0; i < 4; i++) bx(-0.6, 0.12, y + 0.1 + i * 0.05, -0.5, 0.126, y + 0.115 + i * 0.05, "dark", { edges: false });
    const sc = along(0, -0.161, y + 0.64);
    screens.push({ c: V(...sc), f, w: 0.66, h: 0.38 });
    return k.done(V(x, y, z));
  });

  /* the staircase up from the paper to tier 0, on its left (+z) face: eight steps, a stringer, a rail */
  const stair = (() => {
    const k = K(), n = 6, rise = T0.y1 / n, run = 0.16, x0 = 0.35, x1 = 1.15, z0 = T0.half;
    for (let i = 0; i < n; i++) k.boxAt("body", x0, 0, z0 + (n - 1 - i) * run, x1, (i + 1) * rise, z0 + (n - i) * run);
    k.boxAt("trim", x1, 0, z0, x1 + 0.05, T0.y1 + 0.02, z0 + n * run);
    for (let i = 0; i <= 2; i++) k.add(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), "trim", [x1 + 0.025, rise * (n - i * 2.5) + 0.21 - 0.05, z0 + i * 2.5 * run + 0.08], { edges: false });
    const yA = T0.y1 + 0.38, yB = 0.42;
    k.seg([x1 + 0.025, yA, z0 + 0.05, x1 + 0.025, yB, z0 + n * run - 0.05]);
    return k.done(V(0.75, 0, z0 + 0.5));
  })();

  /* the dock at the shaft's foot: a collar with a door slot and the rails' ends */
  const dock = (() => {
    const k = K(), s = SP.half + 0.12, y = T0.y1;
    k.add(post(s * 2, y, y + 0.12, 0.05), "body");
    k.boxAt("dark", SP.x + s - 0.004, y + 0.03, SP.z - 0.12, SP.x + s + 0.008, y + 0.09, SP.z + 0.12, { edges: false });
    k.boxAt("dark", SP.x - 0.12, y + 0.03, SP.z + s - 0.004, SP.x + 0.12, y + 0.09, SP.z + s + 0.008, { edges: false });
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.screw([SP.x + x * (s - 0.06), y + 0.127, SP.z + z * (s - 0.06)], "y", 0.022);
    return k.done(V(SP.x, y, SP.z));
  })();

  /* the columns: tier 0 → 1, tier 1 → 2 (a chamfered post, a foot, a cap, screws) */
  const column = (cx: number, cz: number, y0: number, y1: number, s: number) => {
    const k = K();
    k.add(post(s, y0, y1), "body", [cx, 0, cz]);
    k.add(post(s + 0.1, y0, y0 + 0.08, 0.03), "trim", [cx, 0, cz]);
    k.add(post(s + 0.1, y1 - 0.08, y1, 0.03), "trim", [cx, 0, cz]);
    k.screw([cx + s / 2 + 0.002, y0 + 0.2, cz], "x", 0.022); k.screw([cx, y0 + 0.2, cz + s / 2 + 0.002], "z", 0.022);
    k.screw([cx + s / 2 + 0.002, y1 - 0.2, cz], "x", 0.022); k.screw([cx, y1 - 0.2, cz + s / 2 + 0.002], "z", 0.022);
    return k.done(V(cx, y0, cz));
  };
  const corners = (a: number) => [[a, a], [a, -a], [-a, a], [-a, -a]] as const;
  const cols01 = corners(COL01).map(([x, z]) => column(x, z, T0.y1, T1.y0, 0.2));
  const cols12 = corners(COL12).map(([x, z]) => column(x, z, T1.y1, T2.y0, 0.17));

  /* tier 1's plate: the shaft's hole frame, vents in its fascia, screws */
  const t1 = (() => {
    const k = K();
    k.add(plate(T1.half, T1.y0, T1.y1, 0.14), "body");
    const h = T1.half - 0.18;
    for (const [x, z] of [[h, h], [h, -h], [-h, h], [-h, -h]]) k.screw([x, T1.y1 + 0.007, z], "y");
    for (let i = 0; i < 9; i++) {
      const u = -1.5 + i * 0.16;
      k.boxAt("dark", T1.half - 0.004, T1.y0 + 0.05, u - 0.045, T1.half + 0.01, T1.y0 + 0.13, u + 0.045, { edges: false });
      k.boxAt("dark", u - 0.045, T1.y0 + 0.05, T1.half - 0.004, u + 0.045, T1.y0 + 0.13, T1.half + 0.01, { edges: false });
    }
    // the route hub round the shaft: a ring of floor plates
    k.boxAt("trim", SP.x - 0.5, T1.y1, SP.z - 0.5, SP.x + 0.5, T1.y1 + 0.012, SP.z + 0.5);
    return k.done(V(0, T1.y1, 0));
  })();

  /* the shielded rooms: a frosted-glass box in a white frame (base, corner posts, a top ring), a door, a rack inside */
  const rooms = ROOMS.map(({ x, z, hx, hz }) => {
    const k = K(), y0 = T1.y1, y1 = y0 + ROOM_H, p = 0.045;
    k.boxAt("trim", x - hx, y0, z - hz, x + hx, y0 + 0.05, z + hz);                       // its base
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.add(post(p * 2, y0 + 0.05, y1 - 0.05, 0.012), "body", [x + sx * (hx - p), 0, z + sz * (hz - p)]);
    // the top ring
    k.boxAt("body", x - hx, y1 - 0.06, z - hz, x + hx, y1, z - hz + 0.06); k.boxAt("body", x - hx, y1 - 0.06, z + hz - 0.06, x + hx, y1, z + hz);
    k.boxAt("body", x - hx, y1 - 0.06, z - hz + 0.06, x - hx + 0.06, y1, z + hz - 0.06); k.boxAt("body", x + hx - 0.06, y1 - 0.06, z - hz + 0.06, x + hx, y1, z + hz - 0.06);
    // the frosted walls (the roof: clear, so the rack shows)
    const wy = (y0 + 0.05 + y1 - 0.06) / 2, wh = y1 - 0.06 - (y0 + 0.05);
    k.pane([x + hx - p, wy, z], "x", 1, wh, hz * 2 - p * 4, "frost");
    k.pane([x, wy, z + hz - p], "z", 1, hx * 2 - p * 4, wh, "frost");
    k.pane([x - hx + p, wy, z], "x", -1, wh, hz * 2 - p * 4, "frost");
    k.pane([x, wy, z - hz + p], "z", -1, hx * 2 - p * 4, wh, "frost");
    k.pane([x, y1 - 0.03, z], "y", 1, hx * 2 - 0.12, hz * 2 - 0.12, "glass", 0.02);
    // the rack inside: a tall white box, its LED column
    k.boxAt("body", x - 0.14, y0 + 0.05, z - 0.14, x + 0.14, y0 + 0.58, z + 0.14);
    for (let i = 0; i < 5; i++) k.boxAt("green", x + 0.141, y0 + 0.14 + i * 0.08, z - 0.08, x + 0.146, y0 + 0.16 + i * 0.08, z - 0.02, { edges: false });
    // a door sign: a small plate on the frame
    k.boxAt("trim", x + hx - 0.01, y1 - 0.2, z + hz - 0.2, x + hx + 0.008, y1 - 0.12, z + hz - 0.09, { edges: false });
    return k.done(V(x, y0, z));
  });

  /* tier 1's cable trays along its two front edges: a U channel, three cables, hangers */
  const trays = (() => {
    const k = K(), y = T1.y1, e = T1.half - 0.16;
    const run = (along: "x" | "z") => {
      const a0 = -1.0, a1 = 0.55;
      const bx = (u0: number, v0: number, y0: number, u1: number, v1: number, y1: number, kind: MatKind, o: Opt = {}) =>
        along === "z" ? k.boxAt(kind, e + v0, y0, u0, e + v1, y1, u1, o) : k.boxAt(kind, u0, y0, e + v0, u1, y1, e + v1, o);
      bx(a0, -0.09, y + 0.05, a1, 0.09, y + 0.065, "trim");
      for (const u of [a0 + 0.25, a1 - 0.25]) bx(u - 0.03, 0.09, y + 0.09, u + 0.03, 0.095, y + 0.11, "green", { edges: false });
      bx(a0, -0.09, y + 0.065, a1, -0.075, y + 0.13, "body"); bx(a0, 0.075, y + 0.065, a1, 0.09, y + 0.13, "body");
      for (const u of [a0 + 0.1, (a0 + a1) / 2, a1 - 0.1]) bx(u - 0.02, -0.06, y, u + 0.02, 0.06, y + 0.05, "trim", { edges: false });
      for (const [v, kind] of [[-0.04, "dark"], [0.0, "trim"], [0.04, "dark"]] as const) {
        const c = new THREE.CylinderGeometry(0.017, 0.017, a1 - a0, 8);
        if (along === "z") c.rotateX(Math.PI / 2); else c.rotateZ(Math.PI / 2);
        k.add(c, kind, along === "z" ? [e + v, y + 0.085, (a0 + a1) / 2] : [(a0 + a1) / 2, y + 0.085, e + v], { edges: false });
      }
    };
    run("z"); run("x");
    return k.done(V(0, y, 0));
  })();

  /* tier 2's plate: a lit seam (sealed), screws */
  const t2 = (() => {
    const k = K();
    k.add(plate(T2.half, T2.y0, T2.y1, 0.12), "body");
    const h = T2.half - 0.16;
    for (const [x, z] of [[h, h], [h, -h], [-h, h], [-h, -h]]) k.screw([x, T2.y1 + 0.007, z], "y");
    k.boxAt("green", T2.half - 0.004, T2.y0 + 0.07, -T2.half + 0.3, T2.half + 0.006, T2.y0 + 0.085, T2.half - 0.3, { edges: false });
    k.boxAt("green", -T2.half + 0.3, T2.y0 + 0.07, T2.half - 0.004, T2.half - 0.3, T2.y0 + 0.085, T2.half + 0.006, { edges: false });
    return k.done(V(0, T2.y1, 0));
  })();

  /* the vault: a plinth, four corner posts, clear green glass sides, a core inside, a finned lid with a hatch and slits */
  const vault = (() => {
    const k = K(), h = VAULT.half, y0 = VAULT.y0, y1 = y0 + VAULT.h, p = 0.09;
    k.add(post(h * 2 + 0.28, T2.y1, y0, 0.06), "trim");
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      k.add(post(p * 2, y0, y1, 0.02), "body", [sx * (h - p), 0, sz * (h - p)]);
      k.screw([sx * (h - p) + (sx > 0 ? p + 0.002 : 0), y0 + 0.12, sz * (h - p) + (sx > 0 ? 0 : p + 0.002)], sx > 0 ? "x" : "z", 0.02);
    }
    k.boxAt("body", -h, y0, -h, h, y0 + 0.08, h);                                     // its floor ring
    const wy = (y0 + 0.08 + y1) / 2, wh = y1 - y0 - 0.08, ww = h * 2 - p * 2 - 0.02;
    k.pane([h - 0.04, wy, 0], "x", 1, wh, ww, "glass", 0.07);
    k.pane([0, wy, h - 0.04], "z", 1, ww, wh, "glass", 0.07);
    k.pane([-h + 0.04, wy, 0], "x", -1, wh, ww, "glass", 0.07);
    k.pane([0, wy, -h + 0.04], "z", -1, ww, wh, "glass", 0.07);
    // the core's cradle inside
    k.add(post(0.42, y0 + 0.08, y0 + 0.16, 0.04), "trim");
    // the lid: a slab, its fins, a hatch, the beacon's base
    const ly = y1, lt = 0.16;
    k.add(post(h * 2 + 0.1, ly, ly + lt, 0.05), "body");
    for (let i = 0; i < 6; i++) { const u = -0.48 + i * 0.12; k.boxAt("body", u - 0.018, ly + lt, -0.5, u + 0.018, ly + lt + 0.1, -0.1); }
    k.boxAt("trim", 0.1, ly + lt, 0.1, 0.5, ly + lt + 0.03, 0.5);
    k.screw([0.15, ly + lt + 0.037, 0.15], "y", 0.018); k.screw([0.45, ly + lt + 0.037, 0.45], "y", 0.018);
    k.screw([0.15, ly + lt + 0.037, 0.45], "y", 0.018); k.screw([0.45, ly + lt + 0.037, 0.15], "y", 0.018);
    // the slits on the lid's two seen faces (green light leaks through them)
    for (let i = 0; i < 5; i++) {
      const u = -0.4 + i * 0.2;
      k.boxAt("green", h + 0.048, ly + 0.05, u - 0.06, h + 0.056, ly + 0.11, u + 0.06, { edges: false });
      k.boxAt("green", u - 0.06, ly + 0.05, h + 0.048, u + 0.06, ly + 0.11, h + 0.056, { edges: false });
    }
    return k.done(V(0, T2.y1, 0));
  })();

  /* the key modules: a block with a shackle on top and a keyhole plate */
  const keys = [[1.05, -1.0], [-1.0, 1.05]].map(([x, z]) => {
    const k = K(), y = T2.y1;
    k.add(post(0.3, y, y + 0.24, 0.03), "body", [x, 0, z]);
    const sh = new THREE.TorusGeometry(0.075, 0.018, 8, 18, Math.PI);
    k.add(sh, "trim", [x, y + 0.24, z], { edges: 60, rot: new THREE.Euler(0, Math.PI / 4, 0) });
    k.add(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8), "trim", [x + 0.053, y + 0.26, z - 0.053], { edges: false });
    k.add(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 8), "trim", [x - 0.053, y + 0.26, z + 0.053], { edges: false });
    k.boxAt("dark", x + 0.15, y + 0.07, z - 0.03, x + 0.158, y + 0.15, z + 0.03, { edges: false });
    k.boxAt("dark", x - 0.03, y + 0.07, z + 0.15, x + 0.03, y + 0.15, z + 0.158, { edges: false });
    return k.done(V(x, y, z));
  });

  /* the duct from the shaft's head into the vault: a covered run along -x, a lit seam on its top, two clamps */
  const duct = (() => {
    const k = K(), y = T2.y1, a = VAULT.half + 0.12, b = SP.x - SP.half - 0.08, z = SP.z;
    k.boxAt("body", a, y, z - 0.13, b, y + 0.2, z + 0.13);
    k.boxAt("green", a + 0.03, y + 0.2, z - 0.025, b - 0.03, y + 0.207, z + 0.025, { edges: false });
    for (const u of [a + 0.06, b - 0.06]) k.boxAt("trim", u - 0.025, y, z - 0.16, u + 0.025, y + 0.23, z + 0.16);
    return k.done(V((a + b) / 2, y, z));
  })();

  /* the beacon: a mast on the lid's hatch, a ring, a collar, the emitter */
  const beacon = (() => {
    const k = K(), y0 = LID_TOP + 0.03, cx = 0.3, cz = 0.3;
    k.add(new THREE.CylinderGeometry(0.05, 0.07, 0.1, 16), "trim", [cx, y0 + 0.05, cz], { edges: 40 });
    k.add(new THREE.CylinderGeometry(0.026, 0.026, BEACON_TOP - y0 - 0.1, 10), "body", [cx, (y0 + BEACON_TOP) / 2 + 0.05, cz], { edges: 40 });
    k.add(new THREE.TorusGeometry(0.16, 0.014, 8, 40).rotateX(Math.PI / 2), "trim", [cx, BEACON_TOP - 0.22, cz], { edges: false });
    k.add(new THREE.TorusGeometry(0.11, 0.012, 8, 32).rotateX(Math.PI / 2), "trim", [cx, BEACON_TOP - 0.38, cz], { edges: false });
    k.add(box(0.1, 0.1, 0.1), "green", [cx, BEACON_TOP + 0.02, cz], { edges: 30 });
    return k.done(V(cx, y0, cz));
  })();

  /* the spine: a square glass shaft from tier 0 to tier 2, white frames at each floor and between them, corner rails */
  const spineFr: Part[] = [];
  const spine = (() => {
    const k = K(), h = SP.half, x = SP.x, z = SP.z, ya = T0.y1 + 0.12, yb = T2.y1 + 0.24, r = 0.035;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.add(post(r * 2, ya, yb, 0.01), "body", [x + sx * (h - r), 0, z + sz * (h - r)]);
    const ph = yb - ya, py = (ya + yb) / 2;
    k.pane([x + h - 0.02, py, z], "x", 1, ph, h * 2 - r * 4, "glass", 0.03);
    k.pane([x, py, z + h - 0.02], "z", 1, h * 2 - r * 4, ph, "glass", 0.03);
    k.pane([x - h + 0.02, py, z], "x", -1, ph, h * 2 - r * 4, "glass", 0.03);
    k.pane([x, py, z - h + 0.02], "z", -1, h * 2 - r * 4, ph, "glass", 0.03);
    // its head on tier 2: a cap
    k.add(post(h * 2 + 0.08, yb, yb + 0.07, 0.03), "body", [x, 0, z]);
    k.add(post(h * 2 + 0.16, T2.y1, T2.y1 + 0.05, 0.03), "trim", [x, 0, z]);
    return k.done(V(x, ya, z));
  })();
  // frame rings round the shaft: at tier 1's floor, and halfway up each storey (they ride with the floors when the relay collapses)
  for (const y of [T1.y1 + 0.02, (T0.y1 + T1.y0) / 2, (T1.y1 + T2.y0) / 2]) {
    const k = K(), h = SP.half + 0.03;
    k.boxAt("body", SP.x - h, y, SP.z - h, SP.x + h, y + 0.06, SP.z - h + 0.05); k.boxAt("body", SP.x - h, y, SP.z + h - 0.05, SP.x + h, y + 0.06, SP.z + h);
    k.boxAt("body", SP.x - h, y, SP.z - h + 0.05, SP.x - h + 0.05, y + 0.06, SP.z + h - 0.05); k.boxAt("body", SP.x + h - 0.05, y, SP.z - h + 0.05, SP.x + h, y + 0.06, SP.z + h - 0.05);
    spineFr.push(k.done(V(SP.x, y, SP.z)));
  }

  /* the satellites */
  const sats = SATS.map(({ p, s, k: kind }) => {
    const k = K();
    if (kind === "cube") k.add(box(s, s, s), "body");
    else if (kind === "cap") {
      const h = s / 2, n = s * 0.24, d = s * 0.42, sh = new THREE.Shape();
      sh.moveTo(-h, -h); sh.lineTo(h, -h); sh.lineTo(h, h); sh.lineTo(n, h); sh.lineTo(n, h - d); sh.lineTo(-n, h - d); sh.lineTo(-n, h); sh.lineTo(-h, h); sh.closePath();
      k.add(new THREE.ExtrudeGeometry(sh, { depth: s, bevelEnabled: false }).translate(0, 0, -h), "body", [0, 0, 0], { rot: new THREE.Euler(0, -Math.PI / 4, 0) });
    } else if (kind === "cham") {
      const h = s / 2, c = s * 0.34, sh = new THREE.Shape();
      sh.moveTo(-h, -h); sh.lineTo(h, -h); sh.lineTo(h, h - c); sh.lineTo(h - c, h); sh.lineTo(-h, h); sh.closePath();
      k.add(new THREE.ExtrudeGeometry(sh, { depth: s, bevelEnabled: false }).translate(0, 0, -h), "body");
    } else {
      k.pane([0, 0, 0], "x", 1, s * 1.4, s, "glass", 0.03);
      k.boxAt("body", -0.02, -s * 0.7 - 0.03, -s / 2 - 0.02, 0.02, -s * 0.7, s / 2 + 0.02);
    }
    const part = k.done(); part.g.position.set(...p); part.pivot.set(...p);
    return part;
  });

  return { base, t0, desks, stair, dock, cols01, t1, rooms, trays, cols12, t2, vault, keys, duct, beacon, spine, spineFr, sats, screens };
}
