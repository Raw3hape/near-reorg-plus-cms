// Hero study "Enclave I": its post. The scene is drawn once into a multisampled half-float target (linear colour in RGB, green light in alpha, see
// ./materials.ts); the green light (RGB × alpha) is taken down to a quarter and an eighth of the size and blurred there (separable 9-tap gaussians),
// then laid back over the frame as green light on paper (the paper darkened toward green where it glows, never whitened), with a faint grain, and
// written to the screen in sRGB. Cheap: two small blurs, one full-size composite.
import * as THREE from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

const VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const DOWN = /* glsl */ `uniform sampler2D tex; uniform vec2 px; varying vec2 vUv;
  vec3 g(vec2 o){ vec4 s = texture2D(tex, vUv + o * px); return s.rgb * s.a; }
  void main(){ gl_FragColor = vec4((g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0))) * 0.25, 1.0); }`;
const BLUR = /* glsl */ `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
  void main(){
    vec4 s = texture2D(tex, vUv) * 0.227027;
    s += (texture2D(tex, vUv + dir * 1.3846) + texture2D(tex, vUv - dir * 1.3846)) * 0.3162162;
    s += (texture2D(tex, vUv + dir * 3.2308) + texture2D(tex, vUv - dir * 3.2308)) * 0.0702703;
    gl_FragColor = s;
  }`;
const COMP = /* glsl */ `uniform sampler2D tex, b1, b2; uniform float k, t; varying vec2 vUv;
  float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 srgb(vec3 c){ c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  void main(){
    vec3 c = texture2D(tex, vUv).rgb;
    vec3 b = (texture2D(b1, vUv).rgb * 0.6 + texture2D(b2, vUv).rgb * 0.9) * k;
    float bl = dot(b, vec3(0.2126, 0.7152, 0.0722));
    c = c * (1.0 - clamp(bl, 0.0, 1.0) * 0.5) + b * 0.75;
    vec3 o = srgb(c);
    o += (h(gl_FragCoord.xy + fract(t) * 97.0) - 0.5) * 0.012;
    gl_FragColor = vec4(o, 1.0);
  }`;

export type Post = ReturnType<typeof post>;
export function post(renderer: THREE.WebGLRenderer) {
  const rt = (w: number, h: number, samples = 0) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: samples > 0, samples });
  const main = rt(4, 4, 4);
  const q1 = [rt(2, 2), rt(2, 2)], q2 = [rt(2, 2), rt(2, 2)];
  const quad = new FullScreenQuad();
  const down = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: DOWN, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() } }, depthTest: false });
  const blur = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: BLUR, uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() } }, depthTest: false });
  const comp = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMP, uniforms: { tex: { value: main.texture }, b1: { value: q1[0].texture }, b2: { value: q2[0].texture }, k: { value: 1 }, t: { value: 0 } }, depthTest: false });
  const pass = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); quad.render(renderer); };
  const blurIt = (a: THREE.WebGLRenderTarget[], s: number) => {
    blur.uniforms.tex.value = a[0].texture; blur.uniforms.dir.value.set(s / a[0].width, 0); pass(blur, a[1]);
    blur.uniforms.tex.value = a[1].texture; blur.uniforms.dir.value.set(0, s / a[0].height); pass(blur, a[0]);
  };
  return {
    comp,
    setSize(w: number, h: number) {
      main.setSize(w, h);
      for (const r of q1) r.setSize(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
      for (const r of q2) r.setSize(Math.max(1, Math.round(w / 8)), Math.max(1, Math.round(h / 8)));
    },
    render(scene: THREE.Scene, camera: THREE.Camera, t: number) {
      renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera);
      down.uniforms.tex.value = main.texture; down.uniforms.px.value.set(1 / main.width, 1 / main.height); pass(down, q1[0]);
      blurIt(q1, 1.2);
      down.uniforms.tex.value = q1[0].texture; down.uniforms.px.value.set(1 / q1[0].width, 1 / q1[0].height); pass(down, q2[0]);
      blurIt(q2, 1.6); blurIt(q2, 2.4);
      comp.uniforms.t.value = t; pass(comp, null);
    },
    dispose() { main.dispose(); [...q1, ...q2].forEach((r) => r.dispose()); quad.dispose(); down.dispose(); blur.dispose(); comp.dispose(); },
  };
}
