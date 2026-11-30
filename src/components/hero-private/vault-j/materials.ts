// Hero study "Vault J"'s materials (./scene.ts): two looks for the same vault, `?mat=glass` (default) and `?mat=metal`, both custom shaders with
// nothing downloaded:
//   · STUDIO: a procedural photo studio both reflect: a paper-light room, a large overhead softbox, a tall strip left, a kicker behind, and a dark flag
//     on the right (glass on white paper needs dark reflections to have edges). The softboxes are rectangles at a finite distance, intersected per
//     pixel, so a flat face reflects a gradient that moves across it, not one flat colour; their edges soften with roughness.
//   · GLASS: thick solid NEAR-green glass. The scene first draws everything behind the glass (the floor's ASCII, the vault's ciphered inside, its
//     core) into a texture; each glass surface samples it with a refraction offset (the surface normal's bend, scaled by the glass's thickness along
//     the view ray: flat walls shift the picture, bevels bend it hard), the three channels at slightly different offsets (dispersion at the edges).
//     The thickness is exact: the view ray is intersected with the outer box and with the hollow inside, so the walls seen edge-on read deep green and
//     the middle light mint (Beer–Lambert absorption, red absorbed most). The edges of the cavity and the back edges show through as fine dark-green
//     lines (light trapped in the walls). Fresnel: the studio, faint face-on, a bright rim at the bevels. A slot on the left face (the opening the
//     data goes in by) and a small port on the lid's top (where the proof comes out).
//   · METAL: graphite titanium, machined. Brushed: the sides along their length, the lid spun (concentric rings round its centre); each reflection
//     is three studio samples spread across the brushing (an anisotropic highlight). Its faces carry ENGRAVED ASCII, cut in (an emboss from the glyph
//     atlas: the lit lip and the shadowed wall of each groove); some grooves are vents and glow green from inside. The slot is a cut with a lit
//     chamfer and green light in it. Dark graphite, not light aluminium: on light paper only a dark metal lets the green inside read as light.
//   · FLOOR: the vault's contact shadow and, for glass, the light it lets through: a green-tinted shadow with a moving web of caustics, brightest
//     at the edges where the glass focuses it.
// Both vault materials can dissolve cell by cell behind a screen-space front (the "cipher" exit): `uWave` (centre px, radius px).
import * as THREE from "three";
import { ATLAS } from "./ascii";

export const STUDIO = /* glsl */ `
  float rectL(vec3 p, vec3 d, vec3 n, vec3 c, vec3 ax, vec3 ay, vec2 hs, float soft){
    float dn = dot(d, n); if (dn > -1e-3) return 0.0;   // n: the softbox's face, toward the set
    float t = dot(c - p, n) / dn; if (t < 0.0) return 0.0;
    vec3 h = p + d * t - c; vec2 q = abs(vec2(dot(h, ax), dot(h, ay))) - hs;
    float sd = max(q.x, q.y);
    float s = soft * (0.1 + t * 0.06);
    return 1.0 - smoothstep(-s, s, sd);
  }
  // the studio round the vault (world space; the vault stands at the origin, the paper at y = 0)
  vec3 studio(vec3 p, vec3 d, float rough, float dark){
    float up = d.y;
    // (linear values: the paper #F5F5F5 is 0.91)
    vec3 c = mix(vec3(0.62), vec3(0.45), smoothstep(0.1, 0.9, up));               // the room above
    c = mix(c, vec3(0.03), exp(-pow((up - 0.06) / 0.09, 2.0)));                   // black cards round the set, low: dark lines in every bevel
    c = mix(c, vec3(0.91), smoothstep(0.0, -0.2, up));                            // the paper below
    c *= 1.0 - dark * 0.5 * smoothstep(-0.1, 0.4, up);                           // metal: a darker room (only the softboxes and the paper light it)
    float sf = 0.25 + rough * 6.0;
    c += vec3(5.0) * rectL(p, d, vec3(0.0, -1.0, 0.0), vec3(-7.6, 9.0, -7.4), vec3(0.7071, 0.0, -0.7071), vec3(0.7071, 0.0, 0.7071), vec2(4.0, 0.75), sf);   // overhead: a long band across the lid
    c += vec3(3.5) * rectL(p, d, vec3(0.0, -1.0, 0.0), vec3(-9.6, 9.0, -9.4), vec3(0.7071, 0.0, -0.7071), vec3(0.7071, 0.0, 0.7071), vec2(4.0, 0.22), sf);   // and its thin twin
    c += vec3(1.7) * rectL(p, d, vec3(1.0, 0.0, 0.0), vec3(-8.0, 3.0, 2.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(0.9, 3.2), sf);     // strip, left
    c += vec3(1.3) * rectL(p, d, vec3(0.0, 0.0, 1.0), vec3(2.0, 3.5, -8.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(1.2, 2.6), sf);     // kicker, behind
    c += vec3(1.1) * rectL(p, d, vec3(0.0, 0.0, -1.0), vec3(-3.0, 2.2, 9.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(2.6, 0.5), sf);    // a low bar, front
    c *= 1.0 - 0.8 * rectL(p, d, vec3(-1.0, 0.0, 0.0), vec3(8.0, 2.5, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(4.5, 2.4), sf);      // flag, right
    c *= 1.0 - 0.55 * rectL(p, d, vec3(0.0, 0.0, -1.0), vec3(3.5, 3.0, 8.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(1.6, 3.0), sf);     // flag, front right
    return c;
  }`;

const VS = /* glsl */ `
  varying vec3 vWP, vWN;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const COMMON = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 slab(vec3 ro, vec3 rd, vec3 mn, vec3 mx){
    vec3 i = 1.0 / rd, a = (mn - ro) * i, b = (mx - ro) * i, lo = min(a, b), hi = max(a, b);
    return vec2(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
  }
  // nearness to the box's nearest edge from a point on its surface (the second-smallest distance to a face), as a fine line of width w
  float edgeOf(vec3 p, vec3 mn, vec3 mx, float w){
    vec3 d = min(abs(p - mn), abs(p - mx));
    float a = min(d.x, min(d.y, d.z)), c = max(d.x, max(d.y, d.z)), b = d.x + d.y + d.z - a - c;
    return exp(-pow(b / w, 2.0));
  }
  // the cipher exit: cells of the screen drop out behind a front running out from a centre
  void dissolve(vec4 wave){
    if (wave.z < 0.0) return;
    vec2 cell = floor(gl_FragCoord.xy / wave.w);
    float d = length(cell * wave.w - wave.xy);
    if (d < wave.z - hash(cell) * 140.0) discard;
  }`;

/** the shared uniforms of a vault surface: its box (outer, inner), the view, the back picture, the light inside */
export function vaultUniforms() {
  return {
    tBack: { value: null as THREE.Texture | null }, tAtlas: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) }, uPxU: { value: 100 }, uView: { value: new THREE.Vector3(0, 0, -1) },
    uOMin: { value: new THREE.Vector3() }, uOMax: { value: new THREE.Vector3() }, uIMin: { value: new THREE.Vector3() }, uIMax: { value: new THREE.Vector3() },
    uHollow: { value: 0 }, uLid: { value: 0 },
    uSlotC: { value: new THREE.Vector3() }, uSlotH: { value: new THREE.Vector2(0.6, 0.07) }, uSlotGlow: { value: 0 },
    uPortH: { value: 0.11 }, uPort: { value: 0 },
    uCore: { value: new THREE.Vector3(0, 0.8, 0) }, uGlow: { value: 0 }, uGreen: { value: 0 }, uVent: { value: 0 }, uVentY: { value: -9 },
    uT: { value: 0 }, uFade: { value: 1 }, uWave: { value: new THREE.Vector4(0, 0, -1, 12) },
  };
}
export type VaultU = ReturnType<typeof vaultUniforms>;

/* ── glass ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export function glassMaterial(U: VaultU) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBack; uniform vec2 uRes, uSlotH; uniform float uPxU, uHollow, uLid, uSlotGlow, uPortH, uPort, uGlow, uGreen, uT, uFade;
      uniform vec3 uView, uOMin, uOMax, uIMin, uIMax, uSlotC, uCore; uniform vec4 uWave;
      varying vec3 vWP, vWN;
      ${STUDIO}
      ${COMMON}
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        vec3 ro = vWP - V * 40.0;
        vec2 to = slab(ro, V, uOMin, uOMax);
        float L = max(0.0, to.y - to.x), Lf = L, Lb = 0.0, inner = 0.0;
        vec3 pin = vec3(0.0), pex = vec3(0.0), pback = ro + V * to.y;
        if (uHollow > 0.5) {
          vec2 ti = slab(ro, V, uIMin, uIMax); ti.x = max(ti.x, to.x); ti.y = min(ti.y, to.y);
          if (ti.y > ti.x) { inner = 1.0; Lf = ti.x - to.x; Lb = to.y - ti.y; L = Lf + Lb; pin = ro + V * ti.x; pex = ro + V * ti.y; }
        }
        vec3 C = (uOMin + uOMax) * 0.5, Hh = (uOMax - uOMin) * 0.5;
        vec3 q = vWP - C;
        // the cavity's mouth on the body's top is open (no surface there); the slot on the front face (+z) is open too
        float top = step(0.6, n.y);
        float mouth = uHollow * top * step(abs(q.x), uIMax.x - C.x) * step(abs(q.z), uIMax.z - C.z);
        vec2 sq = abs(vWP.xy - uSlotC.xy) - uSlotH;
        float front = step(0.6, n.z);
        float slot = front * step(max(sq.x, sq.y), 0.0) * step(0.5, uSlotH.x);
        // the port on the lid's top: a small square
        vec2 pq = abs(vWP.xz - C.xz) - vec2(uPortH);
        float port = uLid * top * (1.0 - smoothstep(-0.006, 0.006, max(pq.x, pq.y)));
        float portRim = uLid * top * exp(-pow(max(pq.x, pq.y) / 0.008, 2.0));

        // refraction: the normal's bend, in screen px, scaled by the glass's thickness along the ray
        vec3 r = refract(V, n, 1.0 / 1.5);
        vec2 dv = (viewMatrix * vec4(r - V, 0.0)).xy;
        float face = abs(dot(n, V));
        float k = (0.04 + L * 0.26) * uPxU * (1.0 - slot) * (1.0 - mouth * 0.7);
        vec2 base = gl_FragCoord.xy / uRes, o = dv * k / uRes;
        float disp = 0.035 + 0.2 * (1.0 - face) * (1.0 - face);
        vec3 back;
        back.r = texture2D(tBack, base + o * (1.0 - disp)).r;
        back.g = texture2D(tBack, base + o).g;
        back.b = texture2D(tBack, base + o * (1.0 + disp)).b;

        // absorption (Beer–Lambert): red goes first, then blue; deeper as the exit seals it
        vec3 sig = mix(vec3(1.55, 0.13, 0.8), vec3(6.0, 0.6, 3.4), uGreen);
        vec3 T = exp(-sig * (Lf + Lb * 0.75)) * pow(0.95, 2.0 + inner * 2.0);   // and a little lost at every interface the ray crosses
        vec3 col = back * T;
        // the glass's own body: a little light scattered in its thickness, green; the core's light carried through the walls
        vec3 G = vec3(0.0, 0.716, 0.266), G2 = vec3(0.072, 0.791, 0.428);   // #00DC8D, #4CE6AF (linear)
        col += G2 * (1.0 - exp(-L * 0.55)) * 0.035;
        float cd = length(vWP - uCore);
        col = mix(col, G * 1.1, uGlow * exp(-cd * 1.6) * (1.0 - exp(-L * 2.0)) * 0.35);
        // the hollow's edges and the back edges, seen through: fine dark-green lines (light trapped in the walls), a pale one beside
        if (inner > 0.5) {
          float e1 = edgeOf(pin, uIMin, uIMax, 0.016), e2 = edgeOf(pex, uIMin, uIMax, 0.016);
          col = mix(col, vec3(0.002, 0.1, 0.045), clamp(e1 * 0.8 + e2 * 0.5, 0.0, 0.9) * (1.0 - slot));
        }
        float eb = edgeOf(pback, uOMin, uOMax, 0.02);
        col = mix(col, vec3(0.004, 0.13, 0.06), eb * 0.55 * (1.0 - slot));
        // the slot: an opening, a shadow under its top lip, a lit bottom lip, green light from inside while the data crosses
        if (slot > 0.5) {
          float yy = (vWP.y - (uSlotC.y - uSlotH.y)) / (2.0 * uSlotH.y);
          col *= mix(0.55, 1.0, smoothstep(0.95, 0.35, yy));
          col += G * uSlotGlow * (0.35 + 0.65 * exp(-pow((vWP.x - uSlotC.x) / (uSlotH.x * 0.8), 2.0))) * 0.6;
        }
        float lip = front * step(abs(vWP.x - uSlotC.x), uSlotH.x) * exp(-pow((vWP.y - (uSlotC.y - uSlotH.y)) / 0.01, 2.0));
        float lipT = front * step(abs(vWP.x - uSlotC.x), uSlotH.x) * exp(-pow((vWP.y - (uSlotC.y + uSlotH.y)) / 0.012, 2.0));
        // the port: deep green, its rim lit; the proof shows its light through it
        col = mix(col, mix(col * vec3(0.8, 0.95, 0.88), G * 1.2, uPort), port);

        // fresnel: the studio, faint face-on, a bright rim at the bevels
        vec3 R = reflect(V, n);
        float ax = max(abs(n.x), max(abs(n.y), abs(n.z)));
        float bev = smoothstep(0.997, 0.86, ax);                          // on a bevel: the rounded edge between two faces
        float F = 0.04 + 0.96 * pow(1.0 - face, 4.0);
        F = max(F, bev * 0.75);
        F *= (1.0 - mouth) * (1.0 - slot);
        vec3 env = studio(vWP, R, 0.0, 0.0);
        col = mix(col, env, clamp(F, 0.0, 1.0));
        col += env * 0.05 * (1.0 - mouth) * (1.0 - slot);
        col += vec3(1.0) * (lip * 0.7 + portRim * 0.6) - vec3(0.2, 0.08, 0.14) * lipT;
        // the seal: green all through
        col = mix(col, G * (0.9 + 0.3 * (1.0 - face)), uGreen * uGreen * 0.85);
        gl_FragColor = vec4(col, uFade);
        #include <colorspace_fragment>
      }`,
  });
}

/* ── metal ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export function metalMaterial(U: VaultU) {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform vec2 uSlotH; uniform float uLid, uSlotGlow, uPortH, uPort, uGlow, uGreen, uVent, uVentY, uT, uFade;
      uniform vec3 uView, uOMin, uOMax, uSlotC; uniform vec4 uWave;
      varying vec3 vWP, vWN;
      ${STUDIO}
      ${COMMON}
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      vec2 cellUv(float ch, vec2 uv){ float col = mod(ch, 16.0), row = floor(ch / ${ATLAS.cols.toFixed(1)}); return vec2((col + uv.x) / ${ATLAS.cols.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ATLAS.rows.toFixed(1)}); }
      // the engraving at a point of a face (u along the face, v up it, in world units): the groove (0..1), its vent light, and its walls: lit (the
      // lower-right wall, facing the light) and shadowed (the upper-left one), from the same glyph sampled a hair aside
      float glyphAt(float ch, vec2 f){ f = (f - 0.5) * vec2(1.25, 1.0) + 0.5; if (f.x < 0.12 || f.x > 0.88 || f.y < 0.08 || f.y > 0.92) return 0.0; return texture2D(tAtlas, cellUv(ch, f), -1.0).a; }   // (inset: no bleed from the neighbours)
      vec4 engrave(vec2 uv, vec2 lo, vec2 hi, vec2 cs, float seed){
        if (uv.x < lo.x || uv.y < lo.y || uv.x > hi.x || uv.y > hi.y) return vec4(0.0);
        vec2 g = (uv - lo) / cs, c = floor(g), f = fract(g);
        float h = hash(c + seed);
        if (h < 0.1) return vec4(0.0);                                // some cells left blank: the rows read as text, not a texture
        float ch = h < 0.9 ? floor(hash(c * 1.7 + seed) * 93.0) : 94.0 + floor(hash(c * 2.3 + seed) * 3.0);   // ASCII, now and then a shade block
        float m = glyphAt(ch, f);
        float lit = m * (1.0 - glyphAt(ch, f + vec2(0.05, -0.04)));
        float sh = m * (1.0 - glyphAt(ch, f + vec2(-0.05, 0.04)));
        float vent = step(0.8, hash(c * 0.71 + seed + 3.0));
        return vec4(m, vent, lit, sh);
      }
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        vec3 C = (uOMin + uOMax) * 0.5, Hh = (uOMax - uOMin) * 0.5;
        vec3 q = vWP - C;
        float top = step(0.6, n.y), fx = step(0.6, n.x), fz = step(0.6, n.z);
        // the face's coordinates (u reads left to right on screen, v up)
        vec2 uv = fz > 0.5 ? vec2(q.x, vWP.y) : fx > 0.5 ? vec2(-q.z, vWP.y) : vec2(q.x, -q.z);
        // brushing: sides along their length, the lid spun round its centre
        float rr = length(q.xz);
        float st = top > 0.5 ? vnoise(vec2(rr * 70.0, 0.5)) * 0.55 + vnoise(vec2(rr * 23.0, 3.0)) * 0.45
                             : vnoise(vec2(uv.y * 110.0, uv.x * 1.5)) * 0.55 + vnoise(vec2(uv.y * 36.0, uv.x * 0.6 + 4.0)) * 0.45;
        vec3 tang = top > 0.5 ? normalize(vec3(-q.z, 0.0, q.x) + 1e-4) : (fz > 0.5 ? vec3(1.0, 0.0, 0.0) : fx > 0.5 ? vec3(0.0, 0.0, -1.0) : vec3(1.0, 0.0, 0.0));
        vec3 bit = normalize(cross(n, tang));
        vec3 nb = normalize(n + bit * (st - 0.5) * 0.03);
        float rough = 0.16 + st * 0.08;
        // the slot (front face) and the port (the lid's top)
        vec2 sq = abs(vWP.xy - uSlotC.xy) - uSlotH;
        float slot = fz * step(max(sq.x, sq.y), 0.0) * step(0.5, uSlotH.x);
        vec2 pq = abs(vWP.xz - C.xz) - vec2(uPortH);
        float pd = max(pq.x, pq.y);
        float port = uLid * top * (1.0 - smoothstep(-0.006, 0.006, pd));
        // the engraving: rows of ASCII on the right face and under the slot, a ring of it round the port
        vec4 eg = vec4(0.0);
        if (fx > 0.5) eg = engrave(uv, vec2(-Hh.z + 0.2, uOMin.y + 0.22), vec2(Hh.z - 0.2, uOMax.y - 0.24), vec2(0.105, 0.17), 1.0);
        else if (fz > 0.5) eg = engrave(uv, vec2(-Hh.x + 0.2, uOMin.y + 0.2), vec2(Hh.x - 0.2, uSlotC.y - uSlotH.y - 0.16), vec2(0.105, 0.17), 7.0);
        else if (top > 0.5 && uLid > 0.5) { float ring = step(uPortH + 0.22, rr) * step(rr, uPortH + 0.6); eg = engrave(uv, vec2(-Hh.x + 0.25), vec2(Hh.x - 0.25), vec2(0.105, 0.17), 13.0) * ring; }
        // the emboss: the same glyph a hair up-left lights the groove's far wall; its own shape is the shadowed floor
        float m = eg.x;
        // the reflection: three studio samples across the brushing (anisotropic)
        vec3 R0 = reflect(V, nb);
        vec3 env = (studio(vWP, R0, rough, 1.0) * 0.4 + studio(vWP, normalize(R0 + tang * 0.12), rough, 1.0) * 0.3 + studio(vWP, normalize(R0 - tang * 0.12), rough, 1.0) * 0.3);
        float face = abs(dot(nb, V));
        vec3 F0 = mix(vec3(0.15, 0.158, 0.168), vec3(0.0, 0.716, 0.266), uGreen * 0.9);   // graphite titanium
        vec3 F = F0 + (1.0 - F0) * pow(1.0 - face, 5.0);
        vec3 col = env * F;
        col *= 0.92 + st * 0.16;
        // grooves: dark, a lit lip; the vents glow green from inside (a wave rises through them on the charge)
        vec3 G = vec3(0.0, 0.716, 0.266);   // #00DC8D (linear)
        float wave = exp(-pow((vWP.y - uVentY) / 0.35, 2.0));
        float ventL = eg.y * (0.16 + uVent * 0.9 + wave * 0.8 + uGlow * 0.3);
        col = mix(col, vec3(0.006, 0.007, 0.008), m * 0.88);
        col += vec3(0.55) * eg.z * (1.0 - eg.y * 0.5) - col * eg.w * 0.5;   // the groove's walls: one catches the light, one is in shadow
        col += G * m * ventL * 1.4;
        // the slot: a dark cut with a lit chamfer, green inside
        if (slot > 0.5) {
          float yy = (vWP.y - (uSlotC.y - uSlotH.y)) / (2.0 * uSlotH.y);
          col = mix(vec3(0.002, 0.004, 0.004), G * 0.9, (0.25 + uSlotGlow * 0.75) * smoothstep(1.0, 0.1, yy) * exp(-pow((vWP.x - uSlotC.x) / (uSlotH.x * 0.9), 2.0)));
        }
        float lip = fz * step(abs(vWP.x - uSlotC.x), uSlotH.x + 0.01) * exp(-pow((vWP.y - (uSlotC.y - uSlotH.y - 0.008)) / 0.012, 2.0));
        float lipX = fz * step(abs(vWP.y - uSlotC.y), uSlotH.y) * exp(-pow((abs(vWP.x - uSlotC.x) - uSlotH.x - 0.006) / 0.01, 2.0));
        col += vec3(0.9) * lip * 0.8 + vec3(0.5) * lipX * 0.5;
        // the port: green light from inside, a bright machined rim
        col = mix(col, mix(vec3(0.002, 0.008, 0.005), G * 1.15, 0.35 + uPort * 0.65), port);
        col += vec3(0.85) * uLid * top * exp(-pow((pd - 0.012) / 0.008, 2.0)) * 0.7;
        col = mix(col, G * (0.8 + 0.4 * (1.0 - face)) + env * 0.12, uGreen * uGreen * 0.8);
        gl_FragColor = vec4(col, uFade);
        #include <colorspace_fragment>
      }`,
  });
}

/* ── the floor's light ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** the paper under the vault: a contact shadow; for glass a green-tinted one carrying a web of caustics */
export function floorMaterial(glass: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uT: { value: 0 }, uHalf: { value: new THREE.Vector2(1.3, 1.3) }, uOff: { value: new THREE.Vector2(0.55, -0.45) }, uA: { value: 1 },
      uGlow: { value: 0 }, uWave: { value: new THREE.Vector4(0, 0, -1, 12) },
    },
    vertexShader: "varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform float uT, uA, uGlow; uniform vec2 uHalf, uOff; uniform vec4 uWave; varying vec2 vP;
      ${COMMON}
      float rbox(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      float caus(vec2 p, float t){
        vec2 i = p; float c = 1.0;
        for (int n = 0; n < 3; n++) { float tt = t * (1.0 - (3.5 / float(n + 1)));
          i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005))); }
        c /= 3.0; c = 1.17 - pow(c, 1.4); return clamp(pow(abs(c), 8.0), 0.0, 2.0);
      }
      void main(){
        dissolve(uWave);
        float dC = rbox(vP, uHalf, 0.08);                         // the footprint
        float dS = rbox(vP - uOff, uHalf + 0.05, 0.3);            // the cast shadow, thrown to the right
        float contact = (1.0 - smoothstep(0.0, 0.16, dC)) * step(-0.02, dC);
        float soft = 1.0 - smoothstep(-0.5, 1.1, dS);
        ${glass ? `
        // glass: the light it lets through is green, focused at the shadow's edges, with a slow web of caustics inside
        float inside = 1.0 - smoothstep(-0.25, 0.25, dS);
        float rim = exp(-pow((dS + 0.12) / 0.14, 2.0));
        float cc = caus(vP * 2.1, uT * 0.35) * 0.65 + caus(vP.yx * 3.3 + 4.0, uT * 0.27) * 0.35;
        float a = soft * 0.3 + contact * 0.34;
        float la = (inside * (0.1 + cc * 0.55) + rim * 0.16) * (0.55 + uGlow * 0.8);
        vec3 shade = vec3(0.07, 0.2, 0.12), light = vec3(0.45, 1.0, 0.62);   // linear: a green shade, and green light brighter than the paper
        vec3 col = mix(shade, light, clamp(la / max(a + la, 1e-3), 0.0, 1.0));
        gl_FragColor = vec4(col, clamp((a + la * 0.55) * uA, 0.0, 1.0));
        ` : `
        float a = soft * 0.2 + contact * 0.42;
        gl_FragColor = vec4(vec3(0.012, 0.012, 0.011), a * uA);
        `}
        #include <colorspace_fragment>
      }`,
  });
}

/** a soft round glow (normal blending, tinted by the sprite's colour: green on paper, not added to white) */
export function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.55)"); g.addColorStop(0.6, "rgba(255,255,255,0.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
