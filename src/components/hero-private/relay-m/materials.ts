// Hero study "Relay M"'s materials (./scene.ts, ./build.ts): two looks for the whole relay, `?mat=glass` (default) and `?mat=metal`, nothing
// downloaded (the studio is procedural: three's RoomEnvironment through PMREM for the solids, a few softboxes in GLSL for the glass).
//   · glass: the drawing's language. Bodies paper-white satin (a hair of env sheen, the faces shaded top > left > right like the site's iso
//     drawings), fine #111 outlines at 0.85; the privacy parts (the shaft, the rooms, the vault's sides) in thick NEAR-green glass that is CLEAR:
//     it refracts the frame drawn behind it (screen-space: the frame without glass is copied to a texture first), tinted a light #4CE6AF face-on,
//     deeper #00DC8D only where the ray runs through more glass (grazing, at the bevels), dispersion at the edges, a white fresnel rim and the
//     studio's softboxes in it. The rooms' glass is frosted (the picture behind sampled over a disc, then lifted toward white).
//   · metal: brushed aluminium bodies (anisotropic, env reflections), graphite trim, dark screens; the glass is smoked (graphite-tinted, the green
//     light inside carries through it); outlines subtler (0.42). The ASCII on it glows green (./scene.ts).
// Both: the seal exit tints everything toward the green cube (`tint()`), the glass deepens (`uGreen`).
import * as THREE from "three";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Lines, MatKind, Mats } from "./build";

export const GREEN = new THREE.Color("#00dc8d");

const STUDIO = /* glsl */ `
  float rectL(vec3 p, vec3 d, vec3 n, vec3 c, vec3 ax, vec3 ay, vec2 hs, float soft){
    float dn = dot(d, n); if (dn > -1e-3) return 0.0;
    float t = dot(c - p, n) / dn; if (t < 0.0) return 0.0;
    vec3 h = p + d * t - c; vec2 q = abs(vec2(dot(h, ax), dot(h, ay))) - hs;
    float s = soft * (0.1 + t * 0.06);
    return 1.0 - smoothstep(-s, s, max(q.x, q.y));
  }
  vec3 studio(vec3 p, vec3 d){
    float up = d.y;
    vec3 c = mix(vec3(0.7), vec3(0.55), smoothstep(0.1, 0.9, up));
    c = mix(c, vec3(0.08), exp(-pow((up - 0.06) / 0.08, 2.0)) * 0.8);
    c = mix(c, vec3(0.91), smoothstep(0.0, -0.2, up));
    c += vec3(4.0) * rectL(p, d, vec3(0.0, -1.0, 0.0), vec3(-7.6, 12.0, -7.4), vec3(0.7071, 0.0, -0.7071), vec3(0.7071, 0.0, 0.7071), vec2(5.0, 0.9), 0.3);
    c += vec3(2.0) * rectL(p, d, vec3(1.0, 0.0, 0.0), vec3(-9.0, 4.0, 2.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(1.0, 4.0), 0.3);
    c += vec3(1.4) * rectL(p, d, vec3(0.0, 0.0, 1.0), vec3(2.0, 4.5, -9.0), vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec2(1.4, 3.0), 0.3);
    c *= 1.0 - 0.7 * rectL(p, d, vec3(-1.0, 0.0, 0.0), vec3(9.0, 3.0, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), vec2(5.0, 3.0), 0.3);
    return c;
  }`;

/** the glass's uniforms (shared by every glass surface) */
export function glassUniforms() {
  return {
    tBack: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uPx: { value: 100 },
    uView: { value: new THREE.Vector3(0, 0, -1) }, uGreen: { value: 0 }, uGlow: { value: 0 }, uCore: { value: new THREE.Vector3() }, uT: { value: 0 },
    uShut: { value: 0 },
  };
}
export type GlassU = ReturnType<typeof glassUniforms>;

function glassMaterial(U: GlassU, frost: boolean, metal: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: /* glsl */ `varying vec3 vWP, vWN;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBack; uniform vec2 uRes; uniform float uPx, uGreen, uGlow, uT, uShut; uniform vec3 uView, uCore;
      varying vec3 vWP, vWN;
      ${STUDIO}
      void main(){
        vec3 n = normalize(vWN); vec3 V = normalize(uView);
        if (dot(n, V) > 0.0) n = -n;
        float face = abs(dot(n, V)), edge = 1.0 - face;
        // a bevel: the normal is off every axis (the panes' edges); there the glass is thick
        float ax = max(abs(n.x), max(abs(n.y), abs(n.z)));
        float side = smoothstep(0.999, 0.9, ax);
        vec3 r = refract(V, n, 1.0 / 1.5);
        vec2 dv = (viewMatrix * vec4(r - V, 0.0)).xy;
        vec2 base = gl_FragCoord.xy / uRes;
        vec2 o = dv * (0.05 + 0.3 * side) * uPx / uRes;
        vec3 back;
        ${frost ? `
          vec3 s = vec3(0.0);
          for (int i = 0; i < 12; i++) {
            float a = float(i) * 2.39996, rr = sqrt((float(i) + 0.5) / 12.0);
            s += texture2D(tBack, base + o + vec2(cos(a), sin(a)) * rr * 7.0 / uRes * uPx / 100.0).rgb;
          }
          back = s / 12.0;
          back = mix(back, vec3(0.86, 0.93, 0.9), 0.22);` : `
          float disp = 0.05 + 0.45 * side;
          back.r = texture2D(tBack, base + o * (1.0 - disp)).r;
          back.g = texture2D(tBack, base + o).g;
          back.b = texture2D(tBack, base + o * (1.0 + disp)).b;`}
        vec3 G = vec3(0.0, 0.716, 0.266), G2 = vec3(0.072, 0.791, 0.428);
        float thick = clamp(0.1 + side * 0.9 + pow(edge, 3.0) * 0.4, 0.0, 1.0);
        ${metal ? `
          vec3 tint = mix(vec3(0.34, 0.4, 0.38), vec3(0.12, 0.2, 0.17), thick);
          vec3 col = back * tint + G * 0.05;` : `
          vec3 tint = mix(vec3(1.0), G2, 0.13 + 0.45 * thick);
          tint = mix(tint, G, thick * 0.5);
          vec3 col = back * tint;`}
        // the core's light carried through the glass
        col += G * uGlow * exp(-length(vWP - uCore) * 1.4) * ${metal ? "0.5" : "0.3"};
        // the studio: faint face-on, a bright rim at grazing and on the bevels
        vec3 R = reflect(V, n);
        vec3 env = studio(vWP, R);
        float F = 0.035 + 0.96 * pow(edge, 5.0);
        F = max(F, side * 0.7);
        col = mix(col, env * ${metal ? "0.6" : "1.0"}, clamp(F, 0.0, 1.0));
        col += env * 0.025;
        // the rooms shut (exit): the frost goes milky green
        col = mix(col, mix(vec3(0.75, 0.9, 0.83), G, 0.3), uShut * ${frost ? "0.7" : "0.0"});
        col = mix(col, G * (0.9 + 0.3 * edge), uGreen);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** the procedural studio for the solids' reflections */
export function envMap(renderer: THREE.WebGLRenderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const rt = pm.fromScene(room, 0.03);
  room.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
  pm.dispose();
  return rt;
}

/** a canvas of fine brushing streaks (metal: the anisotropy's direction is in the material; this adds the visible grain) */
function brushTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 256, a = 0.03 + Math.random() * 0.08, l = 40 + Math.random() * 200;
    x.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
    x.fillRect(Math.random() * 256, y, l, 0.6 + Math.random());
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.5, 2.5);
  return t;
}

export type Look = { mats: Mats; lines: Lines; G: GlassU; tint(g: number): void; dispose(): void; brush: THREE.Texture | null };
export function look(metal: boolean, env: THREE.Texture, pr: number): Look {
  const G = glassUniforms();
  const off = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const brush = metal ? brushTexture() : null;
  const std = (color: string, roughness: number, metalness: number, envMapIntensity: number) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity, ...off });
  const alu = (color: string, roughness: number, aniso: number) => {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 1, envMap: env, envMapIntensity: 1.7, anisotropy: aniso, anisotropyRotation: 0, roughnessMap: brush, ...off });
    return m;
  };
  const mats: Mats = metal ? {
    body: alu("#eef0f2", 0.3, 0.75),
    trim: alu("#8d939a", 0.36, 0.5),
    dark: std("#141618", 0.6, 0.2, 0.4),
    screw: std("#e6e8ea", 0.25, 1, 1.3),
    screen: std("#101214", 0.35, 0.1, 0.8),
    green: new THREE.MeshStandardMaterial({ color: "#00dc8d", emissive: "#00dc8d", emissiveIntensity: 0.9, roughness: 0.4, ...off }),
    glass: glassMaterial(G, false, true), frost: glassMaterial(G, true, true),
    glassBack: std("#3b4a45", 0.5, 0.2, 0.5), frostBack: std("#566963", 0.7, 0.1, 0.4),
  } : {
    body: std("#ffffff", 0.62, 0, 0.32),
    trim: std("#eceae6", 0.7, 0, 0.25),
    dark: std("#3a3c3f", 0.7, 0, 0.2),
    screw: std("#dcdcda", 0.3, 0.6, 1.2),
    screen: std("#f3f6f4", 0.32, 0, 0.6),
    green: new THREE.MeshStandardMaterial({ color: "#00dc8d", emissive: "#00dc8d", emissiveIntensity: 0.55, roughness: 0.4, ...off }),
    glass: glassMaterial(G, false, false), frost: glassMaterial(G, true, false),
    glassBack: std("#dff5ea", 0.5, 0, 0.3), frostBack: std("#e6f2ec", 0.85, 0, 0.2),
  };
  const lw = 1.3 * pr;
  const lines: Lines = {
    ink: new LineMaterial({ color: 0x111111, linewidth: lw, transparent: true, opacity: metal ? 0.42 : 0.85, depthWrite: false }),
    fine: new LineMaterial({ color: metal ? 0x0a2a1e : 0x0c4a32, linewidth: lw * 0.9, transparent: true, opacity: metal ? 0.4 : 0.55, depthWrite: false }),
  };
  // the seal's tint: every solid toward the green cube
  const base = new Map<THREE.Material, { c: THREE.Color; e: THREE.Color; ei: number }>();
  for (const k of Object.keys(mats) as MatKind[]) {
    const m = mats[k] as THREE.MeshStandardMaterial;
    if (m.color && m.emissive) base.set(m, { c: m.color.clone(), e: m.emissive.clone(), ei: m.emissiveIntensity });
  }
  let last = -1;
  return {
    mats, lines, G, brush,
    tint(g: number) {
      if (Math.abs(g - last) < 1e-4) return; last = g;
      for (const [m0, b] of base) {
        const m = m0 as THREE.MeshStandardMaterial;
        m.color.copy(b.c).lerp(GREEN, g);
        m.emissive.copy(b.e).lerp(GREEN, g); m.emissiveIntensity = b.ei + (0.35 - b.ei * 0.5) * g;
      }
      G.uGreen.value = g;
      lines.ink.opacity = (metal ? 0.42 : 0.85) * (1 - g * 0.5);
    },
    dispose() {
      for (const m of Object.values(mats)) m.dispose();
      lines.ink.dispose(); lines.fine.dispose(); brush?.dispose();
    },
  };
}

/** a soft round glow: white in alpha (sprites tint it) */
export function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.2, "rgba(255,255,255,0.7)"); g.addColorStop(0.55, "rgba(255,255,255,0.18)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
