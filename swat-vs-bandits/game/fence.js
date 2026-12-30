// THE FENCE: during warm-up and preparation nobody leaves their own base. World.gate stops everybody at the line z = +-fence (sites.js);
// this file only hangs up the hazard tape that shows it, across every door the line runs through.
import * as THREE from 'three';
const VS = 'out vec2 q; out float vF; uniform float far; void main(){ q = uv; vec4 w = modelMatrix*vec4(position, 1.); vF = 1. - exp(-pow(distance(w.xyz, cameraPosition)/far, 1.35)); gl_Position = projectionMatrix*(viewMatrix*w); }';
const FS = `precision highp float; in vec2 q; in float vF; uniform vec3 haze; uniform float expo; out vec4 o;
void main(){ vec2 g = floor(vec2(q.x*64., q.y*5.)); float s = step(.5, fract((g.x + g.y)/10.)), e = g.y < 1. || g.y > 3. ? .72 : 1., n = fract(sin(dot(floor(g*.5), vec2(12.9898, 78.233)))*43758.5453);
  vec3 c = mix(vec3(.055, .050, .045), vec3(.78, .56, .06), s)*e*(.80 + .28*n); o = vec4(mix(sqrt(c*min(expo, 1.7)*.62), haze, vF), 1.); }`;
export class Fence {
  constructor(G) { this.G = G; this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), null); this.made = false; this.on = false; }
  // feel along both lines for the places where somebody could walk through, and hang two tapes across each of them
  build(line) {
    const G = this.G, W = G.world, P = [], U = [], I = [], cs = W.w.cs;
    if (!this.made) { this.made = true; const L = G.fx.cards.mesh.material.uniforms; this.mesh.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { haze: L.haze, expo: L.expo, far: L.far }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide }); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; G.town.add(this.mesh); }
    const tape = (x0, x1, y0, y1, z, h) => { const n = Math.max(2, Math.ceil((x1 - x0) / .3)), l = x1 - x0; for (let i = 0; i < n; i++) { const b = P.length / 3; for (const k of [i / n, (i + 1) / n]) { const x = x0 + l * k, y = y0 + (y1 - y0) * k + h - .05 * l * k * (1 - k) * 1.4, w = .035 * (1 + .18 * Math.sin(k * 9 + h * 7)), tw = .010 * Math.sin(k * 14 + h * 5); P.push(x, y - w, z + tw, x, y + w, z - tw); U.push(l * k, 0, l * k, 1); } I.push(b, b + 1, b + 3, b, b + 3, b + 2); } };
    for (const s of [1, -1]) { const high = W.spawn[s > 0 ? 's' : 'b'][0][3]; let from = null; for (let i = 0; i <= W.w.nx; i++) { const x = W.w.x0 + (i + .5) * cs, ok = i < W.w.nx && W.at(x, s * line, high) >= 0; if (ok && from === null) from = x - cs / 2; else if (!ok && from !== null) { const to = x - cs / 2, a = from - .32, b = to + .32, y = W.floor((from + to) / 2, s * line, high); if (to - from > .4) { tape(a, b, y, y, s * line, 1.06); tape(a, b, y + .06, y - .05, s * line, .66); } from = null; } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); this.mesh.geometry.dispose(); this.mesh.geometry = g; }
  show(on) { this.on = on; this.mesh.visible = on; }
  update() { }
}
