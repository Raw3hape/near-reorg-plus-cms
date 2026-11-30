// Hero study "Relay M": privacy as a relay through three floors, in three.js, drawn like the site's isometric technical drawings (white parts,
// fine ink outlines, green only where it matters). The assembly is ./build.ts; its looks ./materials.ts; its glyphs ./ascii.ts; the cipher wave's
// overlay ./cipher.ts.
//   PUBLIC (tier 0): open desks with terminals; their text is LEGIBLE ("send 12 NEAR to alice.near", "prompt: draft my will"…): it rides out of
//   each terminal behind a small packet, flat on the floor along the rails, to the dock at the foot of the glass shaft; the floor's fascia carries
//   the same plain text round its corner.
//   SHIELDED (tier 1): the packets rise up the shaft; crossing into the floor their text SCRAMBLES (░▒▓#%@&*$…); there they run a mix-net: into
//   frosted rooms and out by the other's path (two packets cross at the centre and swap), green dashes for routes; the fascia is ciphered.
//   SEALED (tier 2): up again and through a duct into the vault (clear green glass, a core inside); only green light there. What leaves is ONE
//   green square, the proof, out of the beacon on the roof.
//   1 · Intro (≈2 s, built in by parts, nothing fades in): the base and tier 0 rise into place, the desks drop onto it, the columns grow, tier 1
//       comes down onto them, its rooms drop in, the shaft runs up, tier 2 and the vault come down, the beacon grows, the satellites pop out;
//       the floor's characters spread out, the orbits draw round.
//   2 · Loop (one 8 s cycle): 0–2.2 s INFLOW (four packets and their text to the dock); 2.2–4.5 s CROSSING (up the shaft, scrambled, the mix-net);
//       4.5–5.6 s CHARGE (into the vault, the core and the slits light); 5.6–8 s RELEASE (the proof rises off the beacon; a ripple on the floor's
//       characters). Each word of the headline (v7's Cycle, read through the DOM) sends one more packet carrying the word; "by design" charges.
//   3 · Exit (setProgress: 0..1 over the hold; 1..2 as the hero leaves), `?exit=`:
//       seal (default): the packets are drawn in, the modules sink into their floors (desks, rooms, trays, keys), the satellites fly in, the floors
//       telescope down onto each other, the stack compresses into one green cube that travels to the h1's square (.ph__sq) and lands with a soft
//       flash. Phones: it flies only to a square that is on screen, else it shrinks into place.
//       cipher: over the hold the relay locks (the packets drawn in, the rooms shut, every text ciphered); then, as the hero leaves, a wave of
//       ciphered ASCII runs out from it (./cipher.ts) and everything behind the front is gone, so the next section comes up right behind it.
// Runs only on screen with the tab visible; DPR ≤ 1.75; reduced motion: a still frame that fades as the page scrolls.
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { WORDS } from "../../v7/private/Cycle";
import { CIPHER, PHRASES, SQUARE, atlas, ci, field, glyphs } from "./ascii";
import {
  BASE, BEACON_TOP, CORE, FRONT, GLASS, OPAQ, ROOMS, SP, T0, T1, T2, VAULT, type Part, buildRelay,
} from "./build";
import { GREEN, envMap, glowTexture, look } from "./materials";
import { wave as makeWave } from "./cipher";

export type RelayScene = { setProgress(p: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; copy: HTMLElement | null };
export type Opts = { reduced: boolean; mat: "glass" | "metal"; exit: "seal" | "cipher" };

const CYCLE = 8, LOOP_AT = 2.0;
const ISO_EL = Math.atan(1 / Math.SQRT2);
const CEN = new THREE.Vector3(0, 1.86, 0);     // the camera looks here; the seal gathers here
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const outBack = (t: number) => { t = clamp(t); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const p2IO = (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));
const hash = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ── paths ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
type Path = { pts: THREE.Vector3[]; len: number[]; L: number };
const path = (pts: THREE.Vector3[]): Path => {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { pts, len, L: len[len.length - 1] };
};
/** a point and the tangent at arc length s */
const at = (P: Path, s: number, out: THREE.Vector3, tan?: THREE.Vector3) => {
  s = clamp(s, 0, P.L);
  let i = 1; while (i < P.pts.length - 1 && P.len[i] < s) i++;
  const a = P.pts[i - 1], b = P.pts[i], u = (s - P.len[i - 1]) / Math.max(1e-6, P.len[i] - P.len[i - 1]);
  out.copy(a).lerp(b, u);
  if (tan) tan.copy(b).sub(a).normalize();
  return out;
};

export async function mount(canvas: HTMLCanvasElement, els: Els, opts: Opts): Promise<RelayScene> {
  const rm = opts.reduced, metal = opts.mat === "metal", cipherExit = opts.exit === "cipher";
  const { hp, art, wrap } = els;
  const lite = Math.min(window.innerWidth, window.screen?.width || 9999) < 1000;
  const tex = await atlas();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  const pr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pr);
  renderer.setClearColor("#f5f5f5", 1);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const env = envMap(renderer);
  const L = look(metal, env.texture, pr);
  const { mats, lines, G: GU } = L;
  const INK = new THREE.Color("#111111"), DEEP = new THREE.Color("#078a58"), MINT = new THREE.Color("#4ce6af");
  const add = <T extends THREE.Object3D>(o: T, layer = OPAQ) => { o.traverse((c) => { if (!c.layers.isEnabled(GLASS) && !c.layers.isEnabled(FRONT)) c.layers.set(layer); }); scene.add(o); return o; };

  /* the passes: the frame without glass (A, MSAA), copied (B, the glass samples it), the glass and what's in front of it into A, A to the screen */
  const rtOpt = { type: THREE.HalfFloatType, samples: lite ? 2 : 4 } as const;
  const rtA = new THREE.WebGLRenderTarget(1, 1, rtOpt), rtB = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  GU.tBack.value = rtB.texture;
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }",
  });
  // to the screen: grain, and the cipher wave's front (cells behind it go back to paper)
  const outMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, uSeed: { value: 0 }, uWave: { value: new THREE.Vector4(0, 0, -1, 12) } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float uSeed; uniform vec4 uWave; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 c = texture2D(t, vUv).rgb;
        if (uWave.z > -0.5) {
          vec2 cell = floor(gl_FragCoord.xy / uWave.w);
          float d = length((cell + 0.5) * uWave.w - uWave.xy);
          if (d < uWave.z - h(cell) * uWave.w * 7.0) c = vec3(0.913);
        }
        c += (fract(sin(dot(vUv * 1000.0, vec2(12.9898, 78.233)) + uSeed) * 43758.5453) - 0.5) * 0.008;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const fsq = new FullScreenQuad(copyMat);

  /* light: a soft sky, one key from the upper left (top > left face > right face, as the drawings shade), its shadows on the paper and floors */
  const hemi = new THREE.HemisphereLight("#ffffff", "#c9c9c6", metal ? 0.6 : 1.55); scene.add(hemi);
  const key = new THREE.DirectionalLight("#ffffff", metal ? 1.4 : 1.9);
  key.position.set(-3.5, 10, 6.5); key.target.position.set(0, 1.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  for (const l of [hemi, key]) l.layers.enableAll();
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ color: "#1a2a22", opacity: metal ? 0.16 : 0.11 }));
  paper.rotation.x = -Math.PI / 2; paper.receiveShadow = true; add(paper);

  /* the relay */
  const R = buildRelay(mats, lines);
  const relay = new THREE.Group(); scene.add(relay);
  const allParts: Part[] = [R.base, R.t0, ...R.desks, R.stair, R.dock, ...R.cols01, R.t1, ...R.rooms, R.trays, ...R.cols12, R.t2, R.vault, ...R.keys, R.duct, R.beacon, R.spine, ...R.spineFr, ...R.sats];
  for (const p of allParts) relay.add(p.g);

  /* the floor's characters, the orbits and guides (dashed), the rails on tier 0, the mix-net's routes on tier 1 */
  const fld = field(tex, lite ? { dx: 0.22, dz: 0.4, ex: 8, ez: 8 } : { dx: 0.17, dz: 0.3, ex: 9, ez: 9 });
  fld.mat.uniforms.uFoot.value.set(BASE.half + 0.25, BASE.half + 0.25); fld.mat.uniforms.uA.value = metal ? 0.17 : 0.14;
  add(fld.mesh); fld.mesh.renderOrder = -1;
  const lineSet = (pts: number[], m: LineMaterial, layer = OPAQ) => {
    const g = new LineSegmentsGeometry(); g.setPositions(pts);
    const l = new LineSegments2(g, m); l.computeLineDistances(); l.frustumCulled = false; l.renderOrder = 2; add(l, layer); return l;
  };
  const dashMat = (color: number, w: number, op: number, dash: number, gap: number) =>
    new LineMaterial({ color, linewidth: w * pr, transparent: true, opacity: op, depthWrite: false, dashed: true, dashSize: dash, gapSize: gap });
  const guideMat = dashMat(0x111111, 1, metal ? 0.3 : 0.32, 0.06, 0.07);
  const orbitPts: number[] = [];
  for (const r of [4.15, 4.9]) {
    const n = 160;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const sx = (Math.cos(a0) - Math.sin(a0)) * r * Math.SQRT1_2;   // the arc's screen x: only the part away from the copy
      if (sx < -3.1) continue;
      orbitPts.push(Math.cos(a0) * r, 0.003, Math.sin(a0) * r, Math.cos(a1) * r, 0.003, Math.sin(a1) * r);
    }
  }
  const orbits = lineSet(orbitPts, guideMat);
  const guidePts: number[] = [];
  for (const [x, z, y0, y1] of [[2.7, -2.7, 0, 5.8], [-2.7, -2.7, 0.62, 6.3], [2.2, -2.2, 2.55, 5.3]]) guidePts.push(x, y0, z, x, y1, z);
  // dotted rows from the satellites toward the relay
  for (const s of R.sats) { const p = s.pivot, q = p.clone().multiplyScalar(0.72); guidePts.push(p.x, p.y, p.z, q.x, q.y + 0.1, q.z); }
  const guides = lineSet(guidePts, dashMat(0x111111, 1, metal ? 0.22 : 0.26, 0.04, 0.05));

  /* tier 0's rails: from each terminal to the dock (the packets' paths) */
  const Y0 = T0.y1 + 0.004;
  const P0: Path[] = [
    path([V(1.8, Y0, -0.35), V(1.72, Y0, -0.35), V(1.72, Y0, SP.z), V(SP.x + 0.4, Y0, SP.z)]),
    path([V(1.8, Y0, -1.7), V(SP.x, Y0, -1.7), V(SP.x, Y0, SP.z - 0.4)]),
    path([V(-0.35, Y0, 1.8), V(-0.35, Y0, 1.0), V(SP.x, Y0, 1.0), V(SP.x, Y0, SP.z + 0.4)]),
    path([V(-1.7, Y0, 1.8), V(-1.7, Y0, 1.32), V(SP.x - 0.18, Y0, 1.32), V(SP.x - 0.18, Y0, SP.z + 0.4)]),
  ];
  // the street: in along the paper from the copy's side, up the stair, along tier 0 to the dock
  // two lanes (the stair is wide enough for both), so two phrases never overlap
  const STREET_P = [0.52, 0.98].map((SX) => path([V(SX, 0.004, 6.4), V(SX, 0.004, T0.half + 0.98), V(SX, T0.y1 + 0.004, T0.half + 0.02), V(SX, Y0, 1.1), V(SX + (SX < 0.8 ? 0.45 : 0.12), Y0, SP.z + 0.42)]));
  const railPts: number[] = [];
  for (const P of P0) for (let i = 1; i < P.pts.length; i++) for (const o of [-0.05, 0.05]) {
    const a = P.pts[i - 1], b = P.pts[i], d = b.clone().sub(a).normalize(), n = V(-d.z, 0, d.x).multiplyScalar(o);
    railPts.push(a.x + n.x, a.y, a.z + n.z, b.x + n.x, b.y, b.z + n.z);
  }
  const railMat = new LineMaterial({ color: 0x111111, linewidth: 1 * pr, transparent: true, opacity: metal ? 0.35 : 0.3, depthWrite: false });
  const rails = lineSet(railPts, railMat); relay.add(rails);

  /* tier 1's mix-net: the hub at the shaft, two rooms in front (R0 right, R1 left), their back rooms, a crossing at the centre */
  const Y1 = T1.y1 + 0.075, H1 = V(SP.x, Y1, SP.z), CX = 0.42;
  const rc = ROOMS.map((r) => V(r.x, Y1, r.z));
  const seg = (...p: THREE.Vector3[]) => p;
  const legs = {
    hR0: seg(H1, V(rc[0].x, Y1, SP.z), rc[0]),
    hR1: seg(H1, V(CX, Y1, SP.z), V(CX, Y1, rc[1].z), rc[1]),
    R0x: seg(rc[0], V(CX, Y1, rc[0].z), V(CX, Y1, rc[1].z), rc[1]),       // the corridor: in one room, across, into the other
    R1x: seg(rc[1], V(CX, Y1, rc[1].z), V(CX, Y1, rc[0].z), rc[0]),
    R02: seg(rc[0], rc[2]), R13: seg(rc[1], rc[3]),
  };
  const rev = (a: THREE.Vector3[]) => [...a].reverse();
  const cat = (...a: THREE.Vector3[][]) => a.reduce<THREE.Vector3[]>((o, s) => (o.length ? o.concat(s.slice(1)) : s.slice()), []);
  const MIX: Path[] = [
    path(cat(legs.hR0, legs.R0x, rev(legs.hR1))),        // in by R0, across, out by R1
    path(cat(legs.hR1, legs.R1x, rev(legs.hR0))),        // in by R1, across, out by R0: the two cross at the centre (they swap)
    path(cat(legs.hR0, legs.R02, rev(legs.R02), rev(legs.hR0))),
    path(cat(legs.hR1, legs.R13, rev(legs.R13), rev(legs.hR1))),
  ];
  const routePts: number[] = [];
  const legLine = (a: THREE.Vector3[]) => { for (let i = 1; i < a.length; i++) routePts.push(a[i - 1].x, T1.y1 + 0.016, a[i - 1].z, a[i].x, T1.y1 + 0.016, a[i].z); };
  legLine(legs.hR0); legLine(legs.hR1); legLine(legs.R0x); legLine(legs.R02); legLine(legs.R13);
  const routeMat = dashMat(0x00dc8d, 1.7, 0.95, 0.07, 0.055);
  const routes = lineSet(routePts, routeMat); relay.add(routes);

  /* the packets: small cubes with outlines (white on tier 0, green from the shaft up) */
  const NP = 12;
  const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const pEdge = (() => { const e = new THREE.EdgesGeometry(pGeo); const g = new LineSegmentsGeometry(); g.setPositions(Array.from(e.attributes.position.array)); e.dispose(); return g; })();
  const packets = Array.from({ length: NP }, () => {
    const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: metal ? 0.6 : 0, envMap: env.texture, envMapIntensity: 0.5, emissive: "#00dc8d", emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const mesh = new THREE.Mesh(pGeo, m); mesh.castShadow = true;
    const l = new LineSegments2(pEdge, lines.ink); l.renderOrder = 3;
    const g = new THREE.Group(); g.add(mesh, l); add(g); g.visible = false;
    return { g, m };
  });

  /* the glyphs: B (in front, after the glass: the legible text, the fascias, the screens), A (behind the glass: inside the shaft, rooms, vault) */
  const GB = glyphs(1400, tex), GA = glyphs(600, tex);
  add(GB.mesh, FRONT); add(GA.mesh, OPAQ); GB.mesh.renderOrder = 5; GA.mesh.renderOrder = 4;

  /* the core, the glows, the proof, the seal */
  const glowTex = glowTexture();
  const sprite = (layer: number, scale: number, color = GREEN) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); s.renderOrder = 8; add(s, layer); return s;
  };
  const coreMat = new THREE.MeshStandardMaterial({ color: "#00dc8d", emissive: "#00dc8d", emissiveIntensity: 0.6, roughness: 0.3 });
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), coreMat); add(core);
  const coreEdge = new LineSegments2(pEdge, lines.ink); coreEdge.scale.setScalar(0.38 / 0.16); core.add(coreEdge); coreEdge.layers.set(OPAQ);
  const coreGlow = sprite(OPAQ, 1.4);
  const beamGlow = sprite(FRONT, 0.9);
  const cubeMat = () => new THREE.MeshStandardMaterial({ color: "#00dc8d", emissive: "#00dc8d", emissiveIntensity: 0.35, roughness: 0.35, envMap: env.texture, envMapIntensity: 0.4, transparent: true });
  const proofMat = cubeMat();
  const proof = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), proofMat); add(proof, FRONT);
  const proofGlow = sprite(FRONT, 0.9);
  const sealMat = cubeMat();
  const seal = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sealMat); add(seal, FRONT); seal.visible = false;
  const sealLineMat = new LineMaterial({ color: 0x0b6e4a, linewidth: 1.2 * pr, transparent: true, opacity: 0.6, depthWrite: false });
  const sealEdge = new LineSegments2(pEdge, sealLineMat); sealEdge.scale.setScalar(1 / 0.16); seal.add(sealEdge); sealEdge.layers.set(FRONT);
  const flash = sprite(FRONT, 1); flash.visible = false;

  /* the fit: the canvas covers the hero; the relay sits in .hp__art */
  let W = 1, H = 1, ppu = 100, cx = 0, cy = 0, raf = 0, side = true;
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    const w2 = Math.round(W * pr), h2 = Math.round(H * pr);
    rtA.setSize(w2, h2); rtB.setSize(w2, h2);
    // the relay's extent at 1 px per unit (true isometric): ≈ 7.8 wide (tier 0's diagonal), ≈ 7 tall (the stair's foot to the beacon)
    const w0 = 7.8, h0 = 7.0;
    side = aw < W * 0.8;
    if (side) {
      // desktop: as large as the height allows, its left corner clear of the copy's right edge, its right corner free to bleed a little
      const para = els.copy?.querySelector(".hp__p");
      const cr = para ? para.getBoundingClientRect().right - hr.left : ax;   // the paragraph: the copy's widest block (max-width 30em)
      const room = W - cr - 28;
      ppu = Math.min((ah * 0.8) / h0, room / (w0 * 0.9));
      cx = cr + 28 + (w0 / 2) * ppu * 0.98; cy = ay + ah * 0.51;
      GB.mat.uniforms.uArtL.value = (cr / W) * 2 - 1;          // the street's text fades in clear of the copy
    } else {
      ppu = Math.min((aw * 0.82) / w0, (ah * 0.74) / h0);
      cx = ax + aw * 0.5; cy = ay + ah * 0.52;
      GB.mat.uniforms.uArtL.value = -2;
    }
    fld.mat.uniforms.uArtL.value = side ? (ax / W) * 2 - 1 - 0.05 : -2;
    fld.mat.uniforms.uRes.value.set(W, H);
    GU.uRes.value.set(w2, h2); GU.uPx.value = ppu * pr;
    for (const m of [lines.ink, lines.fine, guideMat, railMat, routeMat, sealLineMat, guides.material as LineMaterial]) m.resolution.set(w2, h2);
    if (rm || !raf) draw();
  };
  const setCam = (az: number, el: number) => {
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(40).add(CEN);
    camera.up.set(0, 1, 0); camera.lookAt(CEN);
    camera.left = -cx / ppu; camera.right = (W - cx) / ppu; camera.top = cy / ppu; camera.bottom = -(H - cy) / ppu;
    camera.near = 1; camera.far = 90;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* the headline's words: each sends one more packet carrying it; "by design" charges the vault */
  let t = 0, loopT = rm ? 5.0 : 0, wordIdx = -1, wordAt = -99;
  const bursts: { text: string; t0: number; k: number }[] = [];
  const cy0 = hp.querySelector(".ph__cy");
  const readWord = () => {
    if (!cy0) return;
    const ws = cy0.querySelectorAll(".ph__w");
    let i = -1; ws.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    wordIdx = i;
    if (i < 0 || rm) return;
    if (i === ws.length - 1) { wordAt = t + 0.7; return; }
    bursts.push({ text: WORDS[i] ?? "", t0: t, k: i });
    if (bursts.length > 4) bursts.shift();
  };
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* the cipher wave's overlay (viewport-fixed, only while it runs) and the copy's mask */
  const W8 = makeWave(15);
  const setWaveCss = (r: number, x: number, y: number) => {
    if (r < 0) { if (hp.hasAttribute("data-m-wave")) { hp.removeAttribute("data-m-wave"); hp.style.removeProperty("--m-r"); } return; }
    const c = els.copy?.getBoundingClientRect();
    hp.setAttribute("data-m-wave", "");
    hp.style.setProperty("--m-x", `${(x - (c ? c.left : 0)).toFixed(1)}px`);
    hp.style.setProperty("--m-y", `${(y - (c ? c.top : 0)).toFixed(1)}px`);
    hp.style.setProperty("--m-r", `${r.toFixed(1)}px`);
  };

  /* state */
  let prog = 0, shown = 0, lastOpacity = "";
  const T0s = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tan = new THREE.Vector3(), camR = new THREE.Vector3(), camU = new THREE.Vector3();
  const vX = new THREE.Vector3(), vY = new THREE.Vector3(), col = new THREE.Color(), UPY = V(0, 1, 0);
  const sqPx = { x: 0, y: 0, s: 12, vis: 1 };
  const readSq = () => {
    const sq = hp.querySelector<HTMLElement>(".ph__sq");
    const hr = hp.getBoundingClientRect();
    if (!sq) { sqPx.x = W * 0.42; sqPx.y = H * 0.38; sqPx.s = 14; sqPx.vis = 0; return; }
    const r = sq.getBoundingClientRect();
    sqPx.x = r.left - hr.left + r.width / 2; sqPx.y = r.top - hr.top + r.height / 2; sqPx.s = Math.max(4, r.width);
    // only a square on screen is a target (phones: the h1 may have left the top already)
    sqPx.vis = smooth(4, 48, r.top) * smooth(4, 48, innerHeight - r.bottom) * (r.width > 0.5 ? 1 : 0);
  };
  const toScreen = (v: THREE.Vector3) => { tmp2.copy(v).project(camera); return { x: (tmp2.x * 0.5 + 0.5) * W, y: (-tmp2.y * 0.5 + 0.5) * H, z: tmp2.z }; };

  /* glyph writers */
  const flat = (Gs: typeof GB, p: THREE.Vector3, t0: THREE.Vector3, ch: number, c: THREE.Color, a: number, s: number) => {
    // flat on a floor, upright for a reader in front of the screen: its x along ±t (whichever runs rightward on screen)
    const flip = t0.x * camR.x + t0.z * camR.z < 0 ? -1 : 1;
    vX.copy(t0).multiplyScalar(s * flip); vY.crossVectors(UPY, t0).multiplyScalar(s * flip);
    Gs.put(p.x, p.y, p.z, vX, vY, ch, c, a);
  };
  const onFace = (Gs: typeof GB, f: "x" | "z", x: number, y: number, z: number, ch: number, c: THREE.Color, a: number, s: number) => {
    if (f === "x") vX.set(0, 0, -s); else vX.set(s, 0, 0);
    vY.set(0, s, 0);
    Gs.put(x, y, z, vX, vY, ch, c, a);
  };
  const bill = (Gs: typeof GB, p: THREE.Vector3, ch: number, c: THREE.Color, a: number, s: number) => {
    vX.copy(camR).multiplyScalar(s); vY.copy(camU).multiplyScalar(s); Gs.put(p.x, p.y, p.z, vX, vY, ch, c, a);
  };
  const cipherCh = (k: number, j: number) => CIPHER[Math.floor(hash(k, j) * CIPHER.length)];

  const SCREENS = [
    ["send 12 NEAR", "to alice.near", "> sign_"], ["swap 40 ETH", "> NEAR", "> quote ok"],
    ["prompt: draft", "my will", "> _"], ["query: my", "health record", "> _"],
  ];
  const STREET = ["send 12 NEAR to alice.near", "prompt: rebalance savings", "query: my health record", "swap 40 ETH > NEAR", "memo: payroll / oct", "prompt: draft my will"];
  const FASCIA0 = "PUBLIC · send 12 NEAR to alice.near · prompt: draft my will · tx 0x4f9a...c21e · balance 3,204.18 USDC · memo: payroll / october · ";
  const ADV = 0.16, GS = 0.25;

  /* a part's motion: rise (from below), drop (from above), grow (scale y from 0), pop (scale from 0) */
  const setPart = (p: Part, dy: number, sy = 1, s = 1) => {
    p.g.position.set(p.pivot.x, p.pivot.y + dy, p.pivot.z);
    p.g.scale.set(s, Math.max(1e-3, sy * s), s);
    p.g.visible = sy * s > 0.002;
  };

  const place = () => {
    const P = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0s;
    const Lp = rm ? 0 : smooth(1.6, 2.2, ti);                // the loop's life comes in after the intro
    const phi = loopT % CYCLE, kc = Math.floor(loopT / CYCLE);

    /* exit stages */
    const ex = 1 - smooth(0, 0.12, P);                         // the packets and their text go
    const scr = smooth(0.04, 0.3, P);                           // every text ciphered
    const lock = cipherExit ? 0 : sineIO((P - 0.05) / 0.2);     // seal: the modules sink into their floors
    const coll = cipherExit ? sineIO(P / 0.9) * 0.22 : sineIO((P - 0.18) / 0.22);   // the floors telescope (cipher: only press a little)
    const s1 = cipherExit ? 0 : sineIO((P - 0.38) / 0.2);      // seal: the stack compresses into a cube
    const s2 = cipherExit ? 0 : p2IO((P - 0.56) / 0.24);       // seal: the cube's flight
    const land = cipherExit ? 0 : bump(P, 0.76, 0.8, 0.82, 0.9);
    const shut = smooth(0.05, 0.3, P);                          // the rooms' glass goes milky

    /* the camera: in from a hair turned (intro), a 1° drift at rest */
    const c0 = rm ? 1 : outExpo((ti + 0.05) / 1.6);
    const drift = Lp * (1 - smooth(0, 0.2, P));
    const az = Math.PI / 4 + 0.05 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.02 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.005 * drift;
    setCam(az, el);
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    GU.uView.value.set(0, 0, -1).applyQuaternion(camera.quaternion);

    /* the loop's beats */
    const wordCharge = rm ? 0 : gauss(t, wordAt, 0.5);
    const charge = Math.max(bump(phi, 4.6, 5.1, 5.4, 6.1) * Lp, wordCharge) * (1 - smooth(0, 0.3, P));
    const release = bump(phi, 5.6, 5.8, 7.4, 7.95) * Lp * ex;
    const settle = rm ? 0 : gauss(ti, 1.9, 0.25);

    /* the intro: built in by parts (k: a part's progress, 0 → 1) */
    const I = (a: number, d = 0.6) => (rm ? 1 : outExpo((ti - a) / d));
    const d1 = (T1.y0 - T0.y1 - 0.02) * coll, d2 = d1 + (T2.y0 - T1.y1 - 0.02) * coll;
    const sink = 1 - lock * 0.97;
    setPart(R.base, -0.5 * (1 - I(0.0, 0.7)));
    setPart(R.t0, -0.5 * (1 - I(0.05, 0.7)));
    R.desks.forEach((p, i) => setPart(p, 0.5 * (1 - I(0.35 + i * 0.07)), sink));
    setPart(R.stair, 0, 1, 1 - lock); R.stair.g.position.z += 0.5 * (1 - I(0.4));
    setPart(R.dock, 0.4 * (1 - I(0.45)), sink);
    R.cols01.forEach((p, i) => setPart(p, 0, I(0.4 + i * 0.05, 0.6) * (1 - coll)));
    setPart(R.t1, d1 * -1 + 1.0 * (1 - I(0.7, 0.6)));
    R.rooms.forEach((p, i) => setPart(p, -d1 + 0.6 * (1 - I(0.92 + i * 0.07)), sink));
    setPart(R.trays, -d1 + 0.6 * (1 - I(1.0)), sink);
    R.cols12.forEach((p, i) => { setPart(p, -d1, I(1.0 + i * 0.05, 0.55) * (1 - coll)); });
    setPart(R.t2, -d2 + 1.0 * (1 - I(1.15, 0.6)));
    setPart(R.vault, -d2 + 0.9 * (1 - I(1.3, 0.6)));
    R.keys.forEach((p, i) => setPart(p, -d2 + 0.6 * (1 - I(1.45 + i * 0.08)), sink));
    setPart(R.duct, -d2 + 0.6 * (1 - I(1.4)), sink);
    setPart(R.beacon, -d2, I(1.6, 0.55) * (1 - lock));
    // the shaft: grows up from tier 0 as the floors come; collapses with them
    const spH = T2.y1 + 0.24 - (T0.y1 + 0.12);
    setPart(R.spine, 0, I(0.6, 1.0) * (spH - d2) / spH);
    R.spineFr.forEach((p, i) => setPart(p, [-d1, -d1 * 0.5, -(d1 + d2) * 0.5][i] + 0.6 * (1 - I(0.8 + i * 0.12)), 1));
    R.sats.forEach((p, i) => {
      const k = rm ? 1 : outBack((ti - 1.35 - i * 0.06) / 0.5);
      const bob = Math.sin(loopT * 0.7 + i * 1.7) * 0.04 * Lp;
      const fly = cipherExit ? 0 : smooth(0.02 + i * 0.01, 0.22 + i * 0.01, P);
      p.g.position.copy(p.pivot).lerp(CEN, fly); p.g.position.y += bob;
      p.g.rotation.y = loopT * 0.1 * (i % 2 ? 1 : -1) * Lp;
      const s = Math.max(0, k) * (1 - fly);
      p.g.scale.setScalar(Math.max(1e-3, s)); p.g.visible = s > 0.003;
    });

    /* the seal: the stack compresses round its middle into a cube, tinted green */
    const top = LID_H(d2);
    const hy = top / 2;
    const sx = lerp(1, 1.4 / (T0.half * 2), s1), sy = lerp(1, 1.4 / top, s1);
    relay.scale.set(sx, sy, sx);
    relay.position.set(0, (CEN.y - hy * sy) * s1, 0);
    relay.updateMatrixWorld(true);
    L.tint(smooth(0.3, 0.56, P) * (cipherExit ? 0 : 1) + (cipherExit ? smooth(0.1, 0.6, P) * 0.18 : 0));
    GU.uShut.value = shut; GU.uT.value = loopT;

    /* the green: LEDs, slits, the beacon; the core's light */
    const gl = 0.45 + charge * 1.1 + settle * 0.6 + release * 0.25;
    const gm = mats.green as THREE.MeshStandardMaterial;
    if (P < 0.3) gm.emissiveIntensity = (metal ? 0.8 : 0.5) * gl;
    core.position.copy(CORE).setY(CORE.y - d2).applyMatrix4(relay.matrixWorld);
    core.position.y += Math.sin((phi / CYCLE) * Math.PI * 2) * 0.03 * Lp + charge * 0.04;
    core.rotation.y = loopT * 0.25;
    core.scale.set(relay.scale.x, relay.scale.y, relay.scale.x).multiplyScalar((1 + charge * 0.15) * I(1.3, 0.6));
    core.visible = s1 < 0.95 && I(1.3, 0.6) > 0.01;
    coreMat.emissiveIntensity = 0.45 + charge * 1.2 + settle * 0.5;
    GU.uGlow.value = 0.35 + charge * 1.2 + settle * 0.6; GU.uCore.value.copy(core.position);
    coreGlow.position.copy(core.position); coreGlow.visible = core.visible;
    (coreGlow.material as THREE.SpriteMaterial).opacity = (0.18 + charge * 0.45 + settle * 0.3) * I(1.3, 0.6) * (1 - s1);
    coreGlow.scale.setScalar(1.5 * (1 + charge * 0.3) * relay.scale.x);

    /* the floor's characters, the orbits (drawn round in the intro), the routes' flow */
    const fu = fld.mat.uniforms;
    fu.uT.value = loopT + Math.max(0, ti) * 0.4; fu.uIntro.value = rm ? 1 : outQuart(ti / 1.8);
    fu.uIn.value = cipherExit ? 0 : sineIO(P / 0.4);
    const ru = clamp((phi - 5.7) / 2.2);
    fu.uRip.value.set(lerp(2.2, 9, outQuart(ru)), release * Math.sin(Math.PI * ru) * 0.9);
    const og = orbits.geometry as LineSegmentsGeometry;
    og.instanceCount = Math.round((orbitPts.length / 6) * (rm ? 1 : outQuart((ti - 0.2) / 1.6)));
    (guides.geometry as LineSegmentsGeometry).instanceCount = Math.round((guidePts.length / 6) * (rm ? 1 : smooth(1.2, 2.0, ti)));
    guideMat.opacity = (metal ? 0.3 : 0.32) * (1 - smooth(0.05, 0.25, P));
    (guides.material as LineMaterial).opacity = (metal ? 0.22 : 0.26) * (1 - smooth(0.02, 0.2, P));
    routeMat.dashOffset = -loopT * 0.35;
    routeMat.opacity = 0.95 * I(1.1, 0.8) * (1 - lock) * (0.7 + 0.3 * (crossingOf(phi) * Lp));
    rails.visible = R.t0.g.visible; railMat.opacity = (metal ? 0.35 : 0.3) * I(0.6, 0.8);
    routes.position.y = -d1; routes.visible = lock < 0.99;

    /* the glyphs */
    GB.begin(); GA.begin();
    const inkA = I(0.9, 0.8);
    // tier 0's fascia: one band of plain text round the front corner (left face along +x, then the right face along -z)
    {
      const y = T0.y0 + 0.11, s = 0.13, adv = 0.1, edge = T0.half - 0.2, off = loopT * 0.18;
      const n = Math.floor((edge * 2) / adv);
      for (let side2 = 0; side2 < 2; side2++) for (let j = 0; j < n; j++) {
        const u = -edge + (j + 0.5) * adv;
        const idx = j + side2 * n;
        const k = Math.floor(idx + off);
        let ch = ci(FASCIA0[((k % FASCIA0.length) + FASCIA0.length) % FASCIA0.length]);
        const sc = clamp(scr * 1.4 - hash(idx, 3) * 0.4);
        if (sc > 0 && hash(Math.floor(t * 12) + idx, idx) < sc) ch = cipherCh(Math.floor(t * 9), idx);
        if (ch < 0) continue;
        col.copy(INK).lerp(GREEN, metal ? 0.85 : sc * 0.8);
        const a = (metal ? 0.95 : 0.72) * inkA;
        if (side2 === 0) onFace(GB, "z", u, y + R.t0.g.position.y - T0.y1, T0.half + 0.004, ch, col, a, s);
        else onFace(GB, "x", T0.half + 0.004, y + R.t0.g.position.y - T0.y1, -u, ch, col, a, s);
      }
    }
    // tier 1's fascia: SHIELDED, then ciphered characters re-rolling
    {
      const y = T1.y0 + 0.09 - d1, s = 0.1, adv = 0.085, edge = T1.half - 0.2, n = Math.floor((edge * 2) / adv);
      const lbl = "SHIELDED ";
      for (let side2 = 0; side2 < 2; side2++) for (let j = 0; j < n; j++) {
        if (j > 8 && j < 24 && side2 === 0) continue;     // (the vents)
        const u = -edge + (j + 0.5) * adv, idx = j + side2 * 97;
        const ch = j < lbl.length ? ci(lbl[j]) : cipherCh(Math.floor(loopT * (2 + hash(idx) * 4)), idx);
        if (ch < 0) continue;
        col.copy(INK).lerp(GREEN, j < lbl.length ? (metal ? 0.6 : 0) : (metal ? 1 : 0.55));
        const a = (j < lbl.length ? 0.7 : 0.5) * inkA * (metal ? 1.3 : 1);
        if (side2 === 0) onFace(GB, "z", u, y, T1.half + 0.004, ch, col, a, s);
        else if (j < 9 || j > 24) onFace(GB, "x", T1.half + 0.004, y, -u, ch, col, a, s);
      }
    }
    // tier 2's fascia: SEALED and squares
    {
      const y = T2.y0 + 0.13 - d2, s = 0.075, adv = 0.07, edge = T2.half - 0.25, n = Math.floor((edge * 2) / adv);
      const lbl = "SEALED ";
      for (let side2 = 0; side2 < 2; side2++) for (let j = 0; j < n; j++) {
        const u = -edge + (j + 0.5) * adv;
        const ch = j < lbl.length ? ci(lbl[j]) : (j % 3 === 2 ? -1 : SQUARE);
        if (ch < 0) continue;
        col.copy(j < lbl.length ? INK : GREEN).lerp(GREEN, metal ? 1 : 0);
        const a = (j < lbl.length ? 0.75 : 0.65 + charge * 0.35) * inkA;
        if (side2 === 0) onFace(GB, "z", u, y, T2.half + 0.004, ch, col, a, s);
        else onFace(GB, "x", T2.half + 0.004, y, -u, ch, col, a, s);
      }
    }
    // the terminals' screens: their text, the line being sent scrambling as its packet leaves
    R.screens.forEach((sc0, i) => {
      const dg = R.desks[i].g; if (!dg.visible || dg.scale.y < 0.5) return;
      const lines2 = SCREENS[i], s = 0.062, adv = 0.05;
      const sending = bump(phi, 0.0 + i * 0.3, 0.2 + i * 0.3, 0.7 + i * 0.3, 1.2 + i * 0.3) * Lp;
      const typed = clamp((phi - 6.2) / 1.6) * Lp + (1 - Lp) * 1;
      for (let r = 0; r < lines2.length; r++) for (let j = 0; j < lines2[r].length; j++) {
        let ch = ci(lines2[r][j]);
        if (ch < 0) continue;
        if ((sending > 0.05 && r < 2 && hash(Math.floor(t * 14) + j, r + i) < sending) || hash(j, r + i * 3) < scr) ch = cipherCh(Math.floor(t * 10), j + r * 13);
        const vis2 = phi > 1.2 + i * 0.3 && phi < 6.2 && Lp > 0.5 ? (r < 2 ? 0.25 : 1) : (j + r * 13 < typed * 40 ? 1 : 0.0);
        if (vis2 <= 0) continue;
        col.copy(metal ? GREEN : INK);
        const u = -0.3 + j * adv, v = 0.12 - r * 0.085 + dg.position.y - R.desks[i].pivot.y;
        if (sc0.f === "x") onFace(GB, "x", sc0.c.x + 0.006, sc0.c.y + v, sc0.c.z - u, ch, col, 0.85 * vis2 * I(0.6), s);
        else onFace(GB, "z", sc0.c.x + u, sc0.c.y + v, sc0.c.z + 0.006, ch, col, 0.85 * vis2 * I(0.6), s);
      }
    });

    /* the packets: each cycle two come in from the street (up the stair) and one leaves each terminal, its phrase trailing it; plus the words' */
    let np = 0;
    const showPacket = (pos: THREE.Vector3, green: number, s: number) => {
      if (np >= NP || s < 0.01) return;
      const pk = packets[np++];
      pk.g.visible = true; pk.g.position.copy(pos); pk.g.scale.setScalar(s);
      pk.m.color.set("#ffffff").lerp(GREEN, green); pk.m.emissiveIntensity = green * 0.45;
    };
    const dy0 = R.t0.g.position.y - T0.y1;
    const ribbon = (Pp: Path, head: number, text: string, seed: number, a0: number) => {
      // the text trails its packet along the rail; within half a unit of the dock it scrambles; past the dock it has gone in
      for (let j = 0; j < text.length; j++) {
        const s = head - 0.2 - (text.length - 1 - j) * ADV;
        if (s < 0 || s > Pp.L - 0.05) continue;
        let ch = ci(text[j]); if (ch < 0) continue;
        const near = clamp(1 - (Pp.L - s) / 0.7);
        const sc = Math.max(near, scr);
        if (sc > 0 && hash(Math.floor(t * 16) + j * 3, seed) < sc * 1.2) ch = cipherCh(Math.floor(t * 13) + seed, j);
        at(Pp, s, tmp, tan); tmp.y += 0.004 + dy0 + (Math.abs(tan.y) > 0.01 ? 0.13 : 0);
        col.copy(INK).lerp(GREEN, smooth(0.2, 0.8, sc));
        flat(GB, tmp, tan, ch, col, a0 * (1 - near * 0.25), GS);
      }
    };
    const shaftY = (u: number) => lerp(T0.y1 + 0.1, T1.y1 + 0.075 - d1, u);
    const trail = (pos: THREE.Vector3, n: number, seed: number, a: number) => {
      for (let j = 0; j < n; j++) {
        tmp2.copy(pos); tmp2.y -= 0.13 + j * 0.1;
        col.copy(DEEP).lerp(MINT, hash(seed, j));
        bill(GA, tmp2, cipherCh(Math.floor(t * 9) + seed, j), col, a * (1 - j / n), 0.09);
      }
    };
    /** one packet's journey at its time lt: along its rail to the dock (tDep → tDock), up the shaft, then (mix ≥ 0) the mix-net, up again and into
     *  the vault; (mix < 0) it fades into tier 1's hub */
    const journey = (Pp: Path, text: string, seed: number, lt: number, tDep: number, tDock: number, mix: number, a0: number, off: number) => {
      const tUp = tDock + 0.6, tMix = tUp + 1.5, tTop = tMix + 0.45, tIn = tTop + 0.35;
      if (lt < tDep || lt > (mix >= 0 ? tIn + 0.05 : tUp + 0.3)) return;
      if (lt < tDock) {
        const head = sineIO((lt - tDep) / (tDock - tDep)) * (Pp.L + 0.05);
        at(Pp, Math.min(head, Pp.L), tmp); tmp.y += 0.085 + dy0;
        showPacket(tmp, 0, a0);
        ribbon(Pp, head, text, seed, a0);
        return;
      }
      if (lt < tUp + (mix >= 0 ? 0 : 0.3)) {
        ribbon(Pp, Pp.L + 0.05 + (lt - tDock) * 1.3, text, seed, a0);
        const u = sineIO((lt - tDock) / (tUp - tDock));
        tmp.set(SP.x + off, shaftY(u), SP.z - off);
        showPacket(tmp, smooth(0.5, 0.9, u), a0 * (mix >= 0 ? 1 : 1 - smooth(tUp, tUp + 0.3, lt)));
        trail(tmp, 4, seed, a0 * smooth(0.3, 0.7, u));
        return;
      }
      if (mix < 0) return;
      if (lt < tMix) {
        const Mp = MIX[mix];
        at(Mp, Mp.L * sineIO((lt - tUp) / (tMix - tUp)), tmp); tmp.y -= d1;
        showPacket(tmp, 1, a0);
        for (let j = 0; j < 3; j++) { tmp2.copy(tmp); tmp2.y += 0.15 + j * 0.095; bill(GA, tmp2, cipherCh(Math.floor(t * 8) + seed, j), DEEP, a0 * 0.85, 0.085); }
      } else if (lt < tTop) {
        const u = sineIO((lt - tMix) / (tTop - tMix));
        tmp.set(SP.x, lerp(T1.y1 + 0.075 - d1, T2.y1 + 0.1 - d2, u), SP.z);
        showPacket(tmp, 1, a0); trail(tmp, 3, seed + 50, a0);
      } else {
        const u = sineIO((lt - tTop) / (tIn - tTop));
        tmp.set(lerp(SP.x, 0.3, u), T2.y1 + 0.1 - d2, SP.z);
        showPacket(tmp, 1, a0 * (1 - smooth(0.6, 1, u)));
      }
    };
    if (Lp > 0 && ex > 0.01) for (let kk = kc - 1; kk <= kc + 1; kk++) {
      const lt = loopT - kk * CYCLE;                              // this cycle's time (cycles overlap: one's tail runs on into the next)
      const a0 = ex * Lp;
      for (let i = 0; i < 4; i++) {
        const text = PHRASES[(((kk * 6 + i) % PHRASES.length) + PHRASES.length) % PHRASES.length];
        journey(P0[i], text, kk * 6 + i, lt, 0.15 + i * 0.3, 2.0 + i * 0.12, (((i + kk) % 4) + 4) % 4, a0, (i % 2 ? 0.07 : -0.07));
      }
      // the street: two long phrases walk in from the paper (the copy's side), up the stair, along tier 0
      for (let j = 0; j < 2; j++) {
        const text = STREET[(((kk * 2 + j) % STREET.length) + STREET.length) % STREET.length];
        journey(STREET_P[j], text, kk * 6 + 4 + j, lt, -3.4 + j * 1.3, 1.5 + j * 0.9, -1, a0, 0);
      }
    }
    // the words' packets: out of a terminal at once, to the dock, up the shaft, gone into tier 1 (the word itself in its text)
    for (const b of bursts) {
      const lt = t - b.t0, i = b.k % 4;
      journey(P0[i], b.text.length < 4 ? ` ${b.text} ` : b.text, 90 + b.k, lt, 0, P0[i].L / 1.3, -1, ex, 0.05);
    }
    for (let k = np; k < NP; k++) packets[k].g.visible = false;

    // inside the front rooms (seen through the frost): rows of ciphered characters on their back walls, re-rolling
    for (let r = 0; r < 2; r++) {
      const rr = ROOMS[r], rg = R.rooms[r].g; if (!rg.visible || rg.scale.y < 0.3) continue;
      const lit = 0.45 + crossingOf(phi) * 0.4 * Lp + charge * 0.2;
      for (let row = 0; row < 6; row++) for (let j = 0; j < 7; j++) {
        const ch = cipherCh(Math.floor(loopT * (1.5 + hash(row, j + r) * 3)) + row, j + r * 31);
        const y = T1.y1 + 0.16 + row * 0.1 - d1;
        col.copy(DEEP).lerp(MINT, hash(row * 7 + j, r));
        const a = lit * (0.5 + 0.5 * hash(row, j * 3 + r)) * inkA * rg.scale.y;
        if (r === 0) onFace(GA, "z", rr.x - rr.hx + 0.12 + j * 0.095, y, rr.z - rr.hz + 0.075, ch, col, a, 0.08);
        else onFace(GA, "x", rr.x - rr.hx + 0.075, y, rr.z + rr.hz - 0.12 - j * 0.095, ch, col, a, 0.08);
      }
    }
    // inside the vault: ciphered light round the core
    if (s1 < 0.9) for (let j = 0; j < 30; j++) {
      const a0 = hash(j, 1) * Math.PI * 2 + loopT * (0.15 + hash(j, 2) * 0.2), r0 = 0.28 + hash(j, 3) * 0.22;
      tmp.set(Math.cos(a0) * r0, VAULT.y0 - d2 + 0.15 + ((hash(j, 4) + loopT * 0.05 * (1 + hash(j, 5))) % 1) * (VAULT.h - 0.25), Math.sin(a0) * r0).applyMatrix4(relay.matrixWorld);
      col.copy(DEEP).lerp(MINT, clamp(charge + hash(j, 6) * 0.5));
      bill(GA, tmp, cipherCh(Math.floor(loopT * 3) + j, j), col, (0.45 + charge * 0.5) * I(1.4, 0.6) * (1 - s1), 0.085);
    }
    GB.end(); GA.end();

    /* the proof: off the beacon, up, gone; the beam's glow */
    const pu = clamp((phi - 5.7) / 2.0);
    const pa = release * smooth(0, 0.08, pu) * (1 - smooth(0.75, 1, pu));
    const bTop = BEACON_TOP - d2;
    proof.visible = pa > 0.01 && R.beacon.g.visible;
    proof.position.set(0.3, bTop + 0.15 + outQuart(pu / 0.5) * 0.35 + pu * 0.5, 0.3);
    proof.rotation.y = pu * 0.8;
    proofMat.opacity = pa;
    proofGlow.position.copy(proof.position); proofGlow.visible = proof.visible;
    (proofGlow.material as THREE.SpriteMaterial).opacity = pa * 0.45;
    beamGlow.position.set(0.3, bTop + 0.02, 0.3); beamGlow.visible = R.beacon.g.visible && I(1.6) > 0.5;
    (beamGlow.material as THREE.SpriteMaterial).opacity = (0.22 + charge * 0.5 + release * 0.4 + settle * 0.3) * (1 - lock);

    /* the seal's cube: the compressed stack becomes one green cube that flies to the h1's square */
    relay.visible = s1 < 0.999;
    for (const o of [fld.mesh, orbits, guides]) o.visible = s1 < 0.6 && (!cipherExit || P < 1.6);
    seal.visible = !cipherExit && s1 > 0.98 && P < 0.9;
    if (seal.visible || land > 0.01) {
      readSq();
      const c0 = toScreen(CEN);
      const vis = sqPx.vis;
      const tx = lerp(c0.x, sqPx.x, vis), ty = lerp(c0.y, sqPx.y, vis);
      const px = lerp(c0.x, tx, s2), py = lerp(c0.y, ty, s2) - Math.sin(Math.PI * s2) * H * 0.06 * vis;
      // keep the path on screen (phones: never above the top)
      const hr = hp.getBoundingClientRect();
      const pyC = Math.max(py, -hr.top + 24);
      seal.position.set((px / W) * 2 - 1, 1 - (pyC / H) * 2, c0.z).unproject(camera);
      const side0 = 1.4 * ppu, end = vis > 0.5 ? sqPx.s : 2;
      const sz = Math.exp(lerp(Math.log(side0), Math.log(end), s2));
      seal.scale.setScalar(sz / ppu);
      seal.quaternion.identity().slerp(camera.quaternion, s2);
      sealMat.opacity = 1 - smooth(0.84, 0.9, P);
      sealLineMat.opacity = 0.6 * (1 - smooth(0.5, 0.9, s2));
      flash.visible = land > 0.01;
      flash.position.copy(seal.position);
      flash.scale.setScalar((Math.max(sqPx.s, 10) * 5.5) / ppu * (0.7 + land * 0.5));
      (flash.material as THREE.SpriteMaterial).opacity = land * 0.55;
    } else flash.visible = false;

    /* the cipher wave: as the hero leaves (P 0.86 → 1.86), from the relay's middle out past the viewport's far corner */
    if (cipherExit && !rm) {
      const hr = hp.getBoundingClientRect();
      const wc = toScreen(CEN);
      const ox = hr.left + wc.x, oy = hr.top + wc.y;
      const vw = innerWidth, vh = innerHeight;
      const rMax = Math.hypot(Math.max(ox, vw - ox), Math.max(oy, vh - oy)) + 120;
      // paced with the hero leaving: the copy is taken last, as the next section is already half way up
      const wv = sineIO((P - 0.86) / 1.0);
      const front = P > 0.86 ? wv * rMax : -1;
      outMat.uniforms.uWave.value.set(wc.x * pr, (H - wc.y) * pr, front > 0 ? front * pr : -1, 14 * pr);
      setWaveCss(front > 0 ? front : -1, ox, oy);
      if (front > 0 && front < rMax - 10) {
        const copyR = els.copy?.getBoundingClientRect() ?? null;
        W8.draw(front, ox, oy, 230, copyR, (x, y) => Math.hypot(x - ox, y - oy) < 3.6 * ppu, hr.bottom);
      } else W8.hide();
    } else outMat.uniforms.uWave.value.z = -1;

    /* reduced motion: the canvas just fades as the page scrolls */
    const op = (rm ? 1 - smooth(0, 0.6, prog) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };
  /** the crossing beat's strength at a phase */
  function crossingOf(ph: number) { return bump(ph, 2.0, 2.4, 4.3, 4.8); }
  /** the stack's height (to the lid's top) as the floors collapse by d2 */
  function LID_H(dd: number) { return VAULT.y0 + VAULT.h + 0.16 - dd; }

  function draw() {
    place();
    renderer.setRenderTarget(rtA); renderer.clear(true, true, false);
    renderer.shadowMap.needsUpdate = true;
    camera.layers.set(OPAQ); renderer.render(scene, camera);
    renderer.setRenderTarget(rtB);
    copyMat.uniforms.t.value = rtA.texture; fsq.material = copyMat; fsq.render(renderer);
    renderer.setRenderTarget(rtA);
    camera.layers.set(GLASS); renderer.render(scene, camera);
    camera.layers.set(FRONT); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.clear(true, true, false);
    outMat.uniforms.t.value = rtA.texture; outMat.uniforms.uSeed.value = (outMat.uniforms.uSeed.value + 0.618) % 7;
    fsq.material = outMat; fsq.render(renderer);
  }

  /* the loop: only while on screen and the tab is visible */
  let last = 0, seen = true, dead = false;
  const tick = (now: number) => {
    raf = 0; if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t += dt; if (t - T0s > LOOP_AT) loopT += dt;
    shown += (prog - shown) * (1 - Math.exp(-12 * dt)); if (Math.abs(shown - prog) < 1e-4) shown = prog;
    draw();
    if ((seen || W8.live()) && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!rm && !raf && (seen || W8.live()) && !document.hidden && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }, { threshold: 0 });
  const ro = new ResizeObserver(() => fit());
  const vis = () => go();
  ro.observe(hp); ro.observe(art); io.observe(wrap);
  document.addEventListener("visibilitychange", vis);

  fit();
  renderer.compile(scene, camera);
  draw();
  canvas.style.opacity = "1"; lastOpacity = "1";
  readWord();
  go();

  return {
    setProgress(p: number) {
      prog = Math.max(0, p);
      if (rm || !raf) { shown = prog; draw(); }
      go();
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); mo?.disconnect(); document.removeEventListener("visibilitychange", vis);
      W8.dispose(); setWaveCss(-1, 0, 0);
      const mts = new Set<THREE.Material>();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const m = mesh.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => mts.add(x));
      });
      mts.forEach((m) => m.dispose());
      L.dispose(); copyMat.dispose(); outMat.dispose(); fsq.dispose(); GA.dispose(); GB.dispose(); fld.dispose();
      glowTex.dispose(); tex.dispose(); env.dispose(); rtA.dispose(); rtB.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
