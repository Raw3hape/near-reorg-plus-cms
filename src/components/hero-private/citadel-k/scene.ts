// Hero study "Citadel K": privacy as a district of machines on a circuit board, in three.js, drawn like a technical isometric (paper-white parts,
// 1.3 px ink outlines, green only where something is private). The parts: ./parts.ts; materials ./materials.ts; glyphs ./ascii.ts; screens
// ./screens.ts. Four terminals at the board's edge show what people type ("send 12 NEAR to alice.near", "prompt: draft my will"…); the text runs
// out of their ports along the conduits, legible, to the shield (eight posts, clear green glass panels between them); passing under the glass at
// a gate it scrambles into cipher and runs on in green along the board's live traces to the enclave (a chip with fins, green light in its slits).
// Two key modules unlock it; it computes unseen; one green proof (■) leaves by its own conduit to the tower in the back corner, rises up its vents
// and comes out of the glass cap on top. Satellites float round it on dashed orbits; a faint sheet of characters lies on the paper round the board.
//   1 · Intro (≈1.8 s, built by parts, no fades of solids): the plinth rises out of the paper (its outline drawing round), the enclave and its fins
//       come up through the board, the shield's posts rise one after another round the ring, the glass panels slide up out of the rails, the
//       terminals, conduits, key modules and the tower (telescoping) come up through the board; the satellites grow in, the orbits draw on; one
//       pulse of light runs in along the traces to the enclave.
//   2 · Loop (one 8 s master cycle): 0–2 s INFLOW, the screens type, the text slides out of the ports along the conduits; 2–4.5 s CROSSING, at the
//       gates it scrambles and turns green, the gates' slits flash, a ring of light runs in along the live traces, the keys travel in; 4.5–5.5 s
//       CHARGE, the enclave's slits swell, cipher rises off the fins as steam, the fins lift a hair; 5.5–8 s RELEASE, the proof runs out to the
//       tower, light climbs its vents, the ■ rises out of the cap; a ripple runs out over the floor's characters and the orbits, the satellites
//       rise and settle in turn. Underneath: the floor re-rolls slowly, the orbits' dashes flow, a 1° camera drift. Each word of the headline (v7's
//       Cycle, read through the DOM) sends one more packet carrying the word itself; "by design" makes the enclave charge.
//   3 · Exits (`?exit=`):
//       seal (default; p over the hero's hold): the packets are drawn in, the screens scramble and go dark, the satellites fly in and dock, the
//       terminals, keys, conduits and the tower go down into the board, the shutters rise over the glass, the enclave's lid lifts and spreads over
//       the shield, the board draws in under it; the block turns green and compresses into one cube that flies to the h1's square (.ph__sq) and
//       lands with a soft flash. On phones (no hold) the cube lands on the square only if it is on screen, otherwise it shrinks into place.
//       cipher (q over the hold and the hero leaving): the citadel locks (cipher everywhere), then a wave of ciphered ASCII runs out from it across
//       the hero; behind its front the drawing drops out cell by cell and the copy is masked away, a thin cipher stays on the paper, densest at
//       the hero's foot, so the next section comes up right behind it as the hero scrolls away.
// The canvas covers the whole hero (.hp), so nothing is clipped; an orthographic true-isometric camera puts the citadel in .hp__art. Runs only on
// screen with the tab visible; DPR ≤ 1.75; reduced motion: a still frame that fades as the page scrolls.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { WORDS } from "../../v7/private/Cycle";
import { BLOCKS, CIPHER, KEY, LOCK, SQUARE, atlas, ci, field, glyphs } from "./ascii";
import {
  type BodyKind, type Shared, bodyMaterial, boardTexture, floorMaterial, glassMaterial, glowMaterial, glowTexture, lineMaterial, plateMaterial,
  screenMaterial, sharedUniforms, shieldMaterial,
} from "./materials";
import { ENC, HALF, LABELS, ORBITS, PANEL_H, RAIL_H, RING, ROUTES, type Lib, type MatKey, type Piece, type Route, TOWER, TOWER_TOP, Y0, build } from "./parts";
import { TERM_TEXT, screens } from "./screens";

export type CitadelScene = { setProgress(p: number, q: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; copy: HTMLElement | null };
export type Opts = { reduced: boolean; mat: "glass" | "metal"; exit: "seal" | "cipher" };

const MAIN = 1, GLASS = 2, GLINE = 3, FRONT = 4, OCC = 5;
const CYCLE = 8, LOOP_AT = 1.6;
const ISO_EL = Math.atan(1 / Math.SQRT2);
const CEN = new THREE.Vector3(0, 1.0, 0);      // the citadel's middle: the camera looks here, the seal compresses round it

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

/** a route measured along its length */
type Path = { r: Route; pts: THREE.Vector2[]; cum: number[]; len: number; sGate: number };
const measure = (r: Route): Path => {
  const pts = r.pts.map(([x, z]) => new THREE.Vector2(x, z)), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { r, pts, cum, len: cum[cum.length - 1], sGate: cum[r.gate] };
};
const along = (P: Path, s: number, out: THREE.Vector2) => {
  s = clamp(s, 0, P.len);
  let i = 1; while (i < P.cum.length - 1 && P.cum[i] < s) i++;
  const a = P.pts[i - 1], b = P.pts[i], u = (s - P.cum[i - 1]) / Math.max(1e-6, P.cum[i] - P.cum[i - 1]);
  return out.set(lerp(a.x, b.x, u), lerp(a.y, b.y, u));
};

export async function mount(canvas: HTMLCanvasElement, els: Els, opts: Opts): Promise<CitadelScene> {
  const rm = opts.reduced, glass = opts.mat === "glass", metal = !glass, cipherExit = opts.exit === "cipher";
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
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90);
  const GREEN = new THREE.Color("#00dc8d"), INK = new THREE.Color("#111111"), DEEP = new THREE.Color("#078a58"), HOT = new THREE.Color("#c8ffe6");
  const U: Shared = sharedUniforms();

  /* the picture of everything opaque (the glass refracts it) */
  const rtA = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 });
  U.tBack.value = rtA.texture;
  const copyMat = new THREE.ShaderMaterial({
    uniforms: { t: { value: rtA.texture }, uGrain: { value: 0.008 }, uSeed: { value: 0 } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `uniform sampler2D t; uniform float uGrain, uSeed; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t, vUv).rgb;
        c += (fract(sin(dot(vUv * 1000.0, vec2(12.9898, 78.233)) + uSeed) * 43758.5453) - 0.5) * uGrain;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const fsq = new FullScreenQuad(copyMat);
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });

  /* materials */
  const scr = screens(4, metal);
  const board = boardTexture(HALF, RING, ROUTES.map((r) => r.pts), LABELS);
  const mats = new Map<MatKey, THREE.Material>();
  const matOf = (k: MatKey): THREE.Material => {
    let m = mats.get(k);
    if (m) return m;
    if (k === "glass") m = glass ? glassMaterial(U) : shieldMaterial(U, tex);
    else if (k === "plate") m = plateMaterial(U, board, HALF, metal);
    else if (k.startsWith("glow")) m = glowMaterial(U, +k.slice(4), metal);
    else if (k.startsWith("screen")) m = screenMaterial(U, scr.tex[+k.slice(6)]);
    else m = bodyMaterial(U, k as BodyKind, metal);
    mats.set(k, m); return m;
  };
  const lineM = lineMaterial(U, metal ? 0.42 : 0.85);
  const glineM = lineMaterial(U, 0.75, 0x0b3d2a);
  const lib: Lib = { mat: matOf, line: lineM, gline: glineM, layers: { main: MAIN, glass: GLASS, gline: GLINE, occ: OCC }, clear: glass };
  const A = build(lib, 4);
  const asm = new THREE.Group(); scene.add(asm);
  for (const p of A.all) asm.add(p.g);

  /* the paper: a depth-only floor (what rises out of it is hidden below it), the board's shade, the sheet of characters */
  const occ = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ colorWrite: false }));
  occ.rotation.x = -Math.PI / 2; occ.renderOrder = -10; occ.layers.set(MAIN); occ.layers.enable(OCC); scene.add(occ);
  const floorM = floorMaterial(U);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorM); shade.rotation.x = -Math.PI / 2; shade.position.y = 0.002; shade.layers.set(MAIN); shade.renderOrder = 1; scene.add(shade);
  const fld = field(tex, lite ? { dx: 0.22, dz: 0.4, ex: 11, ez: 11 } : { dx: 0.17, dz: 0.3, ex: 12, ez: 12 }, U.uWave);
  fld.mesh.layers.set(MAIN); fld.mesh.renderOrder = 2; scene.add(fld.mesh);
  fld.mat.uniforms.uFoot.value.set(HALF + 0.35, HALF + 0.35);

  /* the orbits: dashed circles on the paper; the satellites' dashed drops */
  const dashM = (dash: number, gap: number, o: number) => {
    const m = lineMaterial(U, o, 0x111111, true); m.dashed = true; m.dashSize = dash; m.gapSize = gap; m.linewidth = 1; return m;
  };
  const orbitMs = [dashM(0.14, 0.1, 0.3), dashM(0.05, 0.12, 0.38), dashM(0.22, 0.16, 0.2)];
  const orbits = ORBITS.map((r, i) => {
    const pts: number[] = [], N = 160;
    for (let j = 0; j < N; j++) {
      const a0 = (j / N) * Math.PI * 2, a1 = ((j + 1) / N) * Math.PI * 2;
      pts.push(Math.cos(a0) * r, 0.006, Math.sin(a0) * r, Math.cos(a1) * r, 0.006, Math.sin(a1) * r);
    }
    const g = new LineSegmentsGeometry(); g.setPositions(pts);
    const l = new LineSegments2(g, orbitMs[i]); l.computeLineDistances(); l.layers.set(MAIN); l.renderOrder = 3; l.frustumCulled = false; scene.add(l);
    return l;
  });
  const dropM = dashM(0.06, 0.07, 0.35);
  for (const s of A.sats) {
    const g = new LineSegmentsGeometry(); g.setPositions([0, -0.2, 0, 0, -s.rest.y + 0.01, 0]);
    const l = new LineSegments2(g, dropM); l.computeLineDistances(); l.layers.set(MAIN); l.frustumCulled = false; l.userData.drop = true;
    s.g.add(l);
  }

  /* the glyphs: packets, engravings, the cipher steam */
  const G = glyphs(lite ? 1100 : 1600, tex, U.uWave);
  G.mesh.layers.set(MAIN); G.mesh.renderOrder = 6; scene.add(G.mesh);

  /* the front: the proof cube, its glow, the seal cube and its outline, the landing's flash, the enclave's glow */
  const glowTex = glowTexture();
  const sprite = (scale: number, color = GREEN) => {
    const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
    const s = new THREE.Sprite(m); s.scale.setScalar(scale); s.layers.set(FRONT); scene.add(s); return s;
  };
  const cubeMat = () => new THREE.ShaderMaterial({
    transparent: true, uniforms: { uC: { value: GREEN.clone() }, uFlat: { value: 0 }, uA: { value: 1 } },
    vertexShader: "varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uFlat, uA; varying vec3 vN;
      void main(){ vec3 n = normalize(vN); float s = n.y > 0.5 ? 1.06 : n.x > 0.5 ? 0.82 : 0.93;
        gl_FragColor = vec4(uC * mix(s, 1.0, uFlat), uA);
        #include <colorspace_fragment>
      }`,
  });
  const proofMat = cubeMat();
  const proof = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.22, 0.22, 2, 0.02), proofMat); proof.layers.set(FRONT); proof.renderOrder = 8; scene.add(proof);
  const proofGlow = sprite(1.2);
  const coreGlow = sprite(3.2);
  const sealMat = cubeMat();
  const seal = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.04), sealMat); seal.layers.set(FRONT); seal.renderOrder = 9; seal.visible = false; scene.add(seal);
  const sealLineM = lineMaterial(U, 0.85);
  { const e = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)); const g = new LineSegmentsGeometry(); g.setPositions(Array.from(e.attributes.position.array)); e.dispose();
    const l = new LineSegments2(g, sealLineM); l.layers.set(FRONT); l.renderOrder = 10; seal.add(l); }
  const flash = sprite(1); flash.visible = false;

  /* the routes */
  const paths = ROUTES.map(measure);
  const termPaths = paths.filter((p) => p.r.kind === "term"), keyPaths = paths.filter((p) => p.r.kind === "key"), proofPath = paths.find((p) => p.r.kind === "proof")!;

  /* the fit: the canvas covers the hero; the citadel sits in .hp__art, large, its board's left corner clear of the copy */
  let W = 1, H = 1, ppu = 60, cx = 0, cy = 0, raf = 0, artLpx = -1e4, side = true;
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    rtA.setSize(Math.round(W * pr), Math.round(H * pr));
    side = aw < W * 0.8;   // desktop: the art beside the copy; phones: under it, the hero's width
    // the board (base step) is (2·HALF + 0.5)·√2 wide on screen; the whole drawing (orbits, satellites, tower) ≈ 9.6 tall
    const bw = (HALF * 2 + 0.5) * Math.SQRT2;
    if (side) {
      // the paragraph is the copy's widest block: the board's left corner (on the paper, level with the world's origin) passes below it
      const pr0 = els.copy?.querySelector(".hp__p")?.getBoundingClientRect();
      const paraR = pr0 ? pr0.right - hr.left : W * 0.58, paraB = pr0 ? pr0.bottom - hr.top : H * 0.62;
      // the shield's left post clears the paragraph (3.6 units left of the centre), the right-hand terminal stays on screen (4.65 units right)
      ppu = Math.min(W * 0.048, H * 0.078, (W - 16 - paraR - 24) / (3.6 + 4.65));
      cx = paraR + 24 + 3.6 * ppu;
      cy = Math.min(Math.max(H * 0.56, paraB + 36 - 0.816 * ppu), H - 4.3 * ppu + 30);
      artLpx = paraR + 10;
    } else {
      ppu = Math.min((aw * 0.96) / bw, (ah * 0.9) / 9.6);
      cx = ax + aw * 0.5; cy = ay + ah * 0.54;
      artLpx = -1e4;
    }
    fld.mat.uniforms.uArtL.value = side ? (artLpx / W) * 2 - 1 : -2;
    for (const m of [...orbitMs, dropM]) (m.uniforms.uArtPx as { value: number }).value = artLpx * pr;
    for (const m of [lineM, glineM, sealLineM, ...orbitMs, dropM]) { m.resolution.set(W * pr, H * pr); m.linewidth = (m.dashed ? 1.0 : 1.3) * pr; }
    U.uRes.value.set(W * pr, H * pr); U.uPxU.value = ppu * pr;
    if (rm || !raf) draw();
  };
  const target = CEN.clone();
  const setCam = (az: number, el: number) => {
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(40).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.left = -cx / ppu; camera.right = (W - cx) / ppu; camera.top = cy / ppu; camera.bottom = -(H - cy) / ppu;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* the headline's words (v7's Cycle; read only): each word sends one more packet carrying it; "by design" (the last) makes the enclave charge */
  let t = 0, loopT = rm ? 3.2 : 0, wordIdx = -1, wordAt = -99;
  const bursts: { text: string; t0: number; term: number }[] = [];
  const shownWord: { w: string; t0: number }[] = TERM_TEXT.map(() => ({ w: "", t0: -99 }));
  const cy0 = hp.querySelector(".ph__cy");
  const readWord = () => {
    if (!cy0) return;
    const ws = cy0.querySelectorAll(".ph__w");
    let i = -1; ws.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    wordIdx = i;
    if (i < 0 || rm) return;
    if (i === ws.length - 1) wordAt = t + 0.6;   // the charge peaks as the square pops (0.77 s after the word)
    const term = i % 4, text = WORDS[i] ?? "";
    bursts.push({ text, t0: t + 0.15, term });
    shownWord[term] = { w: text, t0: t };
    if (bursts.length > 6) bursts.shift();
  };
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* the cipher exit's overlay: a 2D canvas over the hero (and its copy) that exists only while the wave runs */
  let ov: HTMLCanvasElement | null = null, ox: CanvasRenderingContext2D | null = null, sheet: HTMLCanvasElement | null = null;
  const OV_CH = "░▒▓#%@&*$+=<>{}[]~^;:/\\0123456789abcdef";
  const SZ = 34;
  const overlay = (show: boolean) => {
    if (show && !ov) {
      if (!sheet) {   // the sprites: each char in ink and in green, drawn once
        sheet = document.createElement("canvas"); sheet.width = OV_CH.length * SZ; sheet.height = SZ * 2;
        const x = sheet.getContext("2d")!;
        x.font = `500 ${Math.round(SZ * 0.62)}px ui-monospace, SFMono-Regular, Menlo, monospace`; x.textAlign = "center"; x.textBaseline = "middle";
        [...OV_CH].forEach((ch, i) => { x.fillStyle = "#111"; x.fillText(ch, i * SZ + SZ / 2, SZ * 0.54); x.fillStyle = "#00b878"; x.fillText(ch, i * SZ + SZ / 2, SZ * 1.54); });
      }
      ov = document.createElement("canvas");
      Object.assign(ov.style, { position: "absolute", left: "0", top: "0", width: "100%", height: "100%", zIndex: "3", pointerEvents: "none" });
      ov.setAttribute("aria-hidden", "true");
      hp.appendChild(ov); ox = ov.getContext("2d");
    } else if (!show && ov) { ov.remove(); ov = null; ox = null; }
  };
  const setWaveCss = (r: number, x: number, y: number) => {
    if (r < 0) { if (hp.hasAttribute("data-k-wave")) { hp.removeAttribute("data-k-wave"); hp.style.removeProperty("--k-r"); } return; }
    const c = els.copy?.getBoundingClientRect(), h = hp.getBoundingClientRect();
    hp.setAttribute("data-k-wave", "");
    hp.style.setProperty("--k-x", `${(x - (c ? c.left - h.left : 0)).toFixed(1)}px`);
    hp.style.setProperty("--k-y", `${(y - (c ? c.top - h.top : 0)).toFixed(1)}px`);
    hp.style.setProperty("--k-r", `${r.toFixed(1)}px`);
  };

  /* state */
  let prog = 0, shown = 0, qProg = 0, qShown = 0, lastOpacity = "";
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camR = new THREE.Vector3(), camU = new THREE.Vector3(), v2 = new THREE.Vector2();
  const vX = new THREE.Vector3(), vY = new THREE.Vector3(), col = new THREE.Color();
  const sqPx = { x: 0, y: 0, s: 12, vis: 1, top: 0 };
  const readSq = () => {
    const sq = hp.querySelector<HTMLElement>(".ph__sq");
    const hr = hp.getBoundingClientRect();
    sqPx.top = -hr.top;   // the viewport's top, in the hero's px
    if (!sq) { sqPx.x = W * 0.42; sqPx.y = H * 0.38; sqPx.s = 14; sqPx.vis = 0; return; }
    const r = sq.getBoundingClientRect();
    sqPx.x = r.left - hr.left + r.width / 2; sqPx.y = r.top - hr.top + r.height / 2; sqPx.s = Math.max(4, r.width);
    // on screen? (phones: the h1 may have scrolled away above the viewport)
    sqPx.vis = smooth(0, 50, r.top - 56) * smooth(0, 50, window.innerHeight - r.bottom);
  };
  const toScreen = (v: THREE.Vector3) => { tmp2.copy(v).project(camera); return { x: (tmp2.x * 0.5 + 0.5) * W, y: (-tmp2.y * 0.5 + 0.5) * H, z: tmp2.z }; };

  /** a packet's glyph: upright, facing the camera, riding the route at arc length s; d is its distance before the gate (< 0 inside) */
  const GS = 0.26, ADV = 0.152;
  const glyphOn = (P: Path, ch: string, s: number, j: number, seed: number, a: number, scr: number, green = false, size = GS, lift = 0) => {
    let c = ci(ch);
    if (c < 0 || s < -0.02 || s > P.len) return;
    const d = P.sGate - s;
    const sc = green ? 1 : clamp(Math.max(1 - (d + 0.04) / 0.5, scr));
    if (sc > 0 && !green) {
      const k = Math.floor(t * (d < 0 ? 8 : 16) + seed * 13 + j * 3.1);
      if (hash(k, j + seed) < sc * 1.15) c = d < -0.02 ? CIPHER[Math.floor(hash(k * 0.7, j) * CIPHER.length)] : (hash(k, 2) < 0.4 ? BLOCKS[Math.floor(hash(k, j) * 3)] : CIPHER[Math.floor(hash(k * 1.3, j) * CIPHER.length)]);
    }
    let al = a * smooth(-0.02, 0.16, s);   // out of the port
    if (d < 0) { const u = clamp(-d / Math.max(0.01, P.len - P.sGate)); al *= 1 - smooth(0.55, 1, u); col.copy(DEEP).lerp(GREEN, 0.6 + 0.4 * u); }
    else col.copy(metal ? HOT.clone().lerp(INK, 0.1) : INK).lerp(GREEN, smooth(0.2, 0.8, sc));
    if (metal && d >= 0 && sc < 0.2) col.set("#1a1d1c");
    along(P, s, v2);
    vX.copy(camR).multiplyScalar(size); vY.copy(camU).multiplyScalar(size);
    G.put(v2.x, Y0 + 0.07 + size * 0.62 + lift, v2.y, vX, vY, c, col, al);
  };
  /** a packet of text riding a route, its head at arc length `head`; it reads left to right on screen (routes running left lead with the first
   *  character, those running right with the last) */
  const packet = (P: Path, text: string, head: number, a: number, scr: number, seed: number, lift = 0) => {
    const n = text.length, left = P.pts[1].x - P.pts[1].y < P.pts[0].x - P.pts[0].y;
    for (let j = 0; j < n; j++) glyphOn(P, text[j], head - (left ? j : n - 1 - j) * ADV, j, seed, a, scr, false, GS, lift);
  };
  /** an engraving: a row of characters on a face (r: the reading direction, u: up), ink (glass) or lit green (metal) */
  const engrave = (text: string, x: number, y: number, z: number, r: THREE.Vector3, u: THREE.Vector3, size: number, a: number, mx: THREE.Matrix4 | null) => {
    vX.copy(r).multiplyScalar(size); vY.copy(u).multiplyScalar(size);
    if (mx) { vX.transformDirection(mx).multiplyScalar(size); vY.transformDirection(mx).multiplyScalar(size); }
    col.copy(metal ? GREEN : INK);
    for (let j = 0; j < text.length; j++) {
      const c = ci(text[j]); if (c < 0) continue;
      tmp.set(x, y, z).addScaledVector(r, j * size * 0.62);
      if (mx) tmp.applyMatrix4(mx);
      G.put(tmp.x, tmp.y, tmp.z, vX, vY, c, col, a);
    }
  };
  const RX = new THREE.Vector3(1, 0, 0), RZ = new THREE.Vector3(0, 0, -1), UPV = new THREE.Vector3(0, 1, 0);

  /* each piece's offset this frame (from its rest), its scale */
  const off = new Map<Piece, { y: number; x: number; z: number; s: number; sx: number; sy: number; sz: number }>();
  for (const p of A.all) off.set(p, { y: 0, x: 0, z: 0, s: 1, sx: 1, sy: 1, sz: 1 });
  const ringOrder = (p: Piece) => { const a = Math.atan2(p.rest.z, p.rest.x); return ((a - 2.36 + Math.PI * 4) % (Math.PI * 2)) / (Math.PI * 2); };   // round the ring from the left corner

  const place = () => {
    const p = rm ? 0 : shown;
    const q = rm ? 0 : qShown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 1 : smooth(1.4, 2.0, ti);
    const phi = loopT % CYCLE, k0 = Math.floor(loopT / CYCLE);

    /* the exits' phases */
    const ph = (a: number, b: number) => (cipherExit ? 0 : sineIO((p - a) / (b - a)));
    const ex = cipherExit ? 1 - smooth(0, 0.08, q) : 1 - smooth(0, 0.1, p);       // the loop's beats fade as an exit starts
    const lock = cipherExit ? smooth(0, 0.1, q) : smooth(0, 0.06, p);              // the screens scramble, the packets go cipher
    const sealIn = ph(0.36, 0.5);   // compress into the cube
    const green = cipherExit ? 0 : ph(0.34, 0.5);

    /* the loop's beats */
    const crossing = bump(phi, 2.0, 2.6, 3.9, 4.5) * L;
    const wordCharge = rm ? 0 : gauss(t, wordAt, 0.45);
    const charge = Math.max(bump(phi, 4.4, 4.95, 5.25, 5.9) * L, wordCharge) * ex;
    const release = bump(phi, 5.4, 5.6, 7.6, 8.0) * L * ex;
    const settle = rm ? 0 : gauss(ti, 1.6, 0.22);

    /* the camera: in from a hair closer and turned (intro); a 1° drift at rest */
    const c0 = rm ? 1 : outExpo((ti + 0.05) / 1.5);
    const drift = L * ex;
    const az = Math.PI / 4 + 0.05 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.025 * (1 - c0) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.006 * drift;
    setCam(az, el);
    camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
    U.uView.value.set(0, 0, -1).applyQuaternion(camera.quaternion);
    U.uT.value = loopT;

    /* the intro (built by parts, rising out of the paper / the board) and the seal's moves, piece by piece */
    const rise = (start: number, dur = 0.62) => (rm ? 1 : outExpo((ti - start) / dur));
    for (const pc of A.all) { const o = off.get(pc)!; o.x = o.y = o.z = 0; o.s = o.sx = o.sy = o.sz = 1; }
    const set = (pc: Piece, f: Partial<{ x: number; y: number; z: number; s: number; sx: number; sy: number; sz: number }>) => Object.assign(off.get(pc)!, f);
    // the plinth out of the paper
    off.get(A.plinth)!.y = -0.78 * (1 - rise(0.0, 0.7));
    A.plinth.draw(rm ? 1 : smooth(0.0, 0.55, ti));
    // the enclave, its fins, the live strips
    off.get(A.chip)!.y = -0.6 * (1 - rise(0.3));
    const finLift = charge * 0.045;
    off.get(A.fins)!.y = -0.9 * (1 - rise(0.42)) + finLift - ph(0.16, 0.26) * 0.45;
    off.get(A.inner)!.y = -0.05 * (1 - rise(0.32));
    // the shield: posts round the ring, rails, the glass sliding up out of the rails; the shutters (hidden in the board) rise in the seal
    A.posts.forEach((pc) => { off.get(pc)!.y = -1.6 * (1 - rise(0.36 + ringOrder(pc) * 0.32)); });
    A.rails.forEach((pc) => { off.get(pc)!.y = -0.3 * (1 - rise(0.44 + ringOrder(pc) * 0.3)); });
    A.panels.forEach((pc) => { off.get(pc)!.y = -1.25 * (1 - rise(0.56 + ringOrder(pc) * 0.3, 0.7)); });
    A.shutters.forEach((pc, i) => { off.get(pc)!.y = -1.3 * (1 - ph(0.1 + ringOrder(pc) * 0.12, 0.24 + ringOrder(pc) * 0.12)); pc.g.visible = !cipherExit && p > 0.09 + i * 0; });
    // the terminals, conduits, keys, the tower (telescoping), the details: up through the board; the seal takes them back down, toward the shield
    A.terms.forEach((pc, i) => {
      const f = ph(0.03 + i * 0.02, 0.19 + i * 0.02);
      const P = termPaths[i], g = P.pts[1], s0 = P.pts[0];
      const dx = (g.x - s0.x) * 0.25 * f, dz = (g.y - s0.y) * 0.25 * f;
      set(pc, { y: -1.5 * (1 - rise(0.62 + i * 0.07)) - 1.5 * f, x: dx, z: dz });
    });
    A.conduits.forEach((pc, i) => { off.get(pc)!.y = -0.25 * (1 - rise(0.6 + i * 0.04)) - 0.25 * ph(0.12, 0.22); });
    A.keys.forEach((pc, i) => { off.get(pc)!.y = -0.8 * (1 - rise(0.72 + i * 0.08)) - 0.8 * ph(0.05 + i * 0.03, 0.17 + i * 0.03); });
    { const [base, shaft, cap, top] = A.tower;
      const down = ph(0.04, 0.22), bd = ph(0.18, 0.28);
      off.get(base)!.y = -0.4 * (1 - rise(0.68)) - 0.4 * bd;
      const sh = -2.1 * (1 - rise(0.76, 0.75)) - 2.3 * down;
      off.get(shaft)!.y = sh; off.get(cap)!.y = Math.min(0, -2.45 * (1 - rise(0.86, 0.75))) + -2.6 * down; off.get(top)!.y = -2.7 * (1 - rise(0.9, 0.75)) - 2.8 * down;
      cap.g.visible = rm || ti > 0.86; }   // (the glass draws in its own pass: kept out until it starts to rise)
    A.details.forEach((pc, i) => { off.get(pc)!.y = -0.5 * (1 - rise(0.74 + i * 0.05)) - 0.5 * ph(0.05 + i * 0.015, 0.16 + i * 0.015); });
    // the satellites: grow in (intro); bob; rise and settle in turn on the release; the seal flies them in to the shield and docks them
    A.sats.forEach((pc, i) => {
      const g = rm ? 1 : outExpo((ti - 0.95 - i * 0.05) / 0.6);
      const bob = Math.sin(loopT * 0.7 + i * 1.7) * 0.05 * L + gauss(phi, 6.0 + i * 0.16, 0.32) * 0.16 * release / Math.max(0.001, release || 1) * L * ex;
      const f = cipherExit ? smooth(0.02, 0.12, q) * 0.25 : p2IO((p - 0.01 - i * 0.012) / 0.17);
      const r = pc.rest;
      tmp.set(r.x * (1 - f * 0.85), lerp(r.y, Y0 + 1.6, f) + Math.sin(Math.PI * f) * 0.6, r.z * (1 - f * 0.85));
      set(pc, { x: tmp.x - r.x, y: tmp.y - r.y + bob + 0.3 * (1 - g), s: g * (cipherExit ? 1 : 1 - smooth(0.65, 1, f)) });
      pc.g.children.forEach((c) => { if (c.userData.drop) c.visible = f < 0.05; });
    });
    // the lid: grows out of the enclave and spreads over the shield (seal)
    { const f = ph(0.2, 0.36);
      A.lid.g.visible = !cipherExit && p > 0.19;
      const s = lerp(0.3, 1, f);
      set(A.lid, { y: lerp(0, RAIL_H + PANEL_H + 0.07 - 0.3, f), sx: s, sz: s, sy: 1 }); }
    // the board draws in under the shield (seal)
    { const f = ph(0.28, 0.42), s = lerp(1, (RING * 2 + 0.6) / (HALF * 2 + 0.5), f);
      set(A.plinth, { sx: s, sz: s }); }
    // the outlines draw in (bottom up) as each piece rises; the plinth draws round
    for (const pc of A.all) {
      const o = off.get(pc)!;
      pc.g.position.set(pc.rest.x + o.x, pc.rest.y + o.y, pc.rest.z + o.z);
      pc.g.scale.set(o.s * o.sx, o.s * o.sy, o.s * o.sz);
      if (pc !== A.plinth) pc.draw(1);
      if (pc.tag === "sat") pc.g.visible = o.s > 0.002;
      // (seal) what went down into the board stays down once the board draws in under the shield
      else if (pc.tag !== "plinth" && pc.tag !== "lid" && pc.tag !== "shutter") pc.g.visible = !(p > 0.27 && !["chip", "fins", "inner", "post", "rail", "panel"].includes(pc.tag));
    }
    A.plinth.g.visible = true;

    /* the seal: the closed block compresses round CEN into a cube and turns green */
    const blockW = RING * 2 + 0.6, blockH = Y0 + RAIL_H + PANEL_H + 0.24;
    const sx = lerp(1, 1.5 / blockW, sealIn), sy = lerp(1, 1.5 / blockH, sealIn);
    asm.scale.set(sx, sy, sx);
    asm.position.set(0, lerp(0, CEN.y - (blockH * sy) / 2, sealIn), 0);
    U.uGreen.value = green;

    /* the lights */
    const tickIn = rm ? 1 : smooth(0.9, 1.5, ti);
    const steam = charge;
    U.uCoreGlow.value = (0.25 + charge * 0.9 + settle * 0.6 + crossing * 0.15) * tickIn * ex + lock * 0.3;
    U.uCore.value.copy(ENC).applyMatrix4(asm.matrixWorld);
    // the ring of light on the live traces: inward from the shield to the enclave as the data crosses (and once in the intro's settle)
    const ru = clamp((phi - 2.5) / 1.6), su = clamp((ti - 1.35) / 0.6);
    const pulseR = settle > 0.05 && ti < 2.2 ? lerp(RING, 0.9, su) : lerp(RING, 0.9, ru);
    U.uPulse.value.set(pulseR, Math.max(crossing * Math.sin(Math.PI * ru), settle) * 1.1, (0.18 + charge * 0.5) * tickIn + lock * 0.4);
    // gates: a flash as each packet's head passes under the glass
    let gateK = 0;
    termPaths.forEach((P, i) => {
      const tA = (k0 * CYCLE + 1.0 + i * 0.25);
      const head = (loopT - tA) * 1.25;
      gateK = Math.max(gateK, gauss(head, P.sGate + 0.6, 0.6));
    });
    U.uGlow.value.set(
      (0.3 + charge * 1.25 + settle * 0.8 + crossing * 0.2) * tickIn * (1 - green) + lock * 0.5,
      (0.3 + crossing * 0.5 + settle * 0.6) * tickIn + lock * 0.3,
      (0.25 + release * 0.3) * tickIn,
      (0.25 + bump(phi, 3.5, 3.8, 4.6, 5.1) * 0.9 + charge * 0.4) * tickIn,
    );
    U.uGlow2.value = (0.3 + gateK * 1.0 * L * ex + settle * 0.8) * tickIn + lock * 0.6;
    const ventU = clamp((phi - 6.95) / 0.5);
    U.uVentY.value = release > 0.01 && ventU > 0 && ventU < 1 ? lerp(Y0 + 0.2, Y0 + 2.1, ventU) : -9;
    (coreGlow.material as THREE.SpriteMaterial).opacity = (0.08 + charge * 0.28 + settle * 0.2) * tickIn * ex * (1 - green);
    coreGlow.position.copy(U.uCore.value).add(tmp.set(0, 0.35, 0)); coreGlow.scale.setScalar(2.4 * (1 + charge * 0.2));
    coreGlow.visible = !cipherExit || q < 0.3;

    /* the floor */
    const fu = fld.mat.uniforms;
    fu.uT.value = loopT + Math.max(0, ti) * 0.4; fu.uIntro.value = rm ? 1 : outQuart(ti / 1.6);
    fu.uIn.value = cipherExit ? 0 : sineIO(p / 0.4);
    const rr = clamp((phi - 5.7) / 2.3);
    fu.uRip.value.set(lerp(4.8, 11, outQuart(rr)), release * Math.sin(Math.PI * rr) * 0.9);
    fu.uGreen.value = metal ? 0.08 : 0;
    floorM.uniforms.uA.value = (rm ? 1 : outQuart((ti - 0.1) / 0.7)) * (1 - smooth(0.3, 0.45, p * (cipherExit ? 0 : 1)));
    floorM.uniforms.uHalf.value.set((HALF + 0.25) * A.plinth.g.scale.x * asm.scale.x, (HALF + 0.25) * A.plinth.g.scale.z * asm.scale.z);

    /* the orbits: drawn on in the intro, their dashes flowing; a ripple out on the release */
    orbits.forEach((o, i) => {
      const g = o.geometry as LineSegmentsGeometry;
      g.instanceCount = Math.round(160 * (rm ? 1 : smooth(0.8 + i * 0.12, 1.6 + i * 0.12, ti)));
      const m = orbitMs[i];
      m.dashOffset = -loopT * (0.06 + i * 0.03);
      m.opacity = [0.3, 0.38, 0.2][i] * (1 + gauss(phi, 6.2 + i * 0.35, 0.35) * release * 1.2) * (cipherExit ? 1 : 1 - smooth(0.0, 0.2, p));
      o.visible = m.opacity > 0.005;
    });

    /* the screens */
    A.terms.forEach((_, i) => {
      const tStart = 0.1 + i * 0.18;
      const typed = rm ? 1 : clamp((phi - tStart) / 0.9) * smooth(1.0, 1.3, ti) + (ti < 1.0 ? 0 : 0);
      const sent = rm ? 1 : phi > 1.0 + i * 0.25 && phi < 7.6 ? 1 : 0;
      const w = shownWord[i], wOn = !rm && t - w.t0 < 1.3 && t - w.t0 >= 0 ? w.w : null;
      const offS = cipherExit ? smooth(0.1, 0.2, q) : smooth(0.1, 0.16, p);
      scr.set(i, { typed: wOn ? 1 : Math.max(typed, phi > 7.6 ? 0 : typed), sent, cipher: lock > 0.05 ? 1 : 0, off: offS, word: wOn, t });
    });

    /* the glyphs */
    G.begin();
    const inA = rm ? 1 : outQuart((ti - 1.0) / 0.6);
    const pull = cipherExit ? 0 : smooth(0, 0.12, p) * 5;
    const gone = cipherExit ? 1 - smooth(0.25, 0.5, q) : 1 - smooth(0.06, 0.14, p);
    // the loop's packets: one per terminal a cycle, leaving the port at 1.0 + 0.25·i s into it (absolute time: cycles run on seamlessly)
    for (let k = k0 - 1; k <= k0; k++) termPaths.forEach((P, i) => {
      const tA = k * CYCLE + 1.0 + i * 0.25;
      const head = (loopT - tA) * 1.25 + pull;
      if (head < -0.1 || head - TERM_TEXT[i].packet.length * ADV > P.len) return;
      packet(P, TERM_TEXT[i].packet, head, inA * gone, lock, k * 4 + i);
    });
    // the words' packets
    for (const b of bursts) {
      const P = termPaths[b.term];
      const head = (t - b.t0) * 1.5 + pull;
      if (head - b.text.length * ADV > P.len || head < -0.1) continue;
      packet(P, b.text, head, gone, lock, 50 + b.term, 0.3 * (1 - smooth(P.sGate - 0.6, P.sGate, head)));   // a lane above the loop's
    }
    // the keys: one key glyph from each key module into the shield before the charge
    keyPaths.forEach((P, i) => {
      const u = (phi - 3.4 - i * 0.2) * 1.3;
      if (u < 0 || u > P.len) return;
      glyphOn(P, KEY, u, 0, 90 + i, inA * gone * L, 0, true, 0.2);
    });
    // the proof: a green ■ out along its conduit to the tower
    {
      const u = (phi - 5.5) * 2.4;
      if (u > 0 && u < proofPath.len + 0.1 && release > 0.01) {
        along(proofPath, u, v2);
        vX.copy(camR).multiplyScalar(0.2); vY.copy(camU).multiplyScalar(0.2);
        G.put(v2.x, Y0 + 0.2, v2.y, vX, vY, SQUARE, GREEN, release * (1 - smooth(proofPath.len - 0.2, proofPath.len, u)));
      }
    }
    // the steam: ciphered characters rising off the fins on the charge
    if (!rm) {
      const st = Math.max(steam, settle * 0.6) * ex;
      for (let j = 0; j < 22 && st > 0.02; j++) {
        const life = ((loopT * 0.55 + hash(j, 3)) % 1);
        const x = -0.5 + hash(j, 1) * 1.0, z = -0.5 + hash(j, 2) * 1.0;
        const kk = Math.floor(loopT * 6 + j * 5);
        vX.copy(camR).multiplyScalar(0.12); vY.copy(camU).multiplyScalar(0.12);
        col.copy(DEEP).lerp(GREEN, life);
        tmp.set(x, Y0 + 0.86 + life * 0.9, z).applyMatrix4(asm.matrixWorld);
        G.put(tmp.x, tmp.y, tmp.z, vX, vY, CIPHER[Math.floor(hash(kk, j) * CIPHER.length)], col, st * Math.sin(Math.PI * life) * 0.9);
      }
    }
    // the engravings: the board's faces, the enclave, the key modules, the tower's base, the terminals' desks
    if (sealIn < 0.98) {
      const ea = (metal ? 0.9 : 0.5) * (rm ? 1 : smooth(0.4, 1.0, ti)) * (1 - green);
      const pm = A.plinth.g.matrixWorld;
      A.plinth.g.updateMatrixWorld(true);
      engrave("NEAR CITADEL  /  TEE-01  /  REV 2.6  /  SHIELDED COMPUTE", -3.75, 0.23, HALF + 0.004, RX, UPV, 0.1, ea, pm);
      engrave("SN 00217  0x4f9a..c21e  KEY-SEALED  PROOF-ONLY", HALF + 0.004, 0.23, 3.75, RZ, UPV, 0.1, ea, pm);
      const cm = A.chip.g.matrixWorld;
      engrave("ENCLAVE  TEE", -0.72, 0.2, 0.954, RX, UPV, 0.09, ea, cm);
      engrave("U1 0xA1 SGX", 0.954, 0.2, 0.72, RZ, UPV, 0.09, ea, cm);
      A.keys.forEach((pc, i) => {
        const m = pc.g.matrixWorld;
        engrave(LOCK, -0.11, 0.3, 0.364, RX, UPV, 0.24, ea * 1.3, m);
        engrave(`KMS-${i + 1}`, -0.2, 0.12, 0.364, RX, UPV, 0.075, ea, m);
        engrave(KEY, 0.364, 0.3, 0.12, RZ, UPV, 0.24, ea * 1.3, m);
      });
      { const m = A.tower[0].g.matrixWorld; engrave("PROOF", -0.24, 0.12, 0.464, RX, UPV, 0.09, ea, m); engrave("OUT", 0.464, 0.12, 0.12, RZ, UPV, 0.09, ea, m); }
      A.terms.forEach((pc, i) => { const m = pc.g.matrixWorld; engrave(`T${i + 1}`, -0.7, 0.13, 0.394, RX, UPV, 0.08, ea, m); });
    }
    G.end();

    /* the proof cube: out of the tower's cap, up, then gone */
    const pu = clamp((phi - 7.35) / 1.2), pu2 = clamp((phi + CYCLE - 7.35) / 1.2);
    const pv = phi > 7.35 ? pu : pu2 < 1 ? pu2 : 1;
    const pa = (phi > 7.35 ? release : L * ex) * smooth(0, 0.08, pv) * (1 - smooth(0.6, 1, pv)) * (pv < 1 ? 1 : 0);
    const topY = TOWER.y + TOWER_TOP + A.tower[3].g.position.y - (Y0 + 2.44);
    proof.visible = pa > 0.01 && !cipherExit || (pa > 0.01 && q < 0.1);
    proof.position.set(TOWER.x, topY + 0.02 + outQuart(pv / 0.5) * 0.55 + pv * 0.5, TOWER.z);
    proof.rotation.y = pv * 0.8;
    proof.scale.setScalar(clamp((proof.position.y - topY) / 0.2) * 0.999 + 0.001);
    proofMat.uniforms.uA.value = pa;
    proofGlow.position.copy(proof.position); proofGlow.visible = proof.visible;
    (proofGlow.material as THREE.SpriteMaterial).opacity = pa * 0.45;

    /* the seal cube: the block (now green) becomes one cube that flies to the h1's square */
    const s2 = cipherExit ? 0 : p2IO((p - 0.5) / 0.28);
    const land = cipherExit ? 0 : bump(p, 0.74, 0.78, 0.8, 0.88);
    asm.visible = cipherExit ? q < 0.9 : sealIn < 0.999;
    seal.visible = !cipherExit && sealIn >= 0.999 && p < 0.88;
    if (seal.visible || land > 0.01) {
      readSq();
      const c1 = toScreen(CEN);
      // phones: the h1 may be off screen; land on its square only while it's visible, otherwise shrink into place; never leave the viewport
      const v = sqPx.vis;
      const tx = lerp(c1.x, sqPx.x, v), ty = lerp(c1.y, sqPx.y, v);
      const side0 = 1.5 * ppu, sideEnd = lerp(2, sqPx.s, v);
      const sd = Math.exp(lerp(Math.log(side0), Math.log(sideEnd), s2));
      const px = lerp(c1.x, tx, s2);
      let py = lerp(c1.y, ty, s2) - Math.sin(Math.PI * s2) * H * 0.06 * v;
      py = Math.max(py, sqPx.top + sd / 2 + 6);
      seal.position.set((px / W) * 2 - 1, 1 - (py / H) * 2, c1.z).unproject(camera);
      seal.scale.setScalar(sd / ppu);
      seal.quaternion.identity().slerp(camera.quaternion, s2);
      sealMat.uniforms.uFlat.value = smooth(0.55, 1, s2);
      sealMat.uniforms.uA.value = 1 - smooth(0.82, 0.86, p);
      sealLineM.opacity = 0.85 * (1 - smooth(0.1, 0.6, s2));
      flash.visible = land > 0.01;
      flash.position.copy(seal.position);
      flash.scale.setScalar(((Math.max(sqPx.s, 8) * 5.5) / ppu) * (0.7 + land * 0.5));
      (flash.material as THREE.SpriteMaterial).opacity = land * 0.55 * Math.max(v, 0.4);
    } else flash.visible = false;

    /* the cipher wave: its front (screen px) from the citadel's middle out past the hero's far corner */
    const wc = toScreen(CEN);
    const rMax = Math.hypot(Math.max(wc.x, W - wc.x), Math.max(wc.y, H - wc.y)) + 160;
    // desktop: q runs over the (short, ./citadel-k.css) hold and the hero leaving: the front crosses the hero by q ≈ 0.56, as it goes;
    // phones (no hold): q is the hero leaving, the front crosses by q ≈ 0.45
    const wq = side ? sineIO((q - 0.06) / 0.5) : sineIO((q - 0.03) / 0.42);
    const R = cipherExit && q > 0.08 ? wq * rMax - 40 : -1;
    U.uWave.value.set(wc.x * pr, (H - wc.y) * pr, R * pr, 14 * pr);
    fld.mesh.visible = shade.visible = asm.visible || seal.visible;
    for (const o of orbits) o.visible = o.visible && asm.visible;
    if (cipherExit && !rm) drawWave(R, wc.x, wc.y, rMax, q);
    else overlay(false);

    /* reduced motion: the canvas just fades as the page scrolls */
    const op = (rm ? 1 - smooth(0, 0.6, cipherExit ? qProg : prog) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };

  /** the wave's glyphs: a band of ciphered ASCII at the front, a thin cipher left behind it on the paper, densest at the hero's foot (where the
   *  next section comes up); the copy is masked behind the front (CSS, ./citadel-k.css) */
  const drawWave = (R: number, x0: number, y0: number, rMax: number, q: number) => {
    const live = R > -1 && q < 0.999;
    overlay(live);
    setWaveCss(R > -1 ? R : -1, x0, y0);
    if (!live || !ov || !ox || !sheet) return;
    const dpr = Math.min(pr, 1.5);
    if (ov.width !== Math.round(W * dpr) || ov.height !== Math.round(H * dpr)) { ov.width = Math.round(W * dpr); ov.height = Math.round(H * dpr); }
    ox.setTransform(dpr, 0, 0, dpr, 0, 0);
    ox.clearRect(0, 0, W, H);
    const cs = 16, k = Math.floor(t * 12);
    const past = smooth(rMax - 260, rMax, R);   // once the front has crossed everything, the band settles to the foot
    for (let gy = 0; gy * cs < H + cs; gy++) {
      const py = gy * cs + cs / 2;
      const foot = smooth(H - 300, H - 10, py);
      for (let gx = 0; gx * cs < W + cs; gx++) {
        const px = gx * cs + cs / 2;
        const d = Math.hypot(px - x0, py - y0) - R;   // < 0: behind the front
        if (d > 22) continue;
        let dens = d > 0 ? Math.exp(-Math.pow(d / 14, 2)) : Math.exp(-Math.pow(d / 90, 2)) * 0.85 * (1 - past * 0.7);
        if (d <= 0) dens = Math.max(dens, 0.06 + foot * 0.5 * smooth(0, 0.35, q));
        const h = hash(gx * 13.1 + gy * 7.7, k * 0.37 + gx);
        if (h > dens) continue;
        const g = hash(gx, gy + k) < (d > -40 ? 0.45 : 0.3) ? 1 : 0;
        const ch = Math.floor(hash(gx + k, gy) * OV_CH.length);
        const a = Math.min(1, 0.4 + dens * 0.8) * (g ? 0.9 : 0.62);
        ox.globalAlpha = a;
        ox.drawImage(sheet, ch * SZ, g * SZ, SZ, SZ, px - cs * 0.6, py - cs * 0.6, cs * 1.2, cs * 1.2);
      }
    }
    ox.globalAlpha = 1;
  };

  function draw() {
    place();
    asm.updateMatrixWorld(true);
    // the opaque world (into a picture the glass refracts; straight to the screen for metal)
    if (glass) {
      renderer.setRenderTarget(rtA); renderer.clear(true, true, false);
      camera.layers.set(MAIN); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.clear(true, true, false);
      copyMat.uniforms.uSeed.value = (copyMat.uniforms.uSeed.value + 0.618) % 7; fsq.render(renderer);
      scene.overrideMaterial = depthMat; camera.layers.set(OCC); renderer.render(scene, camera); scene.overrideMaterial = null;
      camera.layers.set(GLASS); renderer.render(scene, camera);
      camera.layers.set(GLINE); renderer.render(scene, camera);
    } else {
      renderer.setRenderTarget(null); renderer.clear(true, true, false);
      camera.layers.set(MAIN); renderer.render(scene, camera);
    }
    camera.layers.set(FRONT); renderer.render(scene, camera);
  }

  /* the loop: only while on screen and the tab is visible */
  let last = 0, seen = true, dead = false;
  const tick = (now: number) => {
    raf = 0; if (dead) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    t += dt; if (t - T0 > LOOP_AT) loopT += dt;
    shown += (prog - shown) * (1 - Math.exp(-12 * dt)); if (Math.abs(shown - prog) < 1e-4) shown = prog;
    qShown += (qProg - qShown) * (1 - Math.exp(-12 * dt)); if (Math.abs(qShown - qProg) < 1e-4) qShown = qProg;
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
    setProgress(p: number, q: number) {
      prog = clamp(p); qProg = clamp(q);
      if (rm || !raf) { shown = prog; qShown = qProg; draw(); }
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect(); mo?.disconnect(); document.removeEventListener("visibilitychange", vis);
      overlay(false); setWaveCss(-1, 0, 0);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry && !(o instanceof THREE.Sprite)) mesh.geometry.dispose();
        const ms = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of ms) mt.dispose();
      });
      for (const m of mats.values()) m.dispose();
      [lineM, glineM, sealLineM, dropM, ...orbitMs, depthMat, copyMat].forEach((m) => m.dispose());
      G.dispose(); fld.dispose(); fsq.dispose(); scr.dispose();
      board.dispose(); glowTex.dispose(); tex.dispose(); rtA.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
