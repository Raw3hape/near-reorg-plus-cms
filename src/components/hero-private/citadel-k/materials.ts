// Hero study "Citadel K"'s materials (./scene.ts): one assembly drawn in two looks, `?mat=glass` (default) and `?mat=metal`, all custom shaders,
// nothing downloaded. The drawing language stays the same in both (thin ink outlines, the isometric, green only where something is private):
//   · BODY (glass look): the drawing's paper-white bodies, satin: the three tones of an isometric drawing (top #FCFCFC, left face #F2F1F0, right face
//     #EBEAE8), a whisper of the studio's overhead light, and the enclave's green light spilling a little onto what stands near it.
//     BODY (metal look): machined parts. Light bodies are brushed aluminium, the posts, lids and shafts graphite; each reflects a procedural studio
//     (softboxes intersected per pixel, Vault J's, ../vault-j/materials.ts) three times across its brushing (anisotropic streaks along the face).
//   · GLASS: thick, clear NEAR-green glass for the privacy parts (the shield's panels, the tower's cap). The scene draws everything opaque into a
//     picture first; each glass surface samples it with a refraction offset (the normal's bend × the glass's thickness along the view ray, exact:
//     the ray is intersected with the panel's own box), its three channels a hair apart (dispersion). Absorption is light face-on (a pale mint tint)
//     and deep only where the ray runs through the glass's length (its edges seen edge-on). A white fresnel rim on its edges.
//     In the metal look the shield's panels are graphite plates engraved with ciphered ASCII that glows green from inside (`shieldMaterial`).
//   · PLATE: the plinth's top, a circuit board: traces, pads, vias, labels drawn once on a canvas, engraved (a groove and a lit lip); the traces
//     inside the shield carry the data's light inward (a ring of light running to the enclave as the data crosses).
//   · SCREEN: the terminals' screens (each its canvas), behind a sheet of glass that catches the studio.
//   · GLOW: green light (the enclave's slits, the traces' LEDs, the tower's vents, the key modules' lamps), one channel each so they beat apart.
// Every material can drop out cell by cell behind a screen-space front (the "cipher" exit): `uWave` (./ascii.ts, DISSOLVE).
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { ATLAS, CIPHER, DISSOLVE } from "./ascii";

export const G_LIN = "vec3(0.0, 0.716, 0.266)";      // #00DC8D (linear)
export const G2_LIN = "vec3(0.072, 0.791, 0.428)";   // #4CE6AF (linear)

/** the uniforms every material of the scene shares (one object: changing a value reaches them all) */
export function sharedUniforms() {
  return {
    uT: { value: 0 },
    uView: { value: new THREE.Vector3(0, 0, -1) },
    uWave: { value: new THREE.Vector4(0, 0, -1, 12) },
    uGreen: { value: 0 },                                   // the seal: everything turns green
    uCore: { value: new THREE.Vector3(0, 0.9, 0) }, uCoreGlow: { value: 0.3 },
    uGlow: { value: new THREE.Vector4(0.3, 0.2, 0.2, 0.2) }, // the glow channels: enclave slits, traces/LEDs, tower vents, key lamps
    uGlow2: { value: 0.2 },                                 // a fifth: the gates' slits
    uPulse: { value: new THREE.Vector3(9, 0, 0) },          // the traces' ring of light: radius, strength, base
    uVentY: { value: -9 },                                  // the tower's vents: the height of the light rising through them
    tBack: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) }, uPxU: { value: 100 },
  };
}
export type Shared = ReturnType<typeof sharedUniforms>;

export const STUDIO = /* glsl */ `
  float rectL(vec3 p, vec3 d, vec3 n, vec3 c, vec3 ax, vec3 ay, vec2 hs, float soft){
    float dn = dot(d, n); if (dn > -1e-3) return 0.0;
    float t = dot(c - p, n) / dn; if (t < 0.0) return 0.0;
    vec3 h = p + d * t - c; vec2 q = abs(vec2(dot(h, ax), dot(h, ay))) - hs;
    float s = soft * (0.1 + t * 0.05);
    return 1.0 - smoothstep(-s, s, max(q.x, q.y));
  }
  // a photo studio round the plinth (world space; the paper is y = 0): a paper room, an overhead softbox, strips, a dark flag right
  vec3 studio(vec3 p, vec3 d, float rough, float dark){
    float up = d.y;
    vec3 c = mix(vec3(0.66), vec3(0.5), smoothstep(0.1, 0.9, up));
    c = mix(c, vec3(0.05), exp(-pow((up - 0.06) / 0.08, 2.0)) * (0.6 + 0.4 * dark));   // dark cards low round the set: a line in every bevel
    c = mix(c, vec3(0.91), smoothstep(0.0, -0.2, up));
    c *= 1.0 - dark * 0.45 * smoothstep(-0.1, 0.4, up);
    float sf = 0.25 + rough * 6.0;
    c += vec3(4.5) * rectL(p, d, vec3(0.0, -1.0, 0.0), vec3(-12.0, 15.0, -12.0), vec3(0.7071, 0.0, -0.7071), vec3(0.7071, 0.0, 0.7071), vec2(7.0, 1.3), sf);
    c += vec3(3.0) * rectL(p, d, vec3(0.0, -1.0, 0.0), vec3(-15.5, 15.0, -15.5), vec3(0.7071, 0.0, -0.7071), vec3(0.7071, 0.0, 0.7071), vec2(7.0, 0.35), sf);
    c += vec3(1.6) * rectL(p, d, vec3(1.0, 0.0, 0.0), vec3(-13.0, 4.0, 3.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(1.5, 5.0), sf);
    c += vec3(1.2) * rectL(p, d, vec3(0.0, 0.0, 1.0), vec3(3.0, 5.0, -13.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(2.0, 4.0), sf);
    c += vec3(1.0) * rectL(p, d, vec3(0.0, 0.0, -1.0), vec3(-5.0, 3.0, 14.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(4.0, 0.8), sf);
    c *= 1.0 - 0.75 * rectL(p, d, vec3(-1.0, 0.0, 0.0), vec3(13.0, 3.5, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(7.0, 3.5), sf);
    c *= 1.0 - 0.5 * rectL(p, d, vec3(0.0, 0.0, -1.0), vec3(5.5, 4.0, 13.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(2.5, 4.0), sf);
    return c;
  }`;

const VS = /* glsl */ `
  varying vec3 vWP, vWN;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const HEAD = /* glsl */ `
  uniform float uT, uGreen, uCoreGlow, uGlow2, uVentY; uniform vec3 uView, uCore, uPulse; uniform vec4 uWave, uGlow;
  varying vec3 vWP, vWN;
  ${DISSOLVE}
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  // the isometric drawing's three tones: the top, the left face (+z), the right face (+x); faces turned away a shade darker
  float tone(vec3 n){
    float t = max(n.y, 0.0), l = max(n.z, 0.0), r = max(n.x, 0.0), b = max(-n.x, 0.0) + max(-n.z, 0.0) + max(-n.y, 0.0);
    return (t * 1.0 + l * 0.915 + r * 0.852 + b * 0.8) / (t + l + r + b + 1e-4);
  }`;

const BRUSH = /* glsl */ `
  // brushed metal: three studio samples spread across the brushing (an anisotropic highlight)
  vec3 brushed(vec3 n, vec3 V, vec3 F0, float rough, float dark, out float st){
    vec3 a = abs(n);
    vec2 fuv = a.y > 0.6 ? vWP.xz : a.x > 0.6 ? vec2(vWP.z, vWP.y) : vec2(vWP.x, vWP.y);
    vec3 tang = a.y > 0.6 ? vec3(0.7071, 0.0, -0.7071) : a.x > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    float along = a.y > 0.6 ? dot(vWP.xz, vec2(0.7071, -0.7071)) : fuv.x;
    float across = a.y > 0.6 ? dot(vWP.xz, vec2(0.7071, 0.7071)) : fuv.y;
    st = vnoise(vec2(across * 140.0, along * 1.5)) * 0.55 + vnoise(vec2(across * 40.0, along * 0.6 + 4.0)) * 0.45;
    vec3 bit = normalize(cross(n, tang));
    vec3 nb = normalize(n + bit * (st - 0.5) * 0.035);
    vec3 R0 = reflect(V, nb);
    vec3 env = studio(vWP, R0, rough, dark) * 0.4 + studio(vWP, normalize(R0 + tang * 0.14), rough, dark) * 0.3 + studio(vWP, normalize(R0 - tang * 0.14), rough, dark) * 0.3;
    float face = abs(dot(nb, V));
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - face, 5.0);
    return env * F * (0.93 + st * 0.14);
  }`;

const SEAL = /* glsl */ `
  // the seal: green all through (each face keeps its tone so the cube still reads as a solid)
  col = mix(col, ${G_LIN} * (0.72 + 0.34 * tn), uGreen);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>`;

/* ── bodies ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type BodyKind = "body" | "soft" | "dark" | "graph";
const PAPER: Record<BodyKind, string> = { body: "vec3(0.982)", soft: "vec3(0.86, 0.855, 0.85)", dark: "vec3(0.035, 0.036, 0.038)", graph: "vec3(0.93, 0.928, 0.925)" };
const METAL: Record<BodyKind, [string, number, number]> = {   // F0, roughness, room darkness
  body: ["vec3(0.80, 0.81, 0.83)", 0.18, 0.35], soft: ["vec3(0.56, 0.57, 0.59)", 0.24, 0.5], dark: ["vec3(0.04)", 0.4, 1.0], graph: ["vec3(0.16, 0.165, 0.175)", 0.16, 0.9],
};
export function bodyMaterial(U: Shared, kind: BodyKind, metal: boolean) {
  const [F0, rough, dark] = METAL[kind];
  return new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VS, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    fragmentShader: /* glsl */ `
      ${HEAD}
      ${STUDIO}
      ${BRUSH}
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        float tn = tone(n);
        ${metal ? `
        float st;
        vec3 col = brushed(n, V, ${F0}, ${rough.toFixed(2)}, ${dark.toFixed(2)}, st);
        col += ${PAPER[kind]} * 0.06 * tn;                                   // a little of the paper's light bounced in
        ` : `
        vec3 col = ${PAPER[kind]} * tn;
        // satin: the overhead softbox, faint, on the faces that look up; a soft darkening low on the sides (the board's shade)
        col += vec3(0.02) * smoothstep(0.6, 1.0, n.y);
        col *= 1.0 - 0.035 * (1.0 - smoothstep(0.0, 0.35, vWP.y - 0.6)) * (1.0 - step(0.6, n.y)) * step(0.62, vWP.y);
        `}
        // the enclave's light: green spills a little onto what stands near it
        float cd = length(vWP - uCore);
        col = mix(col, ${G2_LIN} * ${metal ? "0.7" : "0.95"}, clamp(uCoreGlow * exp(-cd * 1.25) * (0.3 + 0.7 * max(n.y, 0.0)) * 0.28, 0.0, 0.6));
        ${SEAL}
      }`,
  });
}

/** the green lights: `ch` picks the channel (uGlow.x enclave slits, .y traces/LEDs, .z tower vents, .w key lamps, 4 the gates); dim at rest */
export function glowMaterial(U: Shared, ch: number, metal: boolean) {
  const lv = ["uGlow.x", "uGlow.y", "uGlow.z", "uGlow.w", "uGlow2"][ch];
  return new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VS, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    fragmentShader: /* glsl */ `
      ${HEAD}
      void main(){
        dissolve(uWave);
        float tn = tone(normalize(vWN));
        float k = clamp(${lv}, 0.0, 1.6);
        ${ch === 2 ? "k += exp(-pow((vWP.y - uVentY) / 0.3, 2.0)) * 1.2;" : ""}
        vec3 dim = ${metal ? "vec3(0.004, 0.06, 0.03)" : "vec3(0.2, 0.62, 0.42)"};
        vec3 col = mix(dim, ${G_LIN}, clamp(k * 1.2, 0.0, 1.0));
        col = mix(col, vec3(0.75, 1.0, 0.88), clamp(k - 0.85, 0.0, 0.7));   // hot: toward mint white
        ${SEAL}
      }`,
  });
}

/* ── glass ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** clear NEAR-green glass; each vertex knows its panel's box (aBC, aBH, local space) so the thickness along the view ray is exact */
export function glassMaterial(U: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 aBC, aBH; uniform vec3 uView;
      varying vec3 vWP, vWN, vLP, vBC, vBH, vLV;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        vLP = position; vBC = aBC; vBH = aBH;
        vLV = normalize(transpose(mat3(modelMatrix)) * uView);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBack; uniform vec2 uRes; uniform float uPxU, uT, uGreen, uCoreGlow; uniform vec3 uView, uCore; uniform vec4 uWave, uGlow;
      varying vec3 vWP, vWN, vLP, vBC, vBH, vLV;
      ${DISSOLVE}
      ${STUDIO}
      vec2 slab(vec3 ro, vec3 rd, vec3 mn, vec3 mx){
        vec3 i = 1.0 / rd, a = (mn - ro) * i, b = (mx - ro) * i, lo = min(a, b), hi = max(a, b);
        return vec2(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
      }
      float edgeOf(vec3 p, vec3 mn, vec3 mx, float w){
        vec3 d = min(abs(p - mn), abs(p - mx));
        float a = min(d.x, min(d.y, d.z)), c = max(d.x, max(d.y, d.z)), b = d.x + d.y + d.z - a - c;
        return exp(-pow(b / w, 2.0));
      }
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        vec3 mn = vBC - vBH, mx = vBC + vBH;
        vec2 tt = slab(vLP - vLV * 30.0, vLV, mn, mx);
        float L = max(0.0, tt.y - tt.x);
        float face = abs(dot(n, V));
        // refraction: the normal's bend, in screen px, scaled by the thickness along the ray (a sheet face-on shifts the picture a little)
        vec3 r = refract(V, n, 1.0 / 1.5);
        vec2 dv = (viewMatrix * vec4(r - V, 0.0)).xy;
        float k = (0.06 + min(L, 1.2) * 0.3) * uPxU;
        vec2 base = gl_FragCoord.xy / uRes, o = dv * k / uRes;
        float disp = 0.05 + 0.25 * (1.0 - face) * (1.0 - face);
        vec3 back;
        back.r = texture2D(tBack, base + o * (1.0 - disp)).r;
        back.g = texture2D(tBack, base + o).g;
        back.b = texture2D(tBack, base + o * (1.0 + disp)).b;
        // absorption: a pale mint face-on, deep green only through the glass's length (its edges)
        vec3 sig = mix(vec3(2.2, 0.2, 1.15), vec3(7.0, 0.7, 3.8), uGreen);
        vec3 T = exp(-sig * L) * 0.97;
        vec3 col = back * T;
        col += ${G2_LIN} * (1.0 - exp(-L * 1.4)) * 0.05;                    // light scattered in the thickness
        float cd = length(vWP - uCore);
        col = mix(col, ${G_LIN}, clamp(uCoreGlow * exp(-cd * 0.9) * 0.22 + uGlow.y * 0.04, 0.0, 0.5));   // the enclave's light carried through
        // the edges: a fine bright line where the bevel catches the light, a deep line just inside it
        vec3 lp = vLP - vBC;
        float e = edgeOf(vLP, mn, mx, 0.012), ei = edgeOf(vLP, mn + 0.03, mx - 0.03, 0.012);
        // fresnel: the studio, faint face-on, strong grazing
        vec3 R = reflect(V, n);
        float F = 0.035 + 0.965 * pow(1.0 - face, 4.0);
        vec3 env = studio(vWP, R, 0.0, 0.0);
        col = mix(col, env, clamp(F, 0.0, 0.85));
        col += env * 0.03;
        col = mix(col, vec3(0.0, 0.16, 0.07), ei * 0.35);
        col += vec3(0.75) * e;
        col = mix(col, ${G_LIN} * (0.85 + 0.3 * (1.0 - face)), uGreen * uGreen * 0.9);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** the metal look's shield: graphite plates engraved with rows of ciphered ASCII, lit green from inside (the rows re-roll, slowly) */
export function shieldMaterial(U: Shared, tAtlas: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tAtlas: { value: tAtlas }, uCipher: { value: CIPHER.map((c) => c) } },
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    vertexShader: /* glsl */ `
      attribute vec3 aBC, aBH;
      varying vec3 vWP, vWN, vLP, vBC, vBH;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
        vLP = position; vBC = aBC; vBH = aBH;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform float uCipher[${CIPHER.length}];
      varying vec3 vLP, vBC, vBH;
      ${HEAD}
      ${STUDIO}
      ${BRUSH}
      vec2 cellUv(float ch, vec2 uv){ float col = mod(ch, ${ATLAS.cols.toFixed(1)}), row = floor(ch / ${ATLAS.cols.toFixed(1)}); return vec2((col + uv.x) / ${ATLAS.cols.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ATLAS.rows.toFixed(1)}); }
      float glyphAt(float ch, vec2 f){ f = (f - 0.5) * vec2(1.25, 1.0) + 0.5; if (f.x < 0.1 || f.x > 0.9 || f.y < 0.06 || f.y > 0.94) return 0.0; return texture2D(tAtlas, cellUv(ch, f), -1.0).a; }
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        float tn = tone(n);
        float st;
        vec3 col = brushed(n, V, vec3(0.15, 0.155, 0.165), 0.16, 0.9, st);
        // the engraving, on the panel's broad faces: rows of cipher, a margin round them
        vec3 lp = vLP - vBC; vec3 h = vBH;
        bool thinX = h.x < h.z;
        float u = thinX ? -lp.z : lp.x, v = lp.y, hu = thinX ? h.z : h.x;
        float broad = thinX ? step(0.6, abs(n.x)) : step(0.6, abs(n.z));
        vec2 cs = vec2(0.1, 0.15);
        vec2 g = vec2(u + hu, v + h.y) / cs; vec2 c = floor(g), f = fract(g);
        float inside = broad * step(0.14, u + hu) * step(0.14, hu - u) * step(0.12, v + h.y) * step(0.14, h.y - v);
        float hh = hash(c + 3.0);
        float k = floor(uT * (0.6 + hash(c) * 1.4) + hh * 9.0);
        float ch = uCipher[int(mod(floor(hash(c + k * 0.37) * 19.0), 19.0))];
        float m = inside * step(0.16, hh) * glyphAt(ch, f);
        float lit = m * (1.0 - glyphAt(ch, f + vec2(0.06, -0.05)));
        col = mix(col, vec3(0.004, 0.02, 0.012), m * 0.85);
        float glow = 0.35 + uGlow.y * 0.6 + uCoreGlow * 0.4 + exp(-pow((v + h.y) / (2.0 * h.y) - fract(uT * 0.12 + hash(vec2(vBC.x, vBC.z))) , 2.0) / 0.01) * 0.3;
        col += ${G_LIN} * m * glow * 1.2 + vec3(0.25) * lit * 0.4;
        ${SEAL}
      }`,
  });
}

/* ── the plinth's top: a circuit board ────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** the board's picture: R the engraving (grooves, labels), G the lit lips, B the live traces inside the shield (they carry the data's light) */
export function boardTexture(half: number, ring: number, routes: [number, number][][], labels: [string, number, number, number][]) {
  const S = 2048, c = document.createElement("canvas"); c.width = c.height = S;
  const x = c.getContext("2d")!;
  const px = (v: number) => ((v + half) / (2 * half)) * S;   // world x/z → canvas
  x.fillStyle = "#000"; x.fillRect(0, 0, S, S);
  x.lineCap = "round"; x.lineJoin = "round";
  const groove = (draw: () => void, w: number, live = false) => {
    // the lip: the same path a hair down-right, in green (G); the groove in red (R); live traces also in blue (B)
    x.save(); x.translate(1.6, 1.6); x.strokeStyle = "rgb(0,255,0)"; x.lineWidth = w * 0.7; draw(); x.restore();
    x.strokeStyle = live ? "rgb(255,0,255)" : "rgb(255,0,0)"; x.lineWidth = w; x.globalCompositeOperation = "lighten"; draw(); x.globalCompositeOperation = "source-over";
  };
  const path = (pts: [number, number][]) => () => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(px(a), px(b)) : x.moveTo(px(a), px(b)))); x.stroke(); };
  // the border: a double line round the board
  groove(path([[-half + 0.18, -half + 0.18], [half - 0.18, -half + 0.18], [half - 0.18, half - 0.18], [-half + 0.18, half - 0.18], [-half + 0.18, -half + 0.18]]), 4);
  groove(path([[-half + 0.3, -half + 0.3], [half - 0.3, -half + 0.3], [half - 0.3, half - 0.3], [-half + 0.3, half - 0.3], [-half + 0.3, -half + 0.3]]), 2);
  // buses: bundles of thin traces with 45° bends, from the board's edges toward the shield
  const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const bus = (pts: [number, number][], n: number, gap: number, live: boolean) => {
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * gap;
      const q = pts.map(([a, b], k) => {
        const nx = k < pts.length - 1 ? pts[k + 1] : pts[k - 1];
        const dx = Math.abs(nx[0] - a), dz = Math.abs(nx[1] - b);
        return (dx > dz ? [a, b + o] : [a + o, b]) as [number, number];
      });
      groove(path(q), 3, live);
      const e = q[0];
      x.beginPath(); x.arc(px(e[0]), px(e[1]), 7, 0, Math.PI * 2); x.fillStyle = "rgb(255,0,0)"; x.fill();   // a pad at its end
    }
  };
  bus([[-3.6, -1.9], [-2.9, -1.9]], 3, 0.09, false);
  bus([[3.7, 3.65], [3.0, 3.65], [3.0, 3.1]], 3, 0.09, false);
  bus([[0.0, 3.75], [0.0, 2.85]], 4, 0.08, false);
  bus([[-0.4, -3.65], [-0.4, -2.8]], 4, 0.08, false);
  bus([[-3.65, 2.55], [-2.85, 2.55]], 3, 0.09, false);
  bus([[3.7, -3.0], [2.95, -3.0]], 3, 0.09, false);
  // the routes the conduits run on: a channel under each (wide groove)
  for (const r of routes) groove(path(r), 18);
  // inside the shield: live traces from each gate to the enclave, and a fine fan of them from every side
  for (let s = 0; s < 4; s++) for (let i = -4; i <= 4; i++) {
    const a = i * 0.21, ends: [number, number][] = [[a, -ring + 0.12], [a * 0.75, -1.25]];
    const rot = (p: [number, number]): [number, number] => s === 0 ? p : s === 1 ? [-p[1], p[0]] : s === 2 ? [-p[0], -p[1]] : [p[1], -p[0]];
    groove(path(ends.map(rot)), 3, true);
    const e = rot(ends[0]);
    x.beginPath(); x.arc(px(e[0]), px(e[1]), 6, 0, Math.PI * 2); x.fillStyle = "rgb(255,0,255)"; x.fill();
  }
  // vias and pads scattered over the outer board
  for (let i = 0; i < 70; i++) {
    const a = (rnd() * 2 - 1) * (half - 0.5), b = (rnd() * 2 - 1) * (half - 0.5);
    if (Math.max(Math.abs(a), Math.abs(b)) < ring + 0.4) continue;
    x.beginPath(); x.arc(px(a), px(b), 9, 0, Math.PI * 2); x.strokeStyle = "rgb(255,0,0)"; x.lineWidth = 3; x.stroke();
    x.beginPath(); x.arc(px(a) + 1.5, px(b) + 1.5, 9, 0, Math.PI * 2); x.strokeStyle = "rgb(0,255,0)"; x.lineWidth = 2; x.globalCompositeOperation = "lighten"; x.stroke(); x.globalCompositeOperation = "source-over";
  }
  // the shield's footprint: a dashed keep-out line round it
  x.setLineDash([18, 14]); groove(path([[-ring - 0.32, -ring - 0.32], [ring + 0.32, -ring - 0.32], [ring + 0.32, ring + 0.32], [-ring - 0.32, ring + 0.32], [-ring - 0.32, -ring - 0.32]]), 2.5); x.setLineDash([]);
  // labels: silkscreen in the board's mono, small
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  for (const [s, a, b, rot] of labels) {
    x.save(); x.translate(px(a), px(b)); x.rotate(rot); x.font = `500 30px ${fam ? `${fam}, ` : ""}ui-monospace, monospace`; x.fillStyle = "rgb(255,0,0)"; x.fillText(s, 0, 0); x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8;
  return t;
}
export function plateMaterial(U: Shared, tex: THREE.Texture, half: number, metal: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tBoard: { value: tex }, uHalf: { value: half } },
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBoard; uniform float uHalf;
      ${HEAD}
      ${STUDIO}
      ${BRUSH}
      void main(){
        dissolve(uWave);
        vec3 n = vec3(0.0, 1.0, 0.0); vec3 V = normalize(uView);
        float tn = 1.0;
        vec2 uv = (vWP.xz + uHalf) / (2.0 * uHalf); uv.y = 1.0 - uv.y;
        vec3 b = texture2D(tBoard, uv).rgb;
        float r = length(vWP.xz);
        // the ring of light running inward along the live traces (the data crossing to the enclave), and their resting glow
        float pulse = exp(-pow((max(abs(vWP.x), abs(vWP.z)) - uPulse.x) / 0.28, 2.0)) * uPulse.y;
        float live = b.b * (uPulse.z + pulse);
        ${metal ? `
        float st;
        vec3 col = brushed(n, V, vec3(0.80, 0.81, 0.83), 0.2, 0.35, st);
        col = mix(col, vec3(0.64, 0.65, 0.67), 0.55);   // the board's streaks, quieter
        col = mix(col, vec3(0.03, 0.032, 0.035), b.r * 0.75);
        col += vec3(0.35) * b.g * (1.0 - b.r) * 0.6;
        col = mix(col, ${G_LIN} * 1.1, clamp(live * 1.3, 0.0, 1.0) * b.b);
        ` : `
        vec3 col = vec3(0.982);
        col += vec3(0.02);
        col = mix(col, vec3(0.42, 0.42, 0.41), b.r * 0.42);
        col += vec3(0.04) * b.g * (1.0 - b.r);
        col = mix(col, ${G_LIN}, clamp(live, 0.0, 1.0) * b.b * 0.9);
        `}
        float cd = length(vWP - uCore);
        col = mix(col, ${G2_LIN} * ${metal ? "0.7" : "0.95"}, clamp(uCoreGlow * exp(-cd * 1.25) * 0.26, 0.0, 0.6));
        ${SEAL}
      }`,
  });
}

/* ── the terminals' screens ───────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export function screenMaterial(U: Shared, tex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tScreen: { value: tex } },
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: /* glsl */ `
      varying vec3 vWP, vWN; varying vec2 vUv;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScreen; varying vec2 vUv;
      ${HEAD}
      ${STUDIO}
      void main(){
        dissolve(uWave);
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        float tn = tone(n);
        vec3 col = texture2D(tScreen, vUv).rgb;
        // the cover glass: the studio, faint
        vec3 R = reflect(V, n);
        float F = 0.04 + 0.96 * pow(1.0 - abs(dot(n, V)), 5.0);
        col = mix(col, studio(vWP, R, 0.05, 0.3), F * 0.6) + vec3(0.012);
        ${SEAL}
      }`,
  });
}

/* ── the floor's shade ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** the paper under the plinth: a soft contact shade, thrown a little to the lower right (the studio's light is up left) */
export function floorMaterial(U: Shared) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uWave: U.uWave, uHalf: { value: new THREE.Vector2(4.3, 4.3) }, uA: { value: 1 }, uGreen: U.uGreen },
    vertexShader: "varying vec2 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform float uA; uniform vec2 uHalf; uniform vec4 uWave; varying vec2 vP;
      ${DISSOLVE}
      float rbox(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main(){
        dissolve(uWave);
        float dC = rbox(vP, uHalf, 0.05);
        float dS = rbox(vP - vec2(0.35, -0.25), uHalf + 0.05, 0.4);
        float a = (1.0 - smoothstep(0.0, 0.22, dC)) * step(-0.02, dC) * 0.28 + (1.0 - smoothstep(-0.4, 1.4, dS)) * 0.1;
        gl_FragColor = vec4(vec3(0.012, 0.012, 0.011), a * uA);
        #include <colorspace_fragment>
      }`,
  });
}

/** the outlines: fat lines (1.3 px ink), cut by the cipher exit's front like everything else; `art`: also fade out before the copy (the orbits) */
export function lineMaterial(U: Shared, opacity: number, color = 0x111111, art = false) {
  const m = new LineMaterial({ color, linewidth: 1.3, transparent: true, opacity, depthWrite: false });
  const uArtPx = { value: -1e4 };
  m.uniforms.uWave = U.uWave; m.uniforms.uArtPx = uArtPx;
  m.onBeforeCompile = (s) => {
    s.uniforms.uWave = U.uWave; s.uniforms.uArtPx = uArtPx;
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", `uniform vec4 uWave; uniform float uArtPx;\n${DISSOLVE}\nvoid main() {\n  dissolve(uWave);`)
      .replace("gl_FragColor = vec4( diffuseColor.rgb, alpha );", art ? "gl_FragColor = vec4( diffuseColor.rgb, alpha * smoothstep( uArtPx, uArtPx + 160.0, gl_FragCoord.x ) );" : "gl_FragColor = vec4( diffuseColor.rgb, alpha );");
  };
  m.customProgramCacheKey = () => `citadel-k-line-${art ? 1 : 0}`;
  return m;
}

/** a soft round glow: white in alpha (sprites tint it green) */
export function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.25, "rgba(255,255,255,0.55)"); g.addColorStop(0.6, "rgba(255,255,255,0.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
