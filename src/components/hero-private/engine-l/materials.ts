// Hero study "Engine L": its materials, hand-written ShaderMaterials (./scene.ts drives their uniforms). The drawing language is the site's
// isometric line art (hero-private a / pillar-d): bodies with thin #111 outlines (./parts.ts), green only as an accent. Nothing is downloaded: the
// reflections come from a procedural studio (a soft sky over the paper, an overhead softbox, a tall strip on the right, a thin one front left).
//   · body, `glass` (paper): paper-white satin, the three iso tones (top lightest, left face, right face a step darker), a hair of occlusion near
//     the floor, a faint sheen at grazing angles, the core's green light spilling onto the parts round the chamber.
//   · body, `metal`: brushed aluminium (or graphite for the dark parts): the studio reflected and smeared along the brushing (anisotropic streaks,
//     fine hashed lines across it), a sweep across each face so no face is flat, the core's green light caught in the reflections.
//   · slot: the machine's slits and vents: ink in paper, green light in metal (the light in the gaps).
//   · glass (the privacy parts: the rotor hood, the conduit, the chamber's walls): thick, CLEAR NEAR-green glass: what's behind (a picture of the
//     scene without the front glass) seen through it, bent by the panel's normal and, more, at its bevelled rim; dispersion (R, G, B bent apart)
//     at the rim; Beer-Lambert absorption, light through the faces (tint #4CE6AF), deep green only through the panel's thickness (its edges);
//     a white fresnel rim and the studio's highlights. In metal it reads as smoked green glass over the lit inside.
//   · floor: the paper, the plinth's contact shadow, a green caustic tint round the chamber as it charges.
// Exit "cipher": every surface drops out in 16 px cells behind a screen-space wave front (uWave: centre x, y, radius, cell; px, y up).
import * as THREE from "three";

export const COMMON = /* glsl */ `
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* the cipher wave: behind its front (radius w.z round w.xy, px) every cell (w.w px) drops out, the nearer the front the later */
void dissolve(vec4 w){
  if (w.z < -0.5) return;
  vec2 cell = floor(gl_FragCoord.xy / w.w);
  float d = length((cell + 0.5) * w.w - w.xy) - w.z;
  if (d < -h12(cell) * 150.0) discard;
}
/* the studio (linear): a soft sky over the paper, softboxes */
vec3 studio(vec3 r){
  vec3 c = mix(vec3(0.62), vec3(0.98), smoothstep(-0.35, 0.75, r.y));
  c += vec3(2.6) * smoothstep(0.88, 0.97, dot(r, normalize(vec3(-0.25, 0.92, 0.3))));
  c += vec3(1.5) * smoothstep(0.05, 0.25, r.x - 0.55) * (1.0 - smoothstep(0.25, 0.5, abs(r.y - 0.25)));
  c += vec3(1.1) * smoothstep(0.92, 0.985, dot(r, normalize(vec3(-0.5, 0.25, 0.83))));
  c *= mix(0.55, 1.0, smoothstep(-0.6, 0.05, r.y));
  return c;
}`;

const VS = /* glsl */ `
varying vec3 vN, vP, vON; varying vec2 vUv;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vON = normal; vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export type Shared = ReturnType<typeof shared>;
/** the uniforms every material shares (one object: the scene sets them once a frame) */
export function shared() {
  return {
    uT: { value: 0 }, uView: { value: new THREE.Vector3(0, 0, -1) },
    uCore: { value: new THREE.Vector3() }, uGlow: { value: 0.2 }, uGreen: { value: 0 },
    uWave: { value: new THREE.Vector4(0, 0, -1, 16) }, uRes: { value: new THREE.Vector2(1, 1) },
    tBack: { value: null as THREE.Texture | null },
  };
}

/** a body part: paper satin (glass study) or brushed metal (metal study); `tone` 0 white … 1 the darker parts (graphite in metal) */
export function bodyMaterial(S: Shared, metal: boolean, tone = 0, brush = new THREE.Vector3(1, 0, 0)) {
  return new THREE.ShaderMaterial({
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    uniforms: { ...S, uTone: { value: tone }, uBrush: { value: brush.clone().normalize() } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform float uT, uGlow, uTone, uGreen; uniform vec3 uView, uCore, uBrush; uniform vec4 uWave;
      varying vec3 vN, vP, vON; varying vec2 vUv;
      ${COMMON}
      void main(){
        dissolve(uWave);
        vec3 N = normalize(vN), V = -uView;
        float spill = uGlow * exp(-dot(vP - uCore, vP - uCore) / 1.6);
        vec3 c;
        ${metal ? `
        vec3 base = mix(vec3(0.74, 0.75, 0.76), vec3(0.075, 0.08, 0.085), uTone);
        vec3 T = uBrush - N * dot(uBrush, N); T = length(T) < 0.1 ? normalize(cross(N, vec3(0.0, 0.0, 1.0)) + 1e-4) : normalize(T);
        vec3 B = cross(N, T);
        vec3 R = reflect(uView, N);
        R = normalize(R + vec3(0.0, dot(vP, vec3(0.05, 0.11, 0.05)), 0.0) + T * dot(vP, T) * 0.06);   // a sweep across the face
        vec3 env = vec3(0.0);
        for (int i = -2; i <= 2; i++) env += studio(normalize(R + T * float(i) * 0.16));
        env *= 0.2;
        float line = h12(vec2(floor(dot(vP, B) * 1400.0), 3.1));
        float streak = 0.86 + 0.2 * line + 0.08 * h12(vec2(floor(dot(vP, B) * 90.0), 7.0));
        float fr = pow(1.0 - max(dot(N, V), 0.0), 5.0);
        c = env * base * streak + vec3(fr * 0.25);
        c = mix(c, c * vec3(0.55, 1.25, 0.85) + vec3(0.0, 0.12, 0.05) * uTone, clamp(spill, 0.0, 1.0) * 0.6);
        c *= mix(0.82, 1.0, smoothstep(0.0, 0.5, vP.y));
        ` : `
        vec3 base = mix(vec3(0.985), vec3(0.80, 0.805, 0.81), uTone);
        float s = 0.9 + 0.1 * dot(N, normalize(vec3(-0.25, 0.85, 0.46)));
        s *= mix(0.935, 1.0, smoothstep(0.0, 0.5, vP.y));
        c = base * s;
        float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        c += vec3(0.025) * fr;
        c = mix(c, c * vec3(0.8, 1.0, 0.88), clamp(spill, 0.0, 1.0) * 0.45);
        `}
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** the slits, vents, the slot's mouth: ink in paper, green light in metal (uLit: how lit, 0..1+) */
export function slotMaterial(S: Shared, metal: boolean) {
  return new THREE.ShaderMaterial({
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    uniforms: { ...S, uLit: { value: 0.4 } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform float uLit; uniform vec4 uWave; varying vec3 vN, vP, vON; varying vec2 vUv;
      ${COMMON}
      void main(){
        dissolve(uWave);
        ${metal
          ? "vec3 c = mix(vec3(0.0, 0.25, 0.09), vec3(0.25, 1.0, 0.55), clamp(uLit, 0.0, 1.0));"
          : "vec3 c = mix(vec3(0.03), vec3(0.0, 0.62, 0.24), clamp(uLit - 0.35, 0.0, 1.0) * 0.8);"}
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** the core: a green block lit from inside (a gradient up its faces, brighter as it charges); uHot 0..1 */
export function coreMaterial(S: Shared) {
  return new THREE.ShaderMaterial({
    uniforms: { ...S, uHot: { value: 0 } },
    vertexShader: VS,
    fragmentShader: /* glsl */ `
      uniform float uHot; uniform vec3 uView; uniform vec4 uWave; varying vec3 vN, vP, vON; varying vec2 vUv;
      ${COMMON}
      void main(){
        dissolve(uWave);
        vec3 N = normalize(vN);
        float s = N.y > 0.5 ? 1.0 : (N.x > 0.5 ? 0.78 : 0.9);
        vec2 e = abs(vUv - 0.5); float rim = smoothstep(0.38, 0.5, max(e.x, e.y));
        vec3 g = vec3(0.0, 0.716, 0.266), hot = vec3(0.62, 1.0, 0.8);
        vec3 c = mix(g * s, hot, clamp(uHot * 0.75 + (1.0 - rim) * uHot * 0.25, 0.0, 1.0));
        c = mix(c, vec3(0.85, 1.0, 0.93), rim * 0.35);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * thick clear NEAR-green glass (a box: `half` its half sizes; its thinnest axis is its thickness). `front`: it refracts the picture of the scene
 * behind it (tBack); otherwise (the panels at the back) a plain tint drawn into that picture, so the front glass bends it too.
 */
export function glassMaterial(S: Shared, metal: boolean, half: THREE.Vector3, front: boolean) {
  const thin = half.x <= half.y && half.x <= half.z ? 0 : half.y <= half.z ? 1 : 2;
  const block = Math.min(half.x, half.y, half.z) > 0.08;   // a block (the conduit), not a panel: no face is seen through its thickness
  return new THREE.ShaderMaterial({
    transparent: !front, depthWrite: false,
    uniforms: { ...S, uLit: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN, vP, vON, vVN; varying vec2 vUv;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vON = normal; vUv = uv;
        vVN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBack; uniform vec2 uRes; uniform vec3 uView, uCore; uniform float uT, uGlow, uGreen, uLit; uniform vec4 uWave;
      varying vec3 vN, vP, vON, vVN; varying vec2 vUv;
      ${COMMON}
      void main(){
        dissolve(uWave);
        vec3 N = normalize(vN), V = -uView;
        bool edgeFace = ${block ? "false" : `abs(vON[${thin}]) < 0.5`};                // a face across the panel's thickness: seen through its whole width
        // the rim of the face, in px (the bevel): more bend, deeper colour, a white line
        float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float ePx = e / max(fwidth(vUv.x) + fwidth(vUv.y), 1e-5) * 1.4;
        float bev = edgeFace ? 0.0 : 1.0 - smoothstep(0.0, 9.0, ePx);
        float path = edgeFace ? 5.5 : ${block ? "1.6" : "1.0"} + bev * 2.2;
        path *= 1.0 + uGreen * 3.0;
        vec3 sigma = ${metal ? "vec3(0.8, 0.26, 0.52)" : "vec3(0.2, 0.024, 0.11)"};
        vec3 absorb = exp(-sigma * path);
        float fr = pow(1.0 - abs(dot(N, V)), 4.0);
        vec3 R = reflect(uView, N);
        vec3 spec = studio(R) * (0.04 + fr * 0.4);
        float spill = uGlow * exp(-dot(vP - uCore, vP - uCore) / 1.4);
        ${front ? `
        vec2 suv = gl_FragCoord.xy / uRes;
        vec2 gd = vec2(dFdx(e), dFdy(e)); gd = length(gd) > 1e-6 ? normalize(gd) : vec2(0.0);
        vec2 off = vVN.xy * 0.004 - gd * bev * 0.01 * (edgeFace ? 0.0 : 1.0) + (edgeFace ? vVN.xy * 0.01 : vec2(0.0));
        vec3 bg;
        bg.r = texture2D(tBack, suv + off * 1.0).r;
        bg.g = texture2D(tBack, suv + off * (1.0 + 0.12 * bev)).g;
        bg.b = texture2D(tBack, suv + off * (1.0 + 0.25 * bev)).b;
        vec3 c = bg * absorb;
        ` : `
        vec3 c = vec3(1.0) * absorb;
        `}
        c += spec;
        c += vec3(0.08, 0.55, 0.28) * spill * ${metal ? "0.55" : "0.22"} * (1.0 + uLit);
        c += vec3(0.85, 1.0, 0.93) * (1.0 - smoothstep(0.6, 1.8, ePx)) * (edgeFace ? 0.0 : 0.35);   // the bevel's white line
        ${metal ? "c *= 0.78; c += vec3(0.0, 0.08, 0.035) * (0.4 + uLit);" : ""}
        ${front ? "gl_FragColor = vec4(c, 1.0);" : "gl_FragColor = vec4(mix(vec3(1.0), c, edgeFace ? 0.7 : 0.25 + uGreen * 0.6), 1.0);"}
        #include <colorspace_fragment>
      }`,
    ...(front ? {} : { blending: THREE.MultiplyBlending, premultipliedAlpha: true }),
  });
}

/** the paper: the plinth's contact shadow and soft cast shadow, the green light round the chamber (caustics in glass) */
export function floorMaterial(S: Shared, metal: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      ...S, uA: { value: 1 },
      uHalf: { value: new THREE.Vector2(1, 1) }, uC: { value: new THREE.Vector2() },
      uSpots: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },   // small footprints (x, z, half x, half z)
    },
    vertexShader: "varying vec2 vF; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vF = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform float uT, uA, uGlow; uniform vec2 uHalf, uC; uniform vec3 uCore; uniform vec4 uWave; uniform vec4 uSpots[3];
      varying vec2 vF;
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
        float d = rbox(vF - uC, uHalf, 0.04);
        float contact = (1.0 - smoothstep(0.0, 0.12, d)) * step(-0.02, d);
        float soft = 1.0 - smoothstep(-0.4, 0.9, rbox(vF - uC - vec2(0.35, -0.3), uHalf + 0.05, 0.3));
        float a = soft * ${metal ? "0.2" : "0.14"} + contact * 0.32;
        for (int i = 0; i < 3; i++) {
          vec4 s = uSpots[i];
          if (s.z <= 0.0) continue;
          float ds = rbox(vF - s.xy, s.zw, 0.03);
          a += (1.0 - smoothstep(-0.05, 0.22, ds)) * 0.18;
        }
        vec2 g = vF - uCore.xz;
        float gl = exp(-dot(g, g) / 2.4) * uGlow;
        float cc = caus(vF * 2.3, uT * 0.35) * 0.6 + caus(vF.yx * 3.1 + 4.0, uT * 0.27) * 0.4;
        float la = gl * (${metal ? "0.35" : "0.18 + cc * 0.45"});
        vec3 shade = vec3(0.012, 0.012, 0.011), light = vec3(0.1, 0.75, 0.38);
        vec3 col = mix(shade, light, clamp(la / max(a + la, 1e-3), 0.0, 1.0));
        gl_FragColor = vec4(col, clamp((a + la * 0.6) * uA, 0.0, 1.0));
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

/** patch a LineMaterial so its lines drop out behind the cipher wave too */
export function waveLines(m: THREE.ShaderMaterial, S: Shared) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWave = S.uWave;
    sh.fragmentShader = sh.fragmentShader
      .replace("void main() {", `uniform vec4 uWave;\n${COMMON.split("/* the studio")[0]}\nvoid main() {\n  dissolve(uWave);`);
  };
  return m;
}
