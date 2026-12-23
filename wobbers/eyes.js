'use strict';
/* ---------------- shaders for a headset ----------------
   Both eyes are drawn next to each other into one big picture, and that gets the same finishing touches as a flat screen: whatever shines glows, the sun throws rays,
   the colours are graded and the sea mirrors the island. The Pixels look is drawn small and blown up into big square dots, with anything you have to read laid sharp on top.
   A headset has to keep up, or it makes you queasy, so there are steps. vr.js (pace) goes down one when frames take too long. */
const EYE_STEPS = [null,
  { grass: 0 },                                                 // 1: straight into the headset, nothing extra
  { grass: 1 },
  { grass: 0, finish: true, size: .85 },                        // size: how sharp the picture is before it's finished
  { grass: 1, finish: true, size: .92 },
  { grass: 2, finish: true, size: 1 },
  { grass: 2, finish: true, size: 1, glass: true }              // 6: everything, with the island mirrored in the sea
];
const EYE_DOTS = 300;                                           // the Pixels look: how many dots one eye sees from top to bottom

/* The programs for it. Every picture here holds both eyes side by side: uPart says which half this eye has, and uKeep stops it from looking over the edge at the other one. */
const EYE_MAP = 'uniform sampler2D uTex; uniform vec4 uPart, uKeep; in vec2 v; out vec4 o; vec4 T(vec2 p){ return texture(uTex, clamp(p * uPart.xy + uPart.zw, uKeep.xy, uKeep.zw)); }\n';
function eyeShaders(def) {
  return {
    eyeBright: [FLAT, EYE_MAP + 'uniform vec2 uOne; void main(){ vec3 c = vec3(0.); for (int k = 0; k < 4; k++) { vec4 t = T(v + uOne * (vec2(k & 1, k >> 1) - .5)); c += t.rgb * max(t.a - .008, 0.); } o = vec4(c * .25, 1.); }'],
    eyeBlur: [FLAT, EYE_MAP + 'uniform vec2 uOne; void main(){ o = vec4(T(v).rgb * .227 + (T(v + uOne * 1.385).rgb + T(v - uOne * 1.385).rgb) * .316 + (T(v + uOne * 3.231).rgb + T(v - uOne * 3.231).rgb) * .0703, 1.); }'],
    eyeRays: [FLAT, EYE_MAP + 'uniform vec2 uTo; uniform float uStep, uFirst; void main(){ vec2 d = (uTo - v) * uStep; vec3 c = vec3(0.); float k = 0.; for (int i = 0; i < 10; i++) { vec2 q = v + d * float(i); vec4 t = T(q); float z = 1. - float(i) / 11.; vec2 r = q - uTo; c += (uFirst > .5 ? t.rgb * t.rgb * t.rgb * smoothstep(.42, .04, length(r)) * step(.004, t.a) : t.rgb) * z * step(0., q.x) * step(q.x, 1.) * step(q.y, 1.); k += z; } o = vec4(c / k, 1.); }'],
    eyeFinish: [FLAT, def + EYE_MAP + `uniform sampler2D uA, uB, uR; uniform vec4 uRay; uniform vec2 uCell; uniform float uGrey;
      void main(){ vec2 p = v;
#if LOOK == 5
        p = (floor(v * uCell) + .5) / uCell;
#endif
        vec3 c = T(p).rgb; vec2 g = clamp(p, .005, .995) * uPart.xy + uPart.zw; c += texture(uA, g).rgb * .46 + texture(uB, g).rgb * .62; // the glow: gentler than on a flat screen, because here it fills your eyes
        if (uRay.a > .001) c += (1. - c * .6) * texture(uR, g).rgb * uRay.rgb * uRay.a;                                                  // the sun's rays
        c = mix(c, c * c * (3. - 2. * c), .16); float k = dot(c, vec3(.3, .59, .11)); c += (vec3(.0, .012, .03) * (1. - k) + vec3(.02, .008, -.012) * k) * .8; c = max(mix(vec3(k), c, 1.09), 0.); // more punch, cooler shade, warmer light
        c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, uGrey);
#if LOOK == 5
        { ivec2 q = ivec2(floor(v * uCell)) & 3; float t = (float(((q.x ^ q.y) & 1) * 8 + (q.y & 1) * 4 + (((q.x ^ q.y) >> 1) & 1) * 2 + ((q.y >> 1) & 1)) + .5) / 16. - .5; c = floor(clamp(c + t / 16., 0., 1.) * 16. + .5) / 16.; }
#else
        c += (fract(52.983 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837)))) - .5) / 200.; // too fine to see, and it keeps the sky from having stripes
#endif
        o = vec4(c, 1.); }`],
    /* Things to read, sharp on top of the big dots. uFar_ is how far off everything else is, so your hand can still be in front. uSpot: where this eye is on the screen */
    eyePanel: ['uniform mat4 uVP, uM; in vec3 aP, aN; out vec2 w; void main(){ w = aN.xy; gl_Position = uVP * uM * vec4(aP, 1.); }',
      'uniform sampler2D uTex; uniform highp sampler2D uDeep; uniform vec4 uPart, uSpot; uniform float uA, uTop; in vec2 w; out vec4 o; void main(){ if (uTop < .5 && gl_FragCoord.z > texture(uDeep, (gl_FragCoord.xy - uSpot.xy) * uSpot.zw * uPart.xy + uPart.zw).r + .00001) discard; vec4 c = texture(uTex, w); float r = length(w - .5) * 2.; o = uA > 1.5 ? vec4(mix(c.rgb, vec3(.03, .03, .05), smoothstep(.86, .93, r)), 1. - smoothstep(.985, 1., r)) : vec4(c.rgb, c.a * uA); }']
  };
}

Object.assign(Renderer.prototype, {
  /* What this headset gets right now */
  extras() { return EYE_STEPS[this.vr] || EYE_STEPS[1]; },
  finishing() { return !!this.vr && this.kind.n > 0 && !this.broken && (this.kind.n === 5 || !!this.extras().finish); },

  /* The big picture and the small copies for the glow and the rays. sharp: also keep how far off everything is. */
  pair_(W, H, eyes, sharp) {
    const gl = this.gl, id = [W, H, eyes, sharp].join(); let S = this.pair; if (S && S.id === id) return S; this.unpair();
    const made = [], keep = (kind, x) => { made.push([kind, x]); return x; }, many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), way = sharp ? null : gl.getExtension('WEBGL_multisampled_render_to_texture'), inside = way && way.framebufferTexture2DMultisampleEXT && way.renderbufferStorageMultisampleEXT ? way : null; // inside: the chip smooths the edges itself, and never has to write the rough picture out
    const picture = (w, h, kind, filter) => { const t = keep('Texture', gl.createTexture()); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = (w, h, deep, kind = gl.RGBA8) => { w = Math.max(eyes, w | 0); h = Math.max(1, h | 0); const tex = picture(w, h, kind, gl.LINEAR), fb = keep('Framebuffer', gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (deep) { const d = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { tex, fb, w, h }; };
    const small = n => [0, 1].map(() => target(Math.max(1, Math.round(W / eyes / n)) * eyes, H / n, false, gl.RGB10_A2)), whole = target(W, H), deep = sharp ? picture(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST) : null; if (deep) { gl.bindFramebuffer(gl.FRAMEBUFFER, whole.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0); }
    const fb = keep('Framebuffer', gl.createFramebuffer()), buffer = (format, spot) => { const r = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (inside) inside.renderbufferStorageMultisampleEXT(gl.RENDERBUFFER, many, format, W, H); else gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, r); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); if (inside) inside.framebufferTexture2DMultisampleEXT(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, whole.tex, 0, many); else buffer(gl.RGBA8, gl.COLOR_ATTACHMENT0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    S = this.pair = { id, W, H, fb, inside: !!inside, whole, deep, near: small(4), wide: small(10), ray: small(5), target, glass: null, shown: false, frames: 0, free() { for (const [k, x] of made) gl['delete' + k](x); } };
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok) { this.unpair(); this.broken = true; return null; } return S;
  },
  unpair() { if (this.pair) this.pair.free(); this.pair = null; },

  /* One frame for a headset. out: { fb, w, h } to draw into. views: for each eye { eye, turn, proj, x, y, w, h }. */
  eyes(scene, time, out, views) {
    const gl = this.gl, n = views.length; if (!n || gl.isContextLost()) return;
    if (this.finishing()) {
      const dots = this.kind.n === 5, v = views[0], tall = dots ? EYE_DOTS : Math.round(v.h * this.extras().size), wide = Math.round(tall * v.w / v.h), S = this.pair_(wide * n, tall, n, dots);
      if (S) {
        if (S.frames < 2) for (let k = 0; k < 9 && gl.getError(); k++); S.shown = false; if (this.extras().glass) this.pond(scene, time, views, S, dots ? 320 : 768);
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.viewport(0, 0, S.W, S.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); this.crisp = dots;
        const vps = views.map((v, k) => { this.eyeNo = k; this.view(scene, time, v.eye, v.turn, v.proj, k * wide, 0, wide, tall); return this.vp; }); this.crisp = false; this.touches(S, out, views, vps, scene, dots);
        if (S.frames < 2 && ++S.frames && gl.getError()) { console.warn('This headset can\'t do the finishing touches'); this.unpair(); this.broken = true; } else return;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    views.forEach((v, k) => { this.eyeNo = k; this.view(scene, time, v.eye, v.turn, v.proj, v.x, v.y, v.w, v.h); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },

  /* What the sea mirrors: one picture for both eyes, from the middle of your head and wide enough for the two of them. Nothing in it is near enough to tell. */
  pond(scene, time, views, S, size) {
    const V = views[0], see = [0, 1].map(a => { const f = a ? 5 : 0, o = a ? 9 : 8, t = views.map(({ proj: P }) => [(-1 - P[o]) / P[f], (1 - P[o]) / P[f]]); return [Math.min(...t.map(q => q[0])), Math.max(...t.map(q => q[1]))]; }), [[L, R], [B, T]] = see, P = new Float32Array(V.proj);
    P[0] = 2 / (R - L); P[8] = -(R + L) / (R - L); P[5] = 2 / (T - B); P[9] = -(T + B) / (T - B); const eye = views.reduce((a, v) => add(a, mul(v.eye, 1 / views.length)), [0, 0, 0]);
    S.pond = size; this.mirror(scene, time, eye, V.turn, P, S); if (S.shown) S.glassM = m4mul(P, viewMatrix(eye, qrot(V.turn, [1, 0, 0]), qrot(V.turn, [0, 1, 0]), qrot(V.turn, [0, 0, 1])));
  },

  /* The finishing touches, for both eyes at once */
  touches(S, out, views, vps, scene, dots) {
    const gl = this.gl, n = views.length, day = this.day, d = day.disc;
    if (S.inside) { gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
    else { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.whole.fb); gl.blitFramebuffer(0, 0, S.W, S.H, 0, 0, S.W, S.H, gl.COLOR_BUFFER_BIT | (S.deep ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(this.bare);
    const half = (u, k, from) => { gl.uniform4f(u.uPart, 1 / n, 1, k / n, 0); gl.uniform4f(u.uKeep, k / n + .5 / from.w, .5 / from.h, (k + 1) / n - .5 / from.w, 1 - .5 / from.h); }, hang = (slot, tex) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex); };
    const both = (name, from, to, set) => { const u = this.use(name); hang(9, from.tex); gl.uniform1i(u.uTex, 9); gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); for (let k = 0; k < n; k++) { gl.viewport(k * to.w / n, 0, to.w / n, to.h); half(u, k, from); set(u, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
    const [a, b] = S.near, [c, e] = S.wide, blur = (from, to, x, y) => both('eyeBlur', from, to, u => gl.uniform2f(u.uOne, x * n / from.w, y / from.h));
    both('eyeBright', S.whole, a, u => gl.uniform2f(u.uOne, 2 * n / S.W, 2 / S.H)); blur(a, b, 1, 0); blur(b, a, 0, 1); blur(a, c, 1.5, 0); blur(c, e, 0, 1); blur(e, c, 1.6, 0); blur(c, e, 0, 1.6);
    // The sun's rays: from where each eye sees it, but equally strong in both
    const at = vps.map(m => { const w = m[3] * d[0] + m[7] * d[1] + m[11] * d[2]; return w <= .05 || d[1] < -.06 ? null : [(m[0] * d[0] + m[4] * d[1] + m[8] * d[2]) / w * .5 + .5, (m[1] * d[0] + m[5] * d[1] + m[9] * d[2]) / w * .5 + .5]; }), off = q => Math.max(0, Math.abs(q[0] - .5) - .5, Math.abs(q[1] - .5) - .5);
    const k_ = at.every(q => q) ? at.reduce((s, q) => s + sat(1 - off(q) / .3), 0) / n * (1 - day.night) * mix(1, .5, sat(d[1] * 2)) : 0, l = Math.max(...day.light, .01), ray = k_ > .02 ? [...mix3(day.light.map(v => v / l), [1, 1, 1], .3), k_ * .8] : [0, 0, 0, 0];
    if (k_ > .02) for (const first of [1, 0]) both('eyeRays', first ? S.whole : S.ray[0], S.ray[first ? 0 : 1], (u, k) => { gl.uniform2f(u.uTo, ...at[k]); gl.uniform1f(u.uStep, first ? .085 : .009); gl.uniform1f(u.uFirst, first); });
    // Into the headset
    let u = this.use('eyeFinish'); hang(9, S.whole.tex); hang(10, a.tex); hang(11, e.tex); hang(12, S.ray[1].tex); gl.uniform1i(u.uTex, 9); gl.uniform1i(u.uA, 10); gl.uniform1i(u.uB, 11); gl.uniform1i(u.uR, 12); gl.uniform4fv(u.uRay, ray); gl.uniform1f(u.uGrey, this.grey); if (u.uCell) gl.uniform2f(u.uCell, S.W / n, S.H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); views.forEach((v, k) => { gl.viewport(v.x, v.y, v.w, v.h); half(u, k, S.whole); gl.drawArrays(gl.TRIANGLES, 0, 3); });
    if (dots && scene.panels && scene.panels.length) { // words and dials stay sharp, or nobody could read them
      u = this.use('eyePanel'); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); hang(10, S.deep); gl.uniform1i(u.uDeep, 10); gl.activeTexture(gl.TEXTURE9); gl.uniform1i(u.uTex, 9);
      views.forEach((v, k) => { gl.viewport(v.x, v.y, v.w, v.h); gl.uniform4f(u.uSpot, v.x, v.y, 1 / v.w, 1 / v.h); gl.uniform4f(u.uPart, 1 / n, 1, k / n, 0); gl.uniformMatrix4fv(u.uVP, false, vps[k]); for (const o of scene.panels) { gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.uniformMatrix4fv(u.uM, false, o.m); gl.uniform1f(u.uA, o.a === undefined ? 1 : o.a); gl.uniform1f(u.uTop, o.top ? 1 : 0); this.go(this.quad); } });
      gl.disable(gl.BLEND); hang(10, null);
    }
    gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
});
