// Hero study "Pillar E", "behind the glass": Pillar D's drawing (../pillar-d: the pillar, Figma node 1120:6520, in three.js, its glass diffusing the
// data: legible below the frame, three panes round the core, frosted above) given depth over the page, and a glass hand-off to the next section.
//   · Layout: the pillar bigger, bleeding off the right edge, its frame reaching under the end of the copy (the art box is set in ./pillar-e.css).
//   · Depth: one slab of the pillar's frosted glass stands in FRONT of the copy's right edge and really frosts what it covers (the last words of the
//     paragraph, the end of a long word in the h1, the frame's near corner): the slab lives in this world (it turns with the camera) and is drawn over
//     the copy by ./veil.ts (a backdrop blur clipped to its projected outline, with the same milky film, mint thickness, highlight and ink rims as
//     the panes). The core's green light tints the paper round it (a wide soft wash, in the composite), breathing with the loop.
//   1 · Intro (≈1.8 s, fast and soft): D's wave (the core, the column, the panes, the frame, the satellites, one pulse up through the glass); the slab
//       slides forward out of the drawing and over the copy's edge, so the words under it go from sharp to frosted as it arrives.
//   2 · Loop (D's 8 s master cycle: inflow, crossing, charge, release) and the words: each new word of the h1 (v7's Cycle, followed through the DOM by
//       ./PillarBehind.tsx) sends one packet of data up the chain to the core, the clear pane flashing as it arrives; on "by design" the core seals
//       (a charge beat: the panes light in turn, the collar, the halo and the wash swell, the slab catches the green).
//   3 · Transition (setProgress 0 → 1 over the hero's hold): three great sheets of the same glass rise over the whole hero one after another (clear,
//       frosted, deep frosted: ./veil.ts), their top edges along the isometric axis; behind them the drawing recedes a little, its light grows, and
//       the slab slides further over the copy: sharp → soft → only a green glow on milky paper. The next section (the rail, on the same paper) then
//       comes up sharp in front as the page scrolls on. Reversible: everything follows the progress.
// Intro, loop, words and scroll compose. Runs only on screen with the tab visible; DPR ≤ 2; small screens drop shadows; reduced motion: a still
// frame (the slab in place), the drawing fading as the page scrolls, no sheets.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { A, COLLAR, DOTS, F, GUIDES, PANES, SAT_Y, SATS, TUBE, YC, buildCollar, buildColumn, buildCore, buildFrame, buildPane, buildSat, fromDrawing, type Piece } from "./pillar";
import { glowTexture, library, post, uniforms } from "./fx";
import { type Glyph, data } from "./glass";
import { type P2, veil } from "./veil";

export type PillarScene = { setProgress(p: number): void; word(i: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement };

const PX = 100 / Math.sqrt(2 / 3);              // drawing px per camera unit
const ISO_EL = Math.atan(1 / Math.SQRT2);       // true isometric: 35.26° down, 45° round
const REST_FOV = THREE.MathUtils.degToRad(0.35);
const FRAME_W = 1668, SPREAD_H = 1193;          // the frame's width and the satellites' spread, in drawing px
const CYCLE = 8;                                // the loop's master cycle, s
const LOOP_AT = 1.75;                           // the loop's clock starts (its first INFLOW rises from nothing)
const LAST_WORD = 8;                            // "by design", the h1's last word (v7's Cycle)

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
/** 0 → 1 → 0 across [a, d], flat between b and c */
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));

export function mount(canvas: HTMLCanvasElement, els: Els, opts: { reduced: boolean; glyph: Glyph }): PillarScene {
  const rm = opts.reduced;
  const { hp, art, wrap } = els;
  const lite = Math.min(window.innerWidth, window.screen?.width || 9999) < 1000;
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

  /* the column (clipped to the art box's top and bottom: on phones the hero is taller than the drawing) */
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

  /* the panes: clear, frosted, deep frosted (bottom to top) */
  const panes = PANES.map((pd, i) => {
    const p = keep(buildPane(lib, i));
    const m = p.mat<THREE.ShaderMaterial>("pane")!;
    m.uniforms.uLevel.value = i; m.uniforms.uHalf.value = pd.half; m.uniforms.uHole.value = pd.hole;
    m.uniforms.uDrift.value = [0.06, -0.045, 0.03][i];
    const up = PANES[i + 1];
    if (up) m.uniforms.uShadow.value.set(up.half, up.hole, up.y - pd.y);
    m.uniforms.uKey.value.set(KEY.x / KEY.y, KEY.z / KEY.y);
    return { p, m, i, ...pd };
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

  /* the glows: the core's halo under the panes, the frame's packets, the proof, a word's packet climbing the chain */
  const glowTex = glowTexture();
  const sprite = (scale: number, order: number, depthTest = true) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color: GREEN, transparent: true, opacity: 0, depthWrite: false, depthTest });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); s.renderOrder = order; s.userData.kind = "glow"; return s;
  };
  const halo = sprite(3.6, 2); asm.add(halo);
  const packets = [0, 1].map(() => { const s = sprite(1.1, 7); world.add(s); return s; });
  const proof = sprite(0.85, 8, false); asm.add(proof);
  const wordPk = sprite(1.05, 8); asm.add(wordPk);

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

  /* the glass over the page: the slab in front of the copy's edge, the sheets of the transition (DOM, ./veil.ts) */
  const vl = veil(hp, { reduced: rm, lite });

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

  /* the fit: the canvas covers the hero; at rest the drawing sits in .hp__art at the drawing's scale (the frame ≈ 79.5 % of its width, centred) */
  let W = 1, H = 1, restH = 20, cx = 0, cy = 0, artTop = 0, artBot = 1, topY = 12, botY = -12, sPx = 0.3;
  let raf = 0;
  /* the slab: a pane of the frosted glass standing in front of the copy's right edge, square to world X (its face toward the viewer's right, its
     length running back toward the pillar along −Z, its thickness along −X). Placed from the copy: its front edge a little inside the paragraph's
     right edge, its top just under the h1, its bottom under the paragraph, its length running back over the frame's near corner. */
  const slab = { x0: 0, z0: 0, z1: 0, yb: 0, yt: 2, t: 0.13, len: 1 };
  const placeSlab = () => {
    const hr = hp.getBoundingClientRect();
    const pe = hp.querySelector<HTMLElement>(".hp__p"), he = hp.querySelector<HTMLElement>(".hp__h");
    if (!pe || !he) return;
    const pr2 = pe.getBoundingClientRect(), h1 = he.getBoundingClientRect();
    const pL = pr2.left - hr.left, pR = pr2.right - hr.left, pT = pr2.top - hr.top, pB = pr2.bottom - hr.top, hB = h1.bottom - hr.top;
    const wide = W >= 1000;
    const ex = wide ? pR - (pR - pL) * 0.105 : pR - (pR - pL) * 0.035;           // the front edge (css px); on phones only the lines' last letters
    const et = wide ? pT - (pT - hB) * 0.45 : pT - 10, eb = pB + (wide ? 26 : 18);
    const len = (pR - pL) * (wide ? 0.29 : 0.3);                                  // its length on screen, back toward the pillar (off the edge on phones)
    // css → the drawing's px (at rest) → the world, at the slab's top height
    const sx = F.x + (ex - cx) / sPx, sy = F.y + (et - cy) / sPx;
    const v = fromDrawing(sx, sy, slab.yt);
    slab.x0 = v.x; slab.z1 = v.z;
    slab.yb = slab.yt - (eb - et) / sPx / 100;
    slab.len = len / sPx / 86.6;
    slab.z0 = slab.z1 - slab.len;
    slab.t = (wide ? 6 : 4) / sPx / 86.6;
  };
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    fx.setSize(pr);
    camera.aspect = W / H;
    const s = Math.min((aw * 0.795) / FRAME_W, (ah * 0.72) / SPREAD_H);
    sPx = s;
    restH = H / s / PX;
    cx = ax + aw / 2; cy = ay + ah / 2; artTop = Math.max(0, ay); artBot = Math.min(H, ay + ah);
    dotMat.uniforms.uArtL.value = aw < W * 0.8 ? (ax / W) * 2 - 1 : -2;
    for (const l of lib.lines) l.resolution.set(W, H);
    dotMat.uniforms.uSize.value = s * pr;
    fx.comp.mat.uniforms.uC.value.set(cx / W, 1 - cy / H);
    placeSlab();
    if (rm || !raf) draw();
  };

  /* the camera: round the target by az / el, the view `vh` tall (whole canvas) through the target, seen with fov, offset so the target sits at (cx, cy) */
  let lift = 0;                                    // the drawing raised on screen (px), as the sheets rise in front of it
  const setCam = (az: number, el: number, fov: number, vh: number) => {
    const d = vh / 2 / Math.tan(fov / 2);
    camera.fov = THREE.MathUtils.radToDeg(fov);
    camera.near = Math.max(0.05, d - 70); camera.far = d + 90;
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - (cy - lift), W, H);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return d;
  };
  /* the column's clip: two planes square to the screen through the art box's top and bottom edges; the column's height at the top edge (the proof
     runs up to it) and at the bottom edge (the words' packets start there) */
  const up = new THREE.Vector3(), tv = new THREE.Vector3();
  const setClip = () => {
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    tv.set(0, 1 - (artTop / H) * 2 + 0.002, 0.5).unproject(camera); clipTop.set(up.clone().negate(), up.dot(tv));
    tv.set(0, 1 - (artBot / H) * 2 - 0.002, 0.5).unproject(camera); clipBot.set(up.clone(), -up.dot(tv));
    const a = tv.set(0, 0, 0).project(camera).y, b = tv.set(0, 1, 0).project(camera).y;
    topY = ((1 - (artTop / H) * 2) - a) / (b - a);
    botY = ((1 - (artBot / H) * 2) - a) / (b - a);
  };

  /* state */
  let prog = 0, shown = 0, t = 0, loopT = 0, lastOpacity = "";
  let wordAt = -99, sealAt = -99, lastWord = 0;
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);   // the art starts ~0.2 s into the page
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const gl0 = new THREE.Color("#00dc8d"), glHot = new THREE.Color("#b6ffe3");
  const fcorner = [new THREE.Vector3(-A, YC + 0.05, -A), new THREE.Vector3(A, YC + 0.05, -A), new THREE.Vector3(A, YC + 0.05, A), new THREE.Vector3(-A, YC + 0.05, A)];
  const onFrame = (u: number, out: THREE.Vector3) => { u = ((u % 1) + 1) % 1; const i = Math.floor(u * 4), f = u * 4 - i; return out.lerpVectors(fcorner[i], fcorner[(i + 1) % 4], f); };
  const toPx = (x: number, y: number, z: number): P2 => { tmp.set(x, y, z).project(camera); return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H]; };

  const place = () => {
    const p = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 0 : smooth(1.6, 2.3, ti);                 // the loop's amplitude
    const phi = loopT % CYCLE;
    U.uT.value = loopT + Math.max(0, ti) * 0.5;
    dat.update(rm ? 3 : U.uT.value);

    /* the loop's beats */
    const inflow = bump(phi, 0, 0.35, 1.7, 2.1) * L;
    const crossing = bump(phi, 1.85, 2.15, 4.1, 4.6) * L;
    const release = bump(phi, 5.45, 5.75, 7.2, 7.9) * L;
    /* the words: a packet up the chain (wu 0 → 1 as it climbs); "by design": the core seals (a charge beat of its own) */
    const wt = t - wordAt, wu = clamp(wt / 0.95);
    const arrive = rm ? 0 : gauss(wt, 0.98, 0.16);
    const sealB = rm ? 0 : bump(t - sealAt, 0.05, 0.5, 1.05, 2.3);
    const charge = Math.max(bump(phi, 4.25, 4.85, 5.25, 5.95) * L, sealB);
    /* the transition: the light grows behind the glass (the core's glow is what is left when the deep sheet has risen) */
    const gl = rm ? 0 : smooth(0.04, 0.8, p);

    /* the camera: in from a short turned perspective (intro); a 1° drift at rest; the drawing recedes and rises a little behind the sheets */
    const ci = rm ? 1 : outExpo((ti + 0.05) / 1.55);
    const drift = L;
    target.set(0, 0, 0);
    const az = Math.PI / 4 + 0.2 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.07 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.008 * drift;
    const fov = Math.exp(lerp(Math.log(REST_FOV), Math.log(THREE.MathUtils.degToRad(11)), 1 - ci));
    const rec = sineIO(p);
    const vh = restH * (1 - 0.12 * (1 - ci)) * (1 + 0.14 * rec);
    lift = H * 0.07 * rec;
    setCam(az, el, fov, vh);
    setClip();

    /* lights: the key fixed on the scene, the rim circling slowly */
    key.position.copy(KEY).multiplyScalar(15); key.target.position.set(0, 0, 0);
    const ra = loopT * 0.12 + 2.4;
    rim.position.set(Math.cos(ra) * -0.8, 0.45, Math.sin(ra) * -0.8);
    rim.intensity = 0.2 * Math.PI * (0.6 + 0.4 * Math.sin(loopT * 0.21));

    /* the settle: one pulse of light up through the glass, as the intro ends (the three panes in turn, then the frost) */
    const settleAt = (k: number) => (rm ? 0 : gauss(ti, 1.3 + k * 0.16, 0.16));

    /* the core: first in; breathes on the cycle; lifts as it charges */
    const coreIn = rm ? 1 : outExpo(ti / 0.9);
    core.fade(rm ? 1 : outQuart(ti / 0.45));
    core.g.position.y = (1 - coreIn) * -0.3 + Math.sin((phi / CYCLE) * Math.PI * 2) * 0.012 * L + charge * 0.06;
    core.g.scale.setScalar(lerp(0.92, 1, coreIn));
    U.uBubC.value.set(0, 0.1 + core.g.position.y, 0);
    U.uCaust.value = (0.25 + charge * 1.2 + settleAt(1) * 0.5 + arrive * 0.4 + gl * 0.6) * (rm ? 0.6 : coreIn);
    coreL.position.set(0, 0.6 + core.g.position.y, 0);
    coreL.intensity = charge * 3 + settleAt(2) * 1.5 + arrive * 0.8 + gl * 2;

    /* the collar: in with the column; glows on the settle, the charge, a word's arrival, the transition; a real green light */
    const colIn = rm ? 1 : outExpo((ti - 0.06) / 0.9);
    collar.fade(rm ? 1 : outQuart((ti - 0.06) / 0.45));
    collar.g.position.y = (1 - colIn) * 0.35 + charge * 0.03;
    const glowC = settleAt(3) * 1.6 + charge * 2.4 + release * 0.8 * gauss(phi, 5.7, 0.35) + arrive * 0.7 + gl * 1.4 + 0.15;
    collarMat.emissiveIntensity = 0.25 + glowC * 0.55;
    collarBloom.color.copy(GREEN).multiplyScalar(0.2 + glowC * 0.45);
    collarL.position.set(0, (COLLAR.y0 + COLLAR.y1) / 2 + collar.g.position.y, 0);
    collarL.intensity = (0.05 + glowC * 0.45) * collar.opacity;
    collarL.distance = 4 + charge * 2;

    /* the column: segments slide in round the core */
    for (const sg of segs) {
      const kk = Math.min(sg.k, 9);
      const inn = rm ? 1 : outExpo((ti - 0.04 - kk * 0.045) / 0.95);
      sg.p.fade(rm ? 1 : outQuart((ti - 0.04 - kk * 0.045) / 0.5));
      sg.p.g.position.set(0, sg.dir * (1 - inn) * (0.55 + kk * 0.06), 0);
    }
    /* the chain's data: rows rise; the inflow's band runs up to the core; a word's packet climbs from the bottom edge to the frame */
    U.uBandY.value = lerp(-13, -0.9, sineIO(phi / 1.95));
    U.uBand.value = inflow;
    U.uWordY.value = lerp(botY - 0.6, -1.05, sineIO(wu) * 0.35 + wu * 0.65);
    U.uWord.value = rm ? 0 : bump(wt, 0, 0.12, 0.78, 1.02) * 1.1;
    // its light: a green glow riding up the chain's near edge
    wordPk.position.set(0.5, U.uWordY.value, 0.5);
    (wordPk.material as THREE.SpriteMaterial).opacity = U.uWord.value * 0.5;
    wordPk.visible = U.uWord.value > 0.01;
    U.uInk.value = rm ? 1 : outQuart((ti - 0.2) / 0.8);
    /* the frost's glow: up on the charge; the proof runs up it to the top edge on the release */
    U.uGlow.value = (0.35 + charge * 0.9 + settleAt(3) * 0.8 + crossing * 0.25 + gl * 0.5) * (rm ? 1 : outQuart((ti - 0.3) / 0.8));
    const pu = clamp((phi - 5.55) / 1.6);
    const proofY = lerp(COLLAR.y1, topY + 0.8, Math.pow(pu, 1.35)), proofA = release * (1 - smooth(0.85, 1, pu)) * smooth(0, 0.08, pu);
    const settleY = lerp(COLLAR.y1, topY + 0.8, Math.pow(clamp((ti - 1.66) / 1.1), 1.35)), settleA = rm ? 0 : bump(ti, 1.62, 1.7, 2.45, 2.75);
    U.uPulseY.value = settleA > proofA ? settleY : proofY; U.uPulse.value = Math.max(proofA, settleA * 0.6);
    proof.position.set(0, U.uPulseY.value, 0);
    (proof.material as THREE.SpriteMaterial).opacity = U.uPulse.value * 0.55;
    proof.visible = U.uPulse.value > 0.01;
    if (proofL) { proofL.position.set(0.7, U.uPulseY.value, 0.7); proofL.intensity = U.uPulse.value * 3; }

    /* the panes: settle down onto the core one after another (intro); the crossing's wave spreads over each in turn; a word's packet lights the
       clear one as it arrives; the seal lights all three in turn */
    for (const pn of panes) {
      const dl = 0.22 + pn.i * 0.06;
      const a = rm ? 1 : outExpo((ti - dl) / 0.9);
      pn.p.fade(rm ? 1 : outQuart((ti - dl) / 0.5));
      pn.p.g.position.set(0, pn.y + (1 - a) * (0.32 + pn.i * 0.08), 0);
      pn.p.g.scale.set(lerp(0.96, 1, a), 1, lerp(0.96, 1, a));
      // the crossing: pane i lights at 2.0 + 0.75 i s; the wave spreads from the hole out to the rim in 0.95 s
      const t0 = 2.0 + pn.i * 0.75, w = clamp((phi - t0) / 0.95);
      const sW = clamp((ti - (1.2 + pn.i * 0.16)) / 0.6);
      const cross = crossing * Math.sin(Math.PI * w), settle = settleAt(pn.i) * 0.9;
      const wordK = gauss(wt, 0.98 + pn.i * 0.14, 0.16) * [0.75, 0.45, 0.3][pn.i];
      const sealK = rm ? 0 : gauss(t - sealAt, 0.35 + pn.i * 0.2, 0.22) * 0.95;
      const lit = Math.max(cross, settle, wordK, sealK);
      pn.m.uniforms.uLit.value = lit + gl * 0.25;
      // the wave's radius: from the hole out, timed by whichever beat lights it
      const wr = lit === cross ? w : lit === settle ? sW : lit === wordK ? clamp((wt - 0.85 - pn.i * 0.14) / 0.6) : clamp((t - sealAt - 0.15 - pn.i * 0.2) / 0.7);
      pn.m.uniforms.uWave.value = lerp(pn.hole, pn.half + 0.3, wr);
    }

    /* the halo: the core's glow under the panes */
    halo.position.y = core.g.position.y + 0.2;
    (halo.material as THREE.SpriteMaterial).opacity = settleAt(2) * 0.3 + charge * 0.4 + arrive * 0.12 + gl * 0.85;
    halo.scale.setScalar(3.6 * (1 + charge * 0.15 + gl * 1.3));

    /* the frame: corners along the diagonals, arms along their normals, clamps press down last */
    for (const f of frame) {
      let dl: number, far: number, lift0 = 0;
      if (f.kind === "corner") { dl = 0.24 + [1, 2, 3, 0].indexOf(f.i) * 0.05; far = 0.85; lift0 = 0.25; }
      else if (f.kind === "clamp") { dl = 0.6 + f.arm * 0.045; far = 0; lift0 = 0.5; }
      else { dl = 0.36 + f.arm * 0.045 + f.j * 0.05; far = 0.6; }
      const a = rm ? 1 : outExpo((ti - dl) / 0.9);
      f.p.fade(rm ? 1 : outQuart((ti - dl) / 0.45));
      f.p.g.position.set(f.out.x * far * (1 - a), lift0 * (1 - a), f.out.z * far * (1 - a));
    }

    /* the tubes: two packets run round them while the data crosses (each a green light in the glass); their lines flash on the settle and the seal */
    const pv = crossing;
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
      const hot = Math.max(hotS, k * pv, rm ? 0 : gauss(t - sealAt, 0.6 + i * 0.03, 0.2) * 0.8);
      const gm = f.p.mat<THREE.MeshBasicMaterial>("gline")!;
      gm.color.copy(gl0).lerp(glHot, hot * 0.8);
      const b = glineBloom.get(gm)!; b.color.copy(GREEN).multiplyScalar(0.3 + hot * 1.8 + charge * 0.2 + gl * 0.6); b.opacity = f.p.opacity;
      f.p.mat<THREE.ShaderMaterial>("glass")!.uniforms.uHot.value = hot * 0.8;
    });

    /* the satellites: settle along their rows (intro); rise in turn (release) */
    for (const s of sats) {
      const dl = 0.7 + s.i * 0.045;
      const a = rm ? 1 : outExpo((ti - dl) / 0.85);
      s.p.fade(rm ? 1 : outQuart((ti - dl) / 0.45));
      const bob = Math.sin((phi / CYCLE) * Math.PI * 2 + s.i * 0.9) * 0.03 * L;
      const rise = Math.sin(Math.PI * clamp((phi - 5.7 - s.i * 0.12) / 1.1)) * 0.22 * L;
      s.p.g.position.copy(s.base).addScaledVector(s.out, 0.7 * (1 - a));
      s.p.g.position.y += bob + rise + 0.15 * (1 - a);
    }

    /* the dotted rows and guides */
    const du = dotMat.uniforms;
    du.uT.value = loopT; du.uIntro.value = ti; du.uFlow.value = L; du.uPhi.value = phi; du.uIn.value = inflow; du.uRel.value = release; du.uP.value = 0;

    /* the ripples (release) */
    ripples.forEach((r, i) => {
      const u = clamp((phi - 5.55 - i * 0.35) / 1.9);
      const m = r.material as THREE.ShaderMaterial;
      m.uniforms.uR.value = lerp(1.7, A + 2.1, outQuart(u));
      m.uniforms.uA.value = release * Math.sin(Math.PI * u) * (1 - u * 0.5) * (i ? 0.2 : 0.34);
      r.visible = m.uniforms.uA.value > 0.005;
    });
    shadowMat.opacity = 0.13 * Math.min(...corners.map((c) => c.p.opacity));

    /* the wash: the core's green on the paper, round the core, reaching under the copy; it breathes with the loop and swells on the seal */
    const breath = 0.5 + 0.5 * Math.sin((phi / CYCLE) * Math.PI * 2 - 1.2);
    const cm = fx.comp.mat.uniforms;
    const cp = toPx(0, 0.4, 0);
    cm.uWC.value.set(cp[0] / W, 1 - cp[1] / H);
    cm.uWR.value = 0.62 * (1 + gl * 0.5);
    cm.uWash.value = (rm ? 0.3 : outQuart((ti - 0.5) / 1.2)) * (0.26 + breath * 0.1 * L + charge * 0.3 + arrive * 0.08 + gl * 0.35);

    /* the slab over the copy: slides forward out of the drawing on the intro (the words under it frost as it arrives); a slow drift; at the
       transition it slides further over the copy */
    const sIn = rm ? 1 : outExpo((ti - 0.55) / 1.15);
    const sOp = rm ? 1 - smooth(0, 0.6, shown) : outQuart((ti - 0.5) / 0.55);   // reduced motion: it fades with the drawing
    const dz = -(1 - sIn) * slab.len * 0.75 + Math.sin((loopT / CYCLE) * Math.PI * 2) * slab.len * 0.012 * L + slab.len * 0.28 * smooth(0, 0.5, p);
    const { x0, t: th, yb, yt } = slab, z0 = slab.z0 + dz, z1 = slab.z1 + dz;
    vl.pane({
      f: [toPx(x0, yb, z0), toPx(x0, yt, z0), toPx(x0, yt, z1), toPx(x0, yb, z1)],
      b: [toPx(x0 - th, yb, z0), toPx(x0 - th, yt, z0), toPx(x0 - th, yt, z1), toPx(x0 - th, yb, z1)],
    }, sOp, clamp(0.15 + charge * 0.6 + sealB * 0.3 + gl * 0.5) * sOp);
    /* the sheets: over what is on screen (on phones the hero scrolls away under them) */
    if (!rm) vl.sheets(p, W, window.innerHeight, hp.getBoundingClientRect().top);

    /* reduced motion: the drawing fades as the page scrolls */
    const op = (rm ? 1 - smooth(0, 0.6, shown) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };
  function draw() {
    place();
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    fx.render(bloomScene);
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
  const copyP = hp.querySelector(".hp__p"); if (copyP) ro.observe(copyP);
  document.addEventListener("visibilitychange", vis);

  // compile every program (opaque and fading variants) before the first frame, so the intro doesn't stall
  fit();
  for (const pc of pieces) pc.fade(0.5);
  renderer.compile(scene, camera);
  for (const pc of pieces) pc.fade(1);
  renderer.compile(scene, camera);
  for (const pc of pieces) pc.fade(0);
  draw();
  canvas.style.opacity = "1"; lastOpacity = "1";
  go();

  return {
    setProgress(p: number) {
      prog = clamp(p);
      if (rm || !raf) { shown = prog; draw(); }
    },
    word(i: number) {
      if (i === lastWord) return;
      lastWord = i;
      if (i === LAST_WORD) sealAt = t;
      else if (i > 0) wordAt = t;
      if (rm || !raf) draw();
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of mats) mt.dispose();
      });
      vl.dispose();
      [black, collarBloom, ...glineBloom.values(), ...lib.lines].forEach((m) => m.dispose());
      glowTex.dispose(); U.uNoise.value.dispose(); envRT.dispose(); fx.dispose(); dat.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
