// Hero study "Vault J": privacy as a sealed box, in three.js. An isometric vault (a body and a lid) stands on the paper; legible ASCII (things a
// person would rather keep to themselves: "send 12 NEAR to alice.near", "prompt: draft my will"…) slides in from the lower left, from the copy's
// side, into a slot in its left face; crossing the slot each character scrambles (░▒▓#%@&*$…) and turns green; inside there is only ciphered light round
// a core; what comes out is one small green square (the proof, the h1's square) through a port in the lid. ASCII is the material: the ribbons, the
// ciphered cloud inside, the engraving on the metal, a faint sheet of characters on the paper round it (./ascii.ts).
// Two materials (./materials.ts): `glass`, thick NEAR-green glass that refracts what's behind and inside it (screen-space refraction of a picture of
// the scene behind, exact thickness, absorption, dispersion, fresnel on a procedural studio), and `metal`, machined graphite with engraved ASCII
// whose vents glow green. The canvas covers the whole hero (.hp) so nothing is clipped; an orthographic isometric camera puts the vault in .hp__art.
//   1 · Intro (≈1.8 s): the sheet of characters spreads out from the vault's foot, the body rises a hair into place, the lid settles onto it, the
//       core lights; one pulse of green light through the glass (the vents, for metal) as it settles. Expo ease-out, short distances.
//   2 · Loop (one 8 s master cycle): 0–2 s INFLOW, three ribbons of legible text slide in from the lower left; 2–4.5 s CROSSING, they enter the slot and
//       scramble, the inside's cipher brightens, the slot glows; 4.5–5.5 s CHARGE, the core swells, the lid lifts a hair and settles; 5.5–8 s
//       RELEASE, the proof (■) rises out of the port and fades, a ripple runs out over the floor's characters. Underneath: the floor re-rolls slowly
//       (fast near the vault), the cipher drifts, a 1° camera drift. Each word of the headline (v7's Cycle, read through the DOM) sends one more ribbon
//       carrying the word itself; "by design" makes the vault charge.
//   3 · Exit (setProgress 0 → 1 over the hold), `?exit=`:
//       seal (default): the ribbons are drawn in, the floor's characters slide in and go, the lid closes tight (its seam flashes), everything inside
//       goes fully ciphered and the glass deepens to solid green; the vault compresses into one green cube that travels and lands on the h1's square
//       (.ph__sq) with a soft flash; then only the h1's square remains.
//       cipher: the vault locks, then a wave of ciphered ASCII runs out from it across the hero (an overlay canvas over the copy, only while it runs):
//       behind its front the vault drops out cell by cell, the floor goes, the copy is masked away; the page is left clean for the next section.
// Runs only on screen with the tab visible; DPR ≤ 1.75; reduced motion: a still frame that fades as the page scrolls.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { WORDS } from "../../v7/private/Cycle";
import { BLOCKS, CIPHER, PHRASES, atlas, ci, field, glyphs } from "./ascii";
import { type VaultU, floorMaterial, glassMaterial, glowTexture, metalMaterial, vaultUniforms } from "./materials";

export type VaultScene = { setProgress(p: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; copy: HTMLElement | null };
export type Opts = { reduced: boolean; mat: "glass" | "metal"; exit: "seal" | "cipher" };

/* the vault (world units; the paper is y = 0, the vault stands at the origin) */
const HB = 1.3, BH = 1.62, WALL = 0.24, BASE = 0.26;      // the body: half width, height, wall and floor thickness
const LH = 1.36, LT = 0.34, GAP = 0.035;                  // the lid: half width, thickness, the seam
const SLOT = { y: 0.62, hx: 0.68, hy: 0.085 };            // the slot, on the left face (+z)
const CORE = new THREE.Vector3(0, 0.8, 0);
const CEN = new THREE.Vector3(0, 1.0, 0);                 // the vault's middle: the camera looks at it, the seal gathers there
const TOP = BH + GAP + LT;
const CYCLE = 8, LOOP_AT = 1.5;
const ISO_EL = Math.atan(1 / Math.SQRT2);
const BACK = 1, BODY = 2, LID = 3, FRONT = 4;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const p2IO = (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));
const hash = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

export async function mount(canvas: HTMLCanvasElement, els: Els, opts: Opts): Promise<VaultScene> {
  const rm = opts.reduced, glass = opts.mat === "glass", cipherExit = opts.exit === "cipher";
  const { hp, art, wrap } = els;
  const lite = Math.min(window.innerWidth, window.screen?.width || 9999) < 1000;
  const tex = await atlas();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
  const pr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pr);
  renderer.setClearColor("#f5f5f5", 1);
  renderer.autoClear = false;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const GREEN = new THREE.Color("#00dc8d"), INK = new THREE.Color("#111111"), DEEP = new THREE.Color("#078a58"), HOT = new THREE.Color("#c8ffe6");
  const on = <T extends THREE.Object3D>(o: T, layer: number, order = 0) => { o.layers.set(layer); o.renderOrder = order; scene.add(o); return o; };

  /* the passes' pictures: what's behind the glass (A), then A with the body's glass over it (B); the lid samples B */
  const rtOpt = { type: THREE.HalfFloatType, samples: lite ? 0 : 4 } as const;
  const rtA = new THREE.WebGLRenderTarget(1, 1, rtOpt), rtB = new THREE.WebGLRenderTarget(1, 1, rtOpt);
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, uGrain: { value: 0 }, uSeed: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float uGrain, uSeed; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb;
        c += (fract(sin(dot(vUv * 1000.0, vec2(12.9898, 78.233)) + uSeed) * 43758.5453) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const fsq = new FullScreenQuad(copyMat);

  /* the vault: body and lid, each its own uniforms (its own box) */
  const UB = vaultUniforms(), UL = vaultUniforms();
  for (const U of [UB, UL]) { U.tAtlas.value = tex; U.uSlotC.value.set(0, SLOT.y, HB); U.uSlotH.value.set(SLOT.hx, SLOT.hy); }
  UB.tBack.value = rtA.texture; UL.tBack.value = rtB.texture;
  UB.uHollow.value = glass ? 1 : 0; UL.uLid.value = 1; UL.uSlotH.value.set(0, 0);
  const mkMat = (U: VaultU) => { const m = glass ? glassMaterial(U) : metalMaterial(U); m.transparent = true; return m; };
  const vault = new THREE.Group(); scene.add(vault);
  const bodyGeo = new RoundedBoxGeometry(HB * 2, BH, HB * 2, 6, 0.07); bodyGeo.computeBoundingBox();
  const lidGeo = new RoundedBoxGeometry(LH * 2, LT, LH * 2, 6, 0.07); lidGeo.computeBoundingBox();
  const bodyMat = mkMat(UB), lidMat = mkMat(UL);
  const body = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(bodyGeo, bodyMat); body.layers.set(BODY); vault.add(body);
  const lid = new THREE.Mesh(lidGeo, lidMat); lid.layers.set(LID); vault.add(lid);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const bbB = new THREE.Box3(), bbL = new THREE.Box3();

  /* behind the glass: the paper's light under the vault, the floor's characters, the core, the cavity's light */
  const floorMat = floorMaterial(glass);
  const floor = on(new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorMat), BACK, 0); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.001;
  const fld = field(tex, lite ? { dx: 0.2, dz: 0.36, ex: 8, ez: 8 } : { dx: 0.15, dz: 0.27, ex: 9, ez: 9 });
  on(fld.mesh, BACK, 1);
  fld.mat.uniforms.uFoot.value.set(HB + 0.05, HB + 0.05); fld.mat.uniforms.uUnder.value = glass ? 0.8 : 0;
  const glowTex = glowTexture();
  const sprite = (layer: number, order: number, scale: number, color = GREEN) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); return on(s, layer, order);
  };
  const coreMat = new THREE.MeshBasicMaterial({ color: "#eafff5", transparent: true });
  const core = on(new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.36, 0.36, 3, 0.04), coreMat), BACK, 2);
  core.visible = glass;
  const coreGlow = sprite(BACK, 3, 1.6); coreGlow.visible = glass;

  /* the glyphs: the ribbons, the bursts, the ciphered cloud inside. One set, seen twice: outside the slot's face (front, over the glass) and inside
     it (behind the glass, refracted) */
  const G = glyphs(lite ? 900 : 1400, tex);
  const gFront = on(G.twin(1), FRONT, 5);
  const gBack = on(G.twin(-1), BACK, 4); gBack.visible = glass;
  const gMats = [gFront.material as THREE.ShaderMaterial, gBack.material as THREE.ShaderMaterial];

  /* the proof: a small green cube out of the port, its glow; the seal cube; the landing's flash */
  const cubeMat = (k: number) => new THREE.ShaderMaterial({
    transparent: true, uniforms: { uC: { value: GREEN.clone() }, uFlat: { value: 0 }, uA: { value: 1 } },
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uFlat, uA; varying vec3 vN;
      void main(){ vec3 n = normalize(vN); float s = n.y > 0.5 ? 1.12 : n.x > 0.5 ? 0.8 : 0.93;
        gl_FragColor = vec4(uC * mix(s * ${k.toFixed(2)}, 1.0, uFlat), uA);
        #include <colorspace_fragment>
      }`,
  });
  const proofMat = cubeMat(1);
  const proof = on(new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.2, 0.2, 2, 0.02), proofMat), FRONT, 6);
  const proofGlow = sprite(FRONT, 7, 1.1);
  const sealMat = cubeMat(1);
  const seal = on(new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.05), sealMat), FRONT, 8); seal.visible = false;
  const flash = sprite(FRONT, 9, 1); flash.visible = false;
  const seamGlow = sprite(FRONT, 6, 3.2); seamGlow.visible = false;

  /* the fit: the canvas covers the hero; the vault sits in .hp__art, ~0.84 of its width (≤ 0.7 of its height), its middle a little left of centre */
  let W = 1, H = 1, ppu = 100, cx = 0, cy = 0, raf = 0;
  const target = CEN.clone();
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    rtA.setSize(Math.round(W * pr), Math.round(H * pr)); rtB.setSize(Math.round(W * pr), Math.round(H * pr));
    // the vault's extent on screen at 1 px per unit (true isometric): (2·LH·√2) wide, LH·√2·2·sin(el) + TOP·cos(el) tall
    const w0 = LH * 2 * Math.SQRT2, h0 = LH * 2 * Math.SQRT2 * Math.sin(ISO_EL) + TOP * Math.cos(ISO_EL);
    const side = aw < W * 0.8;   // desktop: the art beside the copy; phones: under it, the hero's width
    ppu = side ? Math.min((aw * 0.74) / w0, (ah * 0.62) / h0) : Math.min((aw * 0.66) / w0, (ah * 0.6) / h0);
    cx = ax + aw * (side ? 0.55 : 0.5); cy = ay + ah * (side ? 0.5 : 0.52);
    // the floor's characters fade out before the copy (desktop: at the art box's left edge); the ribbons run on under the paragraph, to a third in
    fld.mat.uniforms.uArtL.value = side ? (ax / W) * 2 - 1 : -2;
    for (const m of gMats) m.uniforms.uArtL.value = side ? -0.5 : -2;
    fld.mat.uniforms.uRes.value.set(W, H);
    for (const U of [UB, UL]) { U.uRes.value.set(W * pr, H * pr); U.uPxU.value = ppu * pr; }
    if (rm || !raf) draw();
  };
  const setCam = (az: number, el: number) => {
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(40).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.left = -cx / ppu; camera.right = (W - cx) / ppu; camera.top = cy / ppu; camera.bottom = -(H - cy) / ppu;
    camera.near = 1; camera.far = 90;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* the headline's words (v7's Cycle; read only): each word sends one more ribbon carrying it; "by design" (the last) makes the vault charge */
  let t = 0, loopT = rm ? 2.5 : 0, wordIdx = -1, wordAt = -99;   // reduced motion: one still frame, the ribbons at the slot
  const bursts: { text: string; t0: number; lane: number }[] = [];
  const cy0 = hp.querySelector(".ph__cy");
  const readWord = () => {
    if (!cy0) return;
    const ws = cy0.querySelectorAll(".ph__w");
    let i = -1; ws.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    wordIdx = i;
    if (i < 0 || rm) return;
    if (i === ws.length - 1) wordAt = t + 0.6;   // the charge peaks as the square pops (0.77 s after the word)
    bursts.push({ text: WORDS[i] ?? "", t0: t, lane: [0.22, -0.24][i % 2] });
    if (bursts.length > 4) bursts.shift();
  };
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* the cipher exit's overlay: a 2D canvas over the hero (and its copy) that exists only while the wave runs */
  let ov: HTMLCanvasElement | null = null, ox: CanvasRenderingContext2D | null = null;
  const inks: HTMLCanvasElement[] = [];
  const tinted = (css: string) => {
    const src = tex.image as HTMLCanvasElement, c = document.createElement("canvas"); c.width = src.width; c.height = src.height;
    const x = c.getContext("2d")!; x.drawImage(src, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = css; x.fillRect(0, 0, c.width, c.height);
    return c;
  };
  const overlay = (show: boolean) => {
    if (show && !ov) {
      if (!inks.length) inks.push(tinted("#111111"), tinted("#00dc8d"));
      ov = document.createElement("canvas");
      Object.assign(ov.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", zIndex: "3", pointerEvents: "none" });
      ov.setAttribute("aria-hidden", "true");
      hp.appendChild(ov); ox = ov.getContext("2d");
    } else if (!show && ov) { ov.remove(); ov = null; ox = null; }
  };
  const setWaveCss = (r: number, x: number, y: number) => {
    if (r < 0) { if (hp.hasAttribute("data-j-wave")) { hp.removeAttribute("data-j-wave"); hp.style.removeProperty("--j-r"); } return; }
    const c = els.copy?.getBoundingClientRect(), h = hp.getBoundingClientRect();
    hp.setAttribute("data-j-wave", "");
    hp.style.setProperty("--j-x", `${(x - (c ? c.left - h.left : 0)).toFixed(1)}px`);
    hp.style.setProperty("--j-y", `${(y - (c ? c.top - h.top : 0)).toFixed(1)}px`);
    hp.style.setProperty("--j-r", `${r.toFixed(1)}px`);
  };

  /* state */
  let prog = 0, shown = 0, lastOpacity = "";
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const tmp = new THREE.Vector3(), coreW = new THREE.Vector3(), camR = new THREE.Vector3(), camU = new THREE.Vector3();
  const vX = new THREE.Vector3(), vY = new THREE.Vector3(), col = new THREE.Color();
  const sqPx = { x: 0, y: 0, s: 12 };
  const readSq = () => {
    const sq = hp.querySelector<HTMLElement>(".ph__sq");
    const hr = hp.getBoundingClientRect();
    if (!sq) { sqPx.x = W * 0.42; sqPx.y = H * 0.38; sqPx.s = 14; return; }
    const r = sq.getBoundingClientRect();
    sqPx.x = r.left - hr.left + r.width / 2; sqPx.y = r.top - hr.top + r.height / 2; sqPx.s = Math.max(4, r.width);
  };
  const toScreen = (v: THREE.Vector3) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, z: tmp.z }; };

  /** one glyph of a ribbon at signed distance d from the slot's face (d > 0 outside), j its place in the text */
  const ADV = 0.112, GS = 0.2;
  const ribbonGlyph = (ch: string, d: number, lane: number, j: number, seed: number, a: number, scr: number) => {
    let c = ci(ch);
    if (c < 0) return;
    const sc = clamp(Math.max(1 - (d + 0.12) / 0.5, scr));           // scrambles over the last half unit before the face (or as the exit scrambles it)
    let x = lane, y = SLOT.y, z = HB + d, al = a;
    if (sc > 0) {
      const k = Math.floor(t * (d < 0 ? 7 : 16) + seed * 13 + j * 3.1);
      if (hash(k, j + seed) < sc * 1.1) c = d < -0.05 ? CIPHER[Math.floor(hash(k * 0.7, j) * CIPHER.length)] : (hash(k, 2) < 0.4 ? BLOCKS[Math.floor(hash(k, j) * 4)] : CIPHER[Math.floor(hash(k * 1.3, j) * CIPHER.length)]);
    }
    col.copy(INK).lerp(GREEN, smooth(0.25, 0.85, sc));
    if (d < 0) {
      // inside: carried on toward the core, settling to its height, fading into its light
      const u = clamp(-d / 1.6);
      z = HB + d * (1 - u * 0.25); y = lerp(SLOT.y, CORE.y + Math.sin(j * 1.7 + seed) * 0.25, smooth(0, 1, u)); x = lane * (1 - u * 0.7);
      al *= (1 - smooth(0.45, 1, u)) * 0.95;
      col.copy(DEEP).lerp(GREEN, u);
    } else {
      al *= 0.8 * (1 - smooth(3.4, 5.2, d)) + 0.1 * smooth(0.25, 0.85, sc);
    }
    vX.set(0, 0, -GS); vY.set(0, GS, 0);   // in the plane facing +x: reads along -z, the way it travels (up and right on screen)
    G.put(x, y, z, vX, vY, c, col, al);
  };

  const place = () => {
    const p = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 0 : smooth(1.4, 2.0, ti);
    const phi = loopT % CYCLE;
    const ex = 1 - smooth(0, 0.14, p);

    /* the loop's beats */
    const crossing = bump(phi, 1.7, 2.1, 4.3, 4.8) * L;
    const wordCharge = rm ? 0 : gauss(t, wordAt, 0.45);
    const charge = Math.max(bump(phi, 4.35, 4.95, 5.25, 5.95) * L, wordCharge) * ex;
    const release = bump(phi, 5.45, 5.7, 7.3, 7.95) * L * ex;
    const settle = rm ? 0 : gauss(ti, 1.45, 0.22);

    /* the exits */
    const close = sineIO(p / 0.22);                       // the lid closes tight, everything outside is drawn in
    const deep = sineIO((p - 0.12) / 0.3);                // inside: fully ciphered; the glass deepens to green
    const s1 = cipherExit ? 0 : sineIO((p - 0.22) / 0.26); // seal: the vault compresses into a cube
    const s2 = cipherExit ? 0 : p2IO((p - 0.5) / 0.28);    // seal: the cube's flight
    const land = cipherExit ? 0 : bump(p, 0.74, 0.78, 0.8, 0.88);
    const wv = cipherExit ? sineIO((p - 0.2) / 0.55) : 0; // cipher: the wave's front, 0 → past the far corner

    /* the camera: in from a hair closer and turned (intro); a 1° drift at rest */
    const ci0 = rm ? 1 : outExpo((ti + 0.05) / 1.5);
    const drift = L * ex;
    const az = Math.PI / 4 + 0.06 * (1 - ci0) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.03 * (1 - ci0) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.006 * drift;
    setCam(az, el);
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    const view = tmp.set(0, 0, -1).applyQuaternion(camera.quaternion);
    UB.uView.value.copy(view); UL.uView.value.copy(view);

    /* the vault: the body rises a hair into place, the lid settles on it; at the charge the lid lifts a hair; the seal compresses it into a cube */
    const bIn = rm ? 1 : outExpo((ti - 0.05) / 1.0), lIn = rm ? 1 : outExpo((ti - 0.22) / 1.0);
    const fadeB = rm ? 1 : outQuart((ti - 0.05) / 0.5), fadeL = rm ? 1 : outQuart((ti - 0.22) / 0.5);
    body.position.set(0, BH / 2 - 0.22 * (1 - bIn), 0);
    const lift = charge * 0.075 + Math.sin((phi / CYCLE) * Math.PI * 2) * 0.006 * L * ex;
    lid.position.set(0, BH + GAP * (1 - close) + LT / 2 + 0.34 * (1 - lIn) + lift * (1 - close), 0);
    const sq = s1;
    vault.scale.set(lerp(1, 1.4 / (LH * 2), sq), lerp(1, 1.4 / TOP, sq), lerp(1, 1.4 / (LH * 2), sq));
    vault.position.set(0, CEN.y - (vault.scale.y * TOP) / 2 - (CEN.y - TOP / 2) * (1 - sq), 0);   // compresses round CEN
    vault.updateMatrixWorld(true);
    bbB.copy(bodyGeo.boundingBox!).applyMatrix4(body.matrixWorld);
    bbL.copy(lidGeo.boundingBox!).applyMatrix4(lid.matrixWorld);
    UB.uOMin.value.copy(bbB.min); UB.uOMax.value.copy(bbB.max);
    UL.uOMin.value.copy(bbL.min); UL.uOMax.value.copy(bbL.max);
    // the hollow: walls WALL thick, the floor BASE, open at the top (past the body's top: the lid closes it)
    UB.uIMin.value.set(bbB.min.x + WALL * vault.scale.x, bbB.min.y + BASE * vault.scale.y, bbB.min.z + WALL * vault.scale.z);
    UB.uIMax.value.set(bbB.max.x - WALL * vault.scale.x, bbB.max.y + 2, bbB.max.z - WALL * vault.scale.z);
    UB.uHollow.value = glass && sq < 0.98 ? 1 : 0;
    UB.uSlotC.value.set(0, bbB.min.y + SLOT.y * vault.scale.y, bbB.max.z);
    UB.uSlotH.value.set(SLOT.hx * vault.scale.x * (1 - smooth(0.5, 0.9, deep)), SLOT.hy * vault.scale.y * (1 - smooth(0.5, 0.9, deep)));
    UB.uFade.value = fadeB; UL.uFade.value = fadeL;
    bodyMat.transparent = lidMat.transparent = fadeB < 0.999 || fadeL < 0.999;
    const coreWorld = coreW.copy(CORE).applyMatrix4(vault.matrixWorld);
    const glow = (0.18 + charge * 0.9 + settle * 0.7 + crossing * 0.18) * (rm ? 1 : outQuart((ti - 0.3) / 0.6)) * (1 - deep * 0.6) + deep * 0.4;
    for (const U of [UB, UL]) {
      U.uCore.value.copy(coreWorld); U.uGlow.value = glow; U.uGreen.value = deep * (cipherExit ? 0.5 : 1) + s1 * 0.2;
      U.uT.value = loopT; U.uVent.value = charge * 0.8 + settle * 0.9 + deep * 0.6; U.uVentY.value = lerp(-0.6, TOP + 0.6, clamp((phi - 2.0) / 2.6)) * (crossing > 0.01 ? 1 : 0) + (crossing > 0.01 ? 0 : -9);
    }
    UB.uSlotGlow.value = (crossing * 0.9 + settle * 0.5) * ex + close * 0.3 * (1 - deep);
    UL.uPort.value = release * 0.9 + charge * 0.4 + settle * 0.4;

    /* the floor's light, the floor's characters */
    const fu = fld.mat.uniforms;
    fu.uT.value = loopT + Math.max(0, ti) * 0.4; fu.uIntro.value = rm ? 1 : outQuart((ti - 0.0) / 1.6);
    fu.uIn.value = cipherExit ? close * 0.25 : sineIO(p / 0.4);
    const ru = clamp((phi - 5.6) / 2.2);
    fu.uRip.value.set(lerp(1.6, 8.5, outQuart(ru)), release * Math.sin(Math.PI * ru) * 0.9);
    floorMat.uniforms.uT.value = loopT; floorMat.uniforms.uGlow.value = charge * 0.5 + settle * 0.4;
    floorMat.uniforms.uA.value = (rm ? 1 : outQuart((ti - 0.1) / 0.8)) * (1 - smooth(0.1, 0.45, s1 + (cipherExit ? 0 : deep * 0.4)));
    floorMat.uniforms.uHalf.value.set(HB * vault.scale.x, HB * vault.scale.z);

    /* the core and the cavity's light (glass) */
    core.position.copy(coreWorld); core.position.y += Math.sin((phi / CYCLE) * Math.PI * 2) * 0.03 * L + charge * 0.05;
    core.scale.copy(vault.scale);
    core.rotation.y = loopT * 0.15;
    coreMat.color.set("#f2fff9").lerp(GREEN, clamp(0.2 + charge * 0.7 + deep * 0.6));
    coreMat.opacity = (rm ? 1 : outQuart((ti - 0.25) / 0.6));
    coreMat.opacity *= 1 - smooth(0.3, 0.45, s1);
    core.visible = glass && coreMat.opacity > 0.01;
    (coreGlow.material as THREE.SpriteMaterial).opacity = (0.16 + charge * 0.4 + settle * 0.25) * coreMat.opacity;
    coreGlow.position.copy(core.position); coreGlow.scale.setScalar(1.1 * (1 + charge * 0.3) * vault.scale.x);
    coreGlow.visible = core.visible;

    /* the glyphs */
    G.begin();
    const inA = rm ? 1 : outQuart((ti - 0.5) / 0.8);
    const pull = cipherExit ? 0 : close * 6;   // seal: everything outside is drawn in through the slot
    const scr = cipherExit ? deep : 0;      // cipher: it scrambles where it is, then the wave takes it
    const gone = cipherExit ? 1 - smooth(0.22, 0.42, p) : 1 - smooth(0.2, 0.3, p);
    // the loop's ribbons: three a cycle, their heads at the slot at 1.6, 2.35, 3.1 s into it (absolute time: the cycles run on seamlessly)
    const V = 1.45, k0 = Math.floor(loopT / CYCLE);
    for (let k = k0 - 1; k <= k0 + 1; k++) for (let i = 0; i < 3; i++) {
      const text = PHRASES[(((k * 3 + i) % PHRASES.length) + PHRASES.length) % PHRASES.length];
      const tA = k * CYCLE + 1.6 + i * 0.75;
      const head = (tA - loopT) * V - pull * (1 + i * 0.3);
      const lane = [0.44, -0.02, -0.46][i];
      if (head > 6 || head + text.length * ADV < -1.7) continue;
      for (let j = 0; j < text.length; j++) ribbonGlyph(text[j], head + (text.length - 1 - j) * ADV, lane, j, k * 3 + i, inA * gone, scr);
    }
    // the words' ribbons
    for (const b of bursts) {
      const head = 2.6 - (t - b.t0) * 2.1 - pull;
      if (head + b.text.length * ADV < -1.7) continue;
      for (let j = 0; j < b.text.length; j++) ribbonGlyph(b.text[j], head + (b.text.length - 1 - j) * ADV * 1.05, b.lane, j, 50 + j, gone, scr);
    }
    // inside (glass): columns of ciphered characters rising slowly round the core
    if (glass) {
      const cs = 0.16, lit = 0.3 + crossing * 0.25 + charge * 0.45 + settle * 0.3 + deep * 0.4;
      for (let cx2 = 0; cx2 < 4; cx2++) for (let cz = 0; cz < 4; cz++) {
        const gx = -0.72 + cx2 * 0.48, gz = -0.72 + cz * 0.48, sd = cx2 * 4 + cz;
        const sp = 0.12 + hash(sd, 5) * 0.12;
        for (let r = 0; r < 8; r++) {
          const yy = (((r / 8 + loopT * sp * 0.12 + hash(sd)) % 1) + 1) % 1;
          const y = BASE + 0.12 + yy * (BH - BASE - 0.2);
          const kk = Math.floor(loopT * (2 + hash(sd, r) * 5) + r * 7 + sd);
          const c = CIPHER[Math.floor(hash(kk, sd + r) * CIPHER.length)];
          const near = Math.exp(-Math.pow((y - CORE.y) / 0.6, 2)) * 0.5;
          const a = lit * (0.55 + near) * Math.sin(Math.PI * yy) * coreMat.opacity * (1 - s1);
          tmp.set(gx, y, gz).applyMatrix4(vault.matrixWorld);
          vX.copy(camR).multiplyScalar(cs * vault.scale.x); vY.copy(camU).multiplyScalar(cs * vault.scale.y);
          // light inside: green glyphs, the ones near the core hot (mint white) as it charges
          const hot = clamp(near * (charge * 1.6 + settle) + (hash(kk, 3) > 0.72 ? 0.8 : 0));
          col.copy(DEEP).lerp(HOT, hot);
          G.put(tmp.x, tmp.y, tmp.z, vX, vY, c, col, Math.min(1, a * (1.5 + hot)));
        }
      }
    }
    G.end();
    for (const m of gMats) m.uniforms.uFace.value = bbB.max.z - 0.002;

    /* the proof: out of the port, up, then gone; a ✓ of light round it */
    const pu = clamp((phi - 5.6) / 2.1);
    const pa = release * smooth(0, 0.06, pu) * (1 - smooth(0.7, 1, pu));
    const lidTop = bbL.max.y;
    proof.visible = pa > 0.01;
    proof.position.set(0, lidTop - 0.1 + outQuart(pu / 0.5) * 0.45 + pu * 0.55, 0);
    proof.rotation.y = pu * 0.6;
    proofMat.uniforms.uA.value = pa;
    proofGlow.position.copy(proof.position); proofGlow.visible = proof.visible;
    (proofGlow.material as THREE.SpriteMaterial).opacity = pa * 0.5;
    // the proof's cube rises out of the port: hidden below the lid's top
    proof.scale.setScalar(clamp((proof.position.y + 0.1 - lidTop) / 0.2) * 0.999 + 0.001);

    /* the seam flash as the lid locks (exit) */
    const seamA = gauss(p, 0.2, 0.05) * (1 - s1);
    seamGlow.visible = seamA > 0.01;
    seamGlow.position.set(0, bbB.max.y + 0.01, 0);
    (seamGlow.material as THREE.SpriteMaterial).opacity = seamA * 0.45;

    /* the seal: the cube (the vault compressed) turns into one green cube that flies to the h1's square */
    vault.visible = cipherExit ? p < 0.8 : s1 < 0.999 && p < 0.99;   // (cipher: the wave has taken it all by 0.75)
    seal.visible = !cipherExit && s1 > 0.98 && p < 0.86;
    if (seal.visible || land > 0.01) {
      readSq();
      const c0 = toScreen(tmp.copy(CEN));
      const px = lerp(c0.x, sqPx.x, s2), py = lerp(c0.y, sqPx.y, s2) - Math.sin(Math.PI * s2) * H * 0.08;
      seal.position.set((px / W) * 2 - 1, 1 - (py / H) * 2, c0.z).unproject(camera);
      const side0 = 1.4 * ppu, side = Math.exp(lerp(Math.log(side0), Math.log(sqPx.s), s2));
      seal.scale.setScalar(side / ppu);
      seal.quaternion.identity().slerp(camera.quaternion, s2);
      sealMat.uniforms.uFlat.value = smooth(0.55, 1, s2);
      sealMat.uniforms.uA.value = 1 - smooth(0.82, 0.86, p);
      flash.visible = land > 0.01;
      flash.position.copy(seal.position);
      flash.scale.setScalar((sqPx.s * 5.5) / ppu * (0.7 + land * 0.5));
      (flash.material as THREE.SpriteMaterial).opacity = land * 0.55;
    } else flash.visible = false;

    /* the cipher wave: its front (screen px) from the vault's middle out past the hero's far corner */
    const wc = toScreen(tmp.copy(CEN).applyMatrix4(vault.matrixWorld));
    const rMax = Math.hypot(Math.max(wc.x, W - wc.x), Math.max(wc.y, H - wc.y)) + 260;
    const R = cipherExit && p > 0.2 ? wv * rMax - 60 : -1;
    const wave = new THREE.Vector4(wc.x * pr, (H - wc.y) * pr, R * pr, 13 * pr);
    UB.uWave.value.copy(wave); UL.uWave.value.copy(wave); floorMat.uniforms.uWave.value.copy(wave);
    fu.uWaveC.value.set(wc.x, H - wc.y); fu.uWaveR.value = R;
    const goneIn = R > 0 ? 1 - smooth(40, 240, R) : 1;
    if (glass && R > 0) { coreMat.opacity *= goneIn; (coreGlow.material as THREE.SpriteMaterial).opacity *= goneIn; }
    gBack.visible = glass && goneIn > 0.01 && vault.visible;
    gFront.visible = vault.visible || seal.visible;
    core.visible = core.visible && vault.visible; coreGlow.visible = core.visible;
    fld.mesh.visible = floor.visible = vault.visible || seal.visible;
    if (cipherExit && !rm) drawWave(R, wc.x, wc.y, rMax);
    else overlay(false);

    /* nothing past the seal; under reduced motion the canvas just fades */
    const op = (rm ? 1 - smooth(0, 0.6, shown) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };

  /** the wave's glyphs: a band of ciphered ASCII just behind the front, thinning out behind it; the copy is masked behind it (CSS, ./vault-j.css) */
  const drawWave = (R: number, x0: number, y0: number, rMax: number) => {
    const live = R > -1 && R < rMax - 80;   // the overlay exists only while the front is on screen
    overlay(live);
    setWaveCss(R > -1 ? R : -1, x0, y0);   // the copy stays masked once the wave has passed (it comes back as the wave runs back)
    if (!live || !ov || !ox) return;
    const dpr = Math.min(pr, 1.5);
    if (ov.width !== Math.round(W * dpr) || ov.height !== Math.round(H * dpr)) { ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr); }
    ox.setTransform(dpr, 0, 0, dpr, 0, 0);
    ox.clearRect(0, 0, W, H);
    const cs = 17, src = tex.image as HTMLCanvasElement, cell = src.width / 16;
    const k = Math.floor(t * 14), fade = 1 - smooth(rMax - 200, rMax, R);
    for (let gy = 0; gy * cs < H + cs; gy++) for (let gx = 0; gx * cs < W + cs; gx++) {
      const px = gx * cs + cs / 2, py = gy * cs + cs / 2;
      const d = Math.hypot(px - x0, py - y0) - R;               // < 0: behind the front
      if (d > 26 || d < -260) continue;
      const dens = d > 0 ? Math.exp(-Math.pow(d / 16, 2)) : Math.exp(-Math.pow(d / 110, 2)) * 0.9 + 0.1 * Math.exp(d / 60);
      const h = hash(gx * 13.1 + gy * 7.7, k * 0.37 + gx);
      if (h > dens * 0.95) continue;
      const g = hash(gx, gy + k) < 0.55 ? 1 : 0;
      const ch = hash(gy * 3.3, gx + k * 1.7) < 0.6 ? CIPHER[Math.floor(hash(gx + k, gy) * CIPHER.length)] : Math.floor(hash(gx * 1.3, gy + k) * 93);
      const a = Math.min(1, dens * 1.1) * (g ? 0.85 : 0.6) * fade;
      if (a < 0.03) continue;
      ox.globalAlpha = a;
      ox.drawImage(inks[g], (ch % 16) * cell, Math.floor(ch / 16) * cell, cell, cell, px - cs * 0.62, py - cs * 0.62, cs * 1.24, cs * 1.24);
    }
    ox.globalAlpha = 1;
  };

  function draw() {
    place();
    // A: behind the glass
    renderer.setRenderTarget(rtA); renderer.clear(true, true, false);
    camera.layers.set(BACK); renderer.render(scene, camera);
    // B: A, the body over it
    renderer.setRenderTarget(rtB); renderer.clear(true, true, false);
    copyMat.uniforms.t.value = rtA.texture; copyMat.uniforms.uGrain.value = 0; fsq.render(renderer);
    camera.layers.set(BODY); renderer.render(scene, camera);
    // the screen: B, the body's depth, the lid over it, what's in front
    renderer.setRenderTarget(null); renderer.clear(true, true, false);
    copyMat.uniforms.t.value = rtB.texture; copyMat.uniforms.uGrain.value = 0.01; copyMat.uniforms.uSeed.value = (copyMat.uniforms.uSeed.value + 0.618) % 7; fsq.render(renderer);
    body.material = depthOnly; camera.layers.set(BODY); renderer.render(scene, camera); body.material = bodyMat;
    camera.layers.set(LID); renderer.render(scene, camera);
    camera.layers.set(FRONT); renderer.render(scene, camera);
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

  fit();
  renderer.compile(scene, camera);
  draw();
  canvas.style.opacity = "1"; lastOpacity = "1";
  readWord();
  go();

  return {
    setProgress(p: number) {
      prog = clamp(p);
      if (rm || !raf) { shown = prog; draw(); }
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); mo?.disconnect(); document.removeEventListener("visibilitychange", vis);
      overlay(false); setWaveCss(-1, 0, 0);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry && !(o instanceof THREE.Sprite)) mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of mats) mt.dispose();
      });
      [bodyMat, lidMat, depthOnly, copyMat].forEach((m) => m.dispose());
      bodyGeo.dispose(); lidGeo.dispose(); G.dispose(); fld.dispose(); fsq.dispose();
      glowTex.dispose(); tex.dispose(); rtA.dispose(); rtB.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
