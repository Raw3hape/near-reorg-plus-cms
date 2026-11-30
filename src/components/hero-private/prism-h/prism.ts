// Hero study "Prism H"'s object and its two materials (`?mat=glass|metal`). The scene (./scene.ts) drives them through their uniforms.
// · The prism: a hexagonal block standing on the paper, a vertical edge toward the camera (two equal faces and the top seen, as an iso drawing),
//   every edge rounded by a few flat facets (a convex hull of the rounded outline's points), so the bevels are crisp cut lines that catch the light.
// · The studio: no HDR file; one analytic environment in GLSL (a grey sweep, softboxes and strips placed so the faces the camera sees reflect them:
//   a bright stripe on the left face, a thin strip on the right, a big box over the top), turned a hair by the scene so the highlights glide.
// · Glass (the showpiece): a ShaderMaterial that traces each pixel's light through the solid. The view ray refracts in at the face (Snell, the face's
//   flat normal), runs to the far side (an analytic ray / convex-hull exit against the prism's planes: its 6 sides, top, bottom and the 12 chamfers),
//   refracts out (or reflects inside once more if it can't: total internal reflection, the sparkle), and lands on the floor: the floor's own frame (the
//   ASCII field, drawn first into a target by the scene) is sampled there, so the glyphs behind and under the glass bend through it for real. Three
//   rays (R, G, B at slightly different indices: dispersion at the edges), Beer–Lambert absorption over the path length (thin = mint, thick = deep
//   NEAR green), a fresnel mix with the studio (the bright rims and the softbox stripes), and the core's green light gathered along the inner ray.
// · Metal: dark gunmetal (it holds its own against light paper and lets the green read as light; a light satin aluminium washes out on #F5F5F5),
//   brushed: fine vertical streaks on the sides, lathe rings on the top (the highlights stretch along the brushing: the softboxes blurred more along
//   it), polished bevels. Its sides are engraved with ciphered ASCII that glows green in the grooves; a green-lit slot low on the entry face is
//   where the data goes in.
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";

export const R = 1.32;                                // circumradius (object units)
export const HGT = 2.75;                              // height
const RC = 0.1, RB = 0.07;                            // corner rounding, edge rounding
export const APO = R * Math.cos(Math.PI / 6);         // apothem
export const FACE0 = THREE.MathUtils.degToRad(15);    // the first face's normal angle, atan2(z, x): faces at 15° + 60° k (a corner at 45°, toward the camera)

/** the prism, centred on its middle (y from −HGT/2 to HGT/2): flat facets everywhere (rounded edges as cut bevels) */
export function prismGeometry() {
  const pts: THREE.Vector3[] = [];
  const cd = (APO - RC) / Math.cos(Math.PI / 6);       // the corner arcs' centres
  const S = 3;
  for (let k = 0; k < 6; k++) {
    const ca = FACE0 + Math.PI / 6 + (k * Math.PI) / 3;
    const cx = Math.cos(ca) * cd, cz = Math.sin(ca) * cd;
    for (let s = 0; s <= 3; s++) {
      const a = FACE0 + (k * Math.PI) / 3 + (s / 3) * (Math.PI / 3);
      for (let j = 0; j <= S; j++) {
        const th = (j / S) * (Math.PI / 2), inset = RB * (1 - Math.cos(th)), y = HGT / 2 - RB + RB * Math.sin(th);
        const r = RC - inset;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r), new THREE.Vector3(cx + Math.cos(a) * r, -y, cz + Math.sin(a) * r));
      }
    }
  }
  return new ConvexGeometry(pts);
}

/** the planes the glass's rays leave by (object space, n · p = d): 6 sides, top, bottom, 12 chamfers at 45° */
export function prismPlanes() {
  const out: THREE.Vector4[] = [];
  const c45 = Math.SQRT1_2, inset = RB * (1 - c45), y45 = HGT / 2 - RB + RB * c45;
  for (let k = 0; k < 6; k++) {
    const a = FACE0 + (k * Math.PI) / 3, nx = Math.cos(a), nz = Math.sin(a);
    out.push(new THREE.Vector4(nx, 0, nz, APO));
    for (const sy of [1, -1]) {
      const n = new THREE.Vector3(nx, sy, nz).normalize();
      out.push(new THREE.Vector4(n.x, n.y, n.z, n.dot(new THREE.Vector3(nx * (APO - inset), sy * y45, nz * (APO - inset)))));
    }
  }
  out.push(new THREE.Vector4(0, 1, 0, HGT / 2), new THREE.Vector4(0, -1, 0, HGT / 2));
  return out;
}

/* ── the studio ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
// az = atan(x, z), el = asin(y). The camera sits at az 45°, el 35°: the left face reflects az ≈ −15°, the right face az ≈ 105°, the top az ≈ −135°
// (all at el ≈ 35°). blur: the softboxes' edge softness along az / el (the metal's roughness and its brushing).
export const ENV = /* glsl */ `
  uniform float uEnvRot, uDark;
  float sbox(vec2 ae, vec2 c, vec2 s, vec2 bl){ vec2 d = abs(ae - c) - s; return (1.0 - smoothstep(-bl.x, bl.x, d.x)) * (1.0 - smoothstep(-bl.y, bl.y, d.y)); }
  // A long lens: each flat face reflects only a ≈0.1 rad slice of the studio (the side faces look down at the floor's reflection, el ≈ −0.62; the
  // left face at az ≈ −0.26, the right at ≈ 1.83, the top at ≈ −2.36, el ≈ +0.62), so the studio is drawn at that scale round those directions: a
  // graded sweep across each face (the left lit toward the front edge, the right darker, the top a soft box falling off toward the back) and one
  // narrow strip per side face; the corner bevels sweep through the azimuths between and catch a line at the front.
  vec3 env(vec3 d, vec2 bl){
    float az = atan(d.x, d.z) + uEnvRot; az = mod(az + 3.14159265, 6.2831853) - 3.14159265;
    float el = asin(clamp(d.y, -1.0, 1.0));
    vec2 ae = vec2(az, el);
    float sky = smoothstep(-0.2, 0.9, el);
    vec3 c = mix(mix(vec3(0.8, 0.81, 0.805), vec3(0.97), sky), mix(vec3(0.045, 0.05, 0.055), vec3(0.2, 0.21, 0.22), sky), uDark);
    c = mix(c, mix(vec3(0.9), vec3(0.06), uDark), smoothstep(0.0, -0.35, el));          // the floor (paper, or the dark studio's)
    float k = 1.0 - uDark * 0.3;
    float side = sbox(ae, vec2(0.0, -0.62), vec2(9.0, 0.35), vec2(0.01, 0.2));
    c += side * k * ((2.2 + uDark * 1.6) * smoothstep(-0.37, -0.14, az) * (1.0 - smoothstep(-0.14, 0.05, az)));   // left face: a sweep, brighter toward the front
    c += 5.0 * k * (1.0 + 2.5 * (1.0 - uDark)) * sbox(ae, vec2(-0.215, -0.62), vec2(0.007, 0.5), bl);                   // left face: a narrow strip
    c += side * k * (0.55 * smoothstep(1.98, 1.72, az) * smoothstep(1.55, 1.7, az));       // right face: a dim sweep
    c += 3.0 * k * (1.0 + 2.5 * (1.0 - uDark)) * sbox(ae, vec2(1.875, -0.62), vec2(0.0045, 0.5), bl);                   // right face: a thin strip
    c += 3.0 * k * (1.0 + 1.5 * (1.0 - uDark)) * sbox(ae, vec2(0.75, -0.62), vec2(0.025, 0.5), bl);                     // the front corner's bevel: a line
    c += k * (2.4 + uDark * 1.0) * sbox(ae, vec2(-2.36, 0.66), vec2(0.5, 0.08), vec2(bl.x, 0.08));         // the top: a soft box, falling off toward the back
    c += 5.0 * k * sbox(ae, vec2(0.0, 1.3), vec2(3.2, 0.14), bl);                          // overhead (the top bevels' lines)
    c += 1.8 * k * sbox(ae, vec2(2.7, 0.0), vec2(0.05, 0.9), bl);                          // a back strip (internal reflections)
    return c;
  }
  // what the glass sees through itself (rays leaving it upward, or bouncing inside): the paper studio with two black cards standing round the set
  // and a bright panel (the dark and light lines that make thick glass read as glass on white)
  vec3 envT(vec3 d){
    float az = atan(d.x, d.z) + uEnvRot * 2.0; az = mod(az + 3.14159265, 6.2831853) - 3.14159265;
    float el = asin(clamp(d.y, -1.0, 1.0));
    vec2 ae = vec2(az, el);
    vec3 c = mix(vec3(0.9), vec3(0.97), smoothstep(-0.2, 0.8, el));
    c *= 1.0 - 0.42 * sbox(ae, vec2(2.35, 0.05), vec2(0.3, 0.5), vec2(0.18));
    c *= 1.0 - 0.38 * sbox(ae, vec2(-1.15, 0.05), vec2(0.2, 0.5), vec2(0.16));
    c *= 1.0 - 0.5 * sbox(ae, vec2(0.35, -0.05), vec2(0.035, 0.6), vec2(0.025));
    c += 1.2 * sbox(ae, vec2(-0.45, 0.25), vec2(0.18, 0.5), vec2(0.04));
    return min(c, vec3(1.0));
  }`;

const VS = /* glsl */ `
  varying vec3 vWP, vWN, vOP, vON;
  void main(){
    vOP = position; vON = normal;
    vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// the cipher exit's break-up: screen cells behind the wave's front are gone, cells at the front flicker out (the overlay draws glyphs there)
const WAVE = /* glsl */ `
  uniform vec4 uWave; uniform float uWaveCell; uniform sampler2D tAtlas;
  float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float wglyph(float gi, vec2 f){
    vec2 cl = vec2(mod(gi, 16.0), floor(gi / 16.0));
    return texture2D(tAtlas, vec2((cl.x + 0.19 + f.x * 0.62) / 16.0, (8.0 - cl.y - 1.0 + 0.08 + f.y * 0.84) / 8.0)).r;
  }
  // the cipher exit: at the wave's front the object turns into glyphs (each screen cell keeps only a glyph's pixels), behind it it is gone
  void waveCut(){
    if (uWave.z <= 0.0) return;
    vec2 cell = floor(gl_FragCoord.xy / uWaveCell);
    float dd = length((cell + 0.5) * uWaveCell - uWave.xy) - uWave.z + (hh(cell * 0.71) - 0.5) * uWave.w * 0.18;
    if (dd < -uWave.w * 0.32) discard;
    float k = smoothstep(uWave.w * 0.12, -uWave.w * 0.02, dd);
    if (k <= 0.0) return;
    float tick = floor(uWave.z / (uWaveCell * 0.6));
    float gi = 112.0 + floor(hh(cell + tick * 0.37) * 16.0);
    if (hh(cell * 1.3 + 0.5) > 0.4) gi = 33.0 + floor(hh(cell + tick * 0.21) * 94.0);
    float g = wglyph(gi, fract(gl_FragCoord.xy / uWaveCell));
    if (g < 0.45) discard;
    if (hh(cell + 3.1 + tick * 0.11) < smoothstep(-uWave.w * 0.02, -uWave.w * 0.3, dd)) discard;
  }`;

export type PrismMat = THREE.ShaderMaterial;

/** the glass: traced refraction of the floor's frame (tBg), dispersion, absorption, fresnel, the core's light */
export function glassMaterial(planes: THREE.Vector4[], atlas: THREE.Texture): PrismMat {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tBg: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uVP: { value: new THREE.Matrix4() }, uInvModel: { value: new THREE.Matrix4() }, uModel: { value: new THREE.Matrix4() }, uModel3: { value: new THREE.Matrix3() },
      uPl: { value: planes }, uIOR: { value: 1.5 }, uDisp: { value: 0.045 }, uSigma: { value: new THREE.Vector3(1.16, 0.07, 0.28) }, uAbs: { value: 1 },
      uCore: { value: 0 }, uFill: { value: 1 }, uEnvRot: { value: 0 }, uDark: { value: 0 }, uSweep: { value: new THREE.Vector2(-9, 0) }, uFloorY: { value: 0 },
      uWave: { value: new THREE.Vector4(0, 0, 0, 1) }, uWaveCell: { value: 16 }, uHeat: { value: 0 }, tAtlas: { value: atlas },
    },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBg; uniform vec2 uRes; uniform mat4 uVP, uInvModel, uModel; uniform mat3 uModel3; uniform vec4 uPl[20];
      uniform float uIOR, uDisp, uAbs, uCore, uFill, uFloorY, uHeat; uniform vec3 uSigma; uniform vec2 uSweep;
      varying vec3 vWP, vWN, vOP, vON;
      ${ENV}
      ${WAVE}
      // leave the solid: from p along d (object space, inside), the nearest plane ahead
      float exitT(vec3 p, vec3 d, out vec3 nx){
        float tm = 1e5; nx = vec3(0.0, 1.0, 0.0);
        for (int i = 0; i < 20; i++) { vec3 n = uPl[i].xyz; float dn = dot(n, d); if (dn > 1e-4) { float t = (uPl[i].w - dot(n, p)) / dn; if (t < tm) { tm = t; nx = n; } } }
        return max(tm, 0.0);
      }
      // what a ray leaving the glass sees: the floor's frame where it lands, else the studio (seen across the paper)
      vec3 look(vec3 q, vec3 d){
        vec3 wq = (uModel * vec4(q, 1.0)).xyz, wd = normalize(mat3(uModel) * d);
        if (wd.y < -0.03) {
          vec3 f = wq + wd * ((uFloorY - wq.y) / wd.y);
          vec4 c = uVP * vec4(f, 1.0); vec2 uv = c.xy / c.w * 0.5 + 0.5;
          float off = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0));
          return mix(texture2D(tBg, clamp(uv, 0.002, 0.998)).rgb, vec3(0.96), smoothstep(0.0, 0.2, off));
        }
        return envT(wd);
      }
      // one wavelength through the solid; returns its light, the path length, the core's light gathered
      vec3 through(vec3 p, vec3 v, vec3 n, float ior, out float len, out float core){
        vec3 d = refract(v, n, 1.0 / ior), nx;
        float t = exitT(p, d, nx);
        // the core: a vertical line of light up the axis; closest approach of the inner ray (xz)
        vec2 a = p.xz, b = d.xz; float tc = clamp(-dot(a, b) / max(dot(b, b), 1e-5), 0.0, t);
        vec3 pc = p + d * tc;
        core = exp(-dot(pc.xz, pc.xz) / 0.09) * smoothstep(${(HGT / 2).toFixed(3)}, ${(HGT / 2 - 0.9).toFixed(3)}, abs(pc.y));
        len = t; p += d * t;
        vec3 o = refract(d, -nx, ior);
        if (dot(o, o) > 1e-6) return look(p, o);
        // total internal reflection: once more round the inside
        d = reflect(d, -nx); p += d * 1e-3;
        float t2 = exitT(p, d, nx); len += t2; p += d * t2;
        o = refract(d, -nx, ior);
        if (dot(o, o) > 1e-6) return look(p, o);
        return envT(normalize(uModel3 * reflect(d, -nx))) * 0.85;
      }
      void main(){
        waveCut();
        vec3 V = normalize(vWP - cameraPosition), N = normalize(vWN);
        vec3 oV = normalize((uInvModel * vec4(V, 0.0)).xyz), oN = normalize(vON);
        float l0, l1, l2, c0, c1, c2;
        vec3 tr;
        tr.r = through(vOP, oV, oN, uIOR - uDisp, l0, c0).r;
        tr.g = through(vOP, oV, oN, uIOR, l1, c1).g;
        tr.b = through(vOP, oV, oN, uIOR + uDisp, l2, c2).b;
        float sc = length(uModel[0].xyz);
        vec3 len = vec3(l0, l1, l2) * sc;
        tr *= exp(-uSigma * len * uAbs);
        // the core's light, and the faint green the thick glass holds in itself
        float core = (c0 + c1 + c2) / 3.0;
        tr = mix(tr, vec3(0.05, 0.9, 0.56), clamp(core * uCore * 0.5, 0.0, 0.85));
        tr += vec3(0.12, 0.2, 0.15) * core * core * uCore * 0.25;
        tr += vec3(0.0, 0.5, 0.3) * uHeat * (1.0 - exp(-len.g * 0.7)) * 0.4;
        // the surface: fresnel with the studio
        float ci = clamp(dot(-V, N), 0.0, 1.0);
        float F = 0.04 + 0.96 * pow(1.0 - ci, 5.0);
        float ang = atan(oN.z, oN.x), fa = ${FACE0.toFixed(5)} + floor((ang - ${FACE0.toFixed(5)}) / 1.0471976 + 0.5) * 1.0471976;
        float bevel = 1.0 - max((1.0 - step(0.001, abs(oN.y))) * step(0.9995, cos(ang - fa)), step(0.999, abs(oN.y)));
        F = mix(F, max(F, 0.22), bevel);                                // the cut bevels: crisp lines
        vec3 refl = env(reflect(V, N), vec2(0.006));
        tr *= mix(0.55, 1.0, smoothstep(0.05, 0.4, ci));            // the grazing rim: long paths, darker
        vec3 col = tr * (1.0 - F) + refl * F;
        // the settle's sweep: a band of light up the glass
        col += vec3(0.6, 1.0, 0.8) * exp(-pow((vOP.y - uSweep.x) / 0.14, 2.0)) * uSweep.y * 0.28;
        col = col / (1.0 + max(col - 1.0, 0.0) * 0.6);
        gl_FragColor = vec4(min(col, vec3(1.0)), uFill);
      }`,
  });
}

/** the metal: brushed gunmetal, polished bevels, engraved ciphered ASCII glowing green in its grooves, a green-lit slot on the entry face */
export function metalMaterial(atlas: THREE.Texture): PrismMat {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      tAtlas: { value: atlas }, uT: { value: 0 }, uCore: { value: 0 }, uFill: { value: 1 }, uEnvRot: { value: 0 }, uDark: { value: 1 },
      uSweep: { value: new THREE.Vector2(-9, 0) }, uSlot: { value: 0.4 }, uEngr: { value: 0.3 }, uScr: { value: 0 }, uRise: { value: 0 },
      uWave: { value: new THREE.Vector4(0, 0, 0, 1) }, uWaveCell: { value: 16 },
    },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform float uT, uCore, uFill, uSlot, uEngr, uScr, uRise; uniform vec2 uSweep;
      varying vec3 vWP, vWN, vOP, vON;
      ${ENV}
      ${WAVE}
      float vn(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hh(vec2(i, 3.1)), hh(vec2(i + 1.0, 3.1)), f); }
      float glyph(float gi, vec2 f){
        vec2 cl = vec2(mod(gi, 16.0), floor(gi / 16.0));
        vec2 uv = vec2((cl.x + 0.19 + f.x * 0.62) / 16.0, (8.0 - cl.y - 1.0 + 0.08 + f.y * 0.84) / 8.0);
        return texture2D(tAtlas, uv).r;
      }
      void main(){
        waveCut();
        vec3 V = normalize(vWP - cameraPosition), N = normalize(vWN), on = normalize(vON);
        float side = 1.0 - step(0.02, abs(on.y));
        float ang = atan(on.z, on.x);
        float fk = floor((ang - ${FACE0.toFixed(5)}) / 1.0471976 + 0.5);
        float fa = ${FACE0.toFixed(5)} + fk * 1.0471976;
        float flat_ = side * step(0.9995, cos(ang - fa));
        float top = step(0.999, on.y), bot = step(0.999, -on.y);
        float bev = 1.0 - max(flat_, max(top, bot));
        vec3 tg = vec3(sin(fa), 0.0, -cos(fa));
        float u = dot(vOP, tg), v = vOP.y;
        // brushing: vertical streaks on the sides, lathe rings on the top
        float rr = length(vOP.xz);
        float st = flat_ > 0.5 ? vn(u * 380.0) * 0.6 + vn(u * 1150.0 + 7.0) * 0.4 : top > 0.5 ? vn(rr * 520.0) * 0.6 + vn(rr * 1500.0) * 0.4 : 0.5;
        vec2 bl = flat_ > 0.5 ? vec2(0.012, 0.12) : top > 0.5 ? vec2(0.05, 0.04) : vec2(0.006);
        bl *= 0.85 + st * 0.3;
        vec3 R = reflect(V, N);
        float ci = clamp(dot(-V, N), 0.0, 1.0);
        vec3 F0 = mix(vec3(0.36, 0.375, 0.39), vec3(0.62, 0.64, 0.66), bev);
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - ci, 5.0);
        vec3 col = env(R, bl) * F * (0.93 + st * 0.14);
        col += vec3(0.012, 0.013, 0.014);
        // engraving: rows of ciphered ASCII on the two seen faces, glowing green in the grooves; a slot low on the entry face
        float glow = 0.0, groove = 0.0;
        if (flat_ > 0.5) {
          float cw = 0.074, chh = 0.12;
          vec2 g = vec2(u / cw, (v - 0.2) / chh);
          vec2 cell = floor(g), f = fract(g);
          float half_ = ${(APO * Math.tan(Math.PI / 6)).toFixed(3)} - 0.2;
          float inBlock = step(abs(u) + cw * 0.5, half_) * step(-7.0, cell.y) * step(cell.y, 6.0);
          float lineLen = floor(hh(vec2(cell.y, fk * 3.7)) * 9.0) + 6.0;
          float colI = floor((u + half_) / cw);
          inBlock *= step(colI, lineLen) * step(0.18, hh(vec2(cell.y * 1.7, fk)));
          float roll = floor(uT * (0.4 + hh(cell + fk) * 1.2) + hh(cell.yx) * 9.0);
          float gi = 112.0 + floor(hh(cell + roll * 0.31 + fk * 5.3) * 16.0);
          if (hh(cell * 1.3 + fk) > 0.55) gi = 33.0 + floor(hh(cell + roll * 0.17) * 94.0);
          float m = glyph(gi, f) * inBlock;
          float wave = exp(-pow((v + ${(HGT / 2).toFixed(3)} + 0.3 - uRise * ${(HGT + 0.6).toFixed(3)}) / 0.45, 2.0)) * uCore;
          groove = m;
          glow = m * (uEngr + wave * 1.4 + uScr * 0.6);
          // the slot: low on the face the data comes in by (normal ≈ +z)
          if (fk == 1.0) {
            float sl = (1.0 - smoothstep(0.0, 0.012, abs(v + ${(HGT / 2 - 0.22).toFixed(3)}) - 0.032)) * (1.0 - smoothstep(0.0, 0.01, abs(u) - (half_ + 0.06)));
            float rim = (1.0 - smoothstep(0.0, 0.01, abs(abs(v + ${(HGT / 2 - 0.22).toFixed(3)}) - 0.04))) * step(abs(u), half_ + 0.07);
            col = mix(col, vec3(0.01), rim * 0.8);
            glow += sl * (0.5 + uSlot * 1.6);
            groove = max(groove, sl * 0.6);
          }
        }
        // a small green square inlaid in the top (the proof's mark)
        if (top > 0.5) {
          vec2 q = abs(vOP.xz) - 0.085;
          float sq = 1.0 - smoothstep(0.0, 0.006, max(q.x, q.y));
          float sqr = 1.0 - smoothstep(0.0, 0.006, abs(max(q.x, q.y) - 0.018));
          col = mix(col, vec3(0.008), sqr * 0.9);
          glow += sq * (0.35 + uCore * 1.2);
          groove = max(groove, sq);
        }
        col = mix(col, col * 0.18, groove);
        col = mix(col, vec3(0.0, 0.86, 0.553), min(glow, 1.0) * 0.85) + vec3(0.0, 0.14, 0.09) * smoothstep(1.0, 2.5, glow);
        col += vec3(0.6, 1.0, 0.8) * exp(-pow((vOP.y - uSweep.x) / 0.16, 2.0)) * uSweep.y * 0.35 * (0.4 + bev);
        col = col / (1.0 + max(col - 1.0, 0.0) * 0.6);
        gl_FragColor = vec4(min(col, vec3(1.0)), uFill);
      }`,
  });
}

/** the seal: a small green cube (the prism compressed), lit simply, the studio in its rims */
export function sealMaterial(): PrismMat {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uA: { value: 0 }, uHot: { value: 0 }, uG: { value: 0 }, uEnvRot: { value: 0 }, uDark: { value: 0 }, uBase: { value: new THREE.Vector3(0.043, 0.784, 0.514) } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform float uA, uHot, uG; uniform vec3 uBase;
      varying vec3 vWP, vWN, vOP, vON;
      ${ENV}
      void main(){
        vec3 V = normalize(vWP - cameraPosition), N = normalize(vWN);
        vec3 g = vec3(0.0, 0.862, 0.553);
        float lam = 0.55 + 0.45 * max(dot(N, normalize(vec3(-0.45, 1.0, 0.3))), 0.0);
        vec3 base = mix(uBase, g, uG) * lam;
        float ci = clamp(dot(-V, N), 0.0, 1.0), F = 0.04 + 0.96 * pow(1.0 - ci, 5.0);
        vec3 col = mix(base, env(reflect(V, N), vec2(0.02)), F * 0.8) + g * uHot;
        gl_FragColor = vec4(min(col, vec3(1.0)), uA);
      }`,
  });
}
