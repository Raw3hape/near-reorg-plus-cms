// Hero study "Enclave I": a secure enclave (a TEE chip) drawn as four stacked slabs round a green core, in three.js, on the hero's paper.
// It tells "NEAR encrypts your prompts and transactions" in ASCII, the material everything here is made of (./glyphs.ts):
//   · outside, on the floor, legible messages ("send 12 NEAR", "prompt: …", "tx 0x4f…") stream in toward the chip through a faint field of characters;
//   · at the chip's edge they scramble; the outer slab carries legible lines, each slab deeper is more ciphered (half scrambled, then hex and shade
//     blocks, then only green light), the core between the middle slabs glows; what leaves is one small green proof (■) rising out of the top.
// Two materials (`?mat=glass|metal`, ./materials.ts): thick NEAR-green glass, ray-traced through the stack (the ASCII at each slab's depth, the
// floor's characters bent and split through it), or dark brushed gunmetal with the ASCII engraved and the core's green leaking from the gaps.
// The camera is a true isometric (orthographic, 45° round, 35.26° down); the canvas covers the whole hero (.hp) so nothing is ever clipped; the
// chip sits in .hp__art (./enclave-i.css), the floor fades out well before the copy.
//   1 · Intro (≈1.8 s, soft): the floor's characters type in from the chip outward; the slabs settle down onto each other from the base up (short
//       drops, expo ease-out, 60 ms apart) as the camera eases in; the core lights last and one pulse of green runs out through the gaps.
//   2 · Loop (one 8 s cycle): 0–2 s INFLOW, new legible messages run in along the floor; 2–4.5 s CROSSING, at the edge they scramble and the
//       newest types itself onto the outer slab while a wave of scrambling sinks down through the layers; 4.5–5.5 s CHARGE, the slabs press
//       together, the core swells, the gaps leak brighter; 5.5–8 s RELEASE, the slabs ease apart and one green proof rises out of the top.
//       Underneath: characters cycle, a 1° drift, the core breathes. Each word of the h1 sends one more burst of legible text (carrying the word);
//       on "by design" the chip does its charge beat.
//   3 · Exit (setProgress 0 → 1 over the hold), `?exit=seal` (default): the slabs press shut and lock into one block, everything inside goes to
//       cipher, the floor's field is drawn in under it; the block compresses into a small green cube that flies to the h1's green square (.ph__sq)
//       and lands on it with a soft flash; then only the h1's square remains. `?exit=cipher`: the chip goes to cipher, then a wave of ciphered
//       characters runs out from it across the hero (./cipher.ts draws its glyphs over the page): behind it the chip and the floor dissolve into
//       the same cells; as the hero then scrolls away its last glyphs ride the hero's edge and the rail comes in sharp behind them. Reversible.
// Runs only on screen with the tab visible; DPR ≤ 1.75; reduced motion: a still frame that fades as the page scrolls.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { WORDS } from "../../v7/private/Cycle";
import { atlas, model, TOP } from "./glyphs";
import { materials, uniforms } from "./materials";
import { post } from "./post";
import { cipherOverlay } from "./cipher";

export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; sq: HTMLElement | null };
export type Opts = { reduced: boolean; mat: "glass" | "metal"; exit: "seal" | "cipher" };
export type EnclaveScene = { setProgress(p: number): void; word(i: number): void; dispose(): void };

const ISO_EL = Math.atan(1 / Math.SQRT2);
const CYCLE = 8, LOOP_AT = 1.7;
const SIZE = [3.8, 4.0, 4.0, 4.25], THK = [0.44, 0.4, 0.4, 0.36], GAP = 0.27, Y0 = 0.55, COMMON = 4.0;
const STACK_H = THK.reduce((a, b) => a + b, 0) + 3 * GAP;
const CORE_Y = Y0 + THK[3] + GAP + THK[2] + GAP / 2;          // the middle of the core's gap (between slabs 1 and 2)
const CEN = new THREE.Vector3(0, Y0 + STACK_H / 2, 0);
const OBJ_W = SIZE[3] * Math.SQRT2, OBJ_H = 0.8165 * (SIZE[3] + STACK_H);
const CUBE = 1.5;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const p2IO = (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));

export function mount(canvas: HTMLCanvasElement, els: Els, opts: Opts): EnclaveScene {
  const rm = opts.reduced, glass = opts.mat === "glass", cipher = opts.exit === "cipher";
  const { hp, art, wrap } = els;
  // premultipliedAlpha off: the clear is paper with alpha 0 (no glow); premultiplied, three would clear it to black
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, premultipliedAlpha: false, stencil: false, depth: false, powerPreference: "high-performance" });
  const pr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pr);
  renderer.setClearColor("#f5f5f5", 0);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const target = new THREE.Vector3();

  /* the ASCII: atlas, model (floor + slab grids), uniforms, materials */
  const at = atlas();
  const md = model({ reach: 3.2 });
  md.setHalf(2.08);
  const U = uniforms(at.tex, md.floor.tex, md.slab.tex);
  U.uFloorO.value.set(md.fx0, md.fz0);
  U.uCaust.value = glass ? 1 : 0;
  U.uShadowK.value = glass ? 0.55 : 0.75;
  U.uMetalF0.value.set(0.095, 0.1, 0.107);
  const M = materials(U);

  /* the floor */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M.floor());
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = 0; scene.add(floor);

  /* the slabs (0 = the outer, top) */
  const slabs = SIZE.map((s, i) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(s, THK[i], s, 5, glass ? 0.05 : 0.04), glass ? M.glass(i) : M.metal(i));
    m.renderOrder = 2; scene.add(m);
    return m;
  });
  /* the core: a green block in the middle gap, sunk a little into the slabs round it */
  const core = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.04), M.core());
  core.renderOrder = 1; scene.add(core);
  /* the gaps' light on the air round the stack */
  const leaks = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), M.leak());
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; scene.add(m); return m;
  });
  /* the proof (one small green block rising out of the top), its glow; the seal; the landing flash */
  const green = new THREE.Color().setRGB(0, 0.716, 0.266);
  const proofMat = M.solid(green.clone());
  const proof = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.12), proofMat); proof.renderOrder = 5; scene.add(proof);
  const sprite = () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.sprite()); s.renderOrder = 6; scene.add(s); return s; };
  const proofGlow = sprite(), flash = sprite();
  const sealMat = M.solid(new THREE.Color().setRGB(0.0034, 0.578, 0.227));
  sealMat.depthTest = false;
  const seal = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 4, 0.07), sealMat); seal.renderOrder = 7; seal.visible = false; scene.add(seal);
  (flash.material as THREE.ShaderMaterial).depthTest = false;

  const fx = post(renderer);
  fx.comp.uniforms.k.value = glass ? 0.75 : 1;
  const overlay = cipher ? cipherOverlay() : null;

  /* the fit: the canvas covers the hero; at rest the chip sits in .hp__art */
  let W = 1, H = 1, lastW = 0, lastH = 0, ppu = 100, cx = 0, cy = 0, raf = 0, offDrawn = false;
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    if (W !== lastW || H !== lastH) { lastW = W; lastH = H; renderer.setSize(W, H, false); fx.setSize(Math.round(W * pr), Math.round(H * pr)); offDrawn = false; }
    U.uPr.value = pr;
    ppu = Math.min((aw * 0.86) / OBJ_W, (ah * 0.72) / OBJ_H);
    cx = ax + aw * 0.5; cy = ay + ah * 0.53;
    U.uArtL.value = aw < W * 0.8 ? ((ax - aw * 0.12) / W) * 2 - 1 : -2;
    if (rm || !raf) draw();
  };

  /* the camera: true isometric round the target, ppu px per unit, the target at (cx, cy) of the hero */
  const view = new THREE.Vector3();
  const setCam = (az: number, el: number, k: number) => {
    const u = 1 / (ppu * k);
    camera.left = -cx * u; camera.right = (W - cx) * u; camera.top = cy * u; camera.bottom = -(H - cy) * u;
    view.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camera.position.copy(target).addScaledVector(view, 60); camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.near = 1; camera.far = 140;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.uView.value.copy(view);
    U.uEye.value.copy(target).addScaledVector(view, 11);   // shading only: a near eye, so flat faces catch the studio's gradients
    U.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  };
  const tv = new THREE.Vector3();
  const toPx = (v: THREE.Vector3, out = { x: 0, y: 0 }) => { tv.copy(v).project(camera); out.x = (tv.x * 0.5 + 0.5) * W; out.y = (-tv.y * 0.5 + 0.5) * H; return out; };

  /* the h1's square: its centre and its size (unscaled: it is scale 0 until "by design" lands) */
  const sq = { x: 0, y: 0, s: 12 };
  const readSq = () => {
    const el = els.sq; const hr = hp.getBoundingClientRect();
    if (!el) { sq.x = W * 0.42; sq.y = H * 0.36; sq.s = 14; return; }
    const r = el.getBoundingClientRect();
    sq.x = r.left - hr.left + r.width / 2; sq.y = r.top - hr.top + r.height / 2; sq.s = el.offsetWidth || 14;
  };

  /* state */
  let prog = 0, shown = 0, t = 0, loopT = 0, lastOp = "", wordAt = -99, lastWord = -1, stepAcc = 0, lastPhi = 0, worldOn = true;
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const heat = [0, 0, 0, 0];
  const tmp = new THREE.Vector3(), q0 = new THREE.Quaternion(), pxA = { x: 0, y: 0 };

  const place = (dt: number) => {
    const p = rm ? 0 : shown, ti = rm ? 99 : t - T0;
    const L = rm ? 0 : smooth(1.4, 2.2, ti);
    const phi = loopT % CYCLE;
    U.uT.value = loopT + Math.max(0, ti);

    /* the loop's beats; a word's burst; "by design"'s charge */
    const crossing = bump(phi, 2.0, 2.3, 4.2, 4.6) * L;
    const wc = rm ? 0 : bump(t - wordAt, 0, 0.35, 0.9, 1.7);
    const charge = Math.max(bump(phi, 4.4, 4.9, 5.3, 5.9) * L, wc);
    const release = bump(phi, 5.5, 5.8, 7.3, 7.9) * L;
    const ex = 1 - smooth(0, 0.15, p);
    if (!rm && L > 0.5) {
      if (lastPhi > phi) { md.spawn(); md.spawn(); }                               // a new cycle: messages run in
      if (lastPhi < 0.9 && phi >= 0.9 && Math.random() < 0.7) md.spawn();
      if (lastPhi < 2.25 && phi >= 2.25) md.typeLine(md.lastText());               // the crossing: the newest message types onto the outer slab
    }
    lastPhi = phi;

    /* the exit's phases */
    const close = rm ? 0 : sineIO(p / 0.3);                     // seal: the slabs press shut
    const lock = smooth(0.04, 0.3, p);                         // everything to cipher (both exits)
    const s1 = cipher ? 0 : sineIO((p - 0.3) / 0.17);           // seal: compress into the cube
    const s2 = cipher ? 0 : p2IO((p - 0.48) / 0.3);             // seal: its flight
    const land = cipher ? 0 : bump(p, 0.74, 0.78, 0.8, 0.88);
    const contract = cipher ? 0 : smooth(0.02, 0.36, p);        // seal: the floor's field drawn in

    /* the ASCII model, ~20 steps a second: the crossing's scramble sinks down through the layers */
    const pc = ((phi - 2.1) / 2.3) * 4 - 0.5;
    for (let l = 0; l < 4; l++) heat[l] = crossing * gauss(l, pc, 0.75) * 0.7 + charge * 0.15;
    stepAcc += dt;
    if (stepAcc > 0.05 || rm) { md.step(Math.min(stepAcc, 0.1), heat, Math.max(lock, cipher ? 0 : close * 0.6), contract); stepAcc = 0; }

    /* the camera: eases in (intro), a 1° drift at rest */
    const ci = rm ? 1 : outExpo((ti + 0.05) / 1.5);
    const drift = L * ex;
    target.copy(CEN);
    const az = Math.PI / 4 + 0.06 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.03 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.007 * drift;
    setCam(az, el, lerp(0.95, 1, ci));

    /* the slabs: settle down from the base up (intro); press together on the charge; press shut (seal) */
    const gapK = Math.max(0, (1 - 0.42 * charge * ex) * (1 - close));
    const g = GAP * gapK;
    const kx = lerp(1, CUBE / COMMON, s1), ky = lerp(1, CUBE / (STACK_H - 3 * GAP), s1);
    // positions round the core's gap (fixed): slabs 1, 0 above it, 2, 3 below
    const yc = [0, 0, 0, 0];
    yc[1] = CORE_Y + g / 2 + THK[1] / 2; yc[0] = yc[1] + THK[1] / 2 + g + THK[0] / 2;
    yc[2] = CORE_Y - g / 2 - THK[2] / 2; yc[3] = yc[2] - THK[2] / 2 - g - THK[3] / 2;
    // the closed block's centre stays where the core is; the compression scales round it
    for (let i = 0; i < 4; i++) {
      const order = 3 - i;                                       // the base first
      const a = rm ? 1 : outExpo((ti - 0.05 - order * 0.065) / 0.95);
      const drop = (1 - a) * (0.55 + order * 0.12);
      const breathe = Math.sin((phi / CYCLE) * Math.PI * 2 + i * 0.6) * 0.008 * L;
      const sz = lerp(SIZE[i], COMMON, close) * kx;
      const y = CORE_Y + (yc[i] + drop + breathe - CORE_Y) * ky;
      const m = slabs[i];
      m.position.set(0, y, 0);
      m.scale.set(sz / SIZE[i], ky, sz / SIZE[i]);
      U.uC.value[i].set(0, y, 0);
      U.uH.value[i].set(sz / 2, (THK[i] * ky) / 2, sz / 2);
      U.uGY.value[i] = i === 0 ? y + (THK[0] * ky) / 2 - 0.075 * ky : y;
    }
    U.uGridO.value.set(-(TOP.span / 2) * kx, -(TOP.span / 2) * kx);
    U.uTopCell.value.set(TOP.cw * kx, TOP.ch * kx);

    /* the core: lights last (intro), breathes, swells on the charge; its light leaks from the gaps */
    const coreIn = rm ? 1 : smooth(0.75, 1.25, ti);
    const settle = rm ? 0 : gauss(ti, 1.45, 0.22);
    const breathe = 0.5 + 0.5 * Math.sin((loopT / CYCLE) * Math.PI * 2 * 2);
    U.uCoreE.value = (0.15 + breathe * 0.08 * L + charge * 1.0 + settle * 0.9 + lock * 0.35 + s1 * 0.6) * coreIn;
    U.uGlowE.value = (glass ? 0.3 : 0.4) * coreIn * (1 + charge * 1.2 + settle * 1.2) * (1 - s1 * 0.5);
    const ch = (g / 2 + 0.12) * ky;
    core.position.set(0, CORE_Y, 0); core.scale.set(1.25 * kx, ch * 2, 1.25 * kx);
    U.uCoreC.value.set(0, CORE_Y, 0); U.uCoreH.value.set(0.625 * kx, ch, 0.625 * kx);
    core.visible = coreIn > 0.01;
    const lk = coreIn * (1 - close);
    const leakAmt = [0.32 + charge * 0.5 + settle * 0.6, 0.75 + charge * 1.0 + settle * 1.0, 0.32 + charge * 0.5 + settle * 0.6].map((v) => v * lk * (0.85 + breathe * 0.15 * L));
    for (let k = 0; k < 3; k++) {
      U.uLeak.value[k] = leakAmt[k];
      const lm = leaks[k], mt = lm.material as THREE.ShaderMaterial;
      lm.position.y = (yc[k] - THK[k] / 2 + yc[k + 1] + THK[k + 1] / 2) / 2;
      mt.uniforms.uK.value = leakAmt[k] * (glass ? 0.15 : 0.2) * ex;
      mt.uniforms.uHalf.value.setScalar(Math.min(SIZE[k], SIZE[k + 1]) / 2 - 0.02);
      lm.visible = mt.uniforms.uK.value > 0.004;
    }
    U.uLayerE.value = 0.85 + crossing * 0.4 + charge * 0.3;

    /* glass: deeper green as it compresses; the floor: shadow, caustics, field, reveal */
    U.uSigma.value.set(3.4, 0.34, 1.3).multiplyScalar(1 + s1 * 1.5);
    U.uFoot.value = (SIZE[3] / 2) * kx;
    U.uShadowO.value.set(0.22, -0.22);
    U.uMaskC.value.set(0, 0);
    U.uMaskR.value.set(lerp(4.2, 0.2, contract), lerp(12, 2.2, contract));
    U.uReveal.value = rm ? 99 : lerp(0, 16, outQuart((ti - 0.05) / 1.6));
    U.uFloorGlow.value = (glass ? 0.12 : 0.35) * coreIn * (0.6 + charge * 0.8 + settle) * (1 - close);
    U.uCaust.value = glass ? (0.7 + charge * 0.8 + settle * 0.6) * coreIn * (1 - s1) : 0;
    U.uShadowK.value = (glass ? 0.55 : 0.75) * (1 - s1);

    /* the proof: rises out of the top on the release (and once at the settle) */
    const pu = clamp((phi - 5.6) / 1.9);
    const topY = U.uC.value[0].y + U.uH.value[0].y;
    const pa = release * ex * smooth(0, 0.06, pu) * (1 - smooth(0.75, 1, pu));
    proof.visible = pa > 0.01;
    if (proof.visible) {
      const y = lerp(topY - 0.1, topY + 2.6, 1 - Math.pow(1 - pu, 2.2));
      proof.position.set(0, y, 0); proof.scale.setScalar(0.3 * (0.6 + 0.4 * smooth(0, 0.15, pu)) * (1 - smooth(0.8, 1, pu) * 0.6));
      proof.rotation.set(0, pu * 1.2, 0);
      proofMat.uniforms.uE.value = 0.6 + (1 - pu) * 0.6;
      proofGlow.position.copy(proof.position); proofGlow.quaternion.copy(camera.quaternion); proofGlow.scale.setScalar(1.6);
      (proofGlow.material as THREE.ShaderMaterial).uniforms.uA.value = pa * 0.5;
    }
    proofGlow.visible = proof.visible;

    /* the seal: the compressed block hands over to one cube that flies to the h1's square, turning face-on and flat green as it lands */
    const flying = !cipher && s1 > 0.999 && p < 0.86;
    for (const m of slabs) m.visible = !flying && worldOn;
    core.visible = core.visible && !flying;
    seal.visible = flying;
    if (flying) {
      readSq();
      const a = toPx(tmp.set(0, CORE_Y, 0), pxA);
      const x = lerp(a.x, sq.x, s2), y = lerp(a.y, sq.y, s2) - Math.sin(Math.PI * s2) * H * 0.06;
      // ortho: px ↔ world is linear; put it on the plane through the core, facing the camera
      const z = tmp.set(0, CORE_Y, 0).project(camera).z;
      seal.position.set((x / W) * 2 - 1, 1 - (y / H) * 2, z).unproject(camera);
      seal.scale.setScalar(Math.exp(lerp(Math.log(CUBE), Math.log(Math.max(2, sq.s) / ppu), s2)));
      seal.quaternion.copy(q0.identity()).slerp(camera.quaternion, smooth(0.0, 0.85, s2));
      sealMat.uniforms.uE.value = 0.35 + s2 * 0.4;
      sealMat.uniforms.uFlat.value = smooth(0.6, 0.97, s2);
    }
    flash.visible = land > 0.01;
    if (flash.visible) {
      flash.position.copy(seal.position); flash.quaternion.copy(camera.quaternion);
      flash.scale.setScalar(((sq.s * 6) / ppu) * (0.6 + land * 0.5));
      (flash.material as THREE.ShaderMaterial).uniforms.uA.value = land * 0.55;
    }

    /* exit cipher: the wave front (hero px; GL y up for the shaders, viewport px for the overlay) */
    if (cipher) {
      const c0 = toPx(tmp.set(0, CORE_Y, 0), pxA);
      const far = Math.max(Math.hypot(c0.x, c0.y), Math.hypot(W - c0.x, c0.y), Math.hypot(c0.x, H - c0.y), Math.hypot(W - c0.x, H - c0.y));
      const band = Math.max(180, Math.min(W, H) * 0.3);
      const wv = rm ? 0 : smooth(0.42, 0.8, p);
      const r = wv * (far + band * 1.4);
      U.uWave.value.set(c0.x, H - c0.y, r, wv > 0 ? band : 0);
      if (overlay) {
        const hr = hp.getBoundingClientRect();
        const seamOn = p >= 0.999 && hr.bottom > 0 && hr.bottom < window.innerHeight + 40;
        const on = !rm && ((wv > 0 && wv < 1) || seamOn) && hr.bottom > 0;
        overlay.draw({ on, cx: c0.x + hr.left, cy: c0.y + hr.top, r, band: wv > 0 && wv < 1 ? band : 0, seam: seamOn ? hr.bottom : -1e6,
          copyR: hr.left + W * 0.5, t: U.uT.value });
      }
    }

    /* past the seal (or the wave), nothing of the drawing is left */
    worldOn = cipher ? p < 0.995 : p < 0.86;
    scene.visible = worldOn;
    U.uDim.value = 1;
    const op = (rm ? 1 - smooth(0, 0.6, shown) : clamp((ti + 0.02) / 0.35)).toFixed(3);
    if (op !== lastOp) { lastOp = op; canvas.style.opacity = op; }
  };

  // once the drawing is gone, one frame of paper is enough (until the canvas is resized, which clears it)
  function draw(dt = 0) {
    place(dt);
    if (!worldOn && offDrawn) return;
    offDrawn = !worldOn;
    fx.render(scene, camera, U.uT.value);
  }

  /* the loop: only while on screen and the tab is visible */
  let last = 0, seen = true, dead = false;
  const tick = (now: number) => {
    raf = 0; if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t += dt; if (t - T0 > LOOP_AT) loopT += dt;
    shown += (prog - shown) * (1 - Math.exp(-12 * dt)); if (Math.abs(shown - prog) < 1e-4) shown = prog;
    draw(dt);
    if (seen && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!rm && !raf && seen && !document.hidden && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) overlay?.draw({ on: false, cx: 0, cy: 0, r: 0, band: 0, seam: -1e6, copyR: 0, t: 0 }); go(); }, { threshold: 0 });
  const ro = new ResizeObserver(() => fit());
  const vis = () => go();
  ro.observe(hp); ro.observe(art); io.observe(wrap);
  document.addEventListener("visibilitychange", vis);

  // a few steps of the model so the first frame already has its field and lines, then compile every program before the first frame
  for (let k = 0; k < 4; k++) md.step(0.05, heat, 0, 0);
  fit();
  renderer.compile(scene, camera);
  draw();
  go();

  return {
    setProgress(v: number) {
      prog = clamp(v);
      if (rm || !raf) { shown = prog; draw(); }
    },
    word(i: number) {
      if (rm || i === lastWord) return;
      const first = lastWord < 0;
      lastWord = i;
      if (first && i === 0) return;
      md.spawn("> " + WORDS[i], true);
      if (i === WORDS.length - 1) wordAt = t;
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
      overlay?.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of mats) mt.dispose();
      });
      at.dispose(); md.dispose(); fx.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
