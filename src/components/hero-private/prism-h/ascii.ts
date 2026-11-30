// Hero study "Prism H"'s ASCII, the material the story is told in: a glyph atlas (drawn once to a canvas: monospace ink, the cipher marks), the lanes'
// messages (legible: "send 12 NEAR → alice.near", "prompt: …", "tx 0x4f…", balances, hex) in a small data texture, and the floor that shows them.
// The floor is one plane on the paper with a fragment shader: an isometric field of glyph cells (rows along the camera's left axis, so the text reads
// up and to the right), faint (≈0.15) and fading out well before the copy, slowly re-rolling and scrambling nearer the prism. Seven of its rows are
// lanes running into the prism's entry face: their messages flow in, legible; within a band of the prism's outline they scramble (cycling through
// ░▒▓#%@&*$…, decorrelated), and under the prism they are only ciphers, in green (seen through the glass, bent by it). Out of the far face comes one
// thing: the proof, a green square with a fine line behind it. The scene feeds the loop's beats (the packets: one message per lane brightened as it
// travels in; the Kepler words' bursts, the word itself; the release's ripple), the contact shadow and the glass's green caustic, the intro's reveal,
// and both exits (seal: the field ciphers and is drawn into the prism; cipher: cells behind the overlay's wave are gone).
import * as THREE from "three";
import { APO, FACE0 } from "./prism";

export const COLS = 16, ROWS = 8;                       // the atlas: 16 × 8 cells of 64 px
export const NL = 7;                                    // lanes
export const MSG_W = 256;                               // chars per lane (the lanes' text repeats round them)
export const CIPHER0 = 112;                             // atlas cells 112–127: the cipher marks
export const ROW_H = 0.118, COL_W = 0.074;              // a glyph cell on the floor (world): row height (across), column width (along the text)

const EXTRA = "■✓→›…·•";                                // atlas cells 95–101
const CIPHER = "░▒▓#%@&*$+=<>{}~";                      // atlas cells 112–127

/** a char's atlas cell */
export const cellOf = (ch: string) => {
  const c = ch.charCodeAt(0);
  if (c >= 32 && c <= 126) return c - 32;
  const e = EXTRA.indexOf(ch);
  return e >= 0 ? 95 + e : 0;
};

/** the atlas: white glyphs on black (R), 1024 × 512 */
export function atlas() {
  const c = document.createElement("canvas"); c.width = COLS * 64; c.height = ROWS * 64;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  const font = (px: number) => `500 ${px}px ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace`;
  const put = (i: number, ch: string, px = 46) => { x.font = font(px); x.fillText(ch, (i % COLS) * 64 + 32, Math.floor(i / COLS) * 64 + 34); };
  for (let k = 32; k <= 126; k++) put(k - 32, String.fromCharCode(k));
  [...EXTRA].forEach((ch, i) => put(95 + i, ch));
  [...CIPHER].forEach((ch, i) => put(CIPHER0 + i, ch, ch >= "░" && ch <= "▓" ? 50 : 46));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  return t;
}

/* ── the lanes' messages ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
const LANES = [
  ["send 12 NEAR → alice.near", "nonce 88213", "tx 0x4f3a…9c2e", "to: bob.near"],
  ["prompt: rebalance my portfolio", "model: llama-70b", "ctx 4096"],
  ["balance 1,204.55 USDC", "acct ana.near", "0x7e21 c09a 55d1"],
  ["tx 0x9b0c…e21b", "agent.swap(ETH, NEAR, 0.5)", "gas 30 Tgas"],
  ["prompt: draft my tax return", "salary 84,000", "ssn ***-**-4471"],
  ["sign: transfer 300 USDT", "memo: payroll march", "a9f3 0c7e 11b8"],
  ["bid 0.42 ETH lot #2231", "wallet 0x51c…77ad", "prompt: what should I buy?"],
] as const;
export type Seg = { s: number; e: number };   // a message's span in its lane (char index, end exclusive)

/** the messages laid round each lane (gaps between them), as atlas cells; the spans, for the packets */
export function messages() {
  const data = new Uint8Array(MSG_W * (NL + 2));
  const segs: Seg[][] = [];
  LANES.forEach((items, k) => {
    const row: number[] = []; const sg: Seg[] = [];
    let n = 0;
    while (row.length < MSG_W - 40) {
      const m = items[n % items.length]; n++;
      const gap = 7 + ((n * 5 + k * 3) % 6);
      for (let g = 0; g < gap; g++) row.push(0);
      sg.push({ s: row.length, e: row.length + [...m].length });
      for (const ch of m) row.push(cellOf(ch));
    }
    while (row.length < MSG_W) row.push(0);
    row.forEach((v, i) => { data[k * MSG_W + i] = v; });
    segs.push(sg);
  });
  const tex = new THREE.DataTexture(data, MSG_W, NL + 2, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  /** a burst (slot 0 / 1): the word, after a green "›" */
  const burst = (slot: number, word: string) => {
    const s = `› ${word}`;
    const o = (NL + slot) * MSG_W;
    data.fill(0, o, o + MSG_W);
    [...s].forEach((ch, i) => { data[o + i] = cellOf(ch); });
    tex.needsUpdate = true;
    return [...s].length;
  };
  return { tex, segs, burst };
}

/* ── the floor ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
export function floorMaterial(atlasTex: THREE.Texture, msgTex: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tAtlas: { value: atlasTex }, tMsg: { value: msgTex }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
      uHex: { value: new THREE.Vector4(0, 0, 1, 0) },                 // the prism's footprint: centre xz, scale, turn
      uOff: { value: new Array(NL).fill(0) },                         // each lane's text offset (columns)
      uPk: { value: Array.from({ length: NL }, () => new THREE.Vector3(0, 0, 0)) },   // each lane's packet: span start, end, strength
      uBurst: { value: [new THREE.Vector4(-99, 0, 0, 2), new THREE.Vector4(-99, 0, 0, 4)] },   // head column, length, strength, lane
      uLane: { value: 0.32 }, uAmb: { value: 0.15 }, uInside: { value: 0.5 }, uReveal: { value: 0 }, uFade: { value: 1 },
      uScr: { value: 0 }, uGather: { value: 99 }, uShadow: { value: 0.1 }, uShadowK: { value: new THREE.Vector3(0.48, 0.22, 2.75) }, uCaust: { value: 0 },
      uProof: { value: new THREE.Vector2(-99, 0) }, uRing: { value: new THREE.Vector2(-9, 0) }, uMask: { value: new THREE.Vector4(-2, 0.2, 9, 0.2) },
      uWave: { value: new THREE.Vector4(0, 0, 0, 1) }, uWave2: { value: 16 }, uGlass: { value: 1 }, uSlot: { value: 0 }, uBody: { value: 1 },
    },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      uniform sampler2D tAtlas, tMsg; uniform float uBody, uWave2, uT, uLane, uAmb, uInside, uReveal, uFade, uScr, uGather, uShadow, uCaust, uGlass, uSlot;
      uniform vec2 uRes, uProof, uRing; uniform vec4 uHex, uMask, uWave; uniform vec3 uShadowK;
      uniform float uOff[${NL}]; uniform vec3 uPk[${NL}]; uniform vec4 uBurst[2];
      varying vec3 vW;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
      // iq's hexagon (normals at 30° + 60° k), turned to the prism's (15° + 60° k)
      float sdHex(vec2 p, float r){
        const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
        p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
        return length(p) * sign(p.y);
      }
      float prismD(vec2 xz){
        vec2 q = (xz - uHex.xy);
        q = rot(uHex.w) * q / uHex.z;
        q = rot(${(-FACE0 + Math.PI / 6).toFixed(5)}) * q;
        return sdHex(q, ${APO.toFixed(4)}) * uHex.z;
      }
      float glyph(float gi, vec2 f, vec2 gx, vec2 gy){
        vec2 cl = vec2(mod(gi, 16.0), floor(gi / 16.0));
        vec2 uv = vec2((cl.x + 0.19 + f.x * 0.62) / 16.0, (8.0 - cl.y - 1.0 + 0.08 + f.y * 0.84) / 8.0);
        return textureGrad(tAtlas, uv, gx, gy).r;
      }
      float msg(int row, float i){ return texelFetch(tMsg, ivec2(int(mod(i, ${MSG_W.toFixed(1)})), row), 0).r * 255.0; }
      float cipher(vec2 id, float rate){ return ${CIPHER0.toFixed(1)} + floor(hh(id + floor(uT * rate + hh(id) * 5.0) * 0.731) * 16.0); }
      float cipherL(vec2 id, float rate){ return ${(CIPHER0 + 3).toFixed(1)} + floor(hh(id + floor(uT * rate + hh(id) * 5.0) * 0.731) * 13.0); }   // no blocks
      float caus(vec2 p, float t){
        vec2 i = p; float c = 1.0;
        for (int n = 0; n < 3; n++) { float tt = t * (1.0 - (3.5 / float(n + 1))); i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
          c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005))); }
        c /= 3.0; c = 1.17 - pow(c, 1.4); return clamp(pow(abs(c), 8.0), 0.0, 1.5);
      }
      void main(){
        vec2 xz = vW.xz;
        vec2 sp = gl_FragCoord.xy / uRes;
        vec2 ndc = sp * 2.0 - 1.0;
        float d = prismD(xz);
        float rc = length(xz - uHex.xy);
        // where the field may show: round the prism, away from the copy, inside the intro's reveal and the seal's gather
        float m = (1.0 - smoothstep(2.6, 5.8, rc));
        m *= smoothstep(uMask.x, uMask.x + uMask.y, ndc.x) * (1.0 - smoothstep(uMask.z - uMask.w, uMask.z, ndc.y));
        // the cells: rows across (−x), columns along the text (−z); glyph up = −x
        float a = -xz.y / ${COL_W.toFixed(4)}, b = -xz.x / ${ROW_H.toFixed(4)};
        float row = floor(b);
        vec2 gx = vec2(dFdx(a), dFdx(b)) * vec2(0.62 / 16.0, 0.84 / 8.0), gy = vec2(dFdy(a), dFdy(b)) * vec2(0.62 / 16.0, 0.84 / 8.0);
        float ink = 0.0, grn = 0.0;
        float lane = (mod(row, 2.0) == 0.0 && abs(row) <= 6.0) ? row / 2.0 + 3.0 : -1.0;
        vec2 id; float gi = 0.0, alpha = 0.0, cx = 0.0;
        if (lane >= 0.0) {
          int li = int(lane + 0.5);
          float ac = a - uOff[li];
          float ci = floor(ac);
          vec2 f = vec2(fract(ac), fract(b));
          cx = (ci + 0.5 + uOff[li]) * ${COL_W.toFixed(4)};            // the glyph's centre (along −z)
          float i = mod(ci, ${MSG_W.toFixed(1)});
          gi = msg(li, i);
          vec3 pk = uPk[li];
          float hot = step(pk.x, i) * step(i, pk.y - 1.0) * pk.z;
          alpha = uLane + (0.8 - uLane) * hot;
          // a burst (the Kepler word) running in on this lane
          for (int s = 0; s < 2; s++) {
            vec4 bu = uBurst[s];
            if (abs(bu.w - lane) < 0.5 && bu.z > 0.0) {
              float j = floor(a - bu.x + bu.y);
              if (j >= 0.0 && j < bu.y) { float g2 = msg(${NL} + s, j); gi = g2; alpha = 0.86 * bu.z; f.x = fract(a - bu.x + bu.y); cx = (floor(a - bu.x + bu.y) + bu.x - bu.y + 0.5) * ${COL_W.toFixed(4)}; if (j < 0.5) grn = 1.0; }
            }
          }
          id = vec2(ci, row);
          // past the prism (its far side) the lanes are empty: the data went in
          vec2 cc = vec2(-(row + 0.5) * ${ROW_H.toFixed(4)}, -cx);
          float dc = prismD(cc);
          float far_ = step(0.0, uHex.y - cc.y) * step(0.0, dc);
          alpha *= 1.0 - far_;
          float sc = clamp(1.0 - dc / 0.55, 0.0, 1.0); sc = max(sc * sc, uScr);
          if (gi > 0.5 && hh(id + floor(uT * 14.0) * 0.37) < sc) gi = cipher(id, 16.0);
          if (dc < 0.0) { grn = max(grn, 1.0); alpha = max(alpha, 0.62) * uInside * uBody; gi = gi > 0.5 ? cipherL(id, 9.0) : 0.0; }
          float gl = gi > 0.5 ? glyph(gi, f, gx, gy) : 0.0;
          ink = gl * alpha;
          float lm = 1.0 - smoothstep(4.2, 6.9, rc);
          lm *= smoothstep(uMask.x, uMask.x + uMask.y, ndc.x) * (1.0 - smoothstep(uMask.z - uMask.w, uMask.z, ndc.y));
          ink *= lm;
          m = lm;
        } else {
          // the field: one glyph in some cells, faint, re-rolling (faster and scrambling nearer the prism)
          float ac = a;
          vec2 cell = vec2(floor(ac), row); id = cell;
          vec2 f = vec2(fract(ac), fract(b));
          vec2 cc = vec2(-(row + 0.5) * ${ROW_H.toFixed(4)}, -(cell.x + 0.5) * ${COL_W.toFixed(4)});
          float dc = prismD(cc);
          float near_ = 1.0 - smoothstep(0.0, 1.9, dc);
          float on = step(0.62 - near_ * 0.22, hh(cell * 0.71 + 3.0));
          float rate = 0.12 + near_ * 1.6;
          float roll = floor(uT * rate + hh(cell) * 7.0);
          gi = 33.0 + floor(hh(cell + roll * 0.173) * 94.0);
          float sc = max(near_ * near_ * 0.8, uScr);
          if (hh(cell + roll * 0.29 + 1.3) < sc) gi = cipher(cell, 3.0 + near_ * 8.0);
          float aa = uAmb * (0.55 + 0.45 * hh(cell * 1.9)) * (1.0 + near_ * near_ * 2.2 * uGlass + near_ * 0.6);
          if (dc < 0.0) { gi = cipherL(cell, 6.0); grn = 1.0; aa = 0.5 * uInside * uBody; }
          // the release's ripple: glyphs it passes flash green
          float rg = exp(-pow((dc - uRing.x) / 0.16, 2.0)) * uRing.y;
          grn = max(grn, rg); aa = max(aa, aa + rg * 0.35);
          ink = glyph(gi, f, gx, gy) * on * aa * m;
          cx = cc.y;
        }
        // the intro's reveal (from the prism out) and the seal's gather (drawn in to it)
        float jit = hh(id * 0.37) * 0.7;
        ink *= smoothstep(0.0, 0.25, uReveal - rc - jit) * smoothstep(0.0, 0.35, uGather - rc + jit * 0.4) * uFade;
        // the cipher exit: cells behind the overlay's front are gone
        float wk = 1.0;
        if (uWave.z > 0.0) { vec2 wc = (floor(gl_FragCoord.xy / uWave2) + 0.5) * uWave2; float dd = length(wc - uWave.xy) - uWave.z; wk = smoothstep(-uWave.w * 0.3, uWave.w * 0.05, dd + (hh(floor(gl_FragCoord.xy / uWave2)) - 0.5) * uWave.w * 0.25); }

        vec3 paper = vec3(0.9608);
        vec3 col = paper;
        // the contact shadow (glass: pale and green, with a caustic; metal: a soft grey) and the slot's spill
        float sh = 1e3;
        for (int s = 0; s < 6; s++) { float k = float(s) / 5.0; sh = min(sh, prismD(xz - uShadowK.xy * uShadowK.z * k * uHex.z) + k * 0.25); }
        float pen = 1.0 - smoothstep(-0.05, 0.55, sh);
        float ao = 1.0 - smoothstep(0.0, 0.16, d);
        col *= 1.0 - (pen * uShadow + ao * uShadow * 0.9) * step(0.0, d) * uBody;
        float cs = pen * step(0.0, d) * uGlass * uBody;
        col = mix(col, vec3(0.62, 0.94, 0.8), cs * 0.2 * uCaust);
        col += vec3(-0.12, 0.05, -0.03) * caus(xz * 2.4, uT * 0.5) * cs * uCaust * 0.5;
        col = mix(col, vec3(0.5, 0.95, 0.75), exp(-max(d, 0.0) * 7.0) * step(0.0, d) * uSlot * 0.25 * uBody);
        // under the prism: the glass's own green (so its body reads through the cipher)
        col = mix(col, vec3(0.9, 0.97, 0.94), (1.0 - step(0.0, d)) * uGlass * 0.25 * uBody);
        // the proof: a green square on the far side's centre lane, a fine line behind it
        if (uProof.y > 0.0) {
          vec2 pq = vec2(xz.x - uHex.x, xz.y - uProof.x);
          vec2 qa = abs(pq) - vec2(0.075);
          float sq = 1.0 - smoothstep(-0.006, 0.006, max(qa.x, qa.y));
          float ln = (1.0 - smoothstep(0.004, 0.012, abs(pq.x))) * step(0.0, pq.y) * exp(-pq.y * 1.4) * step(xz.y, uHex.y);
          float gw = exp(-dot(pq, pq) / 0.12);
          col = mix(col, vec3(0.0, 0.862, 0.553), clamp(sq + ln * 0.75, 0.0, 1.0) * uProof.y);
          col = mix(col, vec3(0.72, 0.97, 0.86), gw * 0.45 * uProof.y * (1.0 - sq));
        }
        vec3 inkC = mix(vec3(0.067), mix(vec3(0.0, 0.5, 0.32), vec3(0.01, 0.2, 0.12), (1.0 - step(0.0, d)) * uGlass), grn);
        col = mix(col, inkC, clamp(ink, 0.0, 1.0));
        gl_FragColor = vec4(mix(paper, col, wk), 1.0);
      }`,
  });
}
