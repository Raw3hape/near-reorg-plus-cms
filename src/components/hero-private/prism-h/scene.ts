// Hero study "Prism H", the cipher prism: encryption as refraction. A large hexagonal block stands on the paper on the hero's right, on a faint
// isometric field of ASCII; legible messages flow along the floor into its entry face, scramble at its outline, and under it are only green
// ciphers (seen through the glass, bent by it); out of the far face comes one green proof. Object and materials: ./prism.ts (`?mat=glass|metal`);
// the ASCII and the floor: ./ascii.ts; the second exit's overlay: ./cipher.ts.
// The canvas covers the whole hero (.hp), so nothing is ever clipped; the camera (a long lens close to isometric, 14°) is offset so at rest the
// prism sits in .hp__art. Each frame: the floor is drawn into a target (the glass refracts it), the target is laid on the screen, then the prism.
//   1 · Intro (≈1.8 s, fast and soft): the field appears from the prism outward in one wave; the prism rises a hair and fills (its glass gains its
//       green), the camera settles from a short turn; the settle: a band of light runs up the prism and its core glows once.
//   2 · Loop (one 8 s master cycle): 0–2 s INFLOW, one message per lane brightens and travels in; 2–4.5 s CROSSING, it scrambles at the outline and
//       goes in as green cipher (the glass warms); 4.5–5.5 s CHARGE, the core's light rises up the axis; 5.5–8 s RELEASE, one green proof slides out
//       of the far face along the centre lane, a ripple runs out over the field. Underneath: the lanes flow, the field re-rolls, the studio turns a
//       hair (highlights glide over the facets), a 1° camera drift. Each Kepler word sends one burst of legible text, the word itself; on "by design"
//       the prism does its charge beat as the h1's square lands.
//   3 · Exit (setProgress 0 → 1 over the hold), `?exit=seal|cipher`:
//       seal: 0–0.45 the field ciphers and is drawn into the prism (the lanes rush in), the prism turns one facet (a lock) and deepens; 0.45–0.56
//       it compresses into a small green cube, which flies (0.56–0.78) onto the h1's square (.ph__sq) and lands with a soft flash; then only the
//       h1's square remains (if the square hasn't popped yet, the cube stays as it).
//       cipher: 0–0.5 the field ciphers and the core charges; 0.5–0.88 one wave of ciphered glyphs sweeps out from the prism across the hero (a
//       fixed overlay, only while it runs): behind its front the art is gone, cell by cell; the copy stays.
// Reversible (pure functions of the scroll), intro and scroll compose. Runs only on screen with the tab visible; DPR ≤ 1.75. Reduced motion: a
// still frame that fades as the page scrolls.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { APO, FACE0, HGT, R, glassMaterial, metalMaterial, prismGeometry, prismPlanes, sealMaterial } from "./prism";
import { COL_W, NL, ROW_H, atlas, floorMaterial, messages } from "./ascii";
import { wave } from "./cipher";

export type Mat = "glass" | "metal";
export type Exit = "seal" | "cipher";
export type PrismScene = { setProgress(p: number): void; dispose(): void };
export type Els = { hp: HTMLElement; art: HTMLElement; wrap: HTMLElement; sq: HTMLElement | null; copy: HTMLElement | null };

const ISO_EL = Math.atan(1 / Math.SQRT2);       // 35.26° down, 45° round
const FOV = THREE.MathUtils.degToRad(14);
const SCREEN_H = HGT * Math.cos(ISO_EL) + 2 * R * Math.sin(ISO_EL);   // the prism's height on screen (world units)
const SCREEN_W = Math.sqrt(3) * R;
const CYCLE = 8, LOOP_AT = 1.75;
const V_LANE = 3.4, V_BURST = 11;               // the lanes' text and the bursts, columns a second
const WAVE_CELL = 16;                           // the cipher exit's cell (css px)

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const outExpo = (t: number) => { t = clamp(t); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); };
const outQuart = (t: number) => 1 - Math.pow(1 - clamp(t), 4);
const sineIO = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t));
const p2IO = (t: number) => { t = clamp(t); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
const bump = (v: number, a: number, b: number, c: number, d: number) => smooth(a, b, v) * (1 - smooth(c, d, v));
const gauss = (v: number, c: number, w: number) => Math.exp(-Math.pow((v - c) / w, 2));

/** where the line x = const enters the prism from +z (its entry face), object footprint at rest */
const entryZ = (x: number) => {
  let z = 1e9;
  for (let k = 0; k < 6; k++) { const a = FACE0 + (k * Math.PI) / 3, s = Math.sin(a); if (s > 0.05) z = Math.min(z, (APO - Math.cos(a) * x) / s); }
  return z;
};

export function mount(canvas: HTMLCanvasElement, els: Els, opts: { reduced: boolean; mat: Mat; exit: Exit }): PrismScene {
  const rm = opts.reduced, metal = opts.mat === "metal", cipherExit = opts.exit === "cipher";
  const { hp, art, wrap } = els;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: false, powerPreference: "high-performance" });
  const pr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // the shaders write display values: paper is 0.96, as on the page
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0xf5f5f5, 1);

  const camera = new THREE.PerspectiveCamera(14, 1, 0.1, 100);
  const target = new THREE.Vector3(0, HGT / 2, 0);

  /* the floor (its own scene, drawn into bgRT) */
  const atlasTex = atlas();
  const msg = messages();
  const floorMat = floorMaterial(atlasTex, msg.tex);
  const fu = floorMat.uniforms;
  fu.uGlass.value = metal ? 0 : 1;
  fu.uShadow.value = metal ? 0.2 : 0.07;
  const floorScene = new THREE.Scene();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.frustumCulled = false; floorScene.add(floor);
  const bgRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  /* the screen: the floor's frame, then the prism, the seal, the flash */
  const scene = new THREE.Scene();
  const bgMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { t: { value: bgRT.texture } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }",
  });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);

  const planes = prismPlanes();
  const geo = prismGeometry();
  const pmat = metal ? metalMaterial(atlasTex) : glassMaterial(planes, atlasTex);
  const pu = pmat.uniforms;
  if (!metal) pu.tBg.value = bgRT.texture;
  pu.uWaveCell.value = WAVE_CELL * pr;
  fu.uWave2.value = WAVE_CELL * pr;
  const prism = new THREE.Mesh(geo, pmat); prism.renderOrder = 1; scene.add(prism);

  const sealMat = sealMaterial();
  const seal = new THREE.Mesh(new RoundedBoxGeometry(1, 1, 1, 3, 0.07), sealMat); seal.renderOrder = 3; seal.visible = false; scene.add(seal);
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const flashMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, depthTest: false });
  flashMat.color.setRGB(0.0, 0.862, 0.553, THREE.LinearSRGBColorSpace);
  const flash = new THREE.Sprite(flashMat); flash.renderOrder = 4; flash.visible = false; scene.add(flash);

  /* the cipher exit's overlay */
  const wv = cipherExit && !rm ? wave(WAVE_CELL) : null;

  /* the lanes: their rows' entry columns; their packets' spans */
  const laneX = Array.from({ length: NL }, (_, k) => -((k - 3) * 2 + 0.5) * ROW_H);   // lane k is row 2(k − 3)
  const laneEntryA = laneX.map((x) => -Math.min(entryZ(x), 6) / COL_W);
  const lanePhase = Array.from({ length: NL }, (_, k) => (k * 37.3) % 256);

  /* the fit: the canvas covers the hero; at rest the prism sits in .hp__art */
  let W = 1, H = 1, restH = 10, cx = 0, cy = 0, raf = 0;
  const fit = () => {
    const hr = hp.getBoundingClientRect(), ar = art.getBoundingClientRect();
    W = Math.max(1, Math.round(hr.width)); H = Math.max(1, Math.round(hr.height));
    Object.assign(wrap.style, { left: `${hr.left - ar.left}px`, top: `${hr.top - ar.top}px`, width: `${W}px`, height: `${H}px`, right: "auto", bottom: "auto" });
    const ax = ar.left - hr.left, ay = ar.top - hr.top, aw = Math.max(1, ar.width), ah = Math.max(1, ar.height);
    renderer.setSize(W, H, false);
    bgRT.setSize(Math.round(W * pr), Math.round(H * pr));
    camera.aspect = W / H;
    const wide = aw < W * 0.8;
    const s = Math.min((ah * (wide ? 0.66 : 0.62)) / SCREEN_H, (aw * 0.56) / SCREEN_W);
    restH = H / s;
    cx = ax + aw * (wide ? 0.5 : 0.5); cy = ay + ah * (wide ? 0.52 : 0.5);
    fu.uRes.value.set(W * pr, H * pr);
    if (!metal) pu.uRes.value.set(W * pr, H * pr);
    // the field fades out before the copy: left of the art box (desktop) or above it (phones)
    if (wide) fu.uMask.value.set((ax / W) * 2 - 1 - 0.04, 0.2, 9, 0.2);
    else fu.uMask.value.set(-2, 0.2, 1 - (ay / H) * 2 + 0.02, 0.22);
    if (rm || !raf) draw();
  };

  /* the camera: round the target by az / el, the view `vh` tall through the target, offset so the target sits at (cx, cy) */
  const setCam = (az: number, el: number, vh: number) => {
    const d = vh / 2 / Math.tan(FOV / 2);
    camera.fov = THREE.MathUtils.radToDeg(FOV);
    camera.near = Math.max(0.05, d - 40); camera.far = d + 60;
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(target);
    camera.up.set(0, 1, 0); camera.lookAt(target);
    camera.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  };

  /* the headline's words (v7's Cycle; read only): each change sends a burst of the word in; "by design" (the last) charges the prism */
  let t = 0, wordIdx = -1, bursts = 0, coreAt = -99;
  const burstAt = [-99, -99], burstLen = [0, 0];
  const cy0 = hp.querySelector(".ph__cy");
  const words = cy0 ? Array.from(cy0.querySelectorAll<HTMLElement>(".ph__w")) : [];
  const readWord = () => {
    let i = -1; words.forEach((w, k) => { if (w.hasAttribute("data-on")) i = k; });
    if (i === wordIdx) return;
    const first = wordIdx < 0; wordIdx = i;
    if (i < 0 || first) return;
    if (i === words.length - 1) coreAt = t + 0.77;   // the square pops 0.77 s after the word
    const slot = bursts++ % 2;
    burstLen[slot] = msg.burst(slot, (words[i].textContent || "").trim());
    burstAt[slot] = t;
  };
  readWord();
  const mo = cy0 && !rm ? new MutationObserver(readWord) : null;
  mo?.observe(cy0!, { attributes: true, attributeFilter: ["data-on"], subtree: true });

  /* state */
  let prog = 0, shown = 0, loopT = 0, lastOpacity = "";
  const T0 = rm ? 0 : Math.max(0, 0.2 - performance.now() / 1000);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), q0 = new THREE.Quaternion(), vp = new THREE.Matrix4();
  const sqPx = { x: 0, y: 0, s: 10, on: true };
  const readSq = () => {
    const sq = els.sq, hr = hp.getBoundingClientRect();
    if (!sq) { sqPx.x = W * 0.45; sqPx.y = H * 0.4; sqPx.s = 12; sqPx.on = false; return; }
    const r = sq.getBoundingClientRect();
    sqPx.x = r.left - hr.left + r.width / 2; sqPx.y = r.top - hr.top + r.height / 2; sqPx.s = sq.offsetWidth || r.width;
    sqPx.on = !!sq.parentElement?.hasAttribute("data-on") && getComputedStyle(sq).transform === "none";
  };
  const toPx = (v: THREE.Vector3) => { tmp2.copy(v).project(camera); return [(tmp2.x * 0.5 + 0.5) * W, (-tmp2.y * 0.5 + 0.5) * H, tmp2.z] as const; };

  const place = () => {
    const p = rm ? 0 : shown;
    const ti = rm ? 99 : t - T0;
    const L = rm ? 0 : smooth(1.6, 2.3, ti);
    const phi = loopT % CYCLE;
    const ex = 1 - smooth(0, 0.12, p);
    const inflow = bump(phi, 0, 0.35, 1.7, 2.1) * L * ex;
    const crossing = bump(phi, 1.85, 2.15, 4.1, 4.6) * L * ex;
    const charge = bump(phi, 4.25, 4.85, 5.25, 5.95) * L * ex;
    const release = bump(phi, 5.45, 5.75, 7.2, 7.9) * L * ex;
    const kep = rm ? 0 : gauss(t, coreAt, 0.35) * ex;              // "by design"
    const settle = rm ? 0 : bump(ti, 1.2, 1.45, 1.75, 2.2);
    const tt = rm ? 6 : t;

    /* the exit's phases */
    const cg = sineIO(p / 0.42);                                  // seal: gather; cipher: the field ciphers
    const s1 = cipherExit ? 0 : sineIO((p - 0.44) / 0.12);        // seal: compress into the cube
    const s2 = cipherExit ? 0 : p2IO((p - 0.555) / 0.225);        // seal: the cube's flight
    const land = cipherExit ? 0 : bump(p, 0.74, 0.785, 0.8, 0.88);
    const wp = cipherExit ? sineIO((p - 0.5) / 0.38) : 0;          // cipher: the wave's travel

    /* the camera: in from a short turn (intro); a 1° drift at rest */
    const ci = rm ? 1 : outExpo((ti + 0.05) / 1.5);
    const drift = L * ex;
    const az = Math.PI / 4 + 0.13 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2) * 0.0175 * drift;
    const el = ISO_EL + 0.05 * (1 - ci) + Math.sin((loopT / 16) * Math.PI * 2 + 1.3) * 0.007 * drift;
    setCam(az, el, restH * (1 + 0.07 * (1 - ci)));
    const envRot = Math.sin(tt * 0.11) * 0.035 + (1 - ci) * 0.05;

    /* the prism: rises a hair and fills (intro); turns one facet and deepens (seal's gather), compresses (seal) */
    const pin = rm ? 1 : outExpo((ti - 0.05) / 1.1);
    const fill = rm ? 1 : outQuart((ti - 0.02) / 0.55);
    const lockTurn = cipherExit ? 0 : (Math.PI / 3) * sineIO((p - 0.04) / 0.4);
    const sc = lerp(0.955, 1, pin) * lerp(1, 0.36, s1);
    prism.scale.setScalar(sc);
    prism.position.set(0, (HGT / 2) * sc - 0.22 * (1 - pin) + Math.sin((phi / CYCLE) * Math.PI * 2) * 0.008 * L, 0);
    prism.rotation.y = 0.18 * (1 - pin) + lockTurn;
    prism.visible = s1 < 0.999 && fill > 0.001 && (!cipherExit || wp < 0.999);
    prism.updateMatrixWorld();
    const core = 0.12 + charge * 1.0 + kep * 0.85 + settle * 0.6 + cg * 0.55;
    pu.uEnvRot.value = envRot;
    pu.uSweep.value.set(lerp(-HGT / 2 - 0.3, HGT / 2 + 0.3, clamp((ti - 1.2) / 0.75)), settle);
    pu.uFill.value = fill * (1 - smooth(0.55, 1, s1));
    if (metal) {
      pu.uT.value = tt;
      pu.uCore.value = Math.max(charge, kep, settle * 0.6, cg * 0.7) * 1.2;
      pu.uRise.value = Math.max(clamp((phi - 4.2) / 1.9) * (charge > 0.01 ? 1 : 0), kep > 0.01 ? clamp((t - coreAt + 0.6) / 1.4) : 0, settle > 0.01 ? clamp((ti - 1.2) / 0.9) : 0, cg);
      pu.uEngr.value = (0.42 + crossing * 0.3 + cg * 0.4) * (rm ? 1 : outQuart((ti - 0.3) / 0.9));
      pu.uSlot.value = 0.25 + inflow * 0.6 + crossing * 0.9 + cg;
      pu.uScr.value = cg;
    } else {
      pu.uCore.value = core;
      pu.uHeat.value = crossing * 0.5 + charge * 0.9 + cg;
      pu.uAbs.value = lerp(0.35, 1, outQuart((ti - 0.1) / 1.2)) * (1 + 0.7 * cg);
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      pu.uVP.value.copy(vp);
      pu.uInvModel.value.copy(prism.matrixWorld).invert();
      pu.uModel.value.copy(prism.matrixWorld);
      pu.uModel3.value.setFromMatrix4(prism.matrixWorld);
    }

    /* the floor: the field, the lanes and their packets, the bursts, the proof, the ripple, the shadow and caustic */
    fu.uT.value = tt;
    fu.uHex.value.set(0, 0, sc, prism.rotation.y);
    fu.uReveal.value = rm ? 99 : outExpo((ti - 0.05) / 1.7) * 9;
    fu.uGather.value = cipherExit ? 99 : lerp(9, -0.6, sineIO((p - 0.06) / 0.36));
    fu.uScr.value = smooth(0.02, cipherExit ? 0.45 : 0.25, p);
    fu.uLane.value = 0.3 * (rm ? 1 : outQuart((ti - 0.25) / 0.9));
    fu.uInside.value = 0.55 + crossing * 0.35 + charge * 0.25 + cg * 0.3;
    fu.uCaust.value = (0.55 + charge * 0.8 + kep * 0.6 + settle * 0.5) * fill;
    fu.uSlot.value = metal ? (0.25 + inflow * 0.6 + crossing * 0.9) * fill * (1 - s1) : 0;
    const rush = cipherExit ? 0 : 38 * sineIO(p / 0.45);
    const nS = Math.floor(loopT / CYCLE) + (phi >= 6.5 ? 1 : 0), phS = phi >= 6.5 ? phi - CYCLE : phi;
    for (let k = 0; k < NL; k++) {
      fu.uOff.value[k] = tt * V_LANE + lanePhase[k] + rush;
      // the packet: the message reaching the entry face at phi = 2 (+ a little per lane) of this cycle
      const tArr = (nS * CYCLE + 2 + Math.abs(k - 3) * 0.14) - loopT + tt;
      const iE = ((laneEntryA[k] - (tArr * V_LANE + lanePhase[k]) - 0.5) % 256 + 256) % 256;
      const sg = msg.segs[k];
      let best = sg[0], bd = 1e9;
      for (const s of sg) { const dd = ((iE - (s.e - 1)) % 256 + 256) % 256; if (dd < bd) { bd = dd; best = s; } }
      const env = smooth(-1.4, -0.5, phS) * (1 - smooth(4.2, 5.0, phS)) * L * ex;
      fu.uPk.value[k].set(best.s, best.e, env);
    }
    for (let s = 0; s < 2; s++) {
      const k = s ? 4 : 2, age = t - burstAt[s];
      const head = laneEntryA[k] - (1.9 - age) * V_BURST;
      const a = rm ? 0 : smooth(0, 0.35, age) * (1 - smooth(1.9 + (burstLen[s] + 18) / V_BURST, 2.3 + (burstLen[s] + 18) / V_BURST, age)) * ex;
      fu.uBurst.value[s].set(head, burstLen[s], a, k);
    }
    const u = clamp((phi - 5.55) / 2.1);
    fu.uProof.value.set(lerp(0.2, -5.6, Math.pow(u, 1.25)), release * smooth(0, 0.06, u) * (1 - smooth(0.82, 1, u)));
    const ur = clamp((phi - 5.6) / 2.2);
    fu.uRing.value.set(lerp(0.05, 3.4, outQuart(ur)), release * Math.sin(Math.PI * ur) * 0.9);
    fu.uFade.value = 1;
    fu.uBody.value = fill * (1 - s1) * (cipherExit ? 1 - smooth(0.6, 0.85, p) : 1);

    /* the cipher exit: the wave's front from the prism's centre, in css px (overlay) and device px (cuts) */
    let front = 0;
    if (wv) {
      const [ox, oy] = toPx(tmp.set(0, HGT / 2, 0));
      const hr = hp.getBoundingClientRect();
      const far = Math.max(Math.hypot(ox, oy), Math.hypot(W - ox, oy), Math.hypot(ox, H - oy), Math.hypot(W - ox, H - oy));
      const band = Math.min(340, Math.max(180, W * 0.2));
      front = lerp(-band * 0.4, far + band * 1.1, wp);
      if (wp > 0 && wp < 1) {
        const cr = els.copy?.getBoundingClientRect() ?? null;
        const hx = (SCREEN_W / 2) * (H / restH), hy = (SCREEN_H / 2) * (H / restH), vx = ox + hr.left, vy = oy + hr.top;
        wv.draw(front, vx, vy, band, cr, (x, y) => Math.pow((x - vx) / hx, 2) + Math.pow((y - vy) / hy, 2) < 1);
      } else wv.hide();
      const on = wp > 0 ? 1 : 0;
      fu.uWave.value.set(ox * pr, (H - oy) * pr, Math.max(0.001, front) * pr * on, band * pr);
      pu.uWave.value.set(ox * pr, (H - oy) * pr, Math.max(0.001, front) * pr * on, band * pr);
    }

    /* the seal: a green cube in the prism's place, then onto the h1's square */
    const seen = s1 > 0.001 && (p < 0.88 || !sqPx.on);
    seal.visible = seen;
    if (seen) {
      readSq();
      const [x0, y0, z0] = toPx(tmp.set(0, HGT * 0.36 / 2 + 0.0, 0));
      const px = lerp(x0, sqPx.x, s2), py = lerp(y0, sqPx.y, s2) - Math.sin(Math.PI * s2) * H * 0.07;
      seal.position.set((px / W) * 2 - 1, 1 - (py / H) * 2, z0).unproject(camera);
      tmp.set(1, 0, 0).applyQuaternion(camera.quaternion).add(seal.position).project(camera);
      tmp2.copy(seal.position).project(camera);
      const ppu = Math.abs(tmp.x - tmp2.x) * 0.5 * W;
      const side0 = SCREEN_W * 0.36 * 0.72 * ppu, side = Math.exp(lerp(Math.log(side0), Math.log(Math.max(2, sqPx.s)), s2));
      seal.scale.setScalar(side / ppu);
      q0.setFromAxisAngle(tmp.set(0, 1, 0), lockTurn + Math.PI / 12);
      seal.quaternion.copy(q0).slerp(camera.quaternion, s2);
      const keep = sqPx.on ? 1 - smooth(0.82, 0.88, p) : 1;
      sealMat.uniforms.uA.value = smooth(0.15, 0.6, s1) * keep;
      sealMat.uniforms.uG.value = smooth(0.3, 1, s1) * 0.6 + s2 * 0.4;
      sealMat.uniforms.uHot.value = land * 0.3 + smooth(0.75, 1, s2) * 0.15;
      sealMat.uniforms.uEnvRot.value = envRot;
    }
    flash.visible = land > 0.01;
    if (flash.visible) {
      flash.position.copy(seal.position);
      flash.scale.setScalar(seal.scale.x * 5.5 * (0.7 + land * 0.5));
      flashMat.opacity = land * 0.55;
    }

    const op = (rm ? 1 - smooth(0, 0.6, shown) : 1).toFixed(3);
    if (op !== lastOpacity) { lastOpacity = op; canvas.style.opacity = op; }
  };
  function draw() {
    place();
    renderer.setRenderTarget(bgRT); renderer.render(floorScene, camera);
    renderer.setRenderTarget(null); renderer.render(scene, camera);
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
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (!seen) wv?.hide(); go(); }, { threshold: 0 });
  const ro = new ResizeObserver(() => fit());
  const vis = () => go();
  ro.observe(hp); ro.observe(art); io.observe(wrap);
  document.addEventListener("visibilitychange", vis);

  fit();
  renderer.compile(floorScene, camera); renderer.compile(scene, camera);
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
      wv?.dispose();
      for (const s of [scene, floorScene]) s.traverse((o) => {
        const mesh = o as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
        for (const mt of mats) mt.dispose();
      });
      atlasTex.dispose(); msg.tex.dispose(); glowTex.dispose(); bgRT.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}
