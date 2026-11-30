// Hero study "Engine L": the kit the machine is built from (./scene.ts assembles it). Every part is a plain solid (a box, a cylinder, a gear, a
// wedge) in one of the body materials (./materials.ts), drawn like the site's isometric drawings: its creases outlined with thin #111 lines
// (fat lines, LineSegments2, a constant width in px), the lines hidden behind other solids by the depth test (the solids are pushed back a hair
// with a polygon offset so their own edges win). A cylinder's crease lines are only its two rims, so its silhouette is drawn too: the two lines
// along its sides where it turns away from the isometric eye (fixed: the camera only drifts a degree). Glass panels (the privacy parts) get their
// own, green, outlines. Layers: BACK, what the glass looks through (bodies, their lines, the back panels, the glyphs, the floor); GLASS and GLINE,
// the front glass and its outlines; FRONT, what's over everything (the proof, the seal); DEPTH, the bodies again, for the depth the glass needs.
import * as THREE from "three";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { type Shared, bodyMaterial, glassMaterial, slotMaterial, waveLines } from "./materials";

export const LAYER = { BACK: 1, GLASS: 2, GLINE: 3, FRONT: 4, DEPTH: 5 } as const;
type V3 = [number, number, number];

export type Kit = ReturnType<typeof kit>;
export function kit(S: Shared, metal: boolean, view: THREE.Vector3) {
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const lineMat = (color: string, opacity: number, width: number, dashed = false) => {
    const m = keep(new LineMaterial({ color, transparent: true, opacity, linewidth: width, depthWrite: false, dashed, dashSize: 0.07, gapSize: 0.06 }));
    waveLines(m, S);
    return m;
  };
  // opaque colours (the ink at 0.85 over the paper, premixed): a translucent fat line darkens where its segments overlap, beading every curve
  const ink = lineMat(metal ? "#56595d" : "#2b2b2b", 1, 1.3);
  const glassInk = lineMat(metal ? "#3fcf95" : "#14935f", 1, 1.2);
  const dash = lineMat(metal ? "#a4a7aa" : "#b2b2b2", 1, 1, true);
  const dashG = lineMat("#6fdcb0", 1, 1, true);
  const wire = lineMat(metal ? "#7a7d80" : "#3a3a3a", 1, 2.1);
  const lineMats = [ink, glassInk, dash, dashG, wire];
  const white = keep(bodyMaterial(S, metal, 0, new THREE.Vector3(1, 0, 0)));
  const whiteZ = keep(bodyMaterial(S, metal, 0, new THREE.Vector3(0, 0, 1)));
  const mid = keep(bodyMaterial(S, metal, 0.32, new THREE.Vector3(1, 0, 0)));
  const dark = keep(bodyMaterial(S, metal, 1, new THREE.Vector3(0, 1, 0)));
  const slot = keep(slotMaterial(S, metal));
  const slotHot = keep(slotMaterial(S, metal));   // the lit ones: the chamber's fin gaps, the output slot, the LEDs
  const glassMats: THREE.ShaderMaterial[] = [];

  const addLines = (parent: THREE.Object3D, pos: number[] | Float32Array, mat: LineMaterial, layer: number) => {
    const g = keep(new LineSegmentsGeometry()); g.setPositions(pos as number[]);
    const l = new LineSegments2(g, mat);
    if (mat.dashed) l.computeLineDistances();
    l.layers.set(layer); l.renderOrder = 2; parent.add(l);
    return l;
  };
  const edges = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: LineMaterial, layer: number, angle = 24) => {
    const e = new THREE.EdgesGeometry(geo, angle);
    const l = addLines(parent, e.attributes.position.array as Float32Array, mat, layer);
    e.dispose();
    return l;
  };
  const solid = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    keep(geo);
    const m = new THREE.Mesh(geo, mat);
    m.layers.set(LAYER.BACK); m.layers.enable(LAYER.DEPTH);
    return m;
  };

  return {
    ink, glassInk, dash, dashG, wire, lineMats, white, whiteZ, mid, dark, slot, slotHot, glassMats, keep, addLines, edges, solid,

    /** a box part (size, centre) in `parent`; `line: false` draws no outline */
    box(parent: THREE.Object3D, size: V3, pos: V3, o: { mat?: THREE.Material; line?: LineMaterial | false; rot?: V3 } = {}) {
      const m = solid(new THREE.BoxGeometry(...size), o.mat ?? white);
      m.position.set(...pos); if (o.rot) m.rotation.set(...o.rot);
      parent.add(m);
      if (o.line !== false) edges(m, m.geometry, o.line ?? ink, LAYER.BACK);
      return m;
    },

    /** a cylinder along `axis` (radius, length, centre): `holder` stays put (its rims and its silhouette), `spin` turns round the axis */
    cyl(parent: THREE.Object3D, r: number, len: number, axis: "x" | "y" | "z", pos: V3, o: { mat?: THREE.Material; seg?: number; line?: LineMaterial | false; rings?: number[] } = {}) {
      const holder = new THREE.Group(); holder.position.set(...pos);
      if (axis === "x") holder.rotation.z = -Math.PI / 2; else if (axis === "z") holder.rotation.x = Math.PI / 2;
      parent.add(holder);
      const spin = new THREE.Group(); holder.add(spin);
      const geo = new THREE.CylinderGeometry(r, r, len, o.seg ?? 48, 1);
      const m = solid(geo, o.mat ?? white); spin.add(m);
      const lm = o.line === false ? null : o.line ?? ink;
      if (lm) {
        edges(holder, geo, lm, LAYER.BACK, 30);
        // the silhouette: in the holder's frame the axis is y; the eye's direction, seen from there
        holder.updateMatrixWorld(true);
        const q = new THREE.Quaternion(); holder.getWorldQuaternion(q);
        const v = view.clone().applyQuaternion(q.invert());
        const s = new THREE.Vector3(0, 1, 0).cross(v); s.y = 0;
        if (s.lengthSq() > 1e-6) {
          s.normalize().multiplyScalar(r);
          const h = len / 2, pts = [s.x, -h, s.z, s.x, h, s.z, -s.x, -h, -s.z, -s.x, h, -s.z];
          for (const k of o.rings ?? []) {   // extra rings round it (grooves)
            for (let i = 0; i < 48; i++) {
              const a0 = (i / 48) * Math.PI * 2, a1 = ((i + 1) / 48) * Math.PI * 2;
              pts.push(Math.cos(a0) * r * 1.002, k, Math.sin(a0) * r * 1.002, Math.cos(a1) * r * 1.002, k, Math.sin(a1) * r * 1.002);
            }
          }
          addLines(holder, pts, lm, LAYER.BACK);
        }
      }
      return { holder, spin, mesh: m };
    },

    /** a spur gear in the plane across `axis` (teeth, outer and root radii, thickness), lightened with `holes` round holes and a hub bore */
    gear(parent: THREE.Object3D, teeth: number, rOut: number, rRoot: number, thick: number, holes: number, axis: "x" | "z", pos: V3, mat?: THREE.Material) {
      const sh = new THREE.Shape();
      const n = teeth * 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n, k = i % 4;
        const r = k === 1 || k === 2 ? rOut : rRoot;
        const da = (k === 1 ? 0.18 : k === 2 ? -0.18 : 0) * (Math.PI * 2) / n;
        const x = Math.cos(a + da) * r, y = Math.sin(a + da) * r;
        if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
      }
      sh.closePath();
      const bore = new THREE.Path(); bore.absarc(0, 0, rRoot * 0.16, 0, Math.PI * 2, true); sh.holes.push(bore);
      for (let i = 0; i < holes; i++) {
        const a = (i / holes) * Math.PI * 2 + 0.4, rr = rRoot * 0.55, hr = rRoot * 0.17;
        const h = new THREE.Path(); h.absarc(Math.cos(a) * rr, Math.sin(a) * rr, hr, 0, Math.PI * 2, true); sh.holes.push(h);
      }
      const geo = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 14 });
      geo.translate(0, 0, -thick / 2);
      const holder = new THREE.Group(); holder.position.set(...pos);
      if (axis === "x") holder.rotation.y = Math.PI / 2;
      parent.add(holder);
      const spin = new THREE.Group(); holder.add(spin);
      const m = solid(geo, mat ?? white); spin.add(m);
      edges(spin, geo, ink, LAYER.BACK, 28);
      // the hub boss
      const boss = solid(new THREE.CylinderGeometry(rRoot * 0.3, rRoot * 0.3, thick * 1.8, 32), mat ?? white);
      boss.rotation.x = Math.PI / 2; spin.add(boss); edges(boss, boss.geometry, ink, LAYER.BACK, 30);
      return { holder, spin };
    },

    /** a prism: the profile (y, z pairs) extruded along x by `w`, centred on x */
    wedge(parent: THREE.Object3D, profile: [number, number][], w: number, pos: V3, mat?: THREE.Material) {
      const sh = new THREE.Shape(profile.map(([y, z]) => new THREE.Vector2(z, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false });
      geo.translate(0, 0, -w / 2);
      const m = solid(geo, mat ?? white);
      m.rotation.y = -Math.PI / 2;   // the shape's x runs along z, its extrusion along x (centred)
      m.position.set(...pos); parent.add(m);
      edges(m, geo, ink, LAYER.BACK);
      return m;
    },

    /** a thick glass panel (size, centre): `front` refracts what's behind it; the others (at the back) are drawn into that picture */
    pane(parent: THREE.Object3D, size: V3, pos: V3, front: boolean) {
      const geo = keep(new THREE.BoxGeometry(...size));
      const mat = keep(glassMaterial(S, metal, new THREE.Vector3(size[0] / 2, size[1] / 2, size[2] / 2), front));
      glassMats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      m.layers.set(front ? LAYER.GLASS : LAYER.BACK); m.renderOrder = front ? 1 : 3;
      parent.add(m);
      edges(m, geo, glassInk, front ? LAYER.GLINE : LAYER.BACK);
      return m;
    },

    /** small dark discs on a face (screw heads): `n` the face's normal axis, pts the centres */
    screws(parent: THREE.Object3D, n: "x" | "y" | "z", pts: V3[], r = 0.022) {
      for (const p of pts) {
        const m = solid(new THREE.CylinderGeometry(r, r, 0.012, 12), dark);
        if (n === "x") m.rotation.z = Math.PI / 2; else if (n === "z") m.rotation.x = Math.PI / 2;
        m.position.set(...p); parent.add(m);
      }
    },

    resolution(w: number, h: number, pr: number) {
      for (const m of lineMats) m.resolution.set(w, h);
      ink.linewidth = 1.3 * pr; glassInk.linewidth = 1.2 * pr; dash.linewidth = dashG.linewidth = 1 * pr; wire.linewidth = 2.1 * pr;
    },
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}
