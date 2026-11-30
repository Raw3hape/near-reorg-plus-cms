// Hero study "Enclave I": its materials, all hand-written ShaderMaterials sharing one set of uniforms (`U`, driven by ./scene.ts).
// Every shader writes linear colour in RGB and "how much green light this is" in alpha; the post (./post.ts) blooms that alpha only, so the paper
// and the whites never glow. Nothing is downloaded: the environment is a procedural studio (a gradient sky, a paper floor, three softboxes).
//   · floor: the paper with the ASCII field (./glyphs.ts floor grid), the chip's soft contact shadow, and under the glass a green caustic tint.
//   · glass (`?mat=glass`): thick NEAR-green glass. Each slab's surface traces its own refracted ray through the whole stack analytically: the four
//     slabs are boxes, refraction at every face (IOR 1.5, total internal reflection kept inside), Beer–Lambert absorption along the path inside
//     (thicker = deeper green), each slab's ASCII layer met at its own depth (the outer slab's legible lines just under its top face, the deeper
//     ones further in and softer), the core met as a lit block, its green light gathered along the way (a closed-form glow integral), and at the
//     end the floor's ASCII looked up where the ray lands, three times for R, G and B with slightly different bends (dispersion at the edges).
//     On top: Schlick fresnel to the studio's reflection, sharp highlights; the rounded bevels catch a thin white line.
//   · metal (`?mat=metal`): dark anodized gunmetal, brushed (anisotropic streaks: the reflection smeared along the brushing, fine hashed lines),
//     polished bevels; the ASCII engraved (grooves darker, a lit lip on the light's side), live glyphs glowing green in their grooves; the gaps
//     between slabs leak the core's green light onto the faces round them.
//   · core: the green block between the middle slabs; light: gap glows, the proof, the seal and the landing flash.
// Exit "cipher": every surface dissolves into glyph cells behind a screen-space wave front (uWave), in step with ./cipher.ts's overlay.
import * as THREE from "three";
import { FLOOR, TOP, SIDE, LAYERS } from "./glyphs";

export type Uniforms = ReturnType<typeof uniforms>;
export function uniforms(atlas: THREE.Texture, floorTex: THREE.Texture, slabTex: THREE.Texture) {
  const v3 = () => new THREE.Vector3();
  return {
    uT: { value: 0 },
    uAtlas: { value: atlas }, uFloorTex: { value: floorTex }, uSlabTex: { value: slabTex },
    uFloorO: { value: new THREE.Vector2() },
    uGridO: { value: new THREE.Vector2() }, uTopCell: { value: new THREE.Vector2(TOP.cw, TOP.ch) },
    uC: { value: [v3(), v3(), v3(), v3()] }, uH: { value: [v3(), v3(), v3(), v3()] }, uGY: { value: [0, 0, 0, 0] },
    uCoreC: { value: v3() }, uCoreH: { value: v3() }, uCoreE: { value: 0 }, uGlowE: { value: 0.6 }, uGlowR: { value: 1.2 },
    uLayerE: { value: 1 }, uLeak: { value: [0, 0, 0] },
    uSigma: { value: new THREE.Vector3(3.4, 0.34, 1.3) }, uIor: { value: 1.5 }, uDisp: { value: 0.06 },
    uView: { value: v3() }, uEye: { value: v3() }, uKey: { value: new THREE.Vector3(-0.35, 0.86, 0.36).normalize() },
    uMaskC: { value: new THREE.Vector2() }, uMaskR: { value: new THREE.Vector2(5, 10) }, uReveal: { value: 99 },
    uArtL: { value: -2 }, uVP: { value: new THREE.Matrix4() },
    uFoot: { value: 2.1 }, uShadowO: { value: new THREE.Vector2() }, uShadowK: { value: 0.5 }, uCaust: { value: 1 }, uFloorGlow: { value: 0 },
    uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, uPr: { value: 1 },
    uMetalF0: { value: new THREE.Vector3(0.2, 0.205, 0.215) },
    uDim: { value: 1 },
  };
}

const DEFS = /* glsl */ `
#define PAPER vec3(0.9131)
#define INK vec3(0.0056)
#define GRN vec3(0.0, 0.716, 0.266)
#define GRN2 vec3(0.0034, 0.578, 0.227)
#define GRN3 vec3(0.073, 0.791, 0.429)
#define TOPW ${TOP.w}
#define TOPH ${TOP.h}
#define SIDEW ${SIDE.w}
#define LAYERS ${LAYERS}
#define FLW ${FLOOR.w}
#define FLH ${FLOOR.h}
uniform float uT, uCoreE, uGlowE, uGlowR, uLayerE, uIor, uDisp, uReveal, uArtL, uFoot, uShadowK, uCaust, uFloorGlow, uPr, uDim;
uniform float uGY[4]; uniform float uLeak[3];
uniform sampler2D uAtlas, uFloorTex, uSlabTex;
uniform vec2 uFloorO, uGridO, uTopCell, uMaskC, uMaskR, uShadowO;
uniform vec3 uC[4]; uniform vec3 uH[4]; uniform vec3 uCoreC, uCoreH, uSigma, uView, uEye, uKey, uMetalF0;
uniform vec4 uWave; uniform mat4 uVP;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/* a glyph of the atlas (16 × 16 cells; the glyph box is the middle 62 % of a cell's width); f in [0,1]² with y up; gd: the cell's size in px */
float glyph(float idx, vec2 f, vec2 gd){
  vec2 cell = vec2(mod(idx, 16.0), floor(idx / 16.0));
  vec2 q = vec2(0.5 + (f.x - 0.5) * 0.62, f.y);
  vec2 uv = vec2(cell.x + q.x, 15.0 - cell.y + q.y) / 16.0;
  return textureGrad(uAtlas, uv, vec2(gd.x * 0.62 / 16.0, 0.0), vec2(0.0, gd.y / 16.0)).r;
}
float sdRR(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float caus(vec2 p, float t){
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 3; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 3.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}
/* the studio: a soft sky over a paper floor, three softboxes (a big one overhead behind, a tall strip on the right, a thin one front left) */
float softbox(vec3 d, vec3 a, vec2 s, float soft){
  vec3 t = normalize(cross(a, vec3(0.0, 1.0, 0.001))); vec3 b = cross(t, a);
  float k = dot(d, a); if (k <= 0.05) return 0.0;
  vec2 q = abs(vec2(dot(d, t), dot(d, b)) / k) - s;
  return 1.0 - smoothstep(-soft, soft + 0.02, max(q.x, q.y));
}
vec3 env(vec3 d, float soft){
  vec3 c = mix(vec3(0.5, 0.51, 0.52), vec3(0.95), smoothstep(-0.1, 0.85, d.y));
  c = mix(c, vec3(0.78, 0.78, 0.77), smoothstep(0.02, -0.3, d.y));
  c += 1.4 * softbox(d, normalize(vec3(-0.5, 0.78, -0.45)), vec2(0.5, 0.3), soft * 3.0 + 0.12);
  // a long strip light whose reflection crosses the top faces (seen from the shading eye) as one clean band
  c += 8.0 * softbox(d, normalize(vec3(-0.6, 0.465, -0.64)), vec2(0.7, 0.014), soft * 0.6);
  c += 0.55 * softbox(d, normalize(vec3(-0.6, 0.47, -0.64)), vec2(0.7, 0.07), 0.07);
  c += 2.2 * softbox(d, normalize(vec3(0.85, 0.32, -0.42)), vec2(0.07, 0.5), soft);
  c += 1.4 * softbox(d, normalize(vec3(-0.5, 0.25, 0.85)), vec2(0.05, 0.32), soft);
  return c;
}
/* exit "cipher": behind the wave front the surface is gone; in its band only a glyph's ink of each 16 px cell is left */
void dissolve(){
  if (uWave.w <= 0.0) return;
  vec2 sp = gl_FragCoord.xy / uPr;
  vec2 c = floor(sp / 16.0);
  float d = length((c + 0.5) * 16.0 - uWave.xy) + (h12(c) - 0.5) * 36.0;
  if (d < uWave.z - uWave.w) discard;
  if (d < uWave.z) {
    float idx = 1.0 + floor(h12(c + floor(uT * 9.0) * 0.37) * 94.0);
    float cov = glyph(idx, fract(sp / 16.0), vec2(1.0));
    if (cov < 0.45) discard;
  }
}
/* the floor's colour at a point of the paper (world xz); gpx: a pixel's size in world units there */
vec3 floorCol(vec2 xz, float gpx, out float glow){
  vec3 col = PAPER; glow = 0.0;
  vec4 nd = uVP * vec4(xz.x, 0.0, xz.y, 1.0);
  float m = (1.0 - smoothstep(uMaskR.x, uMaskR.y, length(xz - uMaskC))) * smoothstep(uArtL, uArtL + 0.5, nd.x / nd.w);
  vec2 g = (xz - uFloorO) / vec2(${FLOOR.cw.toFixed(4)}, ${FLOOR.ch.toFixed(4)});
  ivec2 ci = ivec2(floor(g));
  if (m > 0.002 && ci.x >= 0 && ci.y >= 0 && ci.x < FLW && ci.y < FLH) {
    m *= smoothstep(0.0, 1.2, uReveal - length(xz - uMaskC) - h12(vec2(ci)) * 1.6);
    vec4 dd = texelFetch(uFloorTex, ci, 0);
    float idx = floor(dd.r * 255.0 + 0.5);
    if (idx > 0.5 && m > 0.002) {
      float cov = glyph(idx, vec2(fract(g.x), 1.0 - fract(g.y)), gpx / vec2(${FLOOR.cw.toFixed(4)}, ${FLOOR.ch.toFixed(4)}));
      col = mix(col, INK, cov * dd.g * m);
      col = mix(col, GRN2, cov * dd.b * m * 0.85);
      glow += cov * dd.b * m * 0.4;
    }
  }
  /* the chip's shadow (soft, offset from the key light) and its contact; glass throws green light, metal only shade */
  float sd = sdRR(xz - uShadowO, vec2(uFoot), 0.2);
  float sh = (1.0 - smoothstep(-0.9, 1.4, sd)) * uShadowK;
  float ao = (1.0 - smoothstep(-0.3, 0.7, sdRR(xz - uMaskC, vec2(uFoot), 0.15))) * uShadowK;
  if (uCaust > 0.0) {
    col *= mix(vec3(1.0), vec3(0.62, 0.97, 0.8), sh * 0.85);
    col *= 1.0 - ao * 0.1;
    float cz = caus(xz * 1.25, uT * 0.45) * 0.7 + caus(xz.yx * 1.9 + 3.0, uT * 0.32) * 0.3;
    float cin = 1.0 - smoothstep(-0.6, 0.4, sd);
    col += GRN3 * cz * cin * 0.14 * uCaust;
    glow += cz * cin * 0.05 * uCaust;
  } else {
    col *= 1.0 - sh * 0.32 - ao * 0.12;
  }
  float spill = exp(-max(sdRR(xz - uMaskC, vec2(uFoot), 0.2), 0.0) / 1.1) * uFloorGlow;
  col = mix(col, col * vec3(0.55, 1.0, 0.78), spill * 0.5);
  glow += spill * 0.15;
  return col;
}
`;

/* the glass's trace through the stack */
const TRACE = /* glsl */ `
vec2 boxT(vec3 ro, vec3 rd, vec3 c, vec3 h){
  vec3 inv = 1.0 / rd;
  vec3 t0 = (c - h - ro) * inv, t1 = (c + h - ro) * inv;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  return vec2(max(max(tn.x, tn.y), tn.z), min(min(tf.x, tf.y), tf.z));
}
vec3 boxN(vec3 p, vec3 c, vec3 h){
  vec3 d = (p - c) / h; vec3 a = abs(d);
  if (a.x > a.y && a.x > a.z) return vec3(sign(d.x), 0.0, 0.0);
  if (a.y > a.z) return vec3(0.0, sign(d.y), 0.0);
  return vec3(0.0, 0.0, sign(d.z));
}
float coreT(vec3 ro, vec3 rd){ vec2 t = boxT(ro, rd, uCoreC, uCoreH); return (t.x < t.y && t.y > 0.0) ? max(t.x, 0.0) : 1e9; }
vec3 coreCol(vec3 p){
  vec3 q = (p - uCoreC) / uCoreH;
  float pat = h12(floor(p.xz * 9.0) + floor(uT * 4.0)) * 0.5 + 0.5 * h12(floor(p.zy * 9.0 + 3.0));
  return mix(GRN, GRN3, pat * 0.5) * (1.6 + uCoreE * 2.2) * (0.75 + 0.25 * (1.0 - max(abs(q.x), abs(q.z))));
}
float erfA(float x){ float t = 1.0 / (1.0 + 0.47047 * abs(x)); float y = 1.0 - t * (0.3480242 + t * (-0.0958798 + t * 0.7478556)) * exp(-x * x); return sign(x) * y; }
/* ∫ along p + d t, t in [0, len], of a gaussian round the core (flattened: the light spreads in the gaps) */
float glowSeg(vec3 p, vec3 d, float len){
  vec3 s = vec3(1.0, 2.6, 1.0) / uGlowR;
  vec3 q = (p - uCoreC) * s, e = d * s; float el = length(e); vec3 en = e / el;
  float t0 = -dot(q, en), b2 = max(dot(q, q) - t0 * t0, 0.0), L = len * el;
  return exp(-b2) * 0.886 * (erfA(L - t0) - erfA(-t0)) / el;
}
void layerHit(int l, vec2 xz, float gpx, inout vec3 L, inout vec3 T, inout vec3 G){
  vec2 g = (xz - uGridO) / uTopCell;
  ivec2 ci = ivec2(floor(g));
  if (ci.x < 0 || ci.y < 0 || ci.x >= TOPW || ci.y >= TOPH) return;
  vec4 dd = texelFetch(uSlabTex, ivec2(ci.x, ci.y + l * TOPH), 0);
  float idx = floor(dd.r * 255.0 + 0.5); if (idx < 0.5) return;
  float cov = glyph(idx, vec2(fract(g.x), 1.0 - fract(g.y)), gpx / uTopCell * (1.0 + float(l) * 0.9));
  T *= 1.0 - cov * dd.g * 0.92;
  vec3 e = GRN3 * cov * dd.b * (0.9 + uCoreE * 0.7) * uLayerE;
  L += T * e; G += T * e;
}
/* p: where the ray enters slab 'inside' (already bent into it), d its direction; d0: the eye ray; returns the light it brings back */
vec3 traceGlass(vec3 p, vec3 d, int inside, vec3 p0, vec3 d0, float gpx, out vec3 G){
  vec3 L = vec3(0.0), T = vec3(1.0); G = vec3(0.0);
  bool done = false, fl = false; vec2 fxz = vec2(0.0);
  for (int k = 0; k < 7; k++) {
    if (inside >= 0) {
      vec3 c = uC[inside], h = uH[inside];
      float te = max(boxT(p, d, c, h).y, 0.0);
      float tc = coreT(p, d), tend = min(te, tc);
      float tg = (uGY[inside] - p.y) / d.y;
      if (tg > 0.0 && tg < tend) layerHit(inside, (p + d * tg).xz, gpx, L, T, G);
      vec3 ge = GRN3 * glowSeg(p, d, tend) * uGlowE; L += T * ge; G += T * ge;
      T *= exp(-uSigma * tend);
      if (tc < te) { vec3 ce = coreCol(p + d * tc); L += T * ce; G += T * ce; done = true; break; }
      vec3 pe = p + d * te, n = boxN(pe, c, h);
      vec3 dr = refract(d, -n, uIor);
      if (dot(dr, dr) < 1e-4) { d = reflect(d, -n); p = pe + d * 1e-3; continue; }
      d = dr; p = pe + d * 1e-3; inside = -1;
    } else {
      float tb = 1e9; int hi = -1;
      for (int i = 0; i < 4; i++) { vec2 t = boxT(p, d, uC[i], uH[i]); if (t.x > 0.0 && t.x < t.y && t.x < tb) { tb = t.x; hi = i; } }
      float tc = coreT(p, d);
      float tf = d.y < -1e-4 ? -p.y / d.y : 1e9;
      float tend = min(min(tb, tc), tf);
      if (tend > 1e8) break;
      vec3 ge = GRN3 * glowSeg(p, d, min(tend, 8.0)) * uGlowE * 1.3; L += T * ge; G += T * ge;
      if (tc <= tend) { vec3 ce = coreCol(p + d * tc); L += T * ce; G += T * ce; done = true; break; }
      if (tf <= tend) { fxz = (p + d * tf).xz; fl = true; done = true; break; }
      p += d * tb; vec3 n = boxN(p, uC[hi], uH[hi]);
      d = refract(d, n, 1.0 / uIor); p += d * 1e-3; inside = hi;
    }
  }
  if (fl) {
    vec2 sxz = (p0 + d0 * (-p0.y / d0.y)).xz, dsp = fxz - sxz;
    float g0, g1, g2;
    vec3 fr = floorCol(sxz + dsp * (1.0 - uDisp), gpx, g0), fg = floorCol(fxz, gpx, g1), fb = floorCol(sxz + dsp * (1.0 + uDisp), gpx, g2);
    vec3 fc = vec3(fr.r, fg.g, fb.b);
    L += T * fc; G += T * GRN3 * g1;
  } else if (!done) L += T * PAPER;
  return L;
}
`;

const VS = /* glsl */ `
varying vec3 vWP; varying vec3 vWN;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz;
  vWN = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GLASS_FS = /* glsl */ `
${DEFS}
${TRACE}
uniform int uIdx;
varying vec3 vWP; varying vec3 vWN;
void main(){
  dissolve();
  vec3 N = normalize(vWN), d0 = -uView, V = normalize(uEye - vWP);
  float gpx = max(length(dFdx(vWP)), length(dFdy(vWP)));
  vec3 d = refract(d0, N, 1.0 / uIor);
  vec3 G;
  vec3 trans = traceGlass(vWP + d * 1e-3, d, uIdx, vWP, d0, gpx, G);
  float cv = clamp(dot(N, V), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - cv, 5.0);
  vec3 R = reflect(-V, N);
  float flatN = max(abs(N.x), max(abs(N.y), abs(N.z)));
  float bev = smoothstep(0.999, 0.9, flatN);
  vec3 refl = env(R, 0.015);
  vec3 col = mix(trans, refl, clamp(F + bev * 0.35, 0.0, 1.0));
  col += vec3(1.0) * pow(max(dot(R, uKey), 0.0), 700.0) * 5.0;
  col += vec3(1.0) * bev * 0.12;
  gl_FragColor = vec4(col * uDim + (1.0 - uDim) * PAPER, clamp(lum(G) * 1.2, 0.0, 1.0));
}`;

const METAL_FS = /* glsl */ `
${DEFS}
uniform int uIdx;
varying vec3 vWP; varying vec3 vWN;
/* an engraved row of glyphs: data row 'row', column at 'a' (cells), f.y up within the row; returns coverage (and its sample a little toward the light) */
float engr(int row, float a, float fy, vec2 gd, out vec4 dd, out float covL, vec2 lo){
  covL = 0.0; dd = vec4(0.0);
  int ci = int(floor(a)); if (ci < 0 || ci >= SIDEW || fy < 0.0 || fy > 1.0) return 0.0;
  dd = texelFetch(uSlabTex, ivec2(ci, row), 0);
  float idx = floor(dd.r * 255.0 + 0.5); if (idx < 0.5) return 0.0;
  vec2 f = vec2(fract(a), fy);
  covL = glyph(idx, f + lo, gd);
  return glyph(idx, f, gd);
}
void main(){
  dissolve();
  vec3 N = normalize(vWN), V = normalize(uEye - vWP);
  vec3 c = uC[uIdx], h = uH[uIdx], lp = vWP - c;
  bool top = N.y > 0.7, side = N.y < 0.7 && N.y > -0.7;
  vec3 Tg = top ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-N.z, 0.0, N.x) + 1e-4);
  vec3 Bt = normalize(cross(N, Tg));
  float acr = dot(vWP, Bt);
  float br = h11(floor(acr * 520.0)) * 0.55 + h11(floor(acr * 130.0) + 7.0) * 0.3 + h11(floor(acr * 31.0) + 3.0) * 0.15;
  float flatN = max(abs(N.x), max(abs(N.y), abs(N.z)));
  float bev = smoothstep(0.998, 0.88, flatN);
  vec3 R = reflect(-V, N);
  float rough = mix(0.22, 0.02, bev);
  vec3 acc = vec3(0.0);
  for (int i = -3; i <= 3; i++) acc += env(normalize(R + Tg * float(i) * rough * 0.55), 0.06 + rough * 0.4);
  acc /= 7.0;
  vec3 F0 = uMetalF0 * (0.86 + br * 0.28);
  float cv = clamp(dot(N, V), 0.0, 1.0);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - cv, 5.0) * 0.6;
  vec3 col = F * acc;
  // the key's highlight, smeared along the brushing (Ward-like)
  vec3 H = normalize(uKey + V);
  float ht = dot(H, Tg), hb = dot(H, Bt), hn = max(dot(H, N), 1e-3);
  col += F0 * 2.2 * exp(-(ht * ht / 0.09 + hb * hb / 0.0016) / (hn * hn)) * max(dot(N, uKey), 0.0);
  col += vec3(1.0) * bev * 0.1;
  // the engraving: the outer slab's top face carries its lines, every slab's two seen sides their two rows
  vec4 dd = vec4(0.0); float cov = 0.0, covL = 0.0;
  if (top) {
    vec2 g = (vWP.xz - uGridO) / uTopCell;
    ivec2 ci = ivec2(floor(g));
    if (ci.x >= 0 && ci.y >= 0 && ci.x < TOPW && ci.y < TOPH && lp.y > h.y - 0.02) {
      dd = texelFetch(uSlabTex, ivec2(ci.x, ci.y + uIdx * TOPH), 0);
      float idx = floor(dd.r * 255.0 + 0.5);
      if (idx > 0.5) {
        float gpx = max(length(dFdx(vWP)), length(dFdy(vWP)));
        vec2 f = vec2(fract(g.x), 1.0 - fract(g.y));
        cov = glyph(idx, f, gpx / uTopCell); covL = glyph(idx, f + vec2(-0.05, 0.03), gpx / uTopCell);
      }
    }
  } else if (side) {
    bool fx = abs(N.x) > abs(N.z);
    float a = fx ? (h.z - lp.z) / ${SIDE.cw.toFixed(3)} : (lp.x + h.x) / ${SIDE.cw.toFixed(3)};
    float rh = min(0.16, (2.0 * h.y - 0.06) / 2.0);
    float yy = (h.y - 0.03 - lp.y) / rh;
    int r = int(floor(yy));
    if (r >= 0 && r < 2 && (fx ? N.x : N.z) > 0.0) {
      int row = TOPH * LAYERS + uIdx * 4 + (fx ? 0 : 2) + r;
      float gpx = max(length(dFdx(vWP)), length(dFdy(vWP)));
      cov = engr(row, a, 1.0 - fract(yy), gpx / vec2(${SIDE.cw.toFixed(3)}, rh), dd, covL, vec2(0.04, 0.05));
    }
  }
  float groove = cov * (0.35 + dd.g * 0.65);
  col = mix(col, col * 0.16, groove * 0.92);
  col += vec3(0.9) * max(covL - cov, 0.0) * 0.22 * dd.g;
  vec3 em = GRN3 * cov * dd.b * (1.1 + uCoreE * 0.8) * uLayerE;
  // the gaps: the core's green light leaks onto the faces round them
  float dTop = h.y - lp.y, dBot = lp.y + h.y;
  float kT = uIdx > 0 ? uLeak[uIdx - 1] : 0.0, kB = uIdx < 3 ? uLeak[uIdx] : 0.0;
  if (side || bev > 0.1) em += GRN * (kT * exp(-dTop / 0.045) + kB * exp(-dBot / 0.045)) * 0.9;
  if (top && uIdx > 0) em += GRN * kT * 0.55 * exp(-length(lp.xz) / 1.5);
  if (N.y < -0.7 && uIdx < 3) em += GRN * kB * 0.4;
  col += em;
  gl_FragColor = vec4(col * uDim + (1.0 - uDim) * PAPER, clamp(lum(em) * 1.6, 0.0, 1.0));
}`;

const FLOOR_FS = /* glsl */ `
${DEFS}
varying vec3 vWP; varying vec3 vWN;
void main(){
  dissolve();
  float gpx = max(length(dFdx(vWP)), length(dFdy(vWP)));
  float g; vec3 c = floorCol(vWP.xz, gpx, g);
  gl_FragColor = vec4(c, clamp(g, 0.0, 1.0));
}`;

const CORE_FS = /* glsl */ `
${DEFS}
varying vec3 vWP; varying vec3 vWN;
void main(){
  dissolve();
  vec3 N = normalize(vWN);
  vec3 q = (vWP - uCoreC) / uCoreH;
  vec2 uvf = abs(N.y) > 0.5 ? vWP.xz : abs(N.x) > 0.5 ? vWP.zy : vWP.xy;
  float pat = h12(floor(uvf * 9.0) + floor(uT * 4.0) * 0.13);
  float edge = smoothstep(0.75, 1.0, max(max(abs(q.x), abs(q.z)), abs(q.y)));
  vec3 c = mix(GRN2, GRN3, pat * 0.6 + edge * 0.4) * (1.0 + uCoreE * 1.5);
  gl_FragColor = vec4(c, clamp(0.55 + uCoreE * 0.45, 0.0, 1.0));
}`;

/* a light pane (gap glows): green tint round the stack's outline at a gap's height, premultiplied over the paper, its glow into alpha */
const LEAK_FS = /* glsl */ `
${DEFS}
uniform float uK; uniform vec2 uHalf; uniform vec2 uCen;
varying vec3 vWP; varying vec3 vWN;
void main(){
  dissolve();
  float sd = sdRR(vWP.xz - uCen, uHalf, 0.08);
  float a = (sd > -0.02 ? exp(-max(sd, 0.0) / 0.26) * smoothstep(-0.02, 0.05, sd) : 0.0) * uK;
  if (a < 0.003) discard;
  gl_FragColor = vec4(GRN3 * a * 0.55, a * 0.75);
}`;

/* the proof, the seal: a small block of green (glass or anodized), lit by the studio; uFlat takes it to the h1's flat green */
const SOLID_FS = /* glsl */ `
${DEFS}
uniform vec3 uCol; uniform float uE, uFlat, uA;
varying vec3 vWP; varying vec3 vWN;
void main(){
  dissolve();
  vec3 N = normalize(vWN), V = normalize(uEye - vWP);
  float cv = clamp(dot(N, V), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - cv, 5.0);
  vec3 R = reflect(-V, N);
  vec3 c = uCol * (0.55 + 0.5 * max(dot(N, uKey), 0.0)) + uCol * uE;
  c = mix(c, env(R, 0.03), F * 0.8) + vec3(1.0) * pow(max(dot(R, uKey), 0.0), 300.0) * 1.5;
  c = mix(c, GRN, uFlat);
  gl_FragColor = vec4(c, clamp(uE * 0.6, 0.0, 1.0) * (1.0 - uFlat));
}`;

const SPRITE_FS = /* glsl */ `
uniform float uA; varying vec2 vUv;
void main(){ float d = length(vUv - 0.5) * 2.0; float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.85, 1.0, d)) * uA;
  gl_FragColor = vec4(vec3(0.0, 0.716, 0.266) * a * 0.5, a); }`;

const premult = (m: THREE.ShaderMaterial) => {
  m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor;
  return m;
};

export function materials(U: Uniforms) {
  const mk = (fs: string, extra: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { ...U, ...extra } });
  return {
    glass: (i: number) => mk(GLASS_FS, { uIdx: { value: i } }),
    metal: (i: number) => mk(METAL_FS, { uIdx: { value: i } }),
    floor: () => mk(FLOOR_FS),
    core: () => mk(CORE_FS),
    leak: () => premult(mk(LEAK_FS, { uK: { value: 0 }, uHalf: { value: new THREE.Vector2(2, 2) }, uCen: { value: new THREE.Vector2() } })),
    solid: (col: THREE.Color) => mk(SOLID_FS, { uCol: { value: col }, uE: { value: 0 }, uFlat: { value: 0 }, uA: { value: 1 } }),
    sprite: () => premult(new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: SPRITE_FS, uniforms: { uA: { value: 0 } },
    })),
  };
}
