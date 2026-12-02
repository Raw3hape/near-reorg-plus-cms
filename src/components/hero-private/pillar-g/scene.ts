// Hero study "Pillar G", "into the core": Pillar D (../pillar-d: privacy through glass, the same drawing, glass, data and palette) made deep and
// cinematic. The pillar (Figma node 1120:6520) in three.js: below the frame the column is the public chain (legible data rising), inside the frame
// three panes stack up round the core (clear, frosted, deep frosted), above it the column is frosted glass carrying only green light.
// What G adds:
//   · depth at rest: the camera tilts a few degrees after the cursor (damped; not on touch screens or with reduced motion); a large, out-of-focus
//     shard of glass drifts in the foreground in the bottom-right corner (drawn in the composite, ./fx.ts: what lies behind it softened and bent);
//     a soft key light lies on the paper and the core's green light breathes on it round the drawing;
//   · layout: the pillar a little larger than D's and set lower, so there is more column, more air, above the frame;
//   · the headline's words (v7's Cycle, watched in the DOM): each word lights one pane in turn (clear, frosted, deep frosted, again…); "by design"
//     lights the core (a charge: the deep pane, the collar, the core's halo and its light on the paper swell);
//   · the exit, over a longer hold (150svh, ./pillar-g.css): the camera dollies INTO the core. The isometric opens into perspective (a dolly zoom: the
//     drawing keeps its size while depth appears), the three panes lift off the core, close their holes like irises and turn to face the camera,
//     stacked on its path (clear, frosted, deep frosted); the camera pushes through them one after another and each leaves the world more blurred
//     behind it (sharp → soft → a glow, the composite's pyramid), the copy blurs away behind the first; the core's white and green fill the screen and
//     open from the middle, a square, onto clean paper: the paper of the next section (the rail). Only the h1's green square (.ph__sq) stays.
//     Reversible. Phones: no fly-through, the drawing eases up and fades as the hero scrolls away.
// The intro and the 8 s loop are D's. Runs only on screen with the tab visible; DPR ≤ 2; small screens drop shadows; reduced motion: a still frame
// (no intro, loop or parallax) that fades as the page scrolls.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { A, COLLAR, DOTS, GUIDES, PANES, SAT_Y, SATS, TUBE, YC, buildCollar, buildColumn, buildCore, buildFrame, buildPane, buildSat, fromDrawing, plugGeo, type Piece } from "./pillar";
import { glowTexture, library, post, uniforms } from "./fx";
import { type Glyph, data } from "./glass";
import { HERO_FOLLOWS_POINTER } from "@/lib/motion/pointer";

export type PillarScene = { setProgress(p: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement };

const PX = 100 / Math.sqrt(2 / 3);              // drawing px per camera unit
const ISO_EL = Math.atan(1 / Math.SQRT2);       // true isometric: 35.26° down, 45° round
const REST_FOV = THREE.MathUtils.degToRad(0.35);
const FLY_FOV = THREE.MathUtils.degToRad(38);   // the dolly's lens
const FRAME_W = 1668, SPREAD_H = 1193;          // the frame's width and the satellites' spread, in drawing px
const CYCLE = 8;                                // the loop's master cycle, s
const LOOP_AT = 1.75;                           // the loop's clock starts (its first INFLOW rises from nothing)
const CORE = new THREE.Vector3(0, 0.75, 0);     // where the dolly ends: the core's top, under its green collar
const VEIL = [14, 7.5, 3.6];                    // the veils' distances from the core along the camera's path: clear, frosted, deep
const VEIL_S = [0.79, 1.19, 1.69];              // and their sizes as veils (from the dolly's start: a tunnel of squares, 38 / 30 / 22 % of the screen)
const D_END = 0.9;                              // the camera's last distance from the core (its skin is ≈ 1.05 away)
/** the dolly's path: the camera's distance from the core (log) through the hold's progress, keyed on the beats (the veils, the core's skin) */
const PATH: [number, number][] = [[0.1, 34.5], [0.28, 27], [0.4, 14.5], [0.5, 8], [0.6, 4], [0.72, 1.15], [0.82, D_END], [1, D_END]];
const PATH_L = PATH.map(([p, d]) => [p, Math.log(d)] as [number, number]);
/** a monotone cubic through PATH_L (no overshoot, a smooth speed through each beat) */
const PATH_M = (() => {
  const n = PATH_L.length, dl = PATH_L.slice(1).map(([p, l], i) => (l - PATH_L[i][1]) / (p - PATH_L[i][0])), m = [dl[0], ...dl.slice(1).map((d, i) => (d * dl[i] <= 0 ? 0 : (d + dl[i]) / 2)), dl[n - 2]];
  for (let i = 0; i < n - 1; i++) { if (dl[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / dl[i], b = m[i + 1] / dl[i], h = a * a + b * b; if (h > 9) { const k = 3 / Math.sqrt(h); m[i] = k * a * dl[i]; m[i + 1] = k * b * dl[i]; } }
  return m;
})();
function pathLog(p: number) {
  if (p <= PATH_L[0][0]) return PATH_L[0][1];
  for (let i = 0; i < PATH_L.length - 1; i++) {
    const [p0, l0] = PATH_L[i], [p1, l1] = PATH_L[i + 1];
    if (p > p1) continue;
    const h = p1 - p0, t = (p - p0) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * l0 + (t3 - 2 * t2 + t) * h * PATH_M[i] + (-2 * t3 + 3 * t2) * l1 + (t3 - t2) * h * PATH_M[i + 1];
  }
  return PATH_L[PATH_L.length - 1][1];
}
const TILT = { az: THREE.MathUtils.degToRad(2.6), el: THREE.MathUtils.degToRad(1.6) };   // the cursor's tilt

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
/** 0 → 1 → 0 across [a, d], flat between b and c */
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));
/** a light's envelope `dt` s after it was struck: a quick rise, a soft fall */
const env = (dt: number, rise = 0.14, fall = 0.6) => (dt < 0 ? 0 : smooth(0, rise, dt) * Math.exp(-Math.max(0, dt - rise) / fall));

export function mount(canvas: HTMLCanvasElement, els: Els, opts: { reduced: boolean; glyph: Glyph }): PillarScene {
  const rm = opts.reduced;
  const { hp, art, wrap } = els;
  const lite = Math.min(window.innerWidth, window.screen?.width || 9999) < 1000;
  const fly = !rm && !lite;                                   // the dolly (desktop); phones simply fade
  const touch = matchMedia("(hover: none), (pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance" });
  const pr = Math.min(devicePixelRatio || 1, lite ? 1.75 : 2);
  renderer.setPixelRatio(pr);
  renderer.setClearColor("#f5f5f5", 1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.localClippingEnabled = true;
  if (!lite) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; }

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture; scene.environmentIntensity = 0.3;
  pmrem.dispose();
  const world = new THREE.Group(); scene.add(world);
  const asm = new THREE.Group(); world.add(asm);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3();

  /* lights: ambient + key (shadows) + a fill from below and behind + a rim that circles; green point lights travel with the energy */
  const amb = new THREE.AmbientLight(0xffffff, 0.3 * Math.PI); scene.add(amb);
  const key = new THREE.DirectionalLight(0xffffff, 0.56 * Math.PI);
  const KEY = new THREE.Vector3(0.273, 0.834, 0.478).normalize();
  scene.add(key, key.target);
  if (!lite) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 4; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
    const sc = key.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
  }
  const fill = new THREE.DirectionalLight(0xffffff, 0.38 * Math.PI); fill.position.set(-0.55, -0.6, -0.58); scene.add(fill, fill.target);
  const rim = new THREE.DirectionalLight(0xeaf6ff, 0.2 * Math.PI); scene.add(rim, rim.target);
  const GREEN = new THREE.Color("#00dc8d");
  const pl = (n: number) => Array.from({ length: n }, () => { const l = new THREE.PointLight(GREEN, 0, 6, 2); world.add(l); return l; });
  const lights = pl(lite ? 2 : 3);
  const collarL = lights[0], coreL = lights[1], proofL = lights[2] ?? null;

  /* the data's pictures (sharp, soft, glow), the material library, the shared uniforms */
  const U = uniforms();
  const dat = data(renderer, opts.glyph, lite);
  U.tSharp.value = dat.sharp;
  const lib = library(U, dat);
  const pieces: Piece[] = [];
  const keep = <T extends Piece>(p: T, parent: THREE.Object3D = asm) => { pieces.push(p); parent.add(p.g); return p; };

  /* the column (clipped to the art box's top and bottom on phones, where the hero is taller than the drawing) */
  const clipTop = new THREE.Plane(), clipBot = new THREE.Plane();
  const segs = buildColumn(lib, lite ? 44 : 30);
  for (const s of segs) {
    keep(s.p);
    for (const m of s.p.mats.values()) m.clippingPlanes = [clipTop, clipBot];
    if (s.p.line) s.p.line.clippingPlanes = [clipTop, clipBot];
  }
  const collar = keep(buildCollar(lib));
  const collarMat = collar.mat<THREE.MeshPhysicalMaterial>("green")!;
  const core = keep(buildCore(lib));

  /* the panes: clear, frosted, deep frosted (bottom to top); each with its plug (the hole's glass, closed as it becomes a veil) */
  const panes = PANES.map((pd, i) => {
    const p = keep(buildPane(lib, i));
    const m = p.mat<THREE.ShaderMaterial>("pane")!;
    m.uniforms.uLevel.value = i; m.uniforms.uHalf.value = pd.half; m.uniforms.uHole.value = pd.hole;
    m.uniforms.uDrift.value = [0.06, -0.045, 0.03][i];
    const up = PANES[i + 1];
    const shadow = new THREE.Vector3();
    if (up) shadow.set(up.half, up.hole, up.y - pd.y);
    m.uniforms.uShadow.value.copy(shadow);
    m.uniforms.uKey.value.set(KEY.x / KEY.y, KEY.z / KEY.y);
    const plug = new THREE.Mesh(plugGeo(i), m); plug.userData.kind = "plug"; plug.renderOrder = 3 + i; plug.visible = false; p.g.add(plug);
    const mesh = p.g.children.find((o) => o.userData.kind === "pane") as THREE.Mesh;
    return { p, m, i, plug, mesh, shadow, ...pd };
  });

  /* the frame */
  const frame = buildFrame(lib);
  frame.forEach((f) => keep(f.p));
  const tubes = frame.filter((f) => f.kind === "glass").sort((a, b) => perim(a.along!) - perim(b.along!));
  function perim(ab: [THREE.Vector3, THREE.Vector3]) { const c = ab[0].clone().add(ab[1]).multiplyScalar(0.5); return (Math.atan2(c.x, -c.z) + Math.PI * 2 + 0.6) % (Math.PI * 2); }
  const corners = frame.filter((f) => f.kind === "corner");

  /* the satellites */
  const sats = SATS.map(([, x, y, w, h, kind], i) => {
    const pos = fromDrawing(x + w / 2, y + h / 2, SAT_Y);
    const ax = Math.abs(pos.x) > Math.abs(pos.z) ? new THREE.Vector3(Math.sign(pos.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(pos.z));
    const p = keep(buildSat(kind, w, ax, lib));
    return { p, base: pos, out: pos.clone().setY(0).normalize(), i, spin: (i % 2 ? 1 : -1) * (0.6 + (i % 3) * 0.3) };
  });

  /* the glows: the core's halo under the panes, the frame's packets, the proof */
  const glowTex = glowTexture();
  const sprite = (scale: number, order: number, depthTest = true) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: GREEN, transparent: true, opacity: 0, depthWrite: false, depthTest });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); s.renderOrder = order; s.userData.kind = "glow"; return s;
  };
  const halo = sprite(3.6, 2); asm.add(halo);
  const packets = [0, 1].map(() => { const s = sprite(1.1, 7); world.add(s); return s; });
  const proof = sprite(0.85, 8, false); asm.add(proof);

  /* the dotted rows and the grey guides: one point cloud */
  type Pt = { a: THREE.Vector3; b: THREE.Vector3; s: number; step: number; d: number; k: number; r: number };
  const pts: Pt[] = [];
  DOTS.forEach(([x1, y1, x2, y2, n], r) => {
    const a = fromDrawing(x1, y1, SAT_Y), b = fromDrawing(x2, y2, SAT_Y), step = 1 / (n - 1);
    for (let i = -1; i < n; i++) pts.push({ a, b, s: i * step, step, d: 0.75 + r * 0.035, k: 0, r: r / (DOTS.length - 1) });
  });
  GUIDES.forEach(([x1, y1, x2, y2, n], r) => {
    let a: THREE.Vector3, b: THREE.Vector3;
    if (Math.abs(x1 - x2) > 1) { a = fromDrawing(x1, y1, 0); b = fromDrawing(x2, y2, 0); }
    else { const lo = Math.max(y1, y2), hi = Math.min(y1, y2); a = fromDrawing(x1, lo, SAT_Y); b = a.clone().setY(SAT_Y + (lo - hi) / 100); }
    for (let i = 0; i < n; i++) pts.push({ a, b, s: i / (n - 1), step: 1 / (n - 1), d: 0.6 + r * 0.03, k: 1, r: r / (GUIDES.length - 1) });
  });
  const pg = new THREE.BufferGeometry();
  const f32 = (n: number, f: (p: Pt, o: Float32Array, i: number) => void) => { const o = new Float32Array(pts.length * n); pts.forEach((p, i) => f(p, o, i)); return new THREE.BufferAttribute(o, n); };
  pg.setAttribute("position", f32(3, (p, o, i) => o.set(p.a.toArray(), i * 3)));
  pg.setAttribute("aA", f32(3, (p, o, i) => o.set(p.a.toArray(), i * 3)));
  pg.setAttribute("aB", f32(3, (p, o, i) => o.set(p.b.toArray(), i * 3)));
  pg.setAttribute("aS", f32(1, (p, o, i) => { o[i] = p.s; }));
  pg.setAttribute("aStep", f32(1, (p, o, i) => { o[i] = p.step; }));
  pg.setAttribute("aD", f32(1, (p, o, i) => { o[i] = p.d; }));
  pg.setAttribute("aK", f32(1, (p, o, i) => { o[i] = p.k; }));
  pg.setAttribute("aR", f32(1, (p, o, i) => { o[i] = p.r; }));
  const dotMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uT: { value: 0 }, uIntro: { value: rm ? 99 : 0 }, uSize: { value: 0.3 }, uFlow: { value: 0 }, uPhi: { value: 0 }, uIn: { value: 0 }, uRel: { value: 0 },
      uP: { value: 0 }, uRing: { value: 1 }, uBloom: { value: 0 }, uArtL: { value: -2 },
    },
    vertexShader: /* glsl */ `uniform float uT, uIntro, uSize, uFlow, uPhi, uIn, uRel, uP, uRing, uArtL;
      attribute vec3 aA, aB; attribute float aS, aStep, aD, aK, aR;
      varying float vA, vG, vK;
      void main(){
        bool row = aK < 0.5;
        float s = aS + (row ? -fract(uT * 0.3) * aStep * uFlow + aStep * uFlow : 0.0);
        // exit: rows are swept up toward the frame by their satellites; guides draw back to their corners
        float ret = row ? smoothstep(0.03 + aR * 0.1, 0.33 + aR * 0.1, uP) : smoothstep(0.0 + aR * 0.06, 0.3 + aR * 0.06, uP);
        float sE = min(s, 1.0 - ret);
        vec3 A = vec3(aA.x * uRing, aA.y, aA.z * uRing);
        vec3 p = mix(A, aB, sE);
        float on = smoothstep(aD + max(s, 0.0) * 0.35, aD + max(s, 0.0) * 0.35 + 0.14, uIntro);
        float ends = row ? smoothstep(-0.001, aStep * 0.8, s) * (1.0 - smoothstep(1.0, 1.0 + aStep * 0.8, s)) : 1.0;
        // inflow: a packet runs in from the satellite (s = 1) to the frame (s = 0), its trail behind it
        float pk = 1.15 - clamp((uPhi - aR * 0.45) / 1.35, 0.0, 1.0) * 1.35;
        float dd = s - pk;
        float g = row ? (dd >= 0.0 ? exp(-dd * 3.2) : exp(-pow(dd * 12.0, 2.0))) * uIn : 0.0;
        // release: a pulse runs out (rows and guides)
        float po = (uPhi - 5.6 - aR * 0.25) / (row ? 0.9 : 1.3) * 1.25 - 0.1;
        g = max(g, exp(-pow((s - po) * (row ? 5.0 : 7.0), 2.0)) * uRel * (row ? 0.8 : 0.55));
        vA = on * ends * (1.0 - smoothstep(0.88, 1.0, ret)); vG = g; vK = aK;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        vA *= smoothstep(uArtL, uArtL + 0.08, gl_Position.x / gl_Position.w);   // the guides stop short of the copy
        gl_PointSize = uSize * (row ? 15.0 * (1.0 + g * 0.55) * (1.0 - ret * ret * 0.5) : 3.6 * (1.0 + g * 0.8));
      }`,
    fragmentShader: /* glsl */ `uniform float uBloom; varying float vA, vG, vK;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.7, d) * vA * (vK > 0.5 ? 0.6 : 0.9);
        float gg = clamp(vG * 1.4, 0.0, 1.0);
        if (uBloom > 0.5) { a *= gg; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.0, 0.86, 0.553) * 1.6, a); return; }
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.067), vec3(0.0, 0.86, 0.553), gg), a);
      }`,
  });
  const dots = new THREE.Points(pg, dotMat); dots.frustumCulled = false; dots.renderOrder = 4; dots.userData.kind = "dots"; world.add(dots);

  /* the release's ripples: square rings running out over the floor */
  const ripMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uR: { value: 1 }, uA: { value: 0 } },
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform float uR, uA; varying vec2 vP;
      void main(){ vec2 q = abs(vP) - vec2(uR - 0.5); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.5;
        float a = exp(-pow(d / 0.06, 2.0)) * uA; if (a < 0.005) discard; gl_FragColor = vec4(0.0, 0.86, 0.553, a); }`,
  });
  const ripples = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), ripMat()); m.rotation.x = -Math.PI / 2; m.position.y = YC - TUBE.h / 2 - 0.1; m.renderOrder = 1; m.userData.kind = "glow"; world.add(m); return m;
  });

  /* the contact shadow: a floor at the core's foot that only takes shadows (the frame's, the panes', the core's), fading out round its centre */
  const shadowMat = new THREE.ShadowMaterial({ color: 0x2a2620, opacity: 0.1, depthWrite: false });
  shadowMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl = position.xy;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFl;")
      .replace("gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );", "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) * (1.0 - smoothstep(3.0, 7.5, length(vFl))) );");
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), shadowMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.215; floor.receiveShadow = !lite; floor.userData.kind = "shadow"; floor.renderOrder = 0;
  asm.add(floor);
  // the column doesn't cast (its shadow would be an endless band); the glass casts (a pale shadow: the floor's is faint)
  for (const sg of segs) sg.p.g.traverse((o) => { o.castShadow = false; });
  for (const pn of panes) pn.p.g.traverse((o) => { o.castShadow = !lite; });

  /* the bloom's look: whites black (they hide what's behind them but never glow), lines / the floor hidden, green parts their bright twins, the
     glass its own green light only, added */
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const collarBloom = new THREE.MeshBasicMaterial({ color: GREEN });
  const occ: THREE.Mesh[] = [], hidden: THREE.Object3D[] = [], swap: [THREE.Mesh, THREE.Material][] = [], glassMats: THREE.ShaderMaterial[] = [];
  const glineBloom = new Map<THREE.Material, THREE.MeshBasicMaterial>();
  world.traverse((o) => {
    const k = o.userData.kind as string | undefined, mesh = o as THREE.Mesh;
    if (k === "white" || k === "chain" || k === "dim" || k === "screw" || k === "core") occ.push(mesh);
    else if (k === "line" || k === "shadow") hidden.push(o);
    else if (k === "green") swap.push([mesh, collarBloom]);
    else if (k === "gline") { const b = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, depthWrite: false }); glineBloom.set(mesh.material as THREE.Material, b); swap.push([mesh, b]); }
    else if (k === "pane" || k === "frost" || k === "glass") glassMats.push(mesh.material as THREE.ShaderMaterial);
  });
  const saved: THREE.Material[] = [], savedVis: boolean[] = [];
  const bloomScene = () => {
    let i = 0;
    for (const o of occ) { saved[i++] = o.material as THREE.Material; o.material = black; }
    for (const [o, b] of swap) { saved[i++] = o.material as THREE.Material; o.material = b; }
    hidden.forEach((o, j) => { savedVis[j] = o.visible; o.visible = false; });
    for (const m of glassMats) { m.uniforms.uBloom.value = 1; m.blending = THREE.AdditiveBlending; }
    dotMat.uniforms.uBloom.value = 1;
    const env = scene.environment; scene.environment = null;
    return () => {
      let j = 0;
      for (const o of occ) o.material = saved[j++];
      for (const [o] of swap) o.material = saved[j++];
      hidden.forEach((o, k) => { o.visible = savedVis[k]; });
      for (const m of glassMats) { m.uniforms.uBloom.value = 0; m.blending = THREE.NormalBlending; }
      dotMat.uniforms.uBloom.value = 0;
      scene.environment = env;
    };
  };
  const fx = post(renderer, scene, camera, { lite });
  const cu = fx.comp.mat.uniforms;

  /* the fit: the canvas covers the hero; at rest the drawing sits in .hp__art a little larger than D's (the frame ≈ 87 % of its width) and lower
     (its centre at 56.5 % of the box's height: more column, more air above the frame) */
  let W = 1, H = 1, restH = 20, cx = 0, cy = 0, artTop = 0, artBot = 1, topY = 12;
  let raf = 0;
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    fx.setSize(pr);
    camera.aspect = W / H;
    const s = lite ? Math.min((aw * 0.795) / FRAME_W, (ah * 0.72) / SPREAD_H) : Math.min((aw * 0.82) / FRAME_W, (ah * 0.78) / SPREAD_H);
    restH = H / s / PX;
    cx = ax + aw * (lite ? 0.5 : 0.535); cy = ay + ah * (lite ? 0.5 : 0.565); artTop = ay; artBot = ay + ah;
    dotMat.uniforms.uArtL.value = aw < W * 0.8 ? (ax / W) * 2 - 1 : -2;
    for (const l of lib.lines) l.resolution.set(W, H);
    dotMat.uniforms.uSize.value = s * pr;
    cu.uC.value.set(cx / W, 1 - cy / H);
    if (rm || !raf) draw();
  };

  /* the camera: round the target by az / el at distance `d`, seen with fov, offset so the target sits at (ox, oy) on the canvas */
  const setCam = (az: number, el: number, fov: number, d: number, ox: number, oy: number) => {
    camera.fov = THREE.MathUtils.radToDeg(fov);
    camera.near = Math.max(0.03, d - 70); camera.far = d + 90;
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.setViewOffset(W, H, W / 2 - ox, H / 2 - oy, W, H);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };
  /* the column's clip on phones: two planes square to the screen through the art box's top and bottom edges (on desktop the box is the hero: no
     clip, so the perspective of the dolly never cuts it); the column's height at the top edge (the proof runs up to it) */
  const up = new THREE.Vector3(), tv = new THREE.Vector3();
  const setClip = () => {
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (lite) {
      tv.set(0, 1 - (artTop / H) * 2 + 0.002, 0.5).unproject(camera); clipTop.set(up.clone().negate(), up.dot(tv));
      tv.set(0, 1 - (artBot / H) * 2 - 0.002, 0.5).unproject(camera); clipBot.set(up.clone(), -up.dot(tv));
    } else { clipTop.set(up.clone().negate(), 1e5); clipBot.set(up.clone(), 1e5); }
    const a = tv.set(0, 0, 0).project(camera).y, b = tv.set(0, 1, 0).project(camera).y;
    topY = ((1 - (artTop / H) * 2) - a) / (b - a);
  };

  /* the headline's words (v7's Cycle; read only): each word lights a pane in turn, "by design" (the last) lights the core */
  let t = 0, wordIdx = -1;
  const paneAt = [-99, -99, -99];
  let coreAt = -99, cycling = 0;
  const cy0 = hp.querySelector(".ph__cy");
  const readWord = () => {
    if (!cy0) return;
    const ws = cy0.querySelectorAll(".ph__w");
    let i = -1; ws.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    wordIdx = i;
    if (i < 0) return;
    if (i === ws.length - 1) coreAt = t + 0.5;          // the core peaks with the square's pop (it lands 0.77 s after the word)
    else paneAt[i % 3] = t + 0.08;
  };
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* the cursor's tilt (damped), off on touch screens and with reduced motion */
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    tilt.tx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1); tilt.ty = clamp((e.clientY / window.innerHeight) * 2 - 1, -1, 1);
  };
  const onLeave = () => { tilt.tx = 0; tilt.ty = 0; };
  const parallax = !rm && !touch;
  if (parallax && HERO_FOLLOWS_POINTER) { window.addEventListener("pointermove", onPointer, { passive: true }); document.documentElement.addEventListener("pointerleave", onLeave); }

  /* state */
  let prog = 0, shown = 0, loopT = 0, lastOpacity = "", lastOut = "";
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);   // the art starts ~0.2 s into the page
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), dir = new THREE.Vector3(), q0 = new THREE.Quaternion(), qv = new THREE.Quaternion(), qs = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const gl0 = new THREE.Color("#00dc8d"), glHot = new THREE.Color("#b6ffe3");
  const fcorner = [new THREE.Vector3(-A, YC + 0.05, -A), new THREE.Vector3(A, YC + 0.05, -A), new THREE.Vector3(A, YC + 0.05, A), new THREE.Vector3(-A, YC + 0.05, A)];
  const onFrame = (u: number, out: THREE.Vector3) => { u = ((u % 1) + 1) % 1; const i = Math.floor(u * 4), f = u * 4 - i; return out.lerpVectors(fcorner[i], fcorner[(i + 1) % 4], f); };

  const place = () => {
    const p = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 0 : smooth(1.6, 2.3, ti);                 // the loop's amplitude
    const phi = loopT % CYCLE;
    U.uT.value = loopT + Math.max(0, ti) * 0.5;
    dat.update(rm ? 3 : U.uT.value);

    /* the words: while they cycle the loop's own crossing steps back (the words light the panes); "by design" charges the core */
    cycling += ((wordIdx >= 0 && wordIdx < 8 ? 1 : 0) - cycling) * 0.04;
    const wordCore = rm ? 0 : env(t - coreAt, 0.3, 1.1);
    const wordPane = paneAt.map((a) => (rm ? 0 : env(t - a, 0.12, 0.55)));

    /* the loop's beats */
    const inflow = bump(phi, 0, 0.35, 1.7, 2.1) * L;
    const crossing = bump(phi, 1.85, 2.15, 4.1, 4.6) * L * (1 - 0.7 * cycling);
    const charge = Math.max(bump(phi, 4.25, 4.85, 5.25, 5.95) * L, wordCore);
    const release = bump(phi, 5.45, 5.75, 7.2, 7.9) * L;
    const ex = 1 - smooth(0, 0.1, p);                            // the loop's light fades as the exit starts

    /* the exit (desktop): the dolly's phases */
    const zoom = fly ? sineIO((p - 0.015) / 0.22) : 0;            // the isometric opens into perspective (the drawing keeps its size)
    const ctr = fly ? sineIO((p - 0.12) / 0.35) : 0;              // the core drifts to the middle of the screen
    const lift = PANES.map((_, i) => (fly ? sineIO((p - 0.03 - (2 - i) * 0.03) / 0.18) : 0));
    const iris = fly ? smooth(0.8, 0.95, p) : 0;                 // the opening onto paper
    const phone = !fly && !rm ? sineIO(p / 0.7) : 0;            // phones: the drawing eases up and fades as the hero leaves

    /* the camera: in from a short turned perspective (intro); a 1° drift and the cursor's tilt at rest; the dolly */
    const ci = rm ? 1 : outExpo((ti + 0.05) / 1.55);
    const still = L * ex * (1 - zoom);
    tilt.x += (tilt.tx - tilt.x) * 0.06; tilt.y += (tilt.ty - tilt.y) * 0.06;
    const tk = parallax ? (1 - smooth(0, 0.14, p)) * (rm ? 0 : smooth(0.4, 1.6, ti)) : 0;
    const pathW = fly ? smooth(0.1, 0.25, p) : 0;
    const swing = Math.sin(Math.PI * clamp((p - 0.02) / 0.5)) * 0.16;   // a slow quarter-turn as depth opens, settling back for the push
    const az = Math.PI / 4 + 0.2 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * still + tilt.x * TILT.az * tk + (fly ? swing : 0);
    const el = ISO_EL + 0.07 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.008 * still - tilt.y * TILT.el * tk + (fly ? 0.1 * sineIO((p - 0.2) / 0.5) - 0.04 * swing : 0);
    const lf = Math.log(REST_FOV), lw = Math.log(THREE.MathUtils.degToRad(11)), lfly = Math.log(FLY_FOV);
    const fovI = Math.exp(lerp(lf, lw, 1 - ci));
    const fov = Math.exp(lerp(Math.log(fovI), lfly, zoom));
    const vh = restH * (1 - 0.12 * (1 - ci)) * (1 + 0.06 * phone);
    const d0 = vh / 2 / Math.tan(fov / 2);                       // the dolly zoom: the target keeps its size while the lens widens
    // the push in: from the dolly zoom's distance onto the keyed path (its first key is where the zoom leaves the camera)
    const dist = fly ? Math.exp(lerp(Math.log(d0), pathLog(p) + Math.log(restH / 2 / Math.tan(FLY_FOV / 2) / 34.5) * (1 - smooth(0.1, 0.5, p)), pathW)) : d0;
    const dive = fly ? clamp(Math.log(Math.max(d0, 35) / dist) / Math.log(35 / D_END)) : 0;   // 0 → 1 as the camera nears the core
    target.copy(CORE).multiplyScalar(dive);
    const ox = lerp(cx, W / 2, ctr), oy = lerp(cy, H / 2, ctr);
    setCam(az, el, fov, dist, ox, oy);
    setClip();
    dir.copy(camera.position).sub(target).normalize();

    /* lights: the key fixed on the scene, the rim circling slowly */
    key.position.copy(KEY).multiplyScalar(15); key.target.position.set(0, 0, 0);
    const ra = loopT * 0.12 + 2.4;
    rim.position.set(Math.cos(ra) * -0.8, 0.45, Math.sin(ra) * -0.8);
    rim.intensity = 0.2 * Math.PI * (0.6 + 0.4 * Math.sin(loopT * 0.21)) * (1 - zoom * 0.7);   // (cool: it would turn the dolly's whites blue)

    /* the settle: one pulse of light up through the glass, as the intro ends (the three panes in turn, then the frost) */
    const settleAt = (k: number) => (rm ? 0 : gauss(ti, 1.3 + k * 0.16, 0.16));

    /* the core: first in; breathes on the cycle; lifts as it charges; at the dolly's end it shines (its light fills the screen) */
    const near = fly ? smooth(3.2, 1.1, dist) : 0;
    const coreIn = rm ? 1 : outExpo(ti / 0.9);
    core.fade(rm ? 1 : outQuart(ti / 0.45));
    core.g.position.y = (1 - coreIn) * -0.3 + Math.sin((phi / CYCLE) * Math.PI * 2) * 0.012 * L + charge * 0.06 * ex;
    core.g.scale.setScalar(lerp(0.92, 1, coreIn));
    U.uBubC.value.set(0, 0.1 + core.g.position.y, 0);
    U.uCaust.value = (0.25 + charge * 1.2 * ex + settleAt(1) * 0.5) * (rm ? 0.6 : coreIn) + near * 1.6 + dive * 0.6;
    coreL.position.set(0, 0.6 + core.g.position.y, 0);
    coreL.intensity = (charge * 3 + settleAt(2) * 1.5) * ex + dive * 0.8 + near * 1.2;

    /* the collar: in with the column; glows on the settle, the charge, the dive; a real green light */
    const colIn = rm ? 1 : outExpo((ti - 0.06) / 0.9);
    collar.fade(rm ? 1 : outQuart((ti - 0.06) / 0.45));
    collar.g.position.y = (1 - colIn) * 0.35 + charge * 0.03 * ex;
    const glowC = (settleAt(3) * 1.6 + charge * 2.4 + release * 0.8 * gauss(phi, 5.7, 0.35)) * ex + 0.15 + dive * 0.45;
    collarMat.emissiveIntensity = 0.25 + glowC * 0.55;
    collarBloom.color.copy(GREEN).multiplyScalar(0.2 + glowC * 0.45);
    collarL.position.set(0, (COLLAR.y0 + COLLAR.y1) / 2 + collar.g.position.y, 0);
    collarL.intensity = (0.05 + glowC * 0.45) * collar.opacity;
    collarL.distance = 4 + charge * 2;

    /* the column: segments slide in round the core (intro) */
    for (const sg of segs) {
      const kk = Math.min(sg.k, 9);
      const inn = rm ? 1 : outExpo((ti - 0.04 - kk * 0.045) / 0.95);
      sg.p.fade(rm ? 1 : outQuart((ti - 0.04 - kk * 0.045) / 0.5));
      sg.p.g.position.set(0, sg.dir * (1 - inn) * (0.55 + kk * 0.06), 0);
    }
    /* the chain's data: rows rise; the inflow's band runs up to the core */
    U.uBandY.value = lerp(-13, -0.9, sineIO(phi / 1.95));
    U.uBand.value = inflow * ex;
    U.uInk.value = rm ? 1 : outQuart((ti - 0.2) / 0.8);
    /* the frost's glow: up on the charge; the proof runs up it to the top edge on the release */
    U.uGlow.value = (0.35 + charge * 0.9 + settleAt(3) * 0.8 + crossing * 0.25) * (rm ? 1 : outQuart((ti - 0.3) / 0.8)) + dive * 0.15;
    const pu = clamp((phi - 5.55) / 1.6);
    const proofY = lerp(COLLAR.y1, topY + 0.8, Math.pow(pu, 1.35)), proofA = release * ex * (1 - smooth(0.85, 1, pu)) * smooth(0, 0.08, pu);
    const settleY = lerp(COLLAR.y1, topY + 0.8, Math.pow(clamp((ti - 1.66) / 1.1), 1.35)), settleA = rm ? 0 : bump(ti, 1.62, 1.7, 2.45, 2.75);
    U.uPulseY.value = settleA > proofA ? settleY : proofY; U.uPulse.value = Math.max(proofA, settleA * 0.6);
    proof.position.set(0, U.uPulseY.value, 0);
    (proof.material as THREE.SpriteMaterial).opacity = U.uPulse.value * 0.55;
    proof.visible = U.uPulse.value > 0.01;
    if (proofL) { proofL.position.set(0.7, U.uPulseY.value, 0.7); proofL.intensity = U.uPulse.value * 3; }

    /* the panes: settle down onto the core one after another (intro); the crossing's wave and each word's light spread over them; at the exit they
       lift off, close their holes and turn to face the camera, stacked on its path, and the camera passes through them one after another */
    let blur = 0, haze = 0, hazeG = 0;
    for (const pn of panes) {
      const dl = 0.22 + pn.i * 0.06;
      const a = rm ? 1 : outExpo((ti - dl) / 0.9);
      const e = lift[pn.i];
      // the veil: where it waits on the path; how near the camera is to it (it dissolves as the camera passes, and the world beyond blurs)
      const gap = dist - VEIL[pn.i];
      const hw = pn.half * VEIL_S[pn.i];
      const pass = fly ? smooth(hw * 2, hw * 0.2, gap) : 0;
      pn.p.fade((rm ? 1 : outQuart((ti - dl) / 0.5)) * (1 - pass) * (gap > 0.02 || !fly ? 1 : 0));
      const wl = wordPane[pn.i] * ex;
      const restY = pn.y + (1 - a) * (0.32 + pn.i * 0.08) + wl * 0.05;
      tmp.set(0, restY, 0);
      tmp2.copy(target).addScaledVector(dir, VEIL[pn.i]);
      tmp.lerp(tmp2, e); tmp.y += Math.sin(Math.PI * e) * (0.5 + pn.i * 0.25);
      pn.p.g.position.copy(tmp);
      qv.setFromUnitVectors(Y, dir).multiply(qs.setFromAxisAngle(Y, az));   // face the camera, square to the screen
      pn.p.g.quaternion.copy(q0.identity()).slerp(qv, e);
      pn.p.g.scale.setScalar(lerp(lerp(0.96, 1, a), VEIL_S[pn.i], e));
      pn.m.uniforms.uPlug.value = smooth(0.15, 0.75, e);
      pn.plug.visible = e > 0.15;
      pn.m.uniforms.uShadow.value.copy(pn.shadow).multiplyScalar(1 - smooth(0, 0.3, e));
      // back to front while they are veils (the clear one is nearest the camera)
      const order = e > 0.5 ? 5 - pn.i : 3 + pn.i;
      pn.mesh.renderOrder = order; pn.plug.renderOrder = order;
      // the light: the loop's crossing (pane i at 2.0 + 0.75 i s, a wave from the hole out to the rim), the settle, each word; as a veil the core's
      // light comes through it more the nearer it is
      const t0 = 2.0 + pn.i * 0.75, w = clamp((phi - t0) / 0.95);
      const sW = clamp((ti - (1.2 + pn.i * 0.16)) / 0.6);
      const loopLit = crossing * Math.sin(Math.PI * w) * ex;
      const wW = clamp((t - paneAt[pn.i]) / 0.9);
      const lits = [loopLit, settleAt(pn.i) * 0.9, wl * 1.1];
      const top = lits.indexOf(Math.max(...lits));
      const veilLit = e * (0.12 + 0.28 * smooth(hw * 6, hw * 1.5, gap)) * [0.35, 0.6, 0.8][pn.i];
      pn.m.uniforms.uBloomK.value = 1 - 0.85 * e;
      pn.m.uniforms.uLit.value = Math.max(lits[top], veilLit);
      pn.m.uniforms.uFlash.value = wl;
      pn.m.uniforms.uWave.value = veilLit > lits[top] ? lerp(pn.half * 0.2, pn.half * 0.6, smooth(hw * 6, 0, gap))
        : top === 0 ? lerp(pn.hole, pn.half + 0.3, w) : top === 2 ? lerp(pn.hole, pn.half + 0.3, outQuart(wW)) : lerp(pn.hole, pn.half + 0.3, sW);
      // past it: the world beyond seen through it (sharp → soft → a glow), with its milk
      blur += pass * [1.6, 1.6, 1.9][pn.i]; haze += pass * [0.05, 0.1, 0.12][pn.i]; hazeG += pass * [0, 0.2, 0.35][pn.i];
    }

    /* the halo: the core's glow under the panes */
    halo.position.y = core.g.position.y + 0.2;
    (halo.material as THREE.SpriteMaterial).opacity = (settleAt(2) * 0.3 + charge * 0.4) * ex;
    halo.scale.setScalar(3.6 * (1 + charge * 0.15));

    /* the frame: corners along the diagonals, arms along their normals, clamps press down last (intro). The dolly flies over it. */
    for (const f of frame) {
      let dl: number, far: number, lift2 = 0;
      if (f.kind === "corner") { dl = 0.24 + [1, 2, 3, 0].indexOf(f.i) * 0.05; far = 0.85; lift2 = 0.25; }
      else if (f.kind === "clamp") { dl = 0.6 + f.arm * 0.045; far = 0; lift2 = 0.5; }
      else { dl = 0.36 + f.arm * 0.045 + f.j * 0.05; far = 0.6; }
      const a = rm ? 1 : outExpo((ti - dl) / 0.9);
      f.p.fade(rm ? 1 : outQuart((ti - dl) / 0.45));
      f.p.g.position.set(f.out.x * far * (1 - a), lift2 * (1 - a), f.out.z * far * (1 - a));
    }

    /* the tubes: two packets run round them while the data crosses (each a green light in the glass); their lines flash on the settle */
    const pv = crossing * ex;
    for (let i = 0; i < packets.length; i++) {
      const u = 0.07 + i * 0.5 + sineIO((phi - 1.9) / 2.75) * 0.5;
      onFrame(u, packets[i].position);
      (packets[i].material as THREE.SpriteMaterial).opacity = pv * 0.45;
      packets[i].visible = pv > 0.01;
    }
    tubes.forEach((f, i) => {
      const hotS = rm ? 0 : gauss(ti, 1.42 + i * 0.045, 0.12);
      let k = 0;
      if (pv > 0.01) {
        const [p0, p1] = f.along!;
        for (const pk of packets) {
          tmp.copy(p1).sub(p0); const q = clamp(tmp2.copy(pk.position).sub(p0).dot(tmp) / tmp.lengthSq());
          const d = pk.position.distanceTo(tmp2.copy(p0).addScaledVector(tmp, q)); k = Math.max(k, Math.exp(-d * d * 2.5));
        }
      }
      const hot = Math.max(hotS, k * pv, wordCore * 0.5 * ex);
      const gm = f.p.mat<THREE.MeshBasicMaterial>("gline")!;
      gm.color.copy(gl0).lerp(glHot, hot * 0.8);
      const b = glineBloom.get(gm)!; b.color.copy(GREEN).multiplyScalar(0.3 + hot * 1.8 + charge * 0.2); b.opacity = f.p.opacity;
      f.p.mat<THREE.ShaderMaterial>("glass")!.uniforms.uHot.value = hot * 0.8;
    });

    /* the satellites: settle along their rows (intro); rise in turn (release); drift out and fade as the dolly starts (they leave the frame) */
    for (const s of sats) {
      const dl = 0.7 + s.i * 0.045;
      const a = rm ? 1 : outExpo((ti - dl) / 0.85);
      const e = fly ? sineIO((p - 0.005 - s.i * 0.006) / 0.14) : 0;
      s.p.fade((rm ? 1 : outQuart((ti - dl) / 0.45)) * (1 - e));
      const bob = Math.sin((phi / CYCLE) * Math.PI * 2 + s.i * 0.9) * 0.03 * L;
      const rise = Math.sin(Math.PI * clamp((phi - 5.7 - s.i * 0.12) / 1.1)) * 0.22 * L;
      tmp.copy(s.base).addScaledVector(s.out, 0.7 * (1 - a) + 0.9 * e); tmp.y += bob + rise + 0.15 * (1 - a) + 0.5 * e;
      s.p.g.position.copy(tmp);
      s.p.g.rotation.y = e * s.spin * 0.5;
    }

    /* the dotted rows and guides (they draw back as the dolly starts) */
    const du = dotMat.uniforms;
    du.uT.value = loopT; du.uIntro.value = ti; du.uFlow.value = L; du.uPhi.value = phi; du.uIn.value = inflow * ex; du.uRel.value = release * ex;
    du.uP.value = fly ? p * 1.3 : 0;
    dots.visible = !fly || p < 0.5;

    /* the ripples (release) */
    ripples.forEach((r, i) => {
      const u = clamp((phi - 5.55 - i * 0.35) / 1.9);
      const m = r.material as THREE.ShaderMaterial;
      m.uniforms.uR.value = lerp(1.7, A + 2.1, outQuart(u));
      m.uniforms.uA.value = release * ex * Math.sin(Math.PI * u) * (1 - u * 0.5) * (i ? 0.2 : 0.34);
      r.visible = m.uniforms.uA.value > 0.005;
    });
    shadowMat.opacity = 0.13 * Math.min(...corners.map((c) => c.p.opacity)) * (1 - dive);

    /* phones: the drawing eases up and fades as the hero scrolls away */
    asm.position.y = phone * 0.6;

    /* the composite: the world through the veils, the light on the paper, the shard, the core's fill and the opening onto paper */
    const fillK = fly ? smooth(2.05, 1.12, dist) : 0;
    tmp.copy(core.g.position).add(CORE).project(camera);
    cu.uCore.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
    const shardIn = rm ? 1 : outQuart((ti - 0.35) / 1.4);
    const breathe = 0.5 + 0.5 * Math.sin((phi / CYCLE) * Math.PI * 2 - 1.2);
    cu.uWash.value = (0.28 + 0.14 * breathe * L + charge * 0.42 + settleAt(2) * 0.25 + wordCore * 0.15) * (rm ? 1 : outQuart((ti - 0.2) / 1.2)) * (1 - zoom * 0.6) * (1 - phone);
    cu.uBlur.value = Math.min(5.99, blur + fillK * 0.9);
    cu.uHaze.value = Math.min(0.5, haze); cu.uHazeG.value = Math.min(1, hazeG);
    cu.uFill.value = fillK;
    cu.uIris.value = iris * 1.32;
    const out = fly ? smooth(0.86, 0.97, p) : 0;
    cu.uOut.value = out; cu.uKey.value = 1 - out;
    // the shard: bottom right, partly off the edge, drifting; it moves against the tilt (it is nearest); the dolly sweeps it out past the corner
    const asp = W / H, sh = fly ? sineIO(p / 0.32) : 0;
    const dr = loopT + ti;
    cu.uShard.value = (lite ? 0.75 : 1) * shardIn * (1 - smooth(0.12, 0.3, p) * (fly ? 1 : 0)) * (1 - phone);
    cu.uShardP.value.set(asp * (lite ? 1.02 : 0.93) + Math.sin(dr * 0.07) * 0.012 - tilt.x * 0.03 * tk + sh * 0.5, (lite ? 0.04 : 0.07) + Math.cos(dr * 0.05) * 0.01 + tilt.y * 0.022 * tk - sh * 0.35);
    cu.uShardR.value = 0.12 + Math.sin(dr * 0.045) * 0.035 + tilt.x * 0.02 * tk - sh * 0.2;
    cu.uShardS.value = (lite ? 0.62 : 1) * (1 + sh * 0.9) * lerp(1.06, 1, shardIn);
    cu.uShardG.value = clamp(cu.uWash.value * 1.4);

    /* the copy: it blurs away behind the first veil (CSS: ./pillar-g.css); the h1's green square stays */
    const gOut = fly ? smooth(0.05, 0.26, p) : 0;
    const go = gOut > 0.001 ? gOut.toFixed(3) : "";
    if (go !== lastOut) {
      lastOut = go;
      if (go) { hp.dataset.gOut = ""; hp.style.setProperty("--g-out", go); } else { delete hp.dataset.gOut; hp.style.removeProperty("--g-out"); }
    }

    /* nothing of the drawing once the opening has passed; the canvas only fades under reduced motion and on phones */
    world.visible = !fly || iris < 0.97;
    const op = (rm ? 1 - smooth(0, 0.6, shown) : 1 - smooth(0.2, 0.75, phone)).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };
  function draw() {
    place();
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    fx.render(bloomScene, world.visible);
  }

  /* the loop: only while on screen and the tab is visible */
  let last = 0, seen = true, dead = false;
  const tick = (now: number) => {
    raf = 0; if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t += dt; if (t - T0 > LOOP_AT) loopT += dt;
    shown += (prog - shown) * (1 - Math.exp(-12 * dt)); if (Math.abs(shown - prog) < 1e-4) shown = prog;
    draw();
    if (seen && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!rm && !raf && seen && !document.hidden && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }, { threshold: 0 });
  const ro = new ResizeObserver(() => fit());
  const vis = () => go();
  ro.observe(hp); ro.observe(art); io.observe(wrap);
  document.addEventListener("visibilitychange", vis);

  // compile every program (opaque and fading variants) before the first frame, so the intro doesn't stall
  fit();
  for (const pc of pieces) pc.fade(0.5);
  renderer.compile(scene, camera);
  for (const pc of pieces) pc.fade(1);
  renderer.compile(scene, camera);
  for (const pc of pieces) pc.fade(0);
  readWord();
  draw();
  canvas.style.opacity = "1"; lastOpacity = "1";
  go();

  return {
    setProgress(p: number) {
      prog = clamp(p);
      if (rm || !raf) { shown = prog; draw(); }
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); mo?.disconnect(); document.removeEventListener("visibilitychange", vis);
      if (parallax) { window.removeEventListener("pointermove", onPointer); document.documentElement.removeEventListener("pointerleave", onLeave); }
      delete hp.dataset.gOut; hp.style.removeProperty("--g-out");
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of mats) mt.dispose();
      });
      [black, collarBloom, ...glineBloom.values(), ...lib.lines].forEach((m) => m.dispose());
      glowTex.dispose(); U.uNoise.value.dispose(); envRT.dispose(); fx.dispose(); dat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
