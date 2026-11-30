// Hero study "Pillar F"'s look (Pillar D's, ../pillar-d/fx.ts, copied so F owns it): its materials and its post-processing (the frost is the
// diffusion of ./glass.ts, the same on any GPU). The scene (./scene.ts) drives both through `U` and the `Post` it gets. F adds:
// · the chain's words: its left face (+Z, toward the copy) prints the headline's cycling words as legible data, monospace, reading upward, rising
//   into the core in step with the headline (`wordAtlas`, uW*); its right face keeps the data's rows;
// · the paper: an isometric dot lattice on the floor under the drawing, reaching left under the copy and fading out, and the column's long soft
//   shadow running right across it, over the private side (`paperMaterial`).
// · A procedural micro-texture (a tileable value noise and its slope, in a DataTexture: nothing downloaded) sampled tri-planar in world space, so the
//   white pieces read as moulded matter: a fine grain in their colour, their roughness and their normals.
// · The chain (the column below the frame): the same white, its two seen faces printed with the data's sharp picture in ink, rows rising; the loop's
//   inflow runs up it as a green band.
// · Caustics: the core's faces catch a faint moving web of green light under the panes; it swells as the core charges.
// · The glass: ./glass.ts (panes, the column's frosted segments, the frame's tubes, the leaves).
// · The green: emissive (the collar is also a real point light in the scene). Every green part has a bloom twin: the post renders the scene once more
//   at half size with all else black (so whites never bloom), blurs it (UnrealBloomPass) and lays it over the frame as green light on paper.
// · Grain and a faint vignette; MSAA (and SMAA on 1× screens). Pipeline: scene (MSAA) → composite (bloom, grain, vignette) → output (sRGB) → SMAA.
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { Pass, FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import type { Lib, MatKind } from "./pillar";
import { type Data, CELLS, glassMaterial } from "./glass";

/* ── shared uniforms ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Uniforms = ReturnType<typeof uniforms>;
export function uniforms() {
  return {
    uNoise: { value: noiseTexture() },
    uT: { value: 0 },
    uCaust: { value: 0 },                                  // caustics' strength
    uBubC: { value: new THREE.Vector3(0, 0.21, 0) },       // the bubble's centre and half size (world): caustics live inside it
    uBubH: { value: new THREE.Vector3(1.4, 1.04, 1.4) },
        uGlow: { value: 0 },                                  // the deep glass's glow (the pane above and the column's frost)
    uPulseY: { value: -99 },                              // the proof's pulse up the frosted column: its height, its strength
    uPulse: { value: 0 },
    tSharp: { value: null as THREE.Texture | null },     // the data's sharp picture (./glass.ts)
    uFlow: { value: 0.55 },                               // the chain's rows rise this many cells a second
    uCell: { value: 0.32 },                               // a glyph cell on the column, world units
    uBandY: { value: -99 },                               // the inflow's band on the chain: its height, its strength
    uBand: { value: 0 },
    uInk: { value: 1 },
    // the chain's words: up to WN at once, each its height (its first letter's foot), its atlas row, its length (atlas px), alpha, green
    tWords: { value: null as THREE.Texture | null },
    uShift: { value: 0 },                                 // how far the chain's blocks have stepped up (world): its rows step with them
    uWY: { value: new Array(WN).fill(-99) as number[] },
    uWR: { value: new Array(WN).fill(0) as number[] },
    uWL: { value: new Array(WN).fill(0) as number[] },
    uWA: { value: new Array(WN).fill(0) as number[] },
    uWG: { value: new Array(WN).fill(0) as number[] },
  };
}

/* ── the words ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export const WN = 6;                                     // words on the chain at once
export const WROW = 96, WATLAS = 1024;                   // the atlas: one word a row, 96 px tall, 1024 px square
export const WFONT = 74;                                 // the atlas's font size, px
export const WSCALE = 0.47 / WFONT;                      // world units per atlas px: an em is 0.47 world (a row 70 % of the face's width)
const WACR = (WROW * WSCALE) / 0.88;                     // a row's share of the face's width
/** the words, one a row: uppercase monospace, ink white on transparent (the shader tints it); their lengths in atlas px */
export function wordAtlas(words: readonly string[]) {
  const c = document.createElement("canvas"); c.width = WATLAS; c.height = WATLAS;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.textBaseline = "middle";
  x.font = `600 ${WFONT}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const len = words.map((w, i) => {
    const t = w.toUpperCase();
    x.fillText(t, 6, i * WROW + WROW / 2 + 3);
    return Math.min(WATLAS, x.measureText(t).width + 12);
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return { tex: t, len };
}

/** a 128² tileable value noise (fbm) in R and its slope in G / B */
function noiseTexture() {
  const N = 128, h = new Float32Array(N * N);
  const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  for (const [cells, amp] of [[8, 0.5], [16, 0.28], [32, 0.15], [64, 0.07]] as const) {
    const g = (x: number, y: number) => rnd(((x % cells) + cells) % cells + (((y % cells) + cells) % cells) * 97 + cells * 13);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * cells, fy = (y / N) * cells, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const v = (g(ix, iy) * (1 - tx) + g(ix + 1, iy) * tx) * (1 - ty) + (g(ix, iy + 1) * (1 - tx) + g(ix + 1, iy + 1) * tx) * ty;
      h[y * N + x] += v * amp;
    }
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    d[i * 4] = Math.round(Math.min(1, h[i]) * 255); d[i * 4 + 1] = Math.round(128 + dx * 900); d[i * 4 + 2] = Math.round(128 + dy * 900); d[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/* ── shader patches ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const VERT_WORLD = (vs: string) => vs.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;")
  .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);");
const CAUSTIC = /* glsl */ `
  float caus(vec2 p, float t){
    vec2 i = p; float c = 1.0; float inten = 0.005;
    for (int n = 0; n < 3; n++) {
      float tt = t * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 3.0; c = 1.17 - pow(c, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 2.0);
  }`;

/** whites, greys and the core: the tri-planar micro-texture (colour, roughness, normal); the core and the column also take the caustics */
function patchSurface(mat: THREE.MeshStandardMaterial, U: Uniforms, grain: number, caust: boolean, chain = false) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uNoise: U.uNoise, uT: U.uT, uCaust: U.uCaust, uBubC: U.uBubC, uBubH: U.uBubH });
    if (chain) Object.assign(sh.uniforms, { tSharp: U.tSharp, uFlow: U.uFlow, uCell: U.uCell, uBandY: U.uBandY, uBand: U.uBand, uInk: U.uInk,
      tWords: U.tWords, uShift: U.uShift, uWY: U.uWY, uWR: U.uWR, uWL: U.uWL, uWA: U.uWA, uWG: U.uWG });
    sh.vertexShader = VERT_WORLD(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise; uniform float uT, uCaust; uniform vec3 uBubC, uBubH;
        ${caust ? CAUSTIC : ""}
        ${chain ? `uniform sampler2D tSharp, tWords; uniform float uFlow, uCell, uBandY, uBand, uInk, uShift; float chainG = 0.0, chainB = 0.0, wordG = 0.0;
          uniform float uWY[${WN}], uWR[${WN}], uWL[${WN}], uWA[${WN}], uWG[${WN}];` : ""}
        vec4 tri(vec3 p, vec3 n){ vec3 w = abs(n); w /= (w.x + w.y + w.z);
          return texture2D(uNoise, p.yz) * w.x + texture2D(uNoise, p.xz) * w.y + texture2D(uNoise, p.xy) * w.z; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec4 mt = tri(vWP * 2.6, vWN); vec4 mt2 = tri(vWP * 9.0, vWN);
        float mn = mt.r * 0.6 + mt2.r * 0.4;
        diffuseColor.rgb *= 1.0 + (mn - 0.5) * ${grain.toFixed(3)};
        ${chain ? `{
          // the data's rows, printed on the right face (+X), rising: ink, green inside the inflow's band
          float fx = step(0.5, vWN.x), fz = step(0.5, vWN.z);
          float u = (fx > 0.5 ? vWP.z : vWP.x) / ${(0.88).toFixed(2)} + 0.5;
          vec2 uv = vec2(u * 2.7 + 11.0, (vWP.y - uShift) / uCell - uT * uFlow) / ${CELLS.toFixed(1)};
          float mg = smoothstep(0.04, 0.1, u) * smoothstep(0.96, 0.9, u);
          chainG = smoothstep(0.08, 0.45, texture2D(tSharp, uv, -0.6).r) * fx * mg * uInk;
          chainB = exp(-pow((vWP.y - uBandY) / 1.3, 2.0)) * uBand;
          // the words, on the left face (+Z, toward the copy): reading upward, the letters' tops toward -X; a word's pixels end where the column does
          float acr = (u - ${((1 - WACR) / 2).toFixed(4)}) / ${WACR.toFixed(4)}, wi = 0.0;
          if (fz > 0.5 && acr > 0.0 && acr < 1.0 && vWP.y < -1.21) {
            for (int k = 0; k < ${WN}; k++) {
              float al = (vWP.y - uWY[k]) / ${WSCALE.toFixed(6)};
              if (uWA[k] < 0.004 || al < 0.0 || al > uWL[k]) continue;
              float a = smoothstep(0.08, 0.55, texture2D(tWords, vec2(al / ${WATLAS.toFixed(1)}, 1.0 - (uWR[k] + acr) * ${(WROW / WATLAS).toFixed(6)})).a) * uWA[k];
              if (a > wi) { wi = a; wordG = uWG[k]; }
            }
          }
          wi *= uInk;
          vec3 ink = mix(vec3(0.067), vec3(0.0, 0.62, 0.38), clamp(chainB * 1.3, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, ink, chainG * 0.88);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.012), vec3(0.0, 0.36, 0.13), wordG), wi);
          chainG = max(chainG, wi * wordG);
        }` : ""}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.8 + mn * 0.4), 0.05, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        vec3 sl = (vec3(mt.g, mt.b, mt2.g) - 0.5) * 0.09;
        normal = normalize(normal + (viewMatrix * vec4(sl.x, sl.z, sl.y, 0.0)).xyz);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${chain ? "totalEmissiveRadiance += vec3(0.0, 0.7, 0.4) * chainG * chainB * 0.9;" : ""}
        ${caust ? `{ vec3 q = abs(vWP - uBubC) / uBubH; float inside = 1.0 - smoothstep(0.85, 1.0, max(q.x, max(q.y, q.z)));
          float up = 0.45 + 0.55 * max(vWN.y, 0.0);
          float cc = caus(vWP.xz * 3.1 + vec2(vWP.y * 1.7), uT * 0.55) * 0.7 + caus(vWP.zx * 4.3 + 7.0, uT * 0.4) * 0.3;
          totalEmissiveRadiance += vec3(0.05, 0.75, 0.42) * cc * inside * up * uCaust; }` : ""}`);
  };
  mat.customProgramCacheKey = () => `pillar-f-surface-${grain}-${caust ? 1 : 0}-${chain ? 1 : 0}`;
}

/* ── the material library ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type LibX = Lib & { lines: LineMaterial[] };
/** the materials (one new instance per call: each piece fades on its own) */
export function library(U: Uniforms, d: Data): LibX {
  const lines: LineMaterial[] = [];
  const off = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const std = (color: string, roughness: number, metalness: number, grain: number, caust: boolean, envMapIntensity = 1, chain = false) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, envMapIntensity, ...off });
    patchSurface(m, U, grain, caust, chain); return m;
  };
  const make = (k: MatKind): THREE.Material => {
    switch (k) {
      case "white": return std("#ffffff", 0.66, 0, 0.035, true);
      case "chain": return std("#ffffff", 0.66, 0, 0.035, false, 1, true);
      case "dim": return std("#c9c5c0", 0.85, 0, 0.05, false);
      case "screw": return std("#e4e2df", 0.32, 0.55, 0.02, false, 1.6);
      case "core": return std("#f2faf6", 0.5, 0, 0.03, true);
      case "green": return new THREE.MeshPhysicalMaterial({ color: "#00e795", emissive: "#00dc8d", emissiveIntensity: 0.2, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15, ...off });
      case "gline": return new THREE.MeshBasicMaterial({ color: "#00dc8d", transparent: true, opacity: 0.8, depthWrite: false });
      case "pane": return glassMaterial(d, 0, 0.24, { uT: U.uT, uGlow: U.uGlow });
      case "frost": return glassMaterial(d, 1, 0.32, { uT: U.uT, uGlow: U.uGlow, uPulseY: U.uPulseY, uPulse: U.uPulse });
      case "glass": return glassMaterial(d, 2, 0.2, { uT: U.uT });
    }
  };
  return {
    make, lines,
    line() { const l = new LineMaterial({ color: 0x111111, linewidth: 1.3, transparent: true, opacity: 0.85, depthWrite: false }); lines.push(l); return l; },
  };
}

/* ── the paper ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
// A floor plane (local xy = world x, −z) at the core's foot: an isometric lattice of fine ink dots (a faint line every fourth row), shown in a
// field reaching left under the copy (screen left is world −x +z) and fading out all round; clear of the core's foot and of the chain below it
// (the floor in front of the chain would print over it); and the column's long shadow, a soft band running right along the floor (screen right is
// world +x −z), widening and softening as it goes. uA: the lattice's strength; uS: the shadow's; uReach: the field's reach (left, right, near/far).
export function paperMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uA: { value: 0 }, uS: { value: 0 }, uReach: { value: new THREE.Vector3(24, 13, 9) }, uCol: { value: 0.62 }, uRip: { value: 0 }, uRipR: { value: 0 } },
    vertexShader: "varying vec2 vF; void main(){ vF = vec2(position.x, -position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uA, uS, uCol, uRip, uRipR; uniform vec3 uReach; varying vec2 vF;
      void main(){
        vec2 p = vF;                                                    // world x, z
        float sx = (p.x - p.y) * 0.70710678, sz = (p.x + p.y) * 0.70710678;   // screen right, toward the viewer
        // the field: an ellipse, longer to the left (under the copy), soft all round
        float rx = sx < 0.0 ? uReach.x : uReach.y;
        float e = length(vec2(sx / rx, sz / uReach.z));
        float field = 1.0 - smoothstep(0.35, 1.0, e);
        // clear of the core's foot and of the chain in front of it
        float foot = smoothstep(1.05, 1.5, max(abs(p.x), abs(p.y)));
        float lane = mix(1.0, smoothstep(uCol * 0.9, uCol * 1.6, abs(sx)), smoothstep(-0.6, 0.4, sz));
        float m = field * foot * lane;
        // the lattice: a dot at every unit, a faint line every fourth
        vec2 g = abs(fract(p + 0.5) - 0.5);
        float fw = max(fwidth(p.x), fwidth(p.y));
        float dot = 1.0 - smoothstep(0.045, 0.045 + fw * 1.2, length(g));
        vec2 g4 = abs(fract(p / 4.0 + 0.5) - 0.5) * 4.0;
        float ln = (1.0 - smoothstep(0.0, fw * 1.1, min(g4.x, g4.y))) * 0.22;
        float lat = max(dot * 0.85, ln) * m * uA;
        // the release's ripple: a square ring running out over the lattice lights it green
        float rq = max(abs(p.x), abs(p.y)) - uRipR;
        float rip = exp(-pow(rq / 0.7, 2.0)) * uRip * field;
        // the column's long shadow: a band along +sx from the axis, widening, softer and fainter with distance
        float along = sx, w = uCol + max(along, 0.0) * 0.07, soft = 0.12 + max(along, 0.0) * 0.1;
        float band = 1.0 - smoothstep(w - soft, w + soft, abs(sz));
        float sh = band * smoothstep(-0.2, 0.9, along) * exp(-max(along, 0.0) / 22.0) * uS;
        vec3 ink = mix(vec3(0.067), vec3(0.0, 0.62, 0.38), clamp(rip * 2.0, 0.0, 1.0));
        float a = max(lat * (1.0 + rip * 2.5), 0.0);
        // shadow under the dots: composite the two (the dots over the shade)
        vec3 shc = vec3(0.165, 0.149, 0.125);
        float aS = sh * 0.26;
        float aT = a + aS * (1.0 - a);
        if (aT < 0.002) discard;
        vec3 c = (ink * a + shc * aS * (1.0 - a)) / aT;
        gl_FragColor = vec4(c, aT);
      }`,
  });
}

/** a soft round glow: white in alpha (sprites tint it green) */
export function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.2, "rgba(255,255,255,0.7)"); g.addColorStop(0.55, "rgba(255,255,255,0.18)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ── post ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const QUAD_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

/** the composite: the bloom laid over as green light on paper (it multiplies the paper down a little where it adds green), grain, a faint vignette */
class CompositePass extends Pass {
  quad: FullScreenQuad; mat: THREE.ShaderMaterial;
  constructor(bloom: THREE.Texture) {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tBloom: { value: bloom }, uBloom: { value: 1 }, uGrain: { value: 0.012 }, uVig: { value: 0.022 }, uSeed: { value: 0 }, uC: { value: new THREE.Vector2(0.7, 0.5) }, uAsp: { value: 1 } },
      vertexShader: QUAD_VS,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tBloom; uniform float uBloom, uGrain, uVig, uSeed, uAsp; uniform vec2 uC; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          vec3 b = texture2D(tBloom, vUv).rgb * uBloom;
          float a = clamp(max(b.r, max(b.g, b.b)), 0.0, 1.0);
          c = c * (1.0 - a * vec3(0.72, 0.1, 0.6)) + b * vec3(0.5, 1.0, 0.4);   // green on paper, not cyan
          vec2 d = (vUv - uC) * vec2(uAsp, 1.0);
          c *= 1.0 - uVig * smoothstep(0.35, 1.25, length(d));
          c += (h(vUv * 1000.0) - 0.5) * uGrain * (0.35 + 0.65 * dot(c, vec3(0.33)));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.mat.dispose(); this.quad.dispose(); }
}

export type Post = ReturnType<typeof post>;
/** the pipeline. `bloomScene()` is called around the bloom render to swap the scene to its bloom look (and back: it returns the undo). */
export function post(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: { lite: boolean }) {
  const size = new THREE.Vector2();
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: opts.lite ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));

  // the bloom: its own composer, half size (weaker on small screens), the scene drawn with everything but the green in black
  const bloomRt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const bloomComposer = new EffectComposer(renderer, bloomRt);
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(new RenderPass(scene, camera, undefined, new THREE.Color(0x000000), 1));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.3, 0.0);
  bloomComposer.addPass(bloomPass);

  const comp = new CompositePass(bloomComposer.renderTarget2.texture); composer.addPass(comp);
  composer.addPass(new OutputPass());
  const smaa = new SMAAPass(); composer.addPass(smaa);

  const setSize = (pxRatio: number) => {
    renderer.getSize(size);
    composer.setPixelRatio(pxRatio); composer.setSize(size.x, size.y);
    const k = 0.5;
    bloomComposer.setPixelRatio(1); bloomComposer.setSize(Math.max(1, Math.round(size.x * pxRatio * k)), Math.max(1, Math.round(size.y * pxRatio * k)));
    smaa.enabled = pxRatio < 1.5;
    bloomPass.strength = opts.lite ? 0.3 : 0.4;
    comp.mat.uniforms.uAsp.value = size.x / Math.max(1, size.y);
  };
  return {
    comp, bloomPass, setSize,
    render(bloomScene: () => () => void) {
      const undo = bloomScene();
      bloomComposer.render();
      undo();
      comp.mat.uniforms.uSeed.value = (comp.mat.uniforms.uSeed.value + 0.6180339) % 7;
      composer.render();
    },
    dispose() {
      comp.dispose(); bloomPass.dispose(); smaa.dispose();
      composer.dispose(); bloomComposer.dispose(); rt.dispose(); bloomRt.dispose();
    },
  };
}
