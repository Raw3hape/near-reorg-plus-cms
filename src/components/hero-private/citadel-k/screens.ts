// Hero study "Citadel K"'s terminal screens (./scene.ts): what a person types, legible, before it goes into the citadel. Each screen is a canvas
// texture redrawn only when its text changes: a small header (the terminal's name), two big lines of monospace text typed in, a green cursor; once
// sent, a green "sealed" mark. In the exits the text scrambles into cipher, then the screen goes dark. Glass look: a pale screen with ink text;
// metal look: a dark screen with green text.
import * as THREE from "three";

export const TERM_TEXT: { name: string; lines: [string, string]; packet: string }[] = [
  { name: "T1 · wallet", lines: ["send 12 NEAR", "to alice.near"], packet: "12 NEAR" },
  { name: "T2 · agent", lines: ["prompt: draft", "my will"], packet: "my will" },
  { name: "T3 · dex", lines: ["swap 40 ETH", "for NEAR"], packet: "40 ETH" },
  { name: "T4 · inference", lines: ["query: my", "health record"], packet: "health" },
];
const CIPH = "░▒▓#%@&*$/<>{}=+~^";

export type ScreenState = { typed: number; sent: number; cipher: number; off: number; word: string | null; t: number };

export function screens(n: number, metal: boolean) {
  const W = 512, H = 284;
  const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-montreal-mono").trim();
  const mono = (px: number, w = 500) => `${w} ${px}px ${fam ? `${fam}, ` : ""}ui-monospace, SFMono-Regular, Menlo, monospace`;
  const items = Array.from({ length: n }, () => {
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    return { c, x: c.getContext("2d")!, tex, key: "" };
  });
  const bg = metal ? "#0c1310" : "#eef3f0", ink = metal ? "#7df5c6" : "#111111", dim = metal ? "rgba(125,245,198,0.45)" : "rgba(17,17,17,0.42)";
  const green = metal ? "#00dc8d" : "#00b876";
  const scr = (s: string, k: number, seed: number) =>
    [...s].map((ch, j) => (ch === " " ? " " : CIPH[Math.floor(Math.abs(Math.sin((j + 1) * 12.9898 + seed * 78.233 + k * 3.7)) * 43758.5453) % CIPH.length])).join("");

  /** redraws screen i for its state (only if what it shows changed) */
  function set(i: number, s: ScreenState) {
    const it = items[i], T = TERM_TEXT[i % TERM_TEXT.length];
    const lines: string[] = s.word ? ["> " + s.word, ""] : [...T.lines];
    // typed: characters shown across both lines (0..1); cipher: scrambles them (a re-roll step), off: the screen dark
    const total = lines[0].length + lines[1].length;
    const shown = Math.round(total * s.typed);
    const k = Math.floor(s.t * 14);
    let l0 = lines[0].slice(0, Math.min(shown, lines[0].length)), l1 = lines[1].slice(0, Math.max(0, shown - lines[0].length));
    if (s.cipher > 0) { l0 = scr(l0, k, i * 7 + 1); l1 = scr(l1, k, i * 7 + 2); }
    const caret = s.off < 0.5 && s.cipher <= 0 && (Math.floor(s.t * 2.2) % 2 === 0 || s.typed < 1);
    const key = `${s.off > 0.5 ? "off" : ""}|${l0}|${l1}|${caret ? 1 : 0}|${s.sent > 0.5 ? 1 : 0}|${s.cipher > 0 ? k : -1}`;
    if (key === it.key) return;
    it.key = key;
    const x = it.x;
    x.fillStyle = s.off > 0.5 ? (metal ? "#050807" : "#dfe4e1") : bg; x.fillRect(0, 0, W, H);
    if (s.off > 0.5) { it.tex.needsUpdate = true; return; }
    // a faint scan texture and a vignette (it's a screen, not paper)
    x.fillStyle = metal ? "rgba(0,220,141,0.035)" : "rgba(0,0,0,0.018)";
    for (let y = 0; y < H; y += 4) x.fillRect(0, y, W, 1);
    const g = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, metal ? "rgba(0,0,0,0.35)" : "rgba(0,0,0,0.06)");
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // the header
    x.textBaseline = "alphabetic"; x.textAlign = "left";
    x.font = mono(24); x.fillStyle = dim; x.fillText(T.name, 30, 46);
    x.fillStyle = s.sent > 0.5 ? green : dim; x.textAlign = "right"; x.fillText(s.sent > 0.5 ? "sealed ■" : "plain", W - 30, 46); x.textAlign = "left";
    x.fillStyle = dim; x.fillRect(30, 62, W - 60, 2);
    // the text, big
    x.font = mono(50); x.fillStyle = s.cipher > 0 ? green : ink;
    x.fillText(l0, 30, 136); x.fillText(l1, 30, 206);
    if (caret) {
      const w0 = x.measureText(shown <= lines[0].length ? l0 : l1).width;
      x.fillStyle = green; x.fillRect(30 + w0 + 6, shown <= lines[0].length ? 96 : 166, 26, 46);
    }
    it.tex.needsUpdate = true;
  }
  return { tex: items.map((i) => i.tex), set, dispose() { items.forEach((i) => i.tex.dispose()); } };
}
