// Hero study "Relay M"'s glyphs (Vault J's, ../vault-j/ascii.ts, copied): ASCII is the material (./scene.ts). Every character is drawn once into a canvas atlas (monospace, white on
// clear, tinted in the shaders: ink #111 outside, green inside), then rendered as instanced quads:
//   · `glyphs(n)`, a set the scene writes each frame (the legible ribbons that slide into the vault's slot, the ciphered cloud inside it, the bursts
//     that carry the headline's words): per glyph a place, two axes (its width and height in the world), a character and a colour;
//   · `field()`, the floor: a faint isometric sheet of characters lying on the paper round the vault, all on the GPU (thousands of cells; each picks
//     its character from a hash that re-rolls slowly, faster near the vault), fading out well before the copy.
// The scramble: a character crossing into the vault cycles through CIPHER (░▒▓#%@&*$…) and then stays ciphered; nothing inside is ever legible.
import * as THREE from "three";

const PRINTABLE = (() => { let s = ""; for (let c = 33; c < 127; c++) s += String.fromCharCode(c); return s; })();
export const CHARS = PRINTABLE + "░▒▓█■✓·";
const COLS = 16, ROWS = Math.ceil(CHARS.length / COLS), CELL = 64;
export const ATLAS = { cols: COLS, rows: ROWS };
const INDEX = new Map([...CHARS].map((c, i) => [c, i]));
/** the atlas cell of a character (a space is -1: nothing drawn) */
export const ci = (c: string) => (c === " " ? -1 : INDEX.get(c) ?? INDEX.get("?")!);
export const CIPHER = [..."░▒▓#%@&*$/\\<>{}=+~^"].map(ci);
export const BLOCKS = [..."░▒▓█"].map(ci);
export const SQUARE = ci("■");

/** what travels in: legible, plain things a person would rather keep private */
export const PHRASES = [
  "send 12 NEAR to alice.near", "prompt: rebalance my savings", "tx 0x4f9a…c21e", "balance 3,204.18 USDC",
  "sign: agent.near", "swap 40 ETH → NEAR", "memo: payroll / october", "prompt: draft my will", "to bob.near amt 250",
  "key ed25519:7Hq…9fA", "nonce 88213  gas 30T", "query: my health record",
].map((s) => s.replace("→", ">").replace("…", "..."));

/** the atlas: every character, white, centred in its 64 px cell; Montreal Mono when it's loaded (the site's mono), the system's otherwise */
export async function atlas(): Promise<THREE.CanvasTexture> {
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  const font = `500 42px ${fam ? `${fam}, ` : ""}ui-monospace, SFMono-Regular, Menlo, monospace`;
  try { await document.fonts?.load(font, "A#%"); } catch { /* the fallback face */ }
  const c = document.createElement("canvas"); c.width = COLS * CELL; c.height = ROWS * CELL;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  [...CHARS].forEach((ch, i) => {
    const cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
    if (ch === "■") { x.fillRect(cx - 13, cy - 13, 26, 26); return; }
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

const UV = /* glsl */ `
  vec2 cellUv(float ch, vec2 uv){
    float col = mod(ch, ${COLS.toFixed(1)}), row = floor(ch / ${COLS.toFixed(1)});
    return vec2((col + uv.x) / ${COLS.toFixed(1)}, 1.0 - (row + 1.0 - uv.y) / ${ROWS.toFixed(1)});
  }`;

/* ── the scene-driven set ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export type Glyphs = {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  /** a second view of the same glyphs with its own material (side: which side of the slot's face, z = uFace, it draws: 1 outside, -1 inside) */
  twin(side: number): THREE.Mesh;
  begin(): void;
  put(px: number, py: number, pz: number, r: THREE.Vector3, u: THREE.Vector3, ch: number, c: THREE.Color, a: number): void;
  end(): void;
  dispose(): void;
};
export function glyphs(n: number, tex: THREE.Texture): Glyphs {
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute("position", quad.attributes.position); geo.setAttribute("uv", quad.attributes.uv);
  const pos = new Float32Array(n * 3), ax = new Float32Array(n * 3), ay = new Float32Array(n * 3), chr = new Float32Array(n), col = new Float32Array(n * 4);
  const attr = (a: Float32Array, k: number) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
  const aP = attr(pos, 3), aX = attr(ax, 3), aY = attr(ay, 3), aC = attr(chr, 1), aK = attr(col, 4);
  geo.setAttribute("iPos", aP); geo.setAttribute("iX", aX); geo.setAttribute("iY", aY); geo.setAttribute("iChar", aC); geo.setAttribute("iCol", aK);
  geo.instanceCount = 0;
  const make = (side: number) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { tAtlas: { value: tex }, uSide: { value: side }, uFace: { value: 0 }, uArtL: { value: -2 } },
    vertexShader: /* glsl */ `
      attribute vec3 iPos, iX, iY; attribute float iChar; attribute vec4 iCol;
      uniform float uArtL;
      varying vec2 vUv; varying vec4 vCol; varying float vF;
      ${UV}
      void main(){
        vec3 p = iPos + iX * position.x + iY * position.y;
        vUv = cellUv(iChar, uv); vCol = iCol; vF = p.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        vCol.a *= smoothstep(uArtL, uArtL + 0.22, gl_Position.x / gl_Position.w);   // fades before it reaches the copy
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; uniform float uSide, uFace;
      varying vec2 vUv; varying vec4 vCol; varying float vF;
      void main(){
        if (uSide > 0.5 && vF < uFace) discard;    // the outside half: in front of the vault's face
        if (uSide < -0.5 && vF > uFace) discard;   // the inside half: seen through the glass
        float a = texture2D(tAtlas, vUv, -0.5).a * vCol.a;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vCol.rgb, a);
        #include <colorspace_fragment>
      }`,
  });
  const mat = make(0);
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;   // a Mesh, not an InstancedMesh: it draws geometry.instanceCount
  const twins: THREE.Mesh[] = [];
  let i = 0;
  return {
    mesh, mat,
    twin(side) { const m = new THREE.Mesh(geo, make(side)); m.frustumCulled = false; twins.push(m); return m; },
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
    dispose() { geo.dispose(); quad.dispose(); mat.dispose(); twins.forEach((t) => (t.material as THREE.Material).dispose()); },
  };
}

/* ── the floor ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
/** the floor's sheet of characters: cells `dx` apart along x (the reading direction), rows `dz` apart, over ±`ex` × ±`ez` round the vault */
export function field(tex: THREE.Texture, opts: { dx: number; dz: number; ex: number; ez: number }) {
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
      tAtlas: { value: tex }, uT: { value: 0 }, uA: { value: 0.15 }, uIntro: { value: 1 }, uArtL: { value: -2 }, uSize: { value: opts.dx * 1.25 },
      uFoot: { value: new THREE.Vector2(1.3, 1.3) },      // the vault's footprint (half x, half z): no characters under it (metal) …
      uUnder: { value: 0 },                                // … or (glass) the sheet runs on under it, seen through the glass
      uRip: { value: new THREE.Vector2(0, 0) },            // the release's ripple: radius, strength
      uIn: { value: 0 },                                   // the exit: the field is drawn in toward the vault (seal) …
      uWaveC: { value: new THREE.Vector2(0, 0) }, uWaveR: { value: -1 },   // … or the cipher wave's front (screen px), behind which it's gone
      uRes: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 iCell; attribute float iSeed;
      uniform float uT, uA, uIntro, uArtL, uSize, uIn, uWaveR, uUnder; uniform vec2 uFoot, uRip, uWaveC, uRes;
      varying vec2 vUv; varying float vA, vG;
      ${UV}
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 c = iCell;
        float r = length(c);
        // the exit (seal): every cell slides in toward the vault and fades as it arrives
        c *= 1.0 - uIn * smoothstep(0.0, 1.0, uIn * 1.4 - iSeed * 0.3) * 0.85;
        vec2 q = abs(c) - uFoot; float out_ = max(q.x, q.y);
        // the character: re-rolls slowly far out, fast next to the vault (a scramble near the boundary), ciphered under the ripple
        float near = exp(-max(out_, 0.0) * 0.9);
        float rate = 0.05 + near * 1.6;
        float k = floor(uT * rate + iSeed * 9.0);
        float ch = floor(h(c * 7.31 + k * 0.137) * 93.0);
        vec3 p = vec3(c.x, 0.004, c.y);
        vec3 X = vec3(uSize, 0.0, 0.0), Y = vec3(0.0, 0.0, -uSize);
        p += X * position.x + Y * position.y;
        vUv = cellUv(ch, uv);
        float rip = exp(-pow((r - uRip.x) / 0.55, 2.0)) * uRip.y;
        vG = rip;
        // fade: a soft ring round the vault (none under it), a wide falloff outward, the intro's spread from the vault
        float a = max(smoothstep(-0.05, 0.35, out_), uUnder) * exp(-max(out_, 0.0) * 0.16) * (0.55 + 0.45 * h(c * 3.1));
        a *= smoothstep(0.0, 0.9, uIntro * 9.0 - r);
        a *= step(0.62, h(c * 1.7 + floor(uT * 0.04 + iSeed) * 0.3)) * 0.65 + 0.35;   // some cells quieter: a texture, not a grid
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        vec2 sp = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uRes;
        a *= smoothstep(uArtL, uArtL + 0.5, gl_Position.x / gl_Position.w);           // gone well before the copy
        a *= 1.0 - smoothstep(0.55, 1.0, uIn);
        if (uWaveR > -0.5) a *= smoothstep(uWaveR - 30.0, uWaveR + 60.0, length(sp - uWaveC));
        vA = a * uA * (1.0 + rip * 2.5);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas; varying vec2 vUv; varying float vA, vG;
      void main(){
        float a = texture2D(tAtlas, vUv, -0.4).a * vA;
        if (a < 0.003) discard;
        gl_FragColor = vec4(mix(vec3(0.0056), vec3(0.003, 0.578, 0.227), clamp(vG * 1.4, 0.0, 1.0)), a);   // ink #111, green #0BC883 (linear)
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
  return { mesh, mat, dispose() { geo.dispose(); quad.dispose(); mat.dispose(); } };
}
