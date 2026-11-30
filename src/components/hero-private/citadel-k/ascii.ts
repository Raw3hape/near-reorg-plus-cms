// Hero study "Citadel K"'s glyphs: ASCII is part of the machine (./scene.ts). Every character is drawn once into a canvas atlas (monospace, white
// on clear, tinted in the shaders: ink #111 outside, green inside), then rendered as instanced quads (after Vault J's ../vault-j/ascii.ts, copied
// here so K owns it):
//   · `glyphs(n)`, a set the scene writes each frame: the packets of legible text that ride the conduits in from the terminals, scramble at the
//     shield's gates and run on inside as green cipher; the engraved labels on the plinth and the modules; the cipher steam over the enclave;
//   · `field()`, the floor: a faint isometric sheet of characters on the paper round the plinth, all on the GPU, fading out before the copy.
// Two drawn glyphs join the font's: a padlock and a key (the key modules' engravings).
import * as THREE from "three";

const PRINTABLE = (() => { let s = ""; for (let c = 33; c < 127; c++) s += String.fromCharCode(c); return s; })();
export const LOCK = "\u0001", KEY = "\u0002";
export const CHARS = PRINTABLE + "░▒▓█■✓·" + LOCK + KEY;
const COLS = 16, ROWS = Math.ceil(CHARS.length / COLS), CELL = 64;
export const ATLAS = { cols: COLS, rows: ROWS };
const INDEX = new Map([...CHARS].map((c, i) => [c, i]));
/** the atlas cell of a character (a space is -1: nothing drawn) */
export const ci = (c: string) => (c === " " ? -1 : INDEX.get(c) ?? INDEX.get("?")!);
export const CIPHER = [..."░▒▓#%@&*$/\\<>{}=+~^"].map(ci);
export const BLOCKS = [..."░▒▓█"].map(ci);
export const SQUARE = ci("■");

/** the atlas: every character, white, centred in its 64 px cell; Montreal Mono when it's loaded (the site's mono), the system's otherwise */
export async function atlas(): Promise<THREE.CanvasTexture> {
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  const font = `500 42px ${fam ? `${fam}, ` : ""}ui-monospace, SFMono-Regular, Menlo, monospace`;
  try { await document.fonts?.load(font, "A#%"); } catch { /* the fallback face */ }
  const c = document.createElement("canvas"); c.width = COLS * CELL; c.height = ROWS * CELL;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.strokeStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  [...CHARS].forEach((ch, i) => {
    const cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
    if (ch === "■") { x.fillRect(cx - 13, cy - 13, 26, 26); return; }
    if (ch === LOCK) {   // a padlock: the shackle, the body, the keyhole cut out
      x.lineWidth = 5; x.beginPath(); x.arc(cx, cy - 6, 10, Math.PI, 0); x.lineTo(cx + 10, cy + 2); x.moveTo(cx - 10, cy - 6); x.lineTo(cx - 10, cy + 2); x.stroke();
      x.fillRect(cx - 16, cy, 32, 22);
      x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(cx, cy + 8, 4, 0, Math.PI * 2); x.fill(); x.fillRect(cx - 2, cy + 8, 4, 8);
      x.globalCompositeOperation = "source-over"; return;
    }
    if (ch === KEY) {    // a key: the bow (a ring), the blade, two teeth
      x.lineWidth = 5; x.beginPath(); x.arc(cx - 11, cy, 9, 0, Math.PI * 2); x.stroke();
      x.fillRect(cx - 2, cy - 2.5, 24, 5); x.fillRect(cx + 12, cy + 2, 4, 8); x.fillRect(cx + 18, cy + 2, 4, 6);
      return;
    }
    if ("░▒▓█".includes(ch)) {   // the shade blocks, drawn (fonts differ): a cell-high bar of dots, denser each step
      const k = "░▒▓█".indexOf(ch);
      if (k === 3) { x.fillRect(cx - 14, cy - 22, 28, 44); return; }
      const step = [7, 5, 3.6][k];
      for (let yy = -22; yy < 22; yy += step) for (let xx = -14 + ((yy / step) % 2) * step * 0.5; xx < 14; xx += step) x.fillRect(cx + xx, cy + yy, step * 0.5, step * 0.5);
      return;
    }
    x.font = ch === "✓" ? `600 42px ui-sans-serif, system-ui, sans-serif` : font;
    x.fillText(ch, cx, cy + 2);
  });
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8;
  return t;
}

export const CELL_UV = /* glsl */ `
  vec2 cellUv(float ch, vec2 uv){
    float col = mod(ch, ${COLS.toFixed(1)}), row = floor(ch / ${COLS.toFixed(1)});
    return vec2((col + uv.x) / ${COLS.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ROWS.toFixed(1)});
  }`;

/** the cipher exit's cut, shared by every shader: the screen's cells drop out behind a front running out from a centre (wave: centre px, radius
 *  px, cell px; radius < 0: off) */
export const DISSOLVE = /* glsl */ `
  float dhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void dissolve(vec4 wave){
    if (wave.z < 0.0) return;
    vec2 cell = floor(gl_FragCoord.xy / wave.w);
    float d = length(cell * wave.w + wave.w * 0.5 - wave.xy);
    if (d < wave.z - dhash(cell) * 150.0) discard;
  }`;

/* ── the scene-driven set ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Glyphs = {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  begin(): void;
  put(px: number, py: number, pz: number, r: THREE.Vector3, u: THREE.Vector3, ch: number, c: THREE.Color, a: number): void;
  end(): void;
  dispose(): void;
};
export function glyphs(n: number, tex: THREE.Texture, wave: { value: THREE.Vector4 }): Glyphs {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute("position", quad.attributes.position); geo.setAttribute("uv", quad.attributes.uv);
  const pos = new Float32Array(n * 3), ax = new Float32Array(n * 3), ay = new Float32Array(n * 3), chr = new Float32Array(n), col = new Float32Array(n * 4);
  const attr = (a: Float32Array, k: number) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
  const aP = attr(pos, 3), aX = attr(ax, 3), aY = attr(ay, 3), aC = attr(chr, 1), aK = attr(col, 4);
  geo.setAttribute("iPos", aP); geo.setAttribute("iX", aX); geo.setAttribute("iY", aY); geo.setAttribute("iChar", aC); geo.setAttribute("iCol", aK);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tAtlas: { value: tex }, uWave: wave },
    vertexShader: /* glsl */ `
      attribute vec3 iPos, iX, iY; attribute float iChar; attribute vec4 iCol;
      varying vec2 vUv; varying vec4 vCol;
      ${CELL_UV}
      void main(){
        vec3 p = iPos + iX * position.x + iY * position.y;
        vUv = cellUv(iChar, uv); vCol = iCol;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform vec4 uWave;
      varying vec2 vUv; varying vec4 vCol;
      ${DISSOLVE}
      void main(){
        dissolve(uWave);
        float a = texture2D(tAtlas, vUv, -0.5).a * vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb, a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;   // a Mesh, not an InstancedMesh: it draws geometry.instanceCount
  let i = 0;
  return {
    mesh, mat,
    begin() { i = 0; },
    put(px, py, pz, r, u, ch, c, a) {
      if (i >= n || ch < 0 || a < 0.004) return;
      pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz;
      ax[i * 3] = r.x; ax[i * 3 + 1] = r.y; ax[i * 3 + 2] = r.z;
      ay[i * 3] = u.x; ay[i * 3 + 1] = u.y; ay[i * 3 + 2] = u.z;
      chr[i] = ch; col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = a;
      i++;
    },
    end() {
      geo.instanceCount = i;
      for (const b of [aP, aX, aY, aC, aK]) { b.clearUpdateRanges(); b.addUpdateRange(0, i * b.itemSize); b.needsUpdate = true; }
    },
    dispose() { geo.dispose(); quad.dispose(); mat.dispose(); },
  };
}

/* ── the floor ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** the floor's sheet of characters: cells `dx` apart along x (the reading direction), rows `dz` apart, over ±`ex` × ±`ez` round the plinth */
export function field(tex: THREE.Texture, opts: { dx: number; dz: number; ex: number; ez: number }, wave: { value: THREE.Vector4 }) {
  const nx = Math.round((opts.ex * 2) / opts.dx), nz = Math.round((opts.ez * 2) / opts.dz), n = nx * nz;
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute("position", quad.attributes.position); geo.setAttribute("uv", quad.attributes.uv);
  const cell = new Float32Array(n * 2), seed = new Float32Array(n);
  for (let z = 0, k = 0; z < nz; z++) for (let x = 0; x < nx; x++, k++) {
    cell[k * 2] = -opts.ex + (x + 0.5) * opts.dx; cell[k * 2 + 1] = -opts.ez + (z + 0.5) * opts.dz;
    const h = Math.sin(k * 12.9898 + 78.233) * 43758.5453; seed[k] = h - Math.floor(h);
  }
  geo.setAttribute("iCell", new THREE.InstancedBufferAttribute(cell, 2));
  geo.setAttribute("iSeed", new THREE.InstancedBufferAttribute(seed, 1));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      tAtlas: { value: tex }, uT: { value: 0 }, uA: { value: 0.16 }, uIntro: { value: 1 }, uArtL: { value: -2 }, uSize: { value: opts.dx * 1.7 },
      uFoot: { value: new THREE.Vector2(4.3, 4.3) },       // the plinth's footprint (half x, half z): no characters under it
      uRip: { value: new THREE.Vector2(0, 0) },             // the release's ripple: radius, strength
      uIn: { value: 0 },                                    // the seal: the field is drawn in toward the plinth
      uGreen: { value: 0 },                                 // metal: the near cells glow a little green
      uWave: wave,
    },
    vertexShader: /* glsl */ `
      attribute vec2 iCell; attribute float iSeed;
      uniform float uT, uA, uIntro, uArtL, uSize, uIn; uniform vec2 uFoot, uRip;
      varying vec2 vUv; varying float vA, vG;
      ${CELL_UV}
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 c = iCell;
        float r = length(c);
        c *= 1.0 - uIn * smoothstep(0.0, 1.0, uIn * 1.4 - iSeed * 0.3) * 0.7;
        vec2 q = abs(c) - uFoot; float out_ = max(q.x, q.y);
        // the character: re-rolls slowly far out, fast next to the plinth (a scramble near the boundary)
        float near = exp(-max(out_, 0.0) * 0.8);
        float k = floor(uT * (0.05 + near * 1.3) + iSeed * 9.0);
        float ch = floor(h(c * 7.31 + k * 0.137) * 93.0);
        vec3 p = vec3(c.x, 0.004, c.y);
        p += vec3(uSize, 0.0, 0.0) * position.x + vec3(0.0, 0.0, -uSize) * position.y;
        vUv = cellUv(ch, uv);
        float rip = exp(-pow((r - uRip.x) / 0.6, 2.0)) * uRip.y;
        vG = rip;
        float a = smoothstep(0.0, 0.4, out_) * exp(-max(out_, 0.0) * 0.2) * (0.55 + 0.45 * h(c * 3.1));
        a *= smoothstep(0.0, 1.2, uIntro * 12.0 - r);
        a *= step(0.62, h(c * 1.7 + floor(uT * 0.04 + iSeed) * 0.3)) * 0.65 + 0.35;   // some cells quieter: a texture, not a grid
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        a *= smoothstep(uArtL, uArtL + 0.2, gl_Position.x / gl_Position.w);         // gone well before the copy
        a *= 1.0 - smoothstep(0.5, 1.0, uIn);
        vA = a * uA * (1.0 + rip * 2.5);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform vec4 uWave; uniform float uGreen; varying vec2 vUv; varying float vA, vG;
      ${DISSOLVE}
      void main(){
        dissolve(uWave);
        float a = texture2D(tAtlas, vUv, -0.4).a * vA;
        if (a < 0.003) discard;
        gl_FragColor = vec4(mix(vec3(0.0056), vec3(0.003, 0.578, 0.227), clamp(vG * 1.4 + uGreen, 0.0, 1.0)), a);   // ink #111, green #0BC883 (linear)
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  return { mesh, mat, dispose() { geo.dispose(); quad.dispose(); mat.dispose(); } };
}
