// Hero study "Pillar G" (./scene.ts): Pillar D's look (../pillar-d/fx.ts, copied so G owns it) plus G's composite: a blur pyramid for the dolly
// through the veils, light on the paper (a key and the core's breathing green), the foreground shard, the core's fill and the opening onto paper.
// What follows is D's description of the shared parts.
// Hero study "Pillar D"'s look: its materials and its post-processing (C's, ../pillar-c/fx.ts, without the transmission and the depth of field: D's
// frost is the diffusion of ./glass.ts, the same on any GPU). The scene (./scene.ts) drives both through `U` and the `Post` it gets.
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
  };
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
    if (chain) Object.assign(sh.uniforms, { tSharp: U.tSharp, uFlow: U.uFlow, uCell: U.uCell, uBandY: U.uBandY, uBand: U.uBand, uInk: U.uInk });
    sh.vertexShader = VERT_WORLD(sh.vertexShader);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise; uniform float uT, uCaust; uniform vec3 uBubC, uBubH;
        ${caust ? CAUSTIC : ""}
        ${chain ? "uniform sampler2D tSharp; uniform float uFlow, uCell, uBandY, uBand, uInk; float chainG = 0.0, chainB = 0.0;" : ""}
        vec4 tri(vec3 p, vec3 n){ vec3 w = abs(n); w /= (w.x + w.y + w.z);
          return texture2D(uNoise, p.yz) * w.x + texture2D(uNoise, p.xz) * w.y + texture2D(uNoise, p.xy) * w.z; }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec4 mt = tri(vWP * 2.6, vWN); vec4 mt2 = tri(vWP * 9.0, vWN);
        float mn = mt.r * 0.6 + mt2.r * 0.4;
        diffuseColor.rgb *= 1.0 + (mn - 0.5) * ${grain.toFixed(3)};
        ${chain ? `{
          // the data, printed on the two seen faces (+X, +Z), rising: ink, green inside the inflow's band
          float fx = step(0.5, vWN.x), fz = step(0.5, vWN.z);
          float u = (fx > 0.5 ? vWP.z : vWP.x) / ${(0.88).toFixed(2)} + 0.5;
          vec2 uv = vec2(u * 2.7 + (fx > 0.5 ? 11.0 : 3.0), vWP.y / uCell - uT * uFlow) / ${CELLS.toFixed(1)};
          float mg = smoothstep(0.04, 0.1, u) * smoothstep(0.96, 0.9, u);
          chainG = smoothstep(0.08, 0.45, texture2D(tSharp, uv, -0.6).r) * max(fx, fz) * mg * uInk;
          chainB = exp(-pow((vWP.y - uBandY) / 1.3, 2.0)) * uBand;
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.067), vec3(0.0, 0.62, 0.38), clamp(chainB * 1.3, 0.0, 1.0)), chainG * 0.88);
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
  mat.customProgramCacheKey = () => `pillar-g-surface-${grain}-${caust ? 1 : 0}-${chain ? 1 : 0}`;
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
// a box down-sample (one linear tap between four texels)
const DOWN_FS = "uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tex, vUv); }";
// a gaussian along one direction (9 taps through linear sampling), clamped at the edges
const BLUR_FS = /* glsl */ `
  uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
  void main(){
    vec4 s = texture2D(tex, vUv) * 0.227027;
    s += (texture2D(tex, vUv + dir * 1.3846) + texture2D(tex, vUv - dir * 1.3846)) * 0.3162162;
    s += (texture2D(tex, vUv + dir * 3.2308) + texture2D(tex, vUv - dir * 3.2308)) * 0.0702703;
    gl_FragColor = s;
  }`;

/** the frame's blur pyramid: the picture halved (no blur), then at 1/4, 1/8 … 1/128 each blurred: the dolly sees the world through more and
 *  more glass by sampling a deeper level; the shard in the foreground samples it as what lies behind it, out of focus */
class Pyramid {
  half = this.rt(); lv = [0, 1, 2, 3, 4, 5].map(() => [this.rt(), this.rt()] as const);
  private down = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: DOWN_FS, uniforms: { tex: { value: null } }, depthTest: false, depthWrite: false });
  private blur = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: BLUR_FS, uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  private quad = new FullScreenQuad(this.down);
  private rt() {
    const r = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    r.texture.wrapS = r.texture.wrapT = THREE.ClampToEdgeWrapping; return r;
  }
  setSize(w: number, h: number) {
    let x = Math.max(1, w >> 1), y = Math.max(1, h >> 1);
    this.half.setSize(x, y);
    for (const [a, b] of this.lv) { x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); a.setSize(x, y); b.setSize(x, y); }
  }
  private pass(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget, r: THREE.WebGLRenderer) { this.quad.material = mat; r.setRenderTarget(to); this.quad.render(r); }
  /** builds the levels from `src` up to `deep` (1..6) */
  build(r: THREE.WebGLRenderer, src: THREE.Texture, deep: number) {
    this.down.uniforms.tex.value = src; this.pass(this.down, this.half, r);
    let from: THREE.Texture = this.half.texture;
    for (let i = 0; i < deep; i++) {
      const [a, b] = this.lv[i];
      this.down.uniforms.tex.value = from; this.pass(this.down, b, r);
      const s = 1.15;
      this.blur.uniforms.tex.value = b.texture; this.blur.uniforms.dir.value.set(s / a.width, 0); this.pass(this.blur, a, r);
      this.blur.uniforms.tex.value = a.texture; this.blur.uniforms.dir.value.set(0, s / a.height); this.pass(this.blur, b, r);
      from = b.texture;
    }
  }
  tex(i: number) { return this.lv[i][1].texture; }
  dispose() { this.half.dispose(); for (const [a, b] of this.lv) { a.dispose(); b.dispose(); } this.down.dispose(); this.blur.dispose(); this.quad.dispose(); }
}

/** the composite, in linear light before the output's sRGB:
 *  · the world seen through `uBlur` levels of glass (0 sharp … 4 only a glow) and the veils' milk (uHaze);
 *  · the bloom laid over as green light on paper (it multiplies the paper down a little where it adds green);
 *  · light on the paper: a soft key from the top right, and the core's green wash breathing round it (uWash at uCore);
 *  · the shard: a large out-of-focus piece of glass in the foreground (bottom right), drifting: what lies behind it softened and bent, milky, a
 *    blurred rim of light;
 *  · the dolly's end: the core's white and green fill the screen (uFill), then a square opening from the middle (uIris) gives onto clean paper;
 *  · grain and a faint vignette, both gone as the hero hands over (uOut), so the last frame is the rail's flat paper. */
class CompositePass extends Pass {
  quad: FullScreenQuad; mat: THREE.ShaderMaterial; pyr = new Pyramid(); deep = 2;
  constructor(bloom: THREE.Texture) {
    super();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null }, tBloom: { value: bloom }, tL1: { value: null }, tL2: { value: null }, tL3: { value: null }, tL4: { value: null }, tL5: { value: null }, tL6: { value: null },
        uBloom: { value: 1 }, uGrain: { value: 0.012 }, uVig: { value: 0.022 }, uSeed: { value: 0 }, uC: { value: new THREE.Vector2(0.7, 0.5) }, uAsp: { value: 1 },
        uBlur: { value: 0 }, uHaze: { value: 0 }, uHazeG: { value: 0 }, uFill: { value: 0 }, uIris: { value: 0 }, uOut: { value: 0 },
        uCore: { value: new THREE.Vector2(0.75, 0.5) }, uWash: { value: 0.5 }, uKey: { value: 1 },
        uShard: { value: 1 }, uShardP: { value: new THREE.Vector2(1.4, 0.1) }, uShardR: { value: 0 }, uShardS: { value: 1 }, uShardG: { value: 0 },
      },
      vertexShader: QUAD_VS,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse, tBloom, tL1, tL2, tL3, tL4, tL5, tL6;
        uniform float uBloom, uGrain, uVig, uSeed, uAsp, uBlur, uHaze, uHazeG, uFill, uIris, uOut, uWash, uKey, uShard, uShardR, uShardS, uShardG;
        uniform vec2 uC, uCore, uShardP; varying vec2 vUv;
        const vec3 PAPER = vec3(0.9131), GREEN = vec3(0.0, 0.716, 0.266), MINT = vec3(0.68, 0.94, 0.74);
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
        vec3 tap(float i, vec2 uv){
          return i < 0.5 ? texture2D(tDiffuse, uv).rgb : i < 1.5 ? texture2D(tL1, uv).rgb : i < 2.5 ? texture2D(tL2, uv).rgb : i < 3.5 ? texture2D(tL3, uv).rgb
            : i < 4.5 ? texture2D(tL4, uv).rgb : i < 5.5 ? texture2D(tL5, uv).rgb : texture2D(tL6, uv).rgb;
        }
        vec3 lvl(vec2 uv, float b){
          // the picture at blur level b (0 sharp, 1..6 the pyramid's levels, each twice as soft), between two levels
          if (b <= 0.001) return texture2D(tDiffuse, uv).rgb;
          b = min(b, 5.999); float i = floor(b);
          return mix(tap(i, uv), tap(i + 1.0, uv), smoothstep(0.0, 1.0, b - i));
        }
        // the shard: an irregular quad (screen-height units): its signed distance (negative inside) and the outward normal of its nearest edge
        float shardD(vec2 p, out vec2 nrm){
          vec2 v[4]; v[0] = vec2(-0.36, -0.14); v[1] = vec2(-0.07, 0.33); v[2] = vec2(0.24, 0.13); v[3] = vec2(0.09, -0.32);
          float d = -1e3; nrm = vec2(0.0, 1.0);
          for (int i = 0; i < 4; i++) { vec2 a = v[i], b = v[i == 3 ? 0 : i + 1]; vec2 e = normalize(b - a), n = vec2(-e.y, e.x); float di = dot(p - a, n); if (di > d) { d = di; nrm = n; } }
          return d;
        }
        void main(){
          vec2 sp = vec2(vUv.x * uAsp, vUv.y);
          vec3 c = lvl(vUv, uBlur);
          // the veils' milk: each pane crossed leaves a white film, greener nearer the core
          c = mix(c, mix(vec3(1.0), MINT, uHazeG), uHaze);
          vec3 b = texture2D(tBloom, vUv).rgb;
          if (uBlur > 0.01) {
            // through the veils the green light blurs with the rest: a ring of taps as wide as the blur
            float r = min(uBlur, 4.0) * 0.016; vec3 s = vec3(0.0);
            for (int i = 0; i < 10; i++) { float an = float(i) * 2.39996; float rr = r * sqrt((float(i) + 0.5) / 10.0); s += texture2D(tBloom, vUv + vec2(cos(an) / uAsp, sin(an)) * rr).rgb; }
            b = mix(b, s / 10.0, smoothstep(0.0, 1.0, uBlur));
          }
          b *= uBloom;
          float a = clamp(max(b.r, max(b.g, b.b)), 0.0, 1.0);
          c = c * (1.0 - a * vec3(0.66, 0.08, 0.7)) + b * vec3(0.5, 1.0, 0.4);   // green on paper, not cyan
          // light on the paper: a soft key from the top right; the core's green wash round it
          vec2 kd = (vUv - vec2(1.02, 1.08)) * vec2(uAsp, 1.0);
          c *= mix(1.0, 0.972 + 0.05 * exp(-dot(kd, kd) * 0.55), uKey);
          vec2 wd = (vUv - uCore) * vec2(uAsp, 1.0);
          float w = exp(-dot(wd, wd) * 3.4) * uWash;
          c = c * mix(vec3(1.0), vec3(0.9, 1.0, 0.95), w) + vec3(0.0, 0.035, 0.015) * w;
          // the shard (foreground, out of focus): a thick piece of mint glass. What lies behind it is softened and bent (most near its edges, like a
          // prism), its body takes the glass's mint; its edges read as blurred bands: light along the edges facing the key (top left), the glass's
          // depth, darker mint, along the others; a soft streak across it; the core's green caught in it
          if (uShard > 0.001) {
            vec2 q = (sp - uShardP) / uShardS; float cs = cos(uShardR), sn = sin(uShardR); q = mat2(cs, sn, -sn, cs) * q;
            vec2 nrm; float d = shardD(q, nrm) * uShardS;
            nrm = mat2(cs, -sn, sn, cs) * nrm;
            float m = (1.0 - smoothstep(-0.026, 0.026, d)) * uShard;
            if (m > 0.002) {
              float edge = exp(-pow((d + 0.03) / 0.034, 2.0));
              vec2 bend = -nrm * 0.06 * edge + vec2(0.012, -0.006);
              vec3 behind = lvl(vUv + bend / vec2(uAsp, 1.0), 2.4);
              vec3 g = mix(behind, vec3(0.80, 0.90, 0.855), 0.22);
              float lit = clamp(dot(nrm, normalize(vec2(-0.6, 0.8))), 0.0, 1.0);
              g += vec3(0.11, 0.12, 0.115) * edge * lit;                                            // the rim of light
              g *= 1.0 - vec3(0.13, 0.06, 0.1) * edge * (1.0 - lit);                                // the glass's depth
              g += vec3(0.06) * exp(-pow((q.x * 0.8 - q.y * 0.6 + 0.04) / 0.045, 2.0)) * (1.0 - edge); // a soft streak across it
              g = mix(g, g * vec3(0.9, 1.0, 0.95) + vec3(0.0, 0.035, 0.014), uShardG * 0.6 * (0.4 + 0.6 * clamp(-q.x * 2.0 + 0.5, 0.0, 1.0)));
              c = mix(c, g, m);
            }
          }
          // the dolly's end: the core's white and green fill the screen, then open from the middle onto paper
          if (uFill > 0.001) {
            vec2 fd = (vUv - vec2(0.5)) * vec2(uAsp, 1.0);
            float r2 = dot(fd, fd);
            vec3 fc = mix(vec3(1.0), mix(MINT, GREEN * 1.25, 0.35), exp(-r2 * 2.6) * 0.85);
            c = mix(c, fc, uFill);
          }
          if (uIris > 0.001) {
            vec2 fd = abs(vUv - vec2(0.5)) * vec2(uAsp, 1.0);
            float sq = max(fd.x, fd.y) + 0.12 * length(fd) - uIris;          // a square, softened at its corners, opening
            float open = 1.0 - smoothstep(-0.09, 0.03, sq);
            c = mix(c, PAPER, open);
            c += GREEN * 0.35 * exp(-pow(sq / 0.045, 2.0)) * (1.0 - smoothstep(0.6, 1.2, uIris));   // light round its edge
          }
          // through the glass the whites stay neutral or green, never cyan (the core's lit whites, blurred together, clip toward cyan)
          float dc = smoothstep(0.0, 1.0, uBlur + uFill);
          c = mix(c, min(c, vec3(1.0)), dc);
          c.b = mix(c.b, min(c.b, c.r + max(c.g - c.r, 0.0) * 0.4), dc);
          vec2 d = (vUv - uC) * vec2(uAsp, 1.0);
          float k = 1.0 - uOut;
          c *= 1.0 - uVig * k * smoothstep(0.35, 1.25, length(d));
          c += (h(vUv * 1000.0) - 0.5) * uGrain * k * (0.35 + 0.65 * dot(c, vec3(0.33)));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const u = this.mat.uniforms;
    // the pyramid only as deep as needed: the shard at rest reads levels 2–3; the dolly up to 6
    const need = u.uBlur.value > 0.001 ? Math.min(6, Math.ceil(u.uBlur.value + 0.001)) : 0;
    const deep = Math.max(need, u.uShard.value > 0.001 ? 3 : 0);
    if (deep) {
      this.pyr.build(renderer, readBuffer.texture, deep);
      [u.tL1, u.tL2, u.tL3, u.tL4, u.tL5, u.tL6].forEach((t, i) => { t.value = this.pyr.tex(Math.min(i, deep - 1)); });
    }
    u.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  setSize(w: number, h: number) { this.pyr.setSize(w, h); }
  dispose() { this.mat.dispose(); this.quad.dispose(); this.pyr.dispose(); }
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
    comp.setSize(Math.round(size.x * pxRatio), Math.round(size.y * pxRatio));
    smaa.enabled = pxRatio < 1.5;
    bloomPass.strength = opts.lite ? 0.3 : 0.4;
    comp.mat.uniforms.uAsp.value = size.x / Math.max(1, size.y);
  };
  return {
    comp, bloomPass, setSize,
    /** skips the bloom when nothing green is lit (the flat paper at the dolly's end) */
    render(bloomScene: () => () => void, bloom = true) {
      if (bloom) { const undo = bloomScene(); bloomComposer.render(); undo(); }
      comp.mat.uniforms.uBloom.value = bloom ? 1 : 0;
      comp.mat.uniforms.uSeed.value = (comp.mat.uniforms.uSeed.value + 0.6180339) % 7;
      composer.render();
    },
    dispose() {
      comp.dispose(); bloomPass.dispose(); smaa.dispose();
      composer.dispose(); bloomComposer.dispose(); rt.dispose(); bloomRt.dispose();
    },
  };
}
