// Hero study "Citadel K"'s geometry: a district of machines on a circuit board, measured in world units (the paper is y = 0; +X runs down-right on
// screen, +Z down-left, +Y up; the camera looks from +X +Y +Z in true isometric). Everything is built from plain solids (boxes, chamfered prisms,
// cylinders) so it reads as a technical isometric drawing, every piece with its own 1.3 px ink outline (its hard edges, plus the silhouettes of its
// cylinders as the camera sees them).
//   · the PLINTH: a stepped slab 8 × 8, its top a circuit board (traces, pads, vias, silkscreen; ./materials.ts boardTexture), edge connectors along
//     its two front faces, screws in its corners;
//   · the ENCLAVE at its centre: a chip (substrate, pins, package, heat-spreader lid) with fins on top and green light in the slits between them;
//   · the SHIELD round it: eight posts (caps, screws), rails between them, and a clear green glass panel on every rail; under four panels a GATE, a
//     slot in the rail with a green lip, where a conduit passes under the glass;
//   · four TERMINALS outside (a desk, a keyboard, a monitor whose screen shows what the person typed) and their CONDUITS, rails along the board's
//     traces to the gates; inside the shield the board's live traces carry on to the enclave;
//   · two KEY modules (lock and key engraved) wired to the shield from the other sides; the PROOF tower in the back corner (base, shaft with vents,
//     collars, a glass cap, a port on top) wired from the enclave;
//   · details: capacitors, two small chips; SATELLITES floating round it on dashed orbits; SHUTTERS hidden in the rails (the seal raises them).
// A `Piece` is one part that moves on its own: a group at its anchor (the scene moves, lifts, slides and scales it about the anchor), its meshes
// merged per material, its outline (one fat-line set; the scene draws it in by its instance count) and, for glass, a second outline drawn after it.
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import type { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ── the measures ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export const HALF = 4.0;                         // the plinth's half side
export const Y0 = 0.6;                           // the board's surface
export const RING = 2.3;                         // the shield: its posts' centres at ±RING
export const PANEL_H = 0.95, RAIL_H = 0.16;
export const ENC = new THREE.Vector3(0, Y0 + 0.36, 0);   // the enclave's heart
export const TOWER = new THREE.Vector3(-3.0, Y0, -3.0);
export const TOWER_TOP = 2.52;                   // the cap's port, above Y0

type P2 = [number, number];
/** the routes (world x, z): terminal → gate → the enclave's edge; the gate is the point where the route crosses the shield (index `gate`) */
export type Route = { pts: P2[]; gate: number; kind: "term" | "key" | "proof" };
export const ROUTES: Route[] = [
  { pts: [[-0.75, 3.65], [-0.75, RING], [-0.75, 1.2]], gate: 1, kind: "term" },        // T1 (front left side)
  { pts: [[0.75, 3.65], [0.75, RING], [0.75, 1.2]], gate: 1, kind: "term" },           // T2
  { pts: [[3.65, 0.75], [RING, 0.75], [1.2, 0.75]], gate: 1, kind: "term" },           // T3 (front right side)
  { pts: [[3.65, -0.75], [RING, -0.75], [1.2, -0.75]], gate: 1, kind: "term" },        // T4
  { pts: [[-2.85, -0.75], [-RING, -0.75], [-1.2, -0.75]], gate: 1, kind: "key" },      // K1
  { pts: [[0.75, -2.85], [0.75, -RING], [0.75, -1.2]], gate: 1, kind: "key" },         // K2
  { pts: [[-1.2, 0.75], [-RING, 0.75], [-2.72, 0.75], [-2.72, -2.55]], gate: 1, kind: "proof" },   // the proof, out to the tower
];
/** the terminals beside their conduits' ports, on the board's two front sides (the text they send runs out of the port, along the conduit) */
export const TERMS: { x: number; z: number; face: "x" | "z"; cable: [P2, P2] }[] = [
  { x: -2.0, z: 3.25, face: "z", cable: [[-1.25, 3.6], [-0.9, 3.6]] }, { x: 2.0, z: 3.25, face: "z", cable: [[1.25, 3.6], [0.9, 3.6]] },
  { x: 3.25, z: 2.0, face: "x", cable: [[3.6, 1.25], [3.6, 0.9]] }, { x: 3.25, z: -2.0, face: "x", cable: [[3.6, -1.25], [3.6, -0.9]] },
];
export const KEYS: P2[] = [[-3.25, -0.75], [0.75, -3.25]];
/** the satellites: angle round the plinth (deg, from +x toward +z), radius, height, kind (none on the copy's side) */
export const SATS: [number, number, number, "cube" | "u" | "chip" | "puck"][] = [
  [-100, 5.5, 2.3, "u"], [-62, 6.3, 1.4, "cube"], [-28, 5.6, 2.6, "chip"], [8, 6.2, 1.1, "puck"], [40, 5.4, 1.9, "cube"],
  [72, 6.4, 0.9, "u"], [200, 5.8, 2.1, "chip"], [232, 6.3, 1.2, "cube"], [258, 5.5, 2.8, "puck"],
];
export const ORBITS = [5.5, 6.3, 7.1];

/* ── materials the scene provides ─────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type MatKey = "body" | "soft" | "dark" | "graph" | "glow0" | "glow1" | "glow2" | "glow3" | "glow4" | "glass" | "plate" | `screen${number}`;
export type Lib = {
  mat(k: MatKey): THREE.Material; line: LineMaterial; gline: LineMaterial; layers: { main: number; glass: number; gline: number; occ: number };
  /** the "glass" parts are see-through (glass look: drawn in their own pass) or solid (metal look: engraved plates) */
  clear: boolean;
};

/* ── a piece ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export class Piece {
  /** the anchor at rest (world): the group sits here; the scene offsets it */
  rest = new THREE.Vector3();
  lines: LineSegments2 | null = null;
  glines: LineSegments2 | null = null;
  segs = 0; gsegs = 0;
  constructor(public g: THREE.Group, public tag: string, public i = 0) {}
  /** the outline drawn in up to u (0..1): its segments in the order they were laid (sorted bottom-up / round) */
  draw(u: number) {
    u = Math.min(1, Math.max(0, u));
    if (this.lines) (this.lines.geometry as LineSegmentsGeometry).instanceCount = Math.round(this.segs * u);
    if (this.glines) (this.glines.geometry as LineSegmentsGeometry).instanceCount = Math.round(this.gsegs * u);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
/** builds a piece: solids placed in the piece's own frame (its anchor at the origin), merged per material, with their outline */
export class Kit {
  private parts = new Map<MatKey, THREE.BufferGeometry[]>();
  private segs: number[] = [];
  private gsegs: number[] = [];
  constructor(private lib: Lib) {}
  /** a solid: geometry, material, its centre (or a full matrix), the outline's crease angle (0: none); glass gets its box for the shader */
  add(geo: THREE.BufferGeometry, key: MatKey, at: THREE.Vector3 | [number, number, number] | THREE.Matrix4, edges = 30, sil?: { r: number; h: number }) {
    const mx = at instanceof THREE.Matrix4 ? at : new THREE.Matrix4().makeTranslation(...(Array.isArray(at) ? at : at.toArray()) as [number, number, number]);
    const glass = key === "glass" && this.lib.clear;
    const out = glass ? this.gsegs : this.segs;
    if (edges) {
      const e = new THREE.EdgesGeometry(geo, edges), p = e.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mx); out.push(v.x, v.y, v.z); }
      e.dispose();
    }
    if (sil) {   // a cylinder's silhouette for the isometric view: two verticals where its side turns away from the camera
      const d = new THREE.Vector3(0.7071, 0, -0.7071).multiplyScalar(sil.r), v = new THREE.Vector3();
      for (const s of [1, -1]) for (const y of [-sil.h / 2, sil.h / 2]) { v.copy(d).multiplyScalar(s).addScaledVector(UP, y).applyMatrix4(mx); out.push(v.x, v.y, v.z); }
    }
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups();
    if (key === "glass") {   // the glass's own box (piece frame), for the exact thickness along the view ray
      g.computeBoundingBox();
      const bb = g.boundingBox!.clone().applyMatrix4(mx), c = bb.getCenter(new THREE.Vector3()), h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const n = g.attributes.position.count, ac = new Float32Array(n * 3), ah = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { ac.set([c.x, c.y, c.z], i * 3); ah.set([h.x, h.y, h.z], i * 3); }
      g.setAttribute("aBC", new THREE.BufferAttribute(ac, 3)); g.setAttribute("aBH", new THREE.BufferAttribute(ah, 3));
    }
    g.applyMatrix4(mx);
    const list = this.parts.get(key) ?? []; list.push(g); this.parts.set(key, list);
    return this;
  }
  done(tag: string, anchor: THREE.Vector3 | [number, number, number], i = 0, order: "up" | "round" = "up"): Piece {
    const g = new THREE.Group();
    const L = this.lib.layers;
    for (const [key, geos] of this.parts) {
      const merged = geos.length > 1 ? mergeGeometries(geos, false)! : geos[0];
      if (geos.length > 1) geos.forEach((x) => x.dispose());
      const mesh = new THREE.Mesh(merged, this.lib.mat(key));
      if (key === "glass" && this.lib.clear) { mesh.layers.set(L.glass); mesh.renderOrder = 1; }
      else { mesh.layers.set(L.main); mesh.layers.enable(L.occ); }
      mesh.userData.key = key;
      mesh.frustumCulled = false;
      g.add(mesh);
    }
    const p = new Piece(g, tag, i);
    const mk = (arr: number[], mat: LineMaterial, layer: number) => {
      if (!arr.length) return { l: null, n: 0 };
      // order the segments so the outline draws in bottom-up (or round the anchor)
      const n = arr.length / 6, idx = [...Array(n).keys()];
      const key = (k: number) => order === "up" ? Math.min(arr[k * 6 + 1], arr[k * 6 + 4]) * 10 + Math.atan2(arr[k * 6 + 2], arr[k * 6]) * 0.01
        : Math.atan2(arr[k * 6 + 2] + arr[k * 6 + 5], arr[k * 6] + arr[k * 6 + 3]);
      idx.sort((a, b) => key(a) - key(b));
      const s = new Float32Array(arr.length); idx.forEach((k, j) => s.set(arr.slice(k * 6, k * 6 + 6), j * 6));
      const lg = new LineSegmentsGeometry(); lg.setPositions(s);
      const l = new LineSegments2(lg, mat); l.layers.set(layer); l.renderOrder = 2; l.frustumCulled = false;
      g.add(l);
      return { l, n };
    };
    const a = mk(this.segs, this.lib.line, L.main), b = mk(this.gsegs, this.lib.gline, L.gline);
    p.lines = a.l; p.segs = a.n; p.glines = b.l; p.gsegs = b.n;
    this.segs = []; this.gsegs = []; this.parts = new Map();
    p.rest.set(...(Array.isArray(anchor) ? anchor : anchor.toArray()) as [number, number, number]);
    g.position.copy(p.rest);
    return p;
  }
}

/* ── shapes ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** a box with chamfered vertical edges (w along x, d along z), its base at y = 0 */
function cham(w: number, d: number, h: number, c: number) {
  const a = w / 2, b = d / 2, s = new THREE.Shape();
  s.moveTo(-a + c, -b); s.lineTo(a - c, -b); s.lineTo(a, -b + c); s.lineTo(a, b - c); s.lineTo(a - c, b); s.lineTo(-a + c, b); s.lineTo(-a, b - c); s.lineTo(-a, -b + c); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);   // extruded along +z → up +y; the shape's y becomes -z
  return g;
}
const cyl = (r: number, h: number, seg = 24) => new THREE.CylinderGeometry(r, r, h, seg);
const M = (x: number, y: number, z: number, ry = 0, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")), new THREE.Vector3(1, 1, 1));

/* ── the assembly ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Assembly = {
  all: Piece[]; plinth: Piece; chip: Piece; fins: Piece; inner: Piece; posts: Piece[]; rails: Piece[]; panels: Piece[]; shutters: Piece[];
  terms: Piece[]; conduits: Piece[]; keys: Piece[]; tower: Piece[]; details: Piece[]; sats: Piece[]; lid: Piece;
  /** each terminal's screen: its centre and axes (world, at rest), for the scene */
  screens: { c: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3 }[];
};

export function build(lib: Lib, nScreens: number): Assembly {
  const k = new Kit(lib);
  const all: Piece[] = [];
  const keep = (p: Piece) => { all.push(p); return p; };

  /* the plinth: a base step, the slab, the board on top, the edge connectors, screws */
  k.add(cham(HALF * 2 + 0.5, HALF * 2 + 0.5, 0.16, 0.18), "soft", [0, 0, 0]);
  k.add(cham(HALF * 2, HALF * 2, Y0 - 0.16, 0.14), "body", [0, 0.16, 0]);
  { const pg = new THREE.PlaneGeometry(HALF * 2 - 0.3, HALF * 2 - 0.3); pg.rotateX(-Math.PI / 2); k.add(pg, "plate", [0, Y0 + 0.001, 0], 0); }
  for (let i = 0; i < 14; i++) {   // edge connectors: two rows of tabs along the front faces (+x, +z)
    const s = -2.6 + i * 0.4;
    k.add(box(0.05, 0.14, 0.26), "soft", [HALF + 0.025, 0.43, s]);
    k.add(box(0.26, 0.14, 0.05), "soft", [s, 0.43, HALF + 0.025]);
  }
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    k.add(cyl(0.085, 0.02, 20), "dark", [x * (HALF - 0.38), Y0 + 0.01, z * (HALF - 0.38)], 30);
    k.add(cyl(0.06, 0.02, 16), "soft", [x * (HALF + 0.08), 0.165, z * (HALF + 0.08)], 30);   // on the base step
  }
  const plinth = keep(k.done("plinth", [0, 0, 0], 0, "round"));

  /* the enclave: substrate, pins, package, lid; its fins (their own piece: they lift on the charge); the live traces' light strips inside */
  k.add(box(2.3, 0.1, 2.3), "soft", [0, 0.05, 0]);
  for (let i = 0; i < 8; i++) {
    const s = -0.875 + i * 0.25;
    for (const [x, z, w, d] of [[1.2, s, 0.2, 0.08], [-1.2, s, 0.2, 0.08], [s, 1.2, 0.08, 0.2], [s, -1.2, 0.08, 0.2]]) k.add(box(w, 0.035, d), "graph", [x, 0.018, z], 30);
  }
  k.add(cham(1.9, 1.9, 0.2, 0.1), "body", [0, 0.1, 0]);
  k.add(cham(1.6, 1.6, 0.12, 0.12), "graph", [0, 0.3, 0]);
  for (const [x, z] of [[0.62, 0.62], [-0.62, 0.62], [0.62, -0.62], [-0.62, -0.62]]) k.add(cyl(0.04, 0.01, 12), "dark", [x, 0.425, z], 30);
  const chip = keep(k.done("chip", [0, Y0, 0]));
  for (let i = 0; i < 6; i++) {
    const x = -0.475 + i * 0.19;
    k.add(box(0.06, 0.4, 1.24), "body", [x, 0.2, 0]);
    k.add(box(0.11, 0.012, 1.16), "glow0", [x + 0.095, 0.006, 0], 0);   // the slits between the fins: the enclave's light
  }
  k.add(box(0.06, 0.4, 1.24), "body", [-0.475 + 6 * 0.19, 0.2, 0]);
  k.add(box(1.24, 0.05, 0.08), "graph", [0.095, 0.38, 0.66]); k.add(box(1.24, 0.05, 0.08), "graph", [0.095, 0.38, -0.66]);   // the fins' clamps
  const fins = keep(k.done("fins", [0, Y0 + 0.42, 0]));
  // the live traces' strips: from each gate inward (light runs along them as the data crosses)
  for (const r of ROUTES) {
    const a = r.pts[r.gate], b = r.pts[r.kind === "proof" ? 0 : r.pts.length - 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
    k.add(box(alongX ? len : 0.05, 0.01, alongX ? 0.05 : len), "glow1", [(a[0] + b[0]) / 2, 0.005, (a[1] + b[1]) / 2], 0);
  }
  const inner = keep(k.done("inner", [0, Y0, 0]));

  /* the shield: posts (corners bigger), rails with gates, glass panels with a top rail, shutters hidden in the rails */
  const posts: Piece[] = [], rails: Piece[] = [], panels: Piece[] = [], shutters: Piece[] = [];
  const P: [number, number, boolean][] = [];
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || z) P.push([x * RING, z * RING, !!(x && z)]);
  P.forEach(([x, z, corner], i) => {
    const s = corner ? 0.44 : 0.34, h = PANEL_H + RAIL_H + 0.16;
    k.add(cham(s, s, h, 0.06), "graph", [0, 0, 0]);
    k.add(box(s + 0.08, 0.07, s + 0.08), "soft", [0, h + 0.035, 0]);
    k.add(box(s * 0.55, 0.05, s * 0.55), "body", [0, h + 0.095, 0]);
    for (const y of [0.22, h - 0.2]) {
      k.add(cyl(0.035, 0.01, 12), "dark", M(s / 2 + 0.005, y, 0, 0, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)), 30);
      k.add(cyl(0.035, 0.01, 12), "dark", M(0, y, s / 2 + 0.005, 0, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), 30);
    }
    posts.push(keep(k.done("post", [x, Y0, z], i)));
  });
  // the sides: between consecutive posts round the ring (8 spans); a gate where a route crosses
  const gates = ROUTES.map((r) => r.pts[r.gate]);
  const spans: [P2, P2][] = [];
  const ringPts: P2[] = [[-RING, -RING], [0, -RING], [RING, -RING], [RING, 0], [RING, RING], [0, RING], [-RING, RING], [-RING, 0]];
  for (let i = 0; i < 8; i++) spans.push([ringPts[i], ringPts[(i + 1) % 8]]);
  const half = (q: P2) => (q[0] !== 0 && q[1] !== 0 ? 0.22 : 0.17);   // a corner post's half side, or a middle one's
  spans.forEach(([a, b], i) => {
    const alongX = a[1] === b[1];
    const dir: P2 = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
    const s0: P2 = [a[0] + dir[0] * half(a), a[1] + dir[1] * half(a)], s1: P2 = [b[0] - dir[0] * half(b), b[1] - dir[1] * half(b)];
    const cx = (s0[0] + s1[0]) / 2, cz = (s0[1] + s1[1]) / 2, full = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);
    const ry = alongX ? 0 : Math.PI / 2;                       // the piece's +x runs along the side (turned: world -z), its +z outward or in
    const outward = alongX ? Math.sign(cz) : Math.sign(cx);    // which way local +z faces out of the ring
    const gate = gates.find((g) => (alongX ? Math.abs(g[1] - cz) < 0.01 && Math.abs(g[0] - cx) < full / 2 : Math.abs(g[0] - cx) < 0.01 && Math.abs(g[1] - cz) < full / 2));
    // the rail
    const seg = (u0: number, u1: number) => { k.add(box(u1 - u0, RAIL_H, 0.22), "soft", [(u0 + u1) / 2, RAIL_H / 2, 0]); };
    const h = full / 2;
    if (gate) {
      const gu = alongX ? gate[0] - cx : -(gate[1] - cz);
      seg(-h, gu - 0.2); seg(gu + 0.2, h);
      k.add(box(0.4, 0.01, 0.22), "glow4", [gu, 0.005, 0], 0);                  // the gate's lip: green light in the slot
      k.add(box(0.06, RAIL_H, 0.26), "graph", [gu - 0.23, RAIL_H / 2, 0]);     // its jambs
      k.add(box(0.06, RAIL_H, 0.26), "graph", [gu + 0.23, RAIL_H / 2, 0]);
    } else seg(-h, h);
    const rail = keep(k.done("rail", [cx, Y0, cz], i));
    rail.g.rotation.y = ry; rails.push(rail);
    // the panel: thick clear glass on the rail, a top rail over it
    k.add(box(full - 0.02, PANEL_H, 0.09), "glass", [0, PANEL_H / 2, 0]);
    k.add(box(full, 0.06, 0.16), "body", [0, PANEL_H + 0.03, 0]);
    const panel = keep(k.done("panel", [cx, Y0 + RAIL_H, cz], i));
    panel.g.rotation.y = ry; panels.push(panel);
    // the shutter: a ribbed white plate just outside the glass, hidden inside the board at rest (the seal raises it over the glass)
    const oz = outward * 0.11;
    k.add(box(full, PANEL_H + 0.06, 0.05), "body", [0, (PANEL_H + 0.06) / 2, oz]);
    for (let j = 1; j < 5; j++) k.add(box(full, 0.014, 0.07), "soft", [0, (PANEL_H + 0.06) * (j / 5), oz], 30);
    const sh = keep(k.done("shutter", [cx, Y0 + RAIL_H, cz], i));
    sh.g.rotation.y = ry; shutters.push(sh);
  });

  /* the terminals: a console (a cabinet with vents and a lamp, a riser, a sloped screen panel facing the person, local +z, and up), a keyboard */
  const terms: Piece[] = [], screens: Assembly["screens"] = [];
  TERMS.forEach(({ x, z, face }, i) => {
    k.add(cham(1.5, 0.8, 0.34, 0.05), "body", [0, 0, 0]);
    for (let r = 0; r < 3; r++) k.add(box(0.006, 0.035, 0.4), "dark", [0.752, 0.1 + r * 0.07, 0], 0);   // vents on its side
    k.add(box(0.12, 0.035, 0.012), "glow1", [0.56, 0.17, 0.402], 0);                                      // the lamp
    k.add(box(1.5, 0.32, 0.3), "soft", [0, 0.5, -0.25]);                                                 // the riser
    const tilt = 0.48;
    k.add(box(1.46, 0.07, 0.66), "graph", M(0, 0.52, -0.08, 0, tilt));                                 // the screen's panel
    const sm = M(0, 0.52, -0.08, 0, tilt).multiply(new THREE.Matrix4().makeTranslation(0, 0.0365, 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
    k.add(new THREE.PlaneGeometry(1.32, 0.55), `screen${i % nScreens}`, sm, 0);
    k.add(box(1.2, 0.03, 0.13), "soft", [0, 0.355, 0.31]);                                               // the keyboard
    for (let r = 0; r < 2; r++) k.add(box(1.1, 0.004, 0.01), "dark", [0, 0.372, 0.28 + r * 0.05], 0);
    const ry = face === "x" ? Math.PI / 2 : 0;
    const t = keep(k.done("term", [x, Y0, z], i));
    t.g.rotation.y = ry;
    // the screen's frame in the world (for the scene's scramble and sizing)
    const wm = new THREE.Matrix4().makeRotationY(ry).premultiply(new THREE.Matrix4().makeTranslation(x, Y0, z)).multiply(sm);
    screens.push({ c: new THREE.Vector3().setFromMatrixPosition(wm), x: new THREE.Vector3(1, 0, 0).transformDirection(wm), y: new THREE.Vector3(0, 1, 0).transformDirection(wm) });
    terms.push(t);
  });

  /* the conduits: a low rail along each route outside the shield (cut short of the gate), a port block where the text comes out, the terminal's
     cable to it; the proof's rail carries a green strip, junction blocks at its bends */
  const conduits: Piece[] = [];
  const rail = (a: P2, b: P2, glow: boolean) => {
    const alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.02) return;
    k.add(box(alongX ? L : 0.16, 0.07, alongX ? 0.16 : L), "soft", [(a[0] + b[0]) / 2, 0.035, (a[1] + b[1]) / 2]);
    if (glow) k.add(box(alongX ? L : 0.04, 0.006, alongX ? 0.04 : L), "glow3", [(a[0] + b[0]) / 2, 0.072, (a[1] + b[1]) / 2], 0);
  };
  const toward = (a: P2, b: P2, d: number): P2 => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) / L) * d, a[1] + ((b[1] - a[1]) / L) * d]; };
  ROUTES.forEach((r, i) => {
    if (r.kind === "proof") {
      rail(toward(r.pts[1], r.pts[2], 0.3), r.pts[2], true); rail(r.pts[2], r.pts[3], true);
      k.add(box(0.26, 0.11, 0.26), "graph", [r.pts[2][0], 0.055, r.pts[2][1]]);
    } else {
      rail(r.kind === "term" ? toward(r.pts[0], r.pts[1], 0.12) : r.pts[0], toward(r.pts[1], r.pts[0], 0.3), false);
      if (r.kind === "term") {
        k.add(box(0.3, 0.17, 0.3), "graph", [r.pts[0][0], 0.085, r.pts[0][1]]);
        k.add(box(0.2, 0.012, 0.06), "glow1", [r.pts[0][0], 0.176, r.pts[0][1]], 0);
        const [c0, c1] = TERMS[i].cable;
        rail(c0, c1, false);
      }
    }
    conduits.push(keep(k.done("conduit", [0, Y0, 0], i)));
  });

  /* the key modules: a chamfered block, a key slot on top, a lamp; lock and key engraved (the scene's glyphs) */
  const keys: Piece[] = [];
  KEYS.forEach(([x, z], i) => {
    k.add(cham(0.72, 0.72, 0.5, 0.07), "body", [0, 0, 0]);
    k.add(box(0.8, 0.06, 0.8), "soft", [0, 0.03, 0]);
    k.add(cyl(0.15, 0.1, 24), "graph", [0, 0.55, 0], 30, { r: 0.15, h: 0.1 });
    k.add(box(0.16, 0.012, 0.035), "dark", [0, 0.606, 0], 0);
    k.add(box(0.012, 0.04, 0.12), "glow3", [0.362, 0.38, 0.18], 0);
    k.add(box(0.12, 0.04, 0.012), "glow3", [-0.18, 0.38, 0.362], 0);
    keys.push(keep(k.done("key", [x, Y0, z], i)));
  });

  /* the proof tower: base, shaft with vents, collars, a glass cap, the top with its port */
  const tower: Piece[] = [];
  k.add(cham(0.92, 0.92, 0.24, 0.08), "body", [0, 0, 0]);
  k.add(box(1.0, 0.05, 1.0), "soft", [0, 0.025, 0]);
  tower.push(keep(k.done("tbase", TOWER, 0)));
  k.add(cham(0.5, 0.5, 1.78, 0.05), "graph", [0, 0, 0]);
  for (const y of [0.52, 1.1, 1.62]) k.add(cham(0.62, 0.62, 0.06, 0.06), "soft", [0, y, 0]);
  for (let c = 0; c < 2; c++) for (const [y0, y1] of [[0.1, 0.46], [0.62, 1.04], [1.2, 1.56]]) {
    const off = -0.08 + c * 0.16, h = y1 - y0;
    k.add(box(0.006, h, 0.045), "glow2", [0.252, (y0 + y1) / 2, off], 0);
    k.add(box(0.045, h, 0.006), "glow2", [off, (y0 + y1) / 2, 0.252], 0);
  }
  tower.push(keep(k.done("shaft", [TOWER.x, Y0 + 0.24, TOWER.z], 1)));
  k.add(box(0.6, 0.42, 0.6), "glass", [0, 0.21, 0]);
  tower.push(keep(k.done("cap", [TOWER.x, Y0 + 2.02, TOWER.z], 2)));
  k.add(cham(0.7, 0.7, 0.08, 0.07), "body", [0, 0, 0]);
  k.add(box(0.22, 0.012, 0.22), "dark", [0, 0.081, 0], 0);
  k.add(box(0.3, 0.02, 0.3), "graph", [0, 0.09, 0]);
  tower.push(keep(k.done("ttop", [TOWER.x, Y0 + 2.44, TOWER.z], 3)));

  /* details: capacitors, small chips */
  const details: Piece[] = [];
  for (const [x, z] of [[1.7, -3.25], [2.12, -3.25], [2.54, -3.25], [2.12, -2.85]]) {
    k.add(cyl(0.14, 0.36, 28), "body", [0, 0.18, 0], 30, { r: 0.14, h: 0.36 });
    k.add(cyl(0.15, 0.035, 28), "soft", [0, 0.3, 0], 30, { r: 0.15, h: 0.035 });
    k.add(box(0.2, 0.006, 0.02), "dark", [0, 0.363, 0], 0); k.add(box(0.02, 0.006, 0.2), "dark", [0, 0.363, 0], 0);
    details.push(keep(k.done("cap", [x, Y0, z], details.length)));
  }
  for (const [x, z] of [[-3.35, 3.35], [-3.35, 1.7], [-1.6, -3.3]]) {
    k.add(box(0.66, 0.06, 0.66), "soft", [0, 0.03, 0]);
    k.add(cham(0.48, 0.48, 0.1, 0.05), "graph", [0, 0.06, 0]);
    for (let j = 0; j < 4; j++) { const s = -0.18 + j * 0.12; k.add(box(0.1, 0.025, 0.04), "body", [0.36, 0.012, s]); k.add(box(0.04, 0.025, 0.1), "body", [s, 0.012, 0.36]); k.add(box(0.1, 0.025, 0.04), "body", [-0.36, 0.012, s]); k.add(box(0.04, 0.025, 0.1), "body", [s, 0.012, -0.36]); }
    details.push(keep(k.done("mchip", [x, Y0, z], details.length)));
  }

  /* the satellites */
  const sats: Piece[] = [];
  SATS.forEach(([deg, r, y, kind], i) => {
    const a = (deg * Math.PI) / 180;
    if (kind === "cube") k.add(box(0.3, 0.3, 0.3), "body", [0, 0, 0]);
    else if (kind === "u") { k.add(box(0.4, 0.12, 0.32), "body", [0, -0.12, 0]); k.add(box(0.1, 0.24, 0.32), "body", [-0.15, 0.06, 0]); k.add(box(0.1, 0.24, 0.32), "body", [0.15, 0.06, 0]); }
    else if (kind === "chip") { k.add(box(0.44, 0.06, 0.44), "soft", [0, 0, 0]); k.add(box(0.3, 0.06, 0.3), "graph", [0, 0.06, 0]); k.add(box(0.1, 0.012, 0.04), "glow1", [0.1, 0.096, 0.15], 0); }
    else { k.add(cyl(0.18, 0.12, 28), "body", [0, 0, 0], 30, { r: 0.18, h: 0.12 }); k.add(cyl(0.08, 0.02, 20), "glow1", [0, 0.07, 0], 30); }
    const s = keep(k.done("sat", [Math.cos(a) * r, y, Math.sin(a) * r], i));
    s.g.rotation.y = (i * 0.7) % 1.2 - 0.6;
    sats.push(s);
  });

  /* the lid: the enclave's own lid grown wide (the seal closes the shield with it); hidden in the chip at rest */
  k.add(cham(RING * 2 + 0.5, RING * 2 + 0.5, 0.12, 0.14), "body", [0, 0, 0]);
  k.add(cham(RING * 2 - 0.4, RING * 2 - 0.4, 0.05, 0.12), "soft", [0, 0.12, 0]);
  const lid = keep(k.done("lid", [0, Y0 + 0.3, 0]));

  return { all, plinth, chip, fins, inner, posts, rails, panels, shutters, terms, conduits, keys, tower, details, sats, lid, screens };
}

/** the board's silkscreen: [text, x, z, rotation] */
export const LABELS: [string, number, number, number][] = [
  ["U1 ENCLAVE", -1.05, -1.6, 0], ["SHIELD-A", 1.2, -2.7, 0], ["J1 IN", -0.6, 3.85, 0], ["J2 IN", 0.9, 3.85, 0], ["J3 IN", 3.3, 0.6, 0],
  ["J4 IN", 3.3, -0.9, 0], ["KMS-1", -3.7, -1.1, 0], ["KMS-2", 1.15, -3.75, 0], ["PROOF OUT", -2.55, 0.0, Math.PI / 2], ["C1 C2 C3", 1.55, -3.7, 0],
  ["0x4f9a", 2.6, 2.95, 0], ["REV 2.6", -3.75, 3.85, 0], ["NEAR", 3.05, -3.75, 0], ["BUS A", -3.75, 0.95, 0], ["TEE-01", 1.55, 1.75, 0],
];
