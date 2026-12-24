'use strict';
/* ---------------- shaders for a headset ----------------
   Both eyes are drawn into one big picture, or in one go into two layers of one, and that gets the same finishing touches as a flat screen: whatever shines glows, the sun throws rays,
   the colours are graded and the sea mirrors the island. The Pixels look makes square dots of it, smaller ones the further off things are, with anything you have to read laid sharp on top.
   A headset has to keep up, or it makes you queasy, so there are steps. vr.js (pace) goes down when frames come too late, and carefully up again when it's been easy for a while. */
const EYE_STEPS = [null,                                        // grass: how much. finish: glow and rays. size: how sharp the picture is before it's finished. glass: the island mirrored in the sea
  { grass: 0, size: .58 },
  { grass: 0, size: .68 },
  { grass: 1, size: .76 },
  { grass: 1, finish: true, size: .8 },
  { grass: 1, finish: true, size: .88 },
  { grass: 2, finish: true, size: .95 },
  { grass: 2, finish: true, size: 1, glass: true }              // 7: everything
];
const EYE_DOTS = 240;                                           // the Pixels look: about how many of the biggest dots fit in one eye from top to bottom

/* The Pixels look in a headset. The blocks stay put when you turn your head, as if they were painted on the inside of a big ball around you: blocks that hang on to the screen would crawl over everything with every move you make.
   They lie in rows, as high as each other and level with the horizon. Higher up and lower down a row is shorter, so there are fewer of them in it. (That changes in steps, and never within 37 degrees of the horizon, so they line up.)
   uTan: what this eye sees, from the bottom left (xy) and how much (zw). uWay: which way is right, up and ahead for it. uDot: how high a big block is (in radians), how many of them go round the horizon, how many metres away they start to shrink, and how often they can halve. */
const EYE_BLOCKS = `uniform vec4 uDot, uTan; uniform vec2 uZ; uniform mat3 uWay; vec2 n_; ivec2 at_;
  vec2 seen(vec2 a){ float c = cos(a.y); vec3 d = vec3(sin(a.x) * c, sin(a.y), cos(a.x) * c) * uWay; return (d.xy / d.z - uTan.xy) / uTan.zw; }
  vec2 dotAt(vec2 v, out float k){ vec3 w = normalize(uWay * vec3(uTan.xy + v * uTan.zw, 1.)); vec2 a = vec2(atan(w.x, w.z), asin(w.y)); float high = (floor(a.y / uDot.x) + .5) * uDot.x, b = max(0., ceil(log(max(cos(high), .01) / .8) / log(.75)));
    n_ = vec2(6.2831853 / max(4., floor(uDot.y * .9333 * pow(.75, b) + .5)), uDot.x); k = 0.; at_ = ivec2(floor(a / n_)); vec2 p = seen((vec2(at_) + .5) * n_); for (int i = 0; i < 4; i++) { if (k >= uDot.w || uZ.y / min(D(p) * 2. - 1. - uZ.x, -1e-6) * length(vec3(uTan.xy + p * uTan.zw, 1.)) < uDot.z * exp2(k)) break; k += 1.; n_ *= .5; at_ = ivec2(floor(a / n_)); p = seen((vec2(at_) + .5) * n_); } return p; }
  vec3 dotOf(vec2 p){ vec2 c = (vec2(at_) + .5) * n_, a = seen(c + vec2(.25 * n_.x, 0.)) - p, b = seen(c + vec2(0., .25 * n_.y)) - p; return (T(p + a + b).rgb + T(p - a - b).rgb + T(p + a - b).rgb + T(p - a + b).rgb) * .25; }
  vec3 fewer(vec3 c, float k, float n){ ivec2 q = at_ & 3; float t = (float(((q.x ^ q.y) & 1) * 8 + (q.y & 1) * 4 + (((q.x ^ q.y) >> 1) & 1) * 2 + ((q.y >> 1) & 1)) + .5) / 16. - .5, l = max(max(c.r, c.g), max(c.b, .004)); n *= 1. + k * .6; return clamp(c * floor(l * n + t + .5) / (n * l), 0., 1.); } // not many shades, mixed by turns
`;

/* The programs for it. uPart says where this eye's picture is, and uKeep stops it from looking over the edge at the other one. two: the picture has a layer for each eye, instead of both side by side. The small ones for the glow always have them side by side (uHalf). */
const EYE_MAP = 'uniform sampler2D uTex; uniform vec4 uPart, uKeep; in vec2 v; out vec4 o; vec4 T(vec2 p){ return texture(uTex, clamp(p * uPart.xy + uPart.zw, uKeep.xy, uKeep.zw)); }\n';
const EYE_LAYER = 'uniform highp sampler2DArray uTex; uniform float uLay; uniform vec4 uPart, uKeep; in vec2 v; out vec4 o; vec4 T(vec2 p){ return texture(uTex, vec3(clamp(p * uPart.xy + uPart.zw, uKeep.xy, uKeep.zw), uLay)); }\n';
function eyeShaders(def, two) {
  const WHOLE = two ? EYE_LAYER : EYE_MAP, rays = 'uniform vec2 uTo; uniform float uStep, uFirst; void main(){ vec2 d = (uTo - v) * uStep; vec3 c = vec3(0.); float k = 0.; for (int i = 0; i < 10; i++) { vec2 q = v + d * float(i); vec4 t = T(q); float z = 1. - float(i) / 11.; vec2 r = q - uTo; c += (uFirst > .5 ? t.rgb * t.rgb * t.rgb * smoothstep(.42, .04, length(r)) * step(.004, t.a) : t.rgb) * z * step(0., q.x) * step(q.x, 1.) * step(q.y, 1.); k += z; } o = vec4(c / k, 1.); }';
  /* The last pass, into the headset. glow: with the glow and the sun's rays. */
  const last = glow => def + WHOLE + `uniform sampler2D uA, uB, uR; uniform vec4 uRay, uHalf; uniform vec2 uOne; uniform float uGrey, uCrisp;
#if LOOK == 5
      ${two ? 'uniform highp sampler2DArray uDeep; float D(vec2 p){ return texture(uDeep, vec3(clamp(p * uPart.xy + uPart.zw, uKeep.xy, uKeep.zw), uLay)).r; }' : 'uniform highp sampler2D uDeep; float D(vec2 p){ return texture(uDeep, clamp(p * uPart.xy + uPart.zw, uKeep.xy, uKeep.zw)).r; }'}
${EYE_BLOCKS}
#endif
      void main(){ vec2 p = v;
#if LOOK == 5
        float small; p = dotAt(v, small); vec3 c = dotOf(p);
#else
        vec3 c = T(p).rgb; if (uCrisp > 0.) { vec3 a = T(p + vec2(uOne.x, 0.)).rgb, b = T(p - vec2(uOne.x, 0.)).rgb, d = T(p + vec2(0., uOne.y)).rgb, e = T(p - vec2(0., uOne.y)).rgb, low = min(c, min(min(a, b), min(d, e))), high = max(c, max(max(a, b), max(d, e))); c = clamp(c + (c * 4. - a - b - d - e) * uCrisp, low, high); } // drawn smaller than the headset can show: this brings the edges back
#endif
        ` + (glow ? `vec2 g = clamp(p, .005, .995) * uHalf.xy + uHalf.zw; c += texture(uA, g).rgb * .46 + texture(uB, g).rgb * .62; // the glow: gentler than on a flat screen, because here it fills your eyes
        if (uRay.a > .001) c += (1. - c * .6) * texture(uR, g).rgb * uRay.rgb * uRay.a;                                                 // the sun's rays
        ` : '') + `c = mix(c, c * c * (3. - 2. * c), .16); float k = dot(c, vec3(.3, .59, .11)); c += (vec3(.0, .012, .03) * (1. - k) + vec3(.02, .008, -.012) * k) * .8; c = max(mix(vec3(k), c, 1.09), 0.); // more punch, cooler shade, warmer light
        c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, uGrey);
#if LOOK == 5
        c = fewer(c, small, 24.);
#else
        c += (fract(52.983 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837)))) - .5) / 200.; // too fine to see, and it keeps the sky from having stripes
#endif
        o = vec4(c, 1.); }`;
  const P = {
    eyeBright: [FLAT, WHOLE + 'uniform vec2 uOne; void main(){ vec3 c = vec3(0.); for (int k = 0; k < 4; k++) { vec4 t = T(v + uOne * (vec2(k & 1, k >> 1) - .5)); c += t.rgb * max(t.a - .008, 0.); } o = vec4(c * .25, 1.); }'],
    eyeBlur: [FLAT, EYE_MAP + 'uniform vec2 uOne; void main(){ o = vec4(T(v).rgb * .227 + (T(v + uOne * 1.385).rgb + T(v - uOne * 1.385).rgb) * .316 + (T(v + uOne * 3.231).rgb + T(v - uOne * 3.231).rgb) * .0703, 1.); }'],
    eyeRays: [FLAT, WHOLE + rays], eyeFinish: [FLAT, last(true)],
    /* Things to read, sharp on top of the big dots. uFar_ is how far off everything else is, so your hand can still be in front. uSpot: where this eye is on the screen */
    eyePanel: ['uniform mat4 uVP, uM; in vec3 aP, aN; out vec2 w; void main(){ w = aN.xy; gl_Position = uVP * uM * vec4(aP, 1.); }',
      `uniform sampler2D uTex; uniform highp sampler2D${two ? 'Array' : ''} uDeep; uniform vec4 uPart, uSpot; uniform float uA, uTop, uLay; in vec2 w; out vec4 o; void main(){ vec2 at = (gl_FragCoord.xy - uSpot.xy) * uSpot.zw * uPart.xy + uPart.zw; if (uTop < .5 && gl_FragCoord.z > texture(uDeep, ${two ? 'vec3(at, uLay)' : 'at'}).r + .00001) discard; vec4 c = texture(uTex, w); float r = length(w - .5) * 2.; o = uA > 1.5 ? vec4(mix(c.rgb, vec3(.03, .03, .05), smoothstep(.86, .93, r)), 1. - smoothstep(.985, 1., r)) : vec4(c.rgb, c.a * uA); }`]
  };
  if (two) { P.eyeSmear = [FLAT, EYE_MAP + rays]; P.eyePlain = [FLAT, last(false)]; } return P;
}

Object.assign(Renderer.prototype, {
  /* What this headset gets right now */
  extras() { return EYE_STEPS[this.vr] || EYE_STEPS[1]; },
  finishing() { return !!this.vr && !this.broken && (!!this.both || (this.kind.n > 0 && (this.kind.n === 5 || !!this.extras().finish))); },

  /* Can this one draw both eyes in one go? The Quest's own version of it smooths the edges at the same time. */
  twice() { const gl = this.gl; if (this.way === undefined) this.way = gl.getExtension('OCULUS_multiview') || gl.getExtension('OVR_multiview2') || null; this.both = !!this.way && !this.noTwins; return this.both; },
  /* That went wrong? Then the old way: one eye after the other. */
  apart(why) { console.warn('Both eyes in one go doesn\'t work here: ' + why); this.unpair(); this.noTwins = true; this.both = false; this.setLook(); },

  /* A picture with a layer for each eye, as sharp as it'll ever need to be. Drawing less sharp only uses a corner of it, so changing that costs nothing. */
  twins_(W, H, sharp) {
    const gl = this.gl, way = this.way, id = ['two', W, H, sharp].join(); let S = this.pair; if (S && S.id === id) return S; this.unpair(); while (gl.getError()) { /* somebody else's */ }
    const made = [], keep = (kind, x) => { made.push([kind, x]); return x; }, many = !sharp && way.framebufferTextureMultisampleMultiviewOVR ? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)) : 0;
    const layers = (kind, filter) => { const t = keep('Texture', gl.createTexture()); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, kind, W, H, 2); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); return t; };
    const target = (w, h, deep, kind = gl.RGBA8) => { w = Math.max(2, w | 0); h = Math.max(1, h | 0); const tex = keep('Texture', gl.createTexture()), fb = keep('Framebuffer', gl.createFramebuffer()); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (deep) { const d = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { tex, fb, w, h }; };
    const tex = layers(gl.RGBA8, gl.LINEAR), deep = layers(gl.DEPTH_COMPONENT24, gl.NEAREST), fb = keep('Framebuffer', gl.createFramebuffer()), hold = (spot, t) => many ? way.framebufferTextureMultisampleMultiviewOVR(gl.DRAW_FRAMEBUFFER, spot, t, 0, many, 0, 2) : way.framebufferTextureMultiviewOVR(gl.DRAW_FRAMEBUFFER, spot, t, 0, 0, 2);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); hold(gl.COLOR_ATTACHMENT0, tex); hold(gl.DEPTH_ATTACHMENT, deep); const ok = gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError(), small = n => [0, 1].map(() => target(Math.max(1, Math.round(W / n)) * 2, H / n, false, gl.RGB10_A2));
    S = this.pair = { id, W, H, w: W, h: H, fb, two: true, whole: { tex, w: W, h: H }, deep: sharp ? deep : null, near: small(4), wide: small(10), ray: small(5), target, glass: null, shown: false, frames: 0, free() { for (const [k, x] of made) gl['delete' + k](x); } };
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok) { this.apart('no such picture'); return null; } return S;
  },

  /* The big picture with both eyes side by side, and the small copies for the glow and the rays. sharp: also keep how far off everything is. */
  pair_(W, H, eyes, sharp) {
    const gl = this.gl, id = [W, H, eyes, sharp].join(); let S = this.pair; if (S && S.id === id) return S; this.unpair();
    const made = [], keep = (kind, x) => { made.push([kind, x]); return x; }, many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), way = sharp ? null : gl.getExtension('WEBGL_multisampled_render_to_texture'), inside = way && way.framebufferTexture2DMultisampleEXT && way.renderbufferStorageMultisampleEXT ? way : null; // inside: the chip smooths the edges itself, and never has to write the rough picture out
    const picture = (w, h, kind, filter) => { const t = keep('Texture', gl.createTexture()); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const target = (w, h, deep, kind = gl.RGBA8) => { w = Math.max(eyes, w | 0); h = Math.max(1, h | 0); const tex = picture(w, h, kind, gl.LINEAR), fb = keep('Framebuffer', gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (deep) { const d = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { tex, fb, w, h }; };
    const small = n => [0, 1].map(() => target(Math.max(1, Math.round(W / eyes / n)) * eyes, H / n, false, gl.RGB10_A2)), whole = target(W, H), deep = sharp ? picture(W, H, gl.DEPTH_COMPONENT24, gl.NEAREST) : null; if (deep) { gl.bindFramebuffer(gl.FRAMEBUFFER, whole.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, deep, 0); }
    const fb = keep('Framebuffer', gl.createFramebuffer()), buffer = (format, spot) => { const r = keep('Renderbuffer', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, r); if (inside) inside.renderbufferStorageMultisampleEXT(gl.RENDERBUFFER, many, format, W, H); else gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, format, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, r); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); buffer(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT); if (inside) inside.framebufferTexture2DMultisampleEXT(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, whole.tex, 0, many); else buffer(gl.RGBA8, gl.COLOR_ATTACHMENT0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    S = this.pair = { id, W, H, w: W / eyes, h: H, fb, inside: !!inside, whole, deep, near: small(4), wide: small(10), ray: small(5), target, glass: null, shown: false, frames: 0, free() { for (const [k, x] of made) gl['delete' + k](x); } };
    gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!ok) { this.unpair(); this.broken = true; return null; } return S;
  },
  unpair() { if (this.pair) this.pair.free(); this.pair = null; },

  /* One frame for a headset. out: { fb, w, h } to draw into. views: for each eye { eye, turn, proj, x, y, w, h }. */
  eyes(scene, time, out, views) {
    const gl = this.gl, n = views.length; if (!n || gl.isContextLost()) return; const dots = this.kind.n === 5, v = views[0], mid = scene.mid = n > 1 ? mix3(v.eye, views[1].eye, .5) : v.eye;
    if (this.both && n === 2) {
      const S = this.twins_(v.w, v.h, dots); if (S) {
        const k = Math.min(1, (this.sharp || 1) * this.extras().size); S.w = Math.max(8, Math.round(S.W * k)); S.h = Math.max(8, Math.round(S.H * k)); S.shown = false; if (this.extras().glass) this.pond(scene, time, views, S, 768); this.zed = [v.proj[10], v.proj[14]];
        try { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.fb); gl.viewport(0, 0, S.w, S.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); this.crisp = dots; this.eyeNo = 0; this.view(scene, time, mid, v.turn, v.proj, 0, 0, S.w, S.h, views); this.crisp = false; this.touches(S, out, views, [this.vps.subarray(0, 16), this.vps.subarray(16, 32)], scene, dots); } catch (e) { this.apart(e.message); }
        if (this.both && S.frames < 3 && ++S.frames) { const e = gl.getError(); if (e) this.apart('error ' + e); else if (S.frames === 3 && !this.tried) { this.tried = true; const why = this.look_(S); if (why) this.apart(why); } } if (this.both) return;
      }
    }
    if (this.finishing()) {
      const tall = Math.round(v.h * this.extras().size), wide = Math.round(tall * v.w / v.h), S = this.pair_(wide * n, tall, n, dots);
      if (S) {
        if (S.frames < 2) for (let k = 0; k < 9 && gl.getError(); k++); S.shown = false; if (this.extras().glass) this.pond(scene, time, views, S, 768); this.zed = [v.proj[10], v.proj[14]];
        gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.viewport(0, 0, S.W, S.H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); this.crisp = dots;
        const vps = views.map((v, k) => { this.eyeNo = k; this.view(scene, time, v.eye, v.turn, v.proj, k * wide, 0, wide, tall); return this.vp; }); this.crisp = false; this.touches(S, out, views, vps, scene, dots);
        if (S.frames < 2 && ++S.frames && gl.getError()) { console.warn('This headset can\'t do the finishing touches'); this.unpair(); this.broken = true; } else return;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, out.w, out.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    views.forEach((v, k) => { this.eyeNo = k; this.view(scene, time, v.eye, v.turn, v.proj, v.x, v.y, v.w, v.h); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  },
  /* Once, right at the start: is there really something in both pictures, and are they a little different? */
  look_(S) {
    const gl = this.gl, fb = gl.createFramebuffer(), px = [0, 1].map(() => new Uint8Array(16 * 16 * 4)), sum = [0, 0]; let off = 0, ok = true; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    for (const [fx, fy] of [[.2, .3], [.5, .3], [.8, .3], [.3, .5], [.6, .5], [.5, .75]]) { for (const k of [0, 1]) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, S.whole.tex, 0, k); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { ok = false; break; } gl.readPixels(Math.min(S.w - 16, S.w * fx | 0), Math.min(S.h - 16, S.h * fy | 0), 16, 16, gl.RGBA, gl.UNSIGNED_BYTE, px[k]); for (let i = 0; i < 1024; i++) if (i % 4 < 3) sum[k] += px[k][i]; } for (let i = 0; i < 1024; i++) off += px[0][i] !== px[1][i]; }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); while (gl.getError()) ok = false; return !ok ? '' : !sum[0] || !sum[1] ? 'one eye stays black' : !off ? 'both eyes see the same' : Math.min(...sum) < Math.max(...sum) * .2 ? 'the eyes see something else' : '';
  },

  /* What the sea mirrors: one picture for both eyes, from the middle of your head and wide enough for the two of them. Nothing in it is near enough to tell. */
  pond(scene, time, views, S, size) {
    const V = views[0], see = [0, 1].map(a => { const f = a ? 5 : 0, o = a ? 9 : 8, t = views.map(({ proj: P }) => [(-1 - P[o]) / P[f], (1 - P[o]) / P[f]]); return [Math.min(...t.map(q => q[0])), Math.max(...t.map(q => q[1]))]; }), [[L, R], [B, T]] = see, P = new Float32Array(V.proj);
    P[0] = 2 / (R - L); P[8] = -(R + L) / (R - L); P[5] = 2 / (T - B); P[9] = -(T + B) / (T - B); const eye = views.reduce((a, v) => add(a, mul(v.eye, 1 / views.length)), [0, 0, 0]);
    S.pond = size; this.mirror(scene, time, eye, V.turn, P, S); if (S.shown) S.glassM = m4mul(P, viewMatrix(eye, qrot(V.turn, [1, 0, 0]), qrot(V.turn, [0, 1, 0]), qrot(V.turn, [0, 0, 1])));
  },

  /* The finishing touches, for both eyes at once */
  touches(S, out, views, vps, scene, dots) {
    const gl = this.gl, n = views.length, day = this.day, d = day.disc, glow = !S.two || (this.kind.n > 0 && (dots || !!this.extras().finish)), flat = gl.TEXTURE_2D, tall = S.two ? gl.TEXTURE_2D_ARRAY : flat;
    if (S.two) { if (!S.deep) { gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.fb); gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); } }
    else if (S.inside) { gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]); }
    else { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.whole.fb); gl.blitFramebuffer(0, 0, S.W, S.H, 0, 0, S.W, S.H, gl.COLOR_BUFFER_BIT | (S.deep ? gl.DEPTH_BUFFER_BIT : 0), gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(this.bare);
    const half = (u, k, from) => { if (S.two && from === S.whole) { const a = S.w / S.W, b = S.h / S.H; gl.uniform4f(u.uPart, a, b, 0, 0); gl.uniform4f(u.uKeep, .5 / S.W, .5 / S.H, a - .5 / S.W, b - .5 / S.H); gl.uniform1f(u.uLay, k); } else { gl.uniform4f(u.uPart, 1 / n, 1, k / n, 0); gl.uniform4f(u.uKeep, k / n + .5 / from.w, .5 / from.h, (k + 1) / n - .5 / from.w, 1 - .5 / from.h); } if (u.uHalf) gl.uniform4f(u.uHalf, 1 / n, 1, k / n, 0); }, hang = (slot, tex, kind = flat) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(kind, tex); };
    const both = (name, from, to, set) => { const u = this.use(name); hang(9, from.tex, from === S.whole ? tall : flat); gl.uniform1i(u.uTex, 9); gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb); for (let k = 0; k < n; k++) { gl.viewport(k * to.w / n, 0, to.w / n, to.h); half(u, k, from); set(u, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } }; let ray = [0, 0, 0, 0];
    const [a, b] = S.near, [c, e] = S.wide; if (glow) {
      const blur = (from, to, x, y) => both('eyeBlur', from, to, u => gl.uniform2f(u.uOne, x * n / from.w, y / from.h));
      both('eyeBright', S.whole, a, u => gl.uniform2f(u.uOne, 2 / S.w, 2 / S.h)); blur(a, b, 1, 0); blur(b, a, 0, 1); blur(a, c, 1.5, 0); blur(c, e, 0, 1); blur(e, c, 1.6, 0); blur(c, e, 0, 1.6);
      // The sun's rays: from where each eye sees it, but equally strong in both
      const at = vps.map(m => { const w = m[3] * d[0] + m[7] * d[1] + m[11] * d[2]; return w <= .05 || d[1] < -.06 ? null : [(m[0] * d[0] + m[4] * d[1] + m[8] * d[2]) / w * .5 + .5, (m[1] * d[0] + m[5] * d[1] + m[9] * d[2]) / w * .5 + .5]; }), off = q => Math.max(0, Math.abs(q[0] - .5) - .5, Math.abs(q[1] - .5) - .5);
      const k_ = at.every(q => q) ? at.reduce((s, q) => s + sat(1 - off(q) / .3), 0) / n * (1 - day.night) * mix(1, .5, sat(d[1] * 2)) : 0, l = Math.max(...day.light, .01); if (k_ > .02) ray = [...mix3(day.light.map(v => v / l), [1, 1, 1], .3), k_ * .8];
      if (k_ > .02) for (const first of [1, 0]) both(first || !S.two ? 'eyeRays' : 'eyeSmear', first ? S.whole : S.ray[0], S.ray[first ? 0 : 1], (u, k) => { gl.uniform2f(u.uTo, ...at[k]); gl.uniform1f(u.uStep, first ? .085 : .009); gl.uniform1f(u.uFirst, first); });
    }
    // Into the headset
    let u = this.use(glow ? 'eyeFinish' : 'eyePlain'); hang(9, S.whole.tex, tall); gl.uniform1i(u.uTex, 9); if (glow) { hang(10, a.tex); hang(11, e.tex); hang(12, S.ray[1].tex); gl.uniform1i(u.uA, 10); gl.uniform1i(u.uB, 11); gl.uniform1i(u.uR, 12); gl.uniform4fv(u.uRay, ray); } gl.uniform1f(u.uGrey, this.grey); const wide = (P, a) => { const f = a ? 5 : 0, o = a ? 9 : 8; return [(-1 - P[o]) / P[f], (1 - P[o]) / P[f]]; }; if (dots) { const [lo, hi] = wide(views[0].proj, 1); const step = (Math.atan(hi) - Math.atan(lo)) / EYE_DOTS; gl.uniform4f(u.uDot, step, TAU / step, 3.2, halves(bigDot(views[0].h, EYE_DOTS))); gl.uniform2f(u.uZ, this.zed[0], this.zed[1]); hang(13, S.deep, tall); gl.uniform1i(u.uDeep, 13); } if (u.uOne) { gl.uniform2f(u.uOne, 1 / S.w, 1 / S.h); gl.uniform1f(u.uCrisp, dots ? 0 : sat((1.02 - S.h / views[0].h) * 2.2) * .22); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); views.forEach((v, k) => { gl.viewport(v.x, v.y, v.w, v.h); half(u, k, S.whole); if (dots) { const [l, r] = wide(v.proj, 0), [b, t] = wide(v.proj, 1); gl.uniform4f(u.uTan, l, b, r - l, t - b); gl.uniformMatrix3fv(u.uWay, false, [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap(d => qrot(v.turn, d))); } gl.drawArrays(gl.TRIANGLES, 0, 3); }); if (dots) hang(13, null, tall);
    if (dots && scene.panels && scene.panels.length) { // words and dials stay sharp, or nobody could read them
      u = this.use('eyePanel'); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); hang(10, S.deep, tall); gl.uniform1i(u.uDeep, 10); gl.activeTexture(gl.TEXTURE9); gl.uniform1i(u.uTex, 9);
      views.forEach((v, k) => { gl.viewport(v.x, v.y, v.w, v.h); gl.uniform4f(u.uSpot, v.x, v.y, 1 / v.w, 1 / v.h); if (S.two) { gl.uniform4f(u.uPart, S.w / S.W, S.h / S.H, 0, 0); gl.uniform1f(u.uLay, k); } else gl.uniform4f(u.uPart, 1 / n, 1, k / n, 0); gl.uniformMatrix4fv(u.uVP, false, vps[k]); for (const o of scene.panels) { gl.bindTexture(gl.TEXTURE_2D, o.tex); gl.uniformMatrix4fv(u.uM, false, o.m); gl.uniform1f(u.uA, o.a === undefined ? 1 : o.a); gl.uniform1f(u.uTop, o.top ? 1 : 0); this.go(this.quad); } });
      gl.disable(gl.BLEND); hang(10, null, tall);
    }
    if (S.two) hang(9, null, tall); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
});
