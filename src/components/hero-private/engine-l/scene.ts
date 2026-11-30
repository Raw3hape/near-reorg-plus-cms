// Hero study "Engine L": privacy as a cipher machine, in three.js. An isometric encryption machine (Enigma meets server, drawn like the site's
// technical isometrics: ./machine.ts, ~90 parts outlined in thin ink, ./parts.ts) stands on the paper: a reel of paper tape printed with legible
// things a person would rather keep private ("send 12 NEAR to alice.near", "prompt: draft my will"…) feeds into its mouth; five rotor drums with
// ASCII engraved on their rims step like an Enigma's; the ciphered stream crosses a glass conduit into a sealed chamber with the green core; one
// green proof cube drops out of the side onto a conveyor tray. ASCII is the material (./ascii.ts): the tape, the rims, the terminal on the feeder
// (in → half scrambled → ciphered), the labels engraved on the plinth and modules, the stream, the ciphered cloud round the core, the floor.
// Two materials (./materials.ts): `glass`, paper-white satin bodies with clear thick NEAR-green glass for the privacy parts (the hood, the conduit,
// the chamber); `metal`, brushed aluminium and graphite with the engraving lit green and green light in the slots. The canvas covers the whole
// hero (.hp) so nothing is clipped; an orthographic true-isometric camera puts the machine in .hp__art.
//   1 · Intro (≈1.8 s): the floor's characters spread out; module by module the machine rises from its outlined footprint (plinth, chamber, rotor
//       bank, feeder, drive, conduit, tray, reel), the tape unrolls into the mouth, the satellites pop in, the core lights, one settle pulse.
//   2 · Loop (one 8 s master cycle): 0–2.3 s INFLOW, the tape runs in faster; 2–4.6 s CROSSING, the rotors step one after another (each one's top
//       letter lights), the terminal scrambles, the stream crosses the conduit; 4.4–5.9 s CHARGE, the core and the fin gaps glow, the glass lights;
//       5.5–8 s RELEASE, the proof slides out of the slot, drops on the tray, rides the rollers and lifts away, a ripple runs over the floor.
//       Underneath: the gears turn, the reel turns, the satellites bob, the floor re-rolls, a 1° camera drift. Each word of the headline (v7's
//       Cycle, read through the DOM) is stamped onto the tape (and the terminal) and jogs it in; "by design" makes the core charge.
//   3 · Exit (setProgress 0 → 1 over the hold), `?exit=`:
//       seal (default): the reel is drawn in to the mouth, the satellites fly home, the rotors lock (all their top letters green), the tray folds
//       into the output; the modules slide in toward the chamber, the glass deepens to green, the machine compresses round the core into one green
//       cube that travels to the h1's square (.ph__sq) and lands with a soft flash; then only the h1's square remains. Phones: it lands on the square
//       only if the square is on screen, else it shrinks in place; its path never leaves the viewport.
//       cipher: the machine locks, then a wave of ciphered ASCII runs out from it across the hero (./cipher.ts, a fixed overlay only while it
//       runs): behind its front the machine drops out cell by cell, the floor goes, the copy is masked away; it reaches the far corner as the hold
//       ends, and its fringe then rides the hero's bottom edge, so the next section comes in right behind it.
// Runs only on screen with the tab visible; DPR ≤ 1.75; reduced motion: a still frame that fades as the page scrolls.
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { WORDS } from "../../v7/private/Cycle";
import { BLOCKS, CIPHER, PHRASES, atlas, ci, field, glyphs } from "./ascii";
import { cipherOverlay } from "./cipher";
import { BANK, CHAMBER, D, MOUTH, PLINTH, SPOOL, TRAY, buildMachine } from "./machine";
import { coreMaterial, floorMaterial, glowTexture, shared } from "./materials";
import { LAYER, kit } from "./parts";

export type EngineScene = { setProgress(p: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; copy: HTMLElement | null };
export type Opts = { reduced: boolean; mat: "glass" | "metal"; exit: "seal" | "cipher" };

const CYCLE = 8, LOOP_AT = 1.6;
const ISO_EL = Math.atan(1 / Math.SQRT2), AZ = Math.PI / 4;
const ADV = 0.1, GS = 0.135;                                   // the tape's characters: advance and size
const RIM = 20;                                                // letters round a drum
const STEPS: number[][] = [[0.8, 2.0], [2.42], [2.84], [3.26], [3.68]];   // when each drum steps, in the cycle
const PIVOT = new THREE.Vector3(CHAMBER.x, D + 0.83, CHAMBER.z);           // the seal compresses round the chamber
const SEAL_K = 0.55;                                           // … to this scale (the chamber ≈ one unit), then the cube takes over

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const p2IO = (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const p3IO = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));
const hash = (a: number, b = 0) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

/** the tape's text: the phrases one after another, a gap between */
const TEXT = PHRASES.join("    ") + "    ";
/** each drum's alphabet round its rim (a fixed shuffle) */
const RIMS = [0, 1, 2, 3, 4].map((d) => {
  const a = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(hash(i, d + 3) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, RIM).map(ci);
});

export async function mount(canvas: HTMLCanvasElement, els: Els, opts: Opts): Promise<EngineScene> {
  const rm = opts.reduced, metal = opts.mat === "metal", cipherExit = opts.exit === "cipher";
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
  const GREEN = new THREE.Color("#00dc8d"), GREEN2 = new THREE.Color("#0bc883"), INK = new THREE.Color("#111111");
  const DEEP = new THREE.Color("#078a58"), HOT = new THREE.Color("#c8ffe6"), PALE = new THREE.Color("#e9ecea");
  const view0 = new THREE.Vector3(Math.sin(AZ) * Math.cos(ISO_EL), Math.sin(ISO_EL), Math.cos(AZ) * Math.cos(ISO_EL));

  /* the picture behind the front glass */
  const rtA = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 });
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: rtA.texture }, uGrain: { value: 0.01 }, uSeed: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float uGrain, uSeed; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb;
        c += (fract(sin(dot(vUv * 1000.0, vec2(12.9898, 78.233)) + uSeed) * 43758.5453) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const fsq = new FullScreenQuad(copyMat);
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });

  /* the machine */
  const S = shared();
  S.tBack.value = rtA.texture;
  const K = kit(S, metal, view0);
  const root = new THREE.Group(); scene.add(root);
  const M = buildMachine(K, root);
  const coreMat = K.keep(coreMaterial(S));
  const core = K.solid(new THREE.BoxGeometry(0.44, 0.44, 0.44), coreMat);
  core.position.set(CHAMBER.x, CHAMBER.y, CHAMBER.z); M.chamber.add(core);
  K.edges(core, core.geometry, K.glassInk, LAYER.BACK);

  /* the paper, its characters */
  const floorMat = K.keep(floorMaterial(S, metal));
  floorMat.uniforms.uHalf.value.set(PLINTH.hx, PLINTH.hz); floorMat.uniforms.uC.value.set(PLINTH.cx, PLINTH.cz);
  floorMat.uniforms.uSpots.value[0].set(0, SPOOL.z, 0.42, 0.31);
  floorMat.uniforms.uSpots.value[1].set(2.38, CHAMBER.z, 0.05, 0.24);
  const floor = new THREE.Mesh(K.keep(new THREE.PlaneGeometry(40, 40)), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.layers.set(LAYER.BACK); floor.renderOrder = 0; scene.add(floor);
  const fld = field(tex, lite ? { dx: 0.22, dz: 0.38, ex: 9, ez: 9 } : { dx: 0.16, dz: 0.28, ex: 10, ez: 10 });
  fld.mesh.layers.set(LAYER.BACK); fld.mesh.renderOrder = 1; scene.add(fld.mesh);
  const fu = fld.mat.uniforms;
  fu.uFoot.value.set(PLINTH.hx + 0.12, PLINTH.hz + 0.12); fu.uFootC.value.set(PLINTH.cx, PLINTH.cz); fu.uA.value = metal ? 0.16 : 0.14;

  /* light: the core's glow (behind the glass), the proof's, the landing flash */
  const glowTex = glowTexture();
  const sprite = (layer: number, order: number, scale: number, color = GREEN) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); s.layers.set(layer); s.renderOrder = order; scene.add(s); return s;
  };
  const coreGlow = sprite(LAYER.BACK, 6, 1.8);
  const proofGlow = sprite(LAYER.FRONT, 7, 0.8);
  const flash = sprite(LAYER.FRONT, 9, 1); flash.visible = false;

  /* the proof (a small green cube with green edges), the seal cube */
  const cubeMat = () => K.keep(new THREE.ShaderMaterial({
    transparent: true, uniforms: { uC: { value: GREEN.clone() }, uFlat: { value: 0 }, uA: { value: 1 } },
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uFlat, uA; varying vec3 vN;
      void main(){ vec3 n = normalize(vN); float s = n.y > 0.5 ? 1.1 : n.x > 0.5 ? 0.8 : 0.93;
        gl_FragColor = vec4(uC * mix(s, 1.0, uFlat), uA);
        #include <colorspace_fragment>
      }`,
  }));
  const proofMat = cubeMat(); proofMat.transparent = false;
  const proof = K.solid(new THREE.BoxGeometry(0.18, 0.18, 0.18), proofMat); root.add(proof);
  K.edges(proof, proof.geometry, K.glassInk, LAYER.BACK);
  const sealMat = cubeMat();
  const seal = new THREE.Mesh(K.keep(new THREE.BoxGeometry(1, 1, 1)), sealMat);
  seal.layers.set(LAYER.FRONT); seal.renderOrder = 8; seal.visible = false; scene.add(seal);

  /* the glyphs */
  const G = glyphs(lite ? 700 : 1000, tex, S.uWave);
  G.mesh.layers.set(LAYER.BACK); G.mesh.renderOrder = 5; scene.add(G.mesh);

  /* the fit: the canvas covers the hero; the machine fills .hp__art (bleeding a little off the right on desktop) */
  let W = 1, H = 1, ppu = 100, cx = 0, cy = 0, raf = 0, desk = true;
  const target = new THREE.Vector3(), mid = new THREE.Vector2();
  const BOX = new THREE.Box3(new THREE.Vector3(-1.25, 0, -3.05), new THREE.Vector3(2.5, 1.95, 4.4));   // the plinth, the reel, the tray (not the satellites)
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    rtA.setSize(Math.round(W * pr), Math.round(H * pr));
    S.uRes.value.set(W * pr, H * pr);
    K.resolution(W * pr, H * pr, pr);
    // the box's extent at 1 px a unit, seen from the iso eye (its centre's offset from the middle of that extent too)
    BOX.getCenter(target);
    camera.position.copy(view0).multiplyScalar(40).add(target); camera.up.set(0, 1, 0); camera.lookAt(target); camera.updateMatrixWorld();
    const inv = camera.matrixWorldInverse, v = new THREE.Vector3();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? BOX.max.x : BOX.min.x, i & 2 ? BOX.max.y : BOX.min.y, i & 4 ? BOX.max.z : BOX.min.z).applyMatrix4(inv);
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
    }
    mid.set((x0 + x1) / 2, (y0 + y1) / 2);
    const side = aw < W * 0.8;   // desktop: the art beside the copy; phones: under it
    desk = side;
    ppu = side ? Math.min((aw * 1.05) / (x1 - x0), (ah * 0.84) / (y1 - y0)) : Math.min((aw * 1.04) / (x1 - x0), (ah * 0.84) / (y1 - y0));
    const ox = ax + aw * (side ? 0.535 : 0.5), oy = ay + ah * (side ? 0.53 : 0.55);
    cx = ox - mid.x * ppu; cy = oy + mid.y * ppu;
    fu.uArtL.value = side ? ((ax - aw * 0.02) / W) * 2 - 1 : -2;
    fu.uRes.value.set(W, H);
    if (rm || !raf) draw();
  };
  const setCam = (az: number, el: number) => {
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(40).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.left = -cx / ppu; camera.right = (W - cx) / ppu; camera.top = cy / ppu; camera.bottom = -(H - cy) / ppu;
    camera.near = 1; camera.far = 90;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* the headline's words (v7's Cycle; read only): each is stamped onto the tape and jogs it in; "by design" (the last) makes the core charge */
  let t = 0, loopT = rm ? 2.6 : 0, wordIdx = -1, wordAt = -99, off = 6.4, boostAt = -99, wordShow = "", wordShowAt = -99;
  const stamps: { text: string; i0: number; t0: number }[] = [];
  const cy0 = hp.querySelector(".ph__cy");
  const readWord = () => {
    if (!cy0) return;
    const ws = cy0.querySelectorAll(".ph__w");
    let i = -1; ws.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    wordIdx = i;
    if (i < 0 || rm) return;
    if (i === ws.length - 1) wordAt = t + 0.6;   // the charge peaks as the square pops (0.77 s after the word)
    const text = (WORDS[i] ?? "").replace(/\s+/g, " ");
    stamps.push({ text, i0: Math.ceil((off - 1.2) / ADV), t0: t });
    if (stamps.length > 5) stamps.shift();
    boostAt = t; wordShow = text; wordShowAt = t;
  };
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* the cipher exit's overlay (a fixed canvas that exists only while the wave runs) */
  const overlay = cipherExit && !rm ? cipherOverlay() : null;
  const setWaveCss = (r: number, x: number, y: number) => {
    if (r < 0) { if (hp.hasAttribute("data-l-wave")) { hp.removeAttribute("data-l-wave"); hp.style.removeProperty("--l-r"); } return; }
    const c = els.copy?.getBoundingClientRect(), h = hp.getBoundingClientRect();
    hp.setAttribute("data-l-wave", "");
    hp.style.setProperty("--l-x", `${(x - (c ? c.left - h.left : 0)).toFixed(1)}px`);
    hp.style.setProperty("--l-y", `${(y - (c ? c.top - h.top : 0)).toFixed(1)}px`);
    hp.style.setProperty("--l-r", `${r.toFixed(1)}px`);
  };

  /* state */
  let prog = 0, shown = 0, lastOpacity = "";
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const tmp = new THREE.Vector3(), v1 = new THREE.Vector3(), camR = new THREE.Vector3(), camU = new THREE.Vector3();
  const vX = new THREE.Vector3(), vY = new THREE.Vector3(), col = new THREE.Color();
  const sq = { x: 0, y: 0, s: 12, vis: false };
  const readSq = () => {
    const el = hp.querySelector<HTMLElement>(".ph__sq"), hr = hp.getBoundingClientRect();
    if (!el) { sq.vis = false; return; }
    const r = el.getBoundingClientRect();
    sq.x = r.left - hr.left + r.width / 2; sq.y = r.top - hr.top + r.height / 2; sq.s = Math.max(4, r.width);
    sq.vis = r.width > 1 && r.top > 6 && r.bottom < window.innerHeight - 6;
  };
  const toScreen = (v: THREE.Vector3) => { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, z: tmp.z }; };
  /** a glyph in the machine's frame (the seal's compression carries it): centre, axes (its width and height), character, colour, alpha */
  const gp = new THREE.Vector3(), gx = new THREE.Vector3(), gy = new THREE.Vector3();
  let rootK = 1;
  const put = (x: number, y: number, z: number, X: THREE.Vector3, Y: THREE.Vector3, ch: number, c: THREE.Color, a: number) => {
    gp.set(x, y, z).applyMatrix4(root.matrixWorld);
    G.put(gp.x, gp.y, gp.z, gx.copy(X).multiplyScalar(rootK), gy.copy(Y).multiplyScalar(rootK), ch, c, a);
  };
  const cipherCh = (k: number, j: number) => CIPHER[Math.floor(hash(k, j) * CIPHER.length)];
  const textCh = (i: number) => TEXT[((i % TEXT.length) + TEXT.length) % TEXT.length];
  /** a line of text on a face: from (x, y, z) along `along` (unit), up `up` (unit), size s */
  const line = (s: string, x: number, y: number, z: number, along: THREE.Vector3, up: THREE.Vector3, size: number, c: THREE.Color, a: number, adv = size * 0.72) => {
    vX.copy(along).multiplyScalar(size); vY.copy(up).multiplyScalar(size);
    for (let j = 0; j < s.length; j++) {
      const ch = ci(s[j]); if (ch < 0) continue;
      put(x + along.x * adv * j, y + along.y * adv * j, z + along.z * adv * j, vX, vY, ch, c, a);
    }
  };
  const AX = { x: new THREE.Vector3(1, 0, 0), nx: new THREE.Vector3(-1, 0, 0), y: new THREE.Vector3(0, 1, 0), nz: new THREE.Vector3(0, 0, -1) };
  const stepAngle = (d: number, lt: number) => {
    const st = STEPS[d], cyc = Math.floor(lt / CYCLE), ph = lt - cyc * CYCLE;
    let n = cyc * st.length;
    for (const s of st) n += p3IO((ph - s) / 0.34);
    return (n * Math.PI * 2) / RIM;
  };

  const place = () => {
    const p = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 1 : smooth(1.2, 1.8, ti);
    const phi = loopT % CYCLE;

    /* the exits */
    const close = sineIO(p / 0.26);                                   // lock: the reel in, the satellites home, the rotors locked, the tray folded
    const deep = sineIO((p - 0.1) / 0.3);                             // the glass deepens to green
    const conv = cipherExit ? 0 : sineIO((p - 0.16) / 0.26);          // seal: the modules slide in toward the chamber
    const s1 = cipherExit ? 0 : sineIO((p - 0.34) / 0.22);            // seal: it compresses round the core
    const s2 = cipherExit ? 0 : p2IO((p - 0.56) / 0.26);              // seal: the cube's flight
    const land = cipherExit ? 0 : bump(p, 0.78, 0.81, 0.83, 0.9);
    // cipher: the wave's front, 0 → the far corner. Desktop: it runs over the second half of the hold and on as the hero scrolls away (its
    // last stretch, over the copy, overlaps the next section coming in, so there is never a bare hero); phones (no hold): as the hero leaves
    const hr0 = hp.getBoundingClientRect();
    const away = p >= 0.999 && desk ? clamp(-hr0.top / Math.max(1, H) / 0.6) : 0;
    const wv = !cipherExit ? 0 : desk ? (p < 0.999 ? clamp((p - 0.5) / 0.5) * 0.62 : 0.62 + away * 0.38) : clamp((p - 0.22) / 0.5);
    const ex = 1 - smooth(0, 0.12, p);

    /* the loop's beats */
    const crossing = bump(phi, 2.0, 2.4, 4.1, 4.6) * L * ex;
    const wordCharge = rm ? 0 : gauss(t, wordAt, 0.45);
    const charge = Math.max(bump(phi, 4.4, 4.9, 5.3, 5.9) * L, wordCharge) * ex;
    const release = bump(phi, 5.5, 5.65, 7.6, 7.98) * L * ex;
    const settle = rm ? 0 : gauss(ti, 1.55, 0.22);

    /* the camera: in from a hair turned (intro); a 1° drift at rest */
    const c0 = rm ? 1 : outExpo((ti + 0.05) / 1.5);
    const drift = L * ex;
    setCam(AZ + 0.05 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift, ISO_EL + 0.025 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.006 * drift);
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    S.uView.value.set(0, 0, -1).applyQuaternion(camera.quaternion);
    S.uT.value = loopT;

    /* build in: module by module, each rising from its outlined footprint; the seal: everything slides in toward the chamber */
    M.order.forEach((m, i) => {
      const e = rm ? 1 : outExpo((ti - 0.05 - i * 0.075) / 0.85);
      m.scale.y = Math.max(0.002, e);
    });
    const tapeIn = rm ? 1 : outQuart((ti - 0.75) / 0.8);
    M.feeder.position.z = -conv * 1.25;
    M.bank.position.z = -conv * 0.8; M.drive.position.z = -conv * 0.8;
    M.bridge.position.z = -conv * 0.35; M.bridge.scale.z = 1 - conv * 0.5;
    const pz = 1 - conv * 0.62;                                       // the plinth shortens toward its back end
    M.plinth.scale.z = pz; M.plinth.position.z = (PLINTH.cz - PLINTH.hz) * (1 - pz);
    M.floorG.scale.setScalar(1 - conv * 0.85); M.floorG.position.set(CHAMBER.x * conv * 0.85, 0, CHAMBER.z * conv * 0.85);
    // the reel is drawn in to the mouth; the tape shortens with it
    const reelZ = (SPOOL.z - MOUTH.z - 0.35) * close;
    M.spool.position.z = -reelZ + M.feeder.position.z;
    const rs = 1 - smooth(0.55, 1, close);
    M.spool.scale.set(rs, Math.max(0.002, M.spool.scale.y * rs), rs);
    M.spool.position.x = 0; M.spool.position.y = (1 - rs) * SPOOL.y * 0.5;
    const tLen = Math.max(0.001, (SPOOL.z - MOUTH.z - reelZ) * tapeIn - (1 - rs) * 0.3);
    M.tape.position.z = MOUTH.z + M.feeder.position.z;
    M.tapeBody.scale.z = tLen; M.tapeBody.position.z = tLen / 2;
    M.tape.visible = tLen > 0.01;
    // the shutters come down / across, one after another
    const shut = (g: THREE.Object3D, k: number, axis: "y" | "z", full: number) => { g.scale[axis] = Math.max(0.001, k * full); g.visible = k > 0.01; };
    shut(M.shutMouth, sineIO((p - 0.01) / 0.12), "y", 0.13);
    shut(M.shutOut, sineIO((p - 0.04) / 0.12), "y", 0.11);
    shut(M.shutHood, sineIO((p - 0.07) / 0.17), "z", 1.18);
    // the tray folds into the output module
    const ts = 1 - 0.96 * close;
    M.tray.scale.x = ts; M.tray.position.x = TRAY.x0 * (1 - ts);
    // seal: everything compresses round the chamber
    const sc = lerp(1, SEAL_K, s1);
    root.scale.setScalar(sc); root.position.copy(PIVOT).multiplyScalar(1 - sc);
    root.updateMatrixWorld(true); rootK = sc;

    /* motion: the tape, the reel, the drums, the gears */
    const offP = off + close * 2.6;                                   // (the exit pulls the tape in)
    for (const r of M.reel) r.spin.rotation.y = -offP / SPOOL.r;
    M.guide.spin.rotation.y = -offP / 0.055;
    const lock = close;
    const ang = loopT * 0.22;
    M.bigGear.spin.rotation.z = ang; M.pinion.spin.rotation.z = -ang * 2 + Math.PI / 11;
    M.axle.spin.rotation.y = -ang;

    /* the core, the light */
    S.uCore.value.copy(core.getWorldPosition(v1));
    const glow = (0.22 + charge * 0.9 + settle * 0.6 + crossing * 0.12) * (rm ? 1 : outQuart((ti - 0.5) / 0.6)) + deep * 0.5;
    S.uGlow.value = glow * (1 - s1 * 0.5);
    S.uGreen.value = deep * (cipherExit ? 0.35 : 1);
    coreMat.uniforms.uHot.value = clamp(0.2 + charge * 0.8 + settle * 0.5 + deep * 0.4);
    core.rotation.y = loopT * 0.12;
    core.position.y = CHAMBER.y + Math.sin((phi / CYCLE) * Math.PI * 2) * 0.025 * L + charge * 0.04;
    const ga = (0.2 + charge * 0.42 + settle * 0.25) * (rm ? 1 : outQuart((ti - 0.5) / 0.6)) * (1 - s1);
    (coreGlow.material as THREE.SpriteMaterial).opacity = ga;
    coreGlow.position.copy(S.uCore.value); coreGlow.scale.setScalar(1.7 * sc * (1 + charge * 0.25));
    coreGlow.visible = ga > 0.01;
    for (const m of K.glassMats) m.uniforms.uLit.value = charge + settle * 0.6;
    K.slotHot.uniforms.uLit.value = 0.35 + charge * 0.9 + settle * 0.6 + deep * 0.5;
    K.slot.uniforms.uLit.value = metal ? 0.3 + crossing * 0.35 + charge * 0.3 : 0.3;

    /* the floor */
    fu.uT.value = loopT + Math.max(0, ti) * 0.4; fu.uIntro.value = rm ? 1 : outQuart(ti / 1.6);
    fu.uIn.value = cipherExit ? close * 0.2 : sineIO(p / 0.4);
    const ru = clamp((phi - 5.7) / 2.2);
    fu.uRip.value.set(lerp(2.0, 9, outQuart(ru)), release * Math.sin(Math.PI * ru) * 0.9);
    floorMat.uniforms.uA.value = (rm ? 1 : outQuart((ti - 0.05) / 0.8)) * (1 - smooth(0.1, 0.5, s1 + (cipherExit ? 0 : conv * 0.3)));
    floorMat.uniforms.uHalf.value.set(PLINTH.hx * sc, PLINTH.hz * pz * sc);
    floorMat.uniforms.uC.value.set(PIVOT.x + (PLINTH.cx - PIVOT.x) * sc, PIVOT.z + (PLINTH.cz * pz + (PLINTH.cz - PLINTH.hz) * (1 - pz) - PIVOT.z) * sc);
    floorMat.uniforms.uSpots.value[0].z = 0.42 * rs * (1 - close); floorMat.uniforms.uSpots.value[0].y = SPOOL.z - reelZ;
    floorMat.uniforms.uSpots.value[1].z = 0.05 * (1 - close);

    /* the satellites: they pop in, bob, and fly home on the exit */
    M.sats.forEach((s, i) => {
      const e = rm ? 1 : outExpo((ti - 0.7 - i * 0.06) / 0.7);
      const home = sineIO(close * 1.3 - i * 0.035);
      const bob = Math.sin(loopT * 0.7 + s.ph) * 0.05 * L;
      s.g.position.copy(s.p).setY(s.p.y + bob).lerp(PIVOT, home);
      s.g.scale.setScalar(Math.max(0.001, e * (1 - home)));
      s.g.rotation.y = Math.sin(loopT * 0.3 + s.ph) * 0.15;
    });
    M.satGuides.visible = close < 0.05 && ti > 1.0;
    M.orbitG.visible = M.satGuides.visible || conv < 0.5;

    /* the glyphs */
    G.begin();
    const inA = rm ? 1 : outQuart((ti - 0.9) / 0.6);
    // the tape: legible outside, scrambling over the last half unit before the mouth; the words stamped in green
    {
      const z0 = M.tape.position.z, y = MOUTH.y + 0.006, len = tLen;
      vX.set(0, 0, -GS); vY.set(-GS, 0, 0);
      const i1 = Math.floor(offP / ADV), i0 = Math.floor((offP - len) / ADV);
      for (let i = i0; i <= i1; i++) {
        const s = offP - i * ADV - ADV / 2;
        if (s < 0.02 || s > len - 0.04) continue;
        let ch = -1, c = INK, k2 = 1;
        const a = inA * (metal ? 0.9 : 0.85);
        for (const st of stamps) if (i >= st.i0 && i < st.i0 + st.text.length) { ch = ci(st.text[i - st.i0]); c = GREEN2; k2 = 1 + 0.5 * Math.exp(-(t - st.t0) * 7); }
        if (ch === -1 && c === INK) ch = ci(textCh(i));
        if (ch < 0) continue;
        const sc2 = 1 - smooth(0.04, 0.5, s);                        // the scramble before the mouth
        if (sc2 > 0) {
          const kk = Math.floor(t * 14 + i * 3.1);
          if (hash(kk, i) < sc2 * 1.15) ch = hash(kk, 2) < 0.35 ? BLOCKS[Math.floor(hash(kk, i) * 4)] : cipherCh(kk * 1.3, i);
          col.copy(c).lerp(GREEN, smooth(0.2, 0.8, sc2)); c = col;
        }
        const g = GS * k2;
        put(0, y, z0 + s, tmp.set(0, 0, -g), v1.set(-g, 0, 0), ch, c, a);
      }
    }
    // the drums: the letters engraved round each rim; the one at the top (the reading line) lights as it steps
    for (let d = 0; d < 5; d++) {
      const a0 = stepAngle(d, loopT), hotD = Math.max(gauss(phi, STEPS[d][STEPS[d].length - 1] + 0.25, 0.3) * crossing, charge * 0.7, lock);
      M.drums[d].spin.rotation.y = -a0;
      const x = BANK.xs[d], bz = BANK.z + M.bank.position.z;
      const sz = 0.13;
      for (let j = 0; j < RIM; j++) {
        const f = (j / RIM) * Math.PI * 2 - a0 * (1 - lock) - Math.round((a0 / (Math.PI * 2)) * RIM) * (Math.PI * 2 / RIM) * lock;
        const cf = Math.cos(f), sf = Math.sin(f);
        const vis = view0.y * cf + view0.z * sf;
        if (vis < 0.02) continue;
        const r = BANK.r + 0.004;
        tmp.set(x, BANK.y + r * cf, bz + r * sf);
        vX.set(sz, 0, 0); vY.set(0, sf * sz, -cf * sz);
        const top = gauss(Math.atan2(sf, cf), 0, 0.12);
        col.copy(metal ? DEEP : INK).lerp(metal ? HOT : GREEN2, clamp(top * hotD * 1.2 + (metal ? 0.15 : 0)));
        put(tmp.x, tmp.y, tmp.z, vX, vY, RIMS[d][j], col, inA * smooth(0.02, 0.3, vis) * (metal ? 0.85 : 0.72 + top * hotD * 0.28));
      }
    }
    // the terminal on the feeder: what comes in, half scrambled, ciphered (it shows each word as it arrives)
    {
      const fz = M.feeder.position.z, yT = D + 0.812;
      const head = Math.floor(offP / ADV);
      const wordOn = t - wordShowAt < 1.3;
      let inTxt = ""; for (let j = 9; j >= 1; j--) inTxt += textCh(head - j);
      if (wordOn) inTxt = wordShow.padEnd(9, " ").slice(0, 9);
      const kk = Math.floor(t * 9);
      let mixTxt = "", outTxt = "";
      for (let j = 0; j < 9; j++) {
        const c0 = inTxt[j];
        mixTxt += c0 !== " " && hash(kk + j * 7, j) < 0.3 + crossing * 0.5 ? String.fromCharCode(33 + Math.floor(hash(kk, j + 3) * 60)) : c0;
        outTxt += "░▒▓#%@&*$/\\<>{}=+~^"[Math.floor(hash(kk * 1.7, j) * 19)];
      }
      const lineC = metal ? PALE : INK;
      const tc = inA * (1 - close);
      const mk = (s: string, xL: number, c: THREE.Color, a: number) => line(s, xL, yT, 2.35 + fz, AX.nz, AX.nx, 0.125, c, a, 0.09);
      mk("> " + inTxt, -0.64, wordOn ? GREEN2 : lineC, tc * (metal ? 0.9 : 0.8));
      col.copy(lineC).lerp(GREEN2, 0.45);
      mk("# " + mixTxt, -0.44, col, tc * 0.8);
      mk("= " + outTxt, -0.24, GREEN2, tc * 0.9);
      // the cursor
      if ((t * 1.6) % 1 < 0.6) line("█", -0.64, yT, 2.35 + fz - 11 * 0.09, AX.nz, AX.nx, 0.11, lineC, tc * 0.5);
    }
    // the labels, engraved
    {
      const lc = metal ? GREEN : INK, la = inA * (metal ? 0.75 : 0.55);
      const pzf = M.plinth.position.z + (PLINTH.cz + PLINTH.hz) * pz;   // the plinth's front face
      line("NEAR  CIPHER ENGINE  L-01", -1.05, 0.07, pzf + 0.004, AX.x, AX.y, 0.075, lc, la * (1 - conv), 0.075 * 0.7);
      line("TEE . AES-256-GCM . ZK PROOF", 1.904, 0.07, 1.6 * pz + M.plinth.position.z, AX.nz, AX.y, 0.075, lc, la * (1 - conv), 0.075 * 0.7);
      const bz = M.bank.position.z;
      BANK.xs.forEach((x, d) => line(`R${d + 1}`, x - 0.05, D + 0.26, 1.054 + bz, AX.x, AX.y, 0.07, lc, la));
      line("M-01", 1.594, D + 0.82, -0.12 + M.drive.position.z, AX.nz, AX.y, 0.075, lc, la);
      line("FEED-01", 0.539, D + 0.66, 2.15 + M.feeder.position.z, AX.nz, AX.y, 0.065, lc, la);
      line("ENCLAVE", 0.944, D + 1.58, -1.55, AX.nz, AX.y, 0.085, lc, la);
      col.copy(lc).lerp(GREEN2, release);
      line("PROOF", 1.01, D + 0.884, -1.72, AX.nz, AX.nx, 0.09, col, la + release * 0.3);
    }
    // the stream through the conduit: ciphered, green, brighter as it crosses
    {
      const bz = M.bridge.position.z, sa = (0.3 + crossing * 0.7 + charge * 0.3) * inA * (1 - deep * 0.5);
      vX.copy(camR).multiplyScalar(0.1); vY.copy(camU).multiplyScalar(0.1);
      for (let c = 0; c < 3; c++) for (let r = 0; r < 7; r++) {
        const u = (((r / 7 + loopT * (0.16 + c * 0.03) + c * 0.37) % 1) + 1) % 1;
        const z = -0.3 - u * 0.7 + bz;
        tmp.set((c - 1) * 0.15, D + 0.62 + (hash(c, r) - 0.5) * 0.18, z);
        const kk = Math.floor(loopT * 6 + r * 5 + c * 11);
        put(tmp.x, tmp.y, tmp.z, vX, vY, cipherCh(kk, r + c), GREEN, sa * Math.sin(Math.PI * u));
      }
    }
    // inside the chamber: columns of ciphered characters rising round the core
    {
      const lit = (0.35 + crossing * 0.2 + charge * 0.5 + settle * 0.3 + deep * 0.3) * inA * (1 - s1);
      vX.copy(camR).multiplyScalar(0.12); vY.copy(camU).multiplyScalar(0.12);
      for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) {
        if (!gx && !gz) continue;
        const sd = (gx + 1) * 3 + gz + 1, sp = 0.1 + hash(sd, 5) * 0.1;
        for (let r = 0; r < 7; r++) {
          const yy = (((r / 7 + loopT * sp * 0.12 + hash(sd)) % 1) + 1) % 1;
          const y = D + 0.24 + yy * 1.2;
          const kk = Math.floor(loopT * (2 + hash(sd, r) * 5) + r * 7 + sd);
          const near = Math.exp(-Math.pow((y - CHAMBER.y) / 0.5, 2)) * 0.5;
          tmp.set(gx * 0.46, y, CHAMBER.z + gz * 0.46);
          const hot = clamp(near * (charge * 1.6 + settle) + (hash(kk, 3) > 0.75 ? 0.7 : 0));
          col.copy(DEEP).lerp(HOT, hot);
          put(tmp.x, tmp.y, tmp.z, vX, vY, cipherCh(kk, sd + r), col, Math.min(1, lit * (0.55 + near) * Math.sin(Math.PI * yy) * (1.4 + hot)));
        }
      }
    }
    G.end();

    /* the proof: out of the slot, a drop onto the tray, along the rollers, lifted away */
    {
      const u = clamp((phi - 5.55) / 2.35);
      const a = release > 0.001 && u > 0 && u < 1 && ts > 0.9;
      proof.visible = a;
      let x = TRAY.x0 - 0.05, y = TRAY.slotY, s = 1;
      const out = smooth(0, 0.16, u), drop = clamp((u - 0.16) / 0.12), ride = p2IO((u - 0.3) / 0.52), lift = sineIO((u - 0.84) / 0.16);
      x = lerp(TRAY.x0 - 0.12, TRAY.x0 + 0.13, out) + ride * (TRAY.x1 - TRAY.x0 - 0.32);
      y = lerp(TRAY.slotY, TRAY.y + 0.09, drop * drop) + lift * 0.55;
      s = clamp(out * 1.6) * (1 - lift);
      proof.position.set(x, y, TRAY.z); proof.scale.setScalar(Math.max(0.001, s)); proof.rotation.y = lift * 0.8;
      for (const r of M.rollers) r.spin.rotation.y = -(ride * (TRAY.x1 - TRAY.x0)) / 0.03;
      proofGlow.visible = a && lift > 0.01;
      proofGlow.position.copy(proof.getWorldPosition(v1));
      (proofGlow.material as THREE.SpriteMaterial).opacity = lift * (1 - lift) * 1.6 * 0.55;
    }

    /* the seal: the compressed machine becomes one green cube that flies to the h1's square */
    root.visible = cipherExit ? p < 0.999 : s1 < 0.985;
    G.mesh.visible = root.visible;
    seal.visible = !cipherExit && s1 >= 0.985 && p < 0.86;
    if (seal.visible || land > 0.01) {
      readSq();
      const c1 = toScreen(PIVOT);
      const hr = hp.getBoundingClientRect(), vh = window.innerHeight;
      const tx = sq.vis ? sq.x : c1.x, ty = sq.vis ? sq.y : c1.y;
      const px = lerp(c1.x, tx, s2); let py = lerp(c1.y, ty, s2) - Math.sin(Math.PI * s2) * H * 0.06;
      py = clamp(py + hr.top, 24, vh - 24) - hr.top;                   // never off the top (or the bottom) of the screen
      seal.position.set((px / W) * 2 - 1, 1 - (py / H) * 2, c1.z).unproject(camera);
      const side0 = 1.88 * SEAL_K * ppu, side1 = sq.vis ? sq.s : 0.5;
      const side = Math.exp(lerp(Math.log(side0), Math.log(side1), s2));
      seal.scale.setScalar(side / ppu);
      seal.quaternion.identity().slerp(camera.quaternion, s2);
      sealMat.uniforms.uFlat.value = smooth(0.55, 1, s2);
      sealMat.uniforms.uA.value = (1 - smooth(0.82, 0.86, p)) * (sq.vis ? 1 : 1 - smooth(0.6, 0.8, p));
      flash.visible = land > 0.01 && sq.vis;
      flash.position.copy(seal.position);
      flash.scale.setScalar((sq.s * 5.5) / ppu * (0.7 + land * 0.5));
      (flash.material as THREE.SpriteMaterial).opacity = land * 0.55;
    } else flash.visible = false;
    // the swap: a soft flash as the machine becomes the cube
    const swap = cipherExit ? 0 : gauss(p, 0.552, 0.025);
    if (swap > 0.02 && !flash.visible) {
      flash.visible = true; flash.position.copy(PIVOT);
      flash.scale.setScalar(2.4 * SEAL_K); (flash.material as THREE.SpriteMaterial).opacity = swap * 0.5;
    }

    /* the cipher wave: its front (screen px) from the machine's middle out past the hero's far corner as the hold ends */
    const wc = toScreen(tmp.set(0.35, D + 0.7, 0.2));
    const band = Math.max(180, Math.min(W, H) * 0.3);
    const far = Math.hypot(Math.max(wc.x, W - wc.x), Math.max(wc.y, H - wc.y));
    const R = cipherExit && wv > 0 ? wv * (far + 40) : -1;
    S.uWave.value.set(wc.x * pr, (H - wc.y) * pr, R > 0 ? (R - 30) * pr : -1, 16 * pr);
    fu.uWaveC.value.set(wc.x, H - wc.y); fu.uWaveR.value = R > 0 ? R - 30 : -1;
    // the glows (sprites: they don't drop out by themselves) go as the front passes them
    if (R > 0) for (const g of [coreGlow, proofGlow]) {
      const q = toScreen(g.position), dd = Math.hypot(q.x - wc.x, q.y - wc.y);
      (g.material as THREE.SpriteMaterial).opacity *= 1 - smooth(-60, 40, R - dd);
    }
    if (overlay) {
      const hr = hr0;
      const seamOn = p >= 0.999 && hr.bottom > 0 && hr.bottom < window.innerHeight + 40;
      const on = ((wv > 0 && wv < 1) || seamOn) && hr.bottom > 0;
      overlay.draw({ on, cx: wc.x + hr.left, cy: wc.y + hr.top, r: R, band: wv > 0 && wv < 1 ? band : 0, seam: seamOn ? hr.bottom : -1e6, copyR: hr.left + W * 0.5, t });
      setWaveCss(R > 0 ? R - 40 : -1, wc.x, wc.y);
    }

    /* reduced motion: the canvas just fades */
    const op = (rm ? 1 - smooth(0, 0.6, shown) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };

  function draw() {
    place();
    // A: everything the front glass looks through
    renderer.setRenderTarget(rtA); renderer.clear(true, true, false);
    camera.layers.set(LAYER.BACK); renderer.render(scene, camera);
    // the screen: A, the bodies' depth, the front glass (refracting A), its outlines, what's in front
    renderer.setRenderTarget(null); renderer.clear(true, true, false);
    copyMat.uniforms.uSeed.value = (copyMat.uniforms.uSeed.value + 0.618) % 7; fsq.render(renderer);
    scene.overrideMaterial = depthOnly; camera.layers.set(LAYER.DEPTH); renderer.render(scene, camera); scene.overrideMaterial = null;
    camera.layers.set(LAYER.GLASS); renderer.render(scene, camera);
    camera.layers.set(LAYER.GLINE); renderer.render(scene, camera);
    camera.layers.set(LAYER.FRONT); renderer.render(scene, camera);
  }

  /* the loop: only while on screen and the tab is visible */
  let last = 0, seen = true, dead = false;
  const tick = (now: number) => {
    raf = 0; if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t += dt; if (t - T0 > LOOP_AT) loopT += dt;
    const phi = loopT % CYCLE;
    const run = 0.13 + 0.5 * bump(phi, 0, 0.4, 1.7, 2.3) + 0.9 * Math.exp(-Math.max(0, t - boostAt) * 2.2);
    off += dt * run * (1 - smooth(0, 0.1, shown));
    shown += (prog - shown) * (1 - Math.exp(-12 * dt)); if (Math.abs(shown - prog) < 1e-4) shown = prog;
    draw();
    if (seen && !document.hidden) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!rm && !raf && seen && !document.hidden && !dead) { last = 0; raf = requestAnimationFrame(tick); } };
  const io = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (!seen) { overlay?.draw({ on: false, cx: 0, cy: 0, r: 0, band: 0, seam: -1e6, copyR: 0, t: 0 }); }
    go();
  }, { threshold: 0 });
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
      overlay?.dispose(); setWaveCss(-1, 0, 0);
      K.dispose(); G.dispose(); fld.dispose(); fsq.dispose(); copyMat.dispose(); depthOnly.dispose();
      [coreGlow, proofGlow, flash].forEach((s) => (s.material as THREE.Material).dispose());
      glowTex.dispose(); tex.dispose(); rtA.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
