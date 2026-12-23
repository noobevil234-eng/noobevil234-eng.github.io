'use strict';
/* Every shader in the game, and the looks you can pick from.
   A look is one set of small programs for the graphics chip, all made from the same source with a different LOOK number.
   "Epic" is the real thing: soft shade, long shadows, water you can see through, wet streets at night. "Pixels" is the same world in chunky dots. */
const LOOKS = {
  epic: { n: 1, name: 'Epic', grass: 1 }, pixels: { n: 5, name: 'Pixels', grass: 1 },
  off: { n: 0, name: 'Epic (light)' } // not one you can pick: for the small pictures and the map, and for a headset that can't keep up
};
const LOOK_NAMES = ['epic', 'pixels'];

/* The sky's colours, and some noise. */
const GLSL_SKY = `
uniform vec3 uFogC, uFogW, uTop; uniform vec2 uWest;
vec3 horizon(vec3 d){ float k = dot(normalize(d.xz + vec2(1e-4)), uWest) * .5 + .5; return mix(uFogC, uFogW, k * k * k); }
vec3 skyAt(vec3 d){ return mix(horizon(d), uTop, 1. - exp(-max(d.y, 0.) * 3.2)); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 lin(vec3 c){ return c * (c * (c * .305306 + .682171) + .012523); }
float light_(vec3 c){ return dot(c, vec3(.3, .59, .11)); }
vec3 aurora(vec3 d, float t){ vec2 u = normalize(d.xz + 1e-4) * 2.2; float w = noise(u + t * .03), y = d.y - .16 - .2 * w, a = smoothstep(-.02, .03, y) * exp(-max(y, 0.) * 7.) * (.35 + .65 * noise(u * 9. + vec2(t * .22, d.y * 2.))) * smoothstep(.25, .75, noise(u * .9 - t * .02 + 4.)); return a * mix(vec3(.1, .95, .62), vec3(.72, .22, 1.), smoothstep(.02, .32, y)); } // curtains of light
`;

/* Wind. It rolls over the island in waves, through the grass and the trees alike. */
const GLSL_WIND = `
uniform sampler2D uNoise; uniform float uT;
float gust(vec2 p){ return textureLod(uNoise, p * .012 - vec2(.8, .6) * uT * .045, 0.).r; }
vec3 breeze(vec3 w){ float g = gust(w.xz), a = sin(uT * 2.1 + w.x * .8 + w.z * .9), b = sin(uT * 3.3 + w.y * 1.1 - w.x * .7); return vec3(g * .16 + a * .05, b * .03, g * .12 + b * .04); }
`;

/* Light. Everything solid is lit by the sun (or moon), the sky, and up to four lamps nearby. "m" says how much something shines by itself. */
const GLSL_LIGHT = GLSL_SKY + `
uniform highp sampler2DShadow uShadow; uniform mat4 uSh; uniform vec3 uEye, uFog; uniform float uShadowOn;
uniform vec3 uSun, uSunC, uUp, uDown; uniform float uGlow, uNight; uniform int uLn; uniform vec4 uLp[4]; uniform vec3 uLc[4];
vec3 lamps(vec3 n, vec3 w){ vec3 c = vec3(0.); for (int k = 0; k < uLn; k++) { vec3 d = uLp[k].xyz - w; float q = dot(d, d), a = max(0., 1. - q / (uLp[k].w * uLp[k].w)); c += uLc[k] * a * a * (max(dot(n, d * inversesqrt(q + .01)), 0.) * .8 + .2); } return c; }
bool pane(vec3 c){ vec3 g = abs(c - vec3(.24, .4, .52)); return g.x + g.y + g.z < .03; } // window glass, by its colour
vec3 lit(vec3 n, vec3 w, float on){ float r = hash(floor(w.xz * .31 + n.xz * .4) + floor(w.y * .33)); return mix(vec3(1., .5, .16), vec3(.35, .75, 1.), step(.86, r)) * step(.38, r) * on; } // windows light up after dark
#if LOOK == 0
float sunlit(vec3 n, vec3 w){
  float s = 1.; vec3 q = (uSh * vec4(w + n * .05, 1.)).xyz;
  if (uShadowOn > .5 && all(greaterThan(q, vec3(.01))) && all(lessThan(q, vec3(.99)))) {
    float e = .0004, b = q.z - .0008;
    s = (texture(uShadow, vec3(q.xy + vec2(-e, -e * .4), b)) + texture(uShadow, vec3(q.xy + vec2(e * .4, -e), b))
       + texture(uShadow, vec3(q.xy + vec2(e, e * .4), b)) + texture(uShadow, vec3(q.xy + vec2(-e * .4, e), b))) * .25;
    float edge = max(abs(q.x - .5), abs(q.y - .5)); s = mix(s, 1., smoothstep(.42, .49, edge));
  }
  return s;
}
float misty(vec3 w, out vec3 c){ vec3 v = w - uEye; float l = length(v); c = lin(horizon(v / l)); return clamp((l - uFog.x) / uFog.y, 0., uFog.z); }
vec3 shade(vec3 base, vec3 n, vec3 w, float still, out float m){
  vec3 b = lin(base), c = b * (uSunC * max(dot(n, uSun), 0.) * sunlit(n, w) + mix(uDown, uUp, n.y * .5 + .5) + lamps(n, w)), fc;
  float big = max(base.r, max(base.g, base.b)); m = 0.;
  if (big > 1.3) { c += b * uGlow * .55; m = uGlow; }                       // paint brighter than white glows
  if (uNight > .02 && pane(base)) { vec3 q = lit(n, w, uNight); c += q * .55; m = step(.01, q.r) * uNight * .34; }
  float f = misty(w, fc); m *= 1. - f; return pow(mix(c, fc, f), vec3(1. / 2.2));
}
#else
uniform highp sampler2DShadow uFar; uniform mat4 uFh; uniform float uFarOn, uIsle, uHaze_; uniform highp sampler2D uHigh; uniform vec3 uMap, uDisc;
/* What the sun can reach. Sharp close by, and one big picture of the whole island's shadows for everything else. */
float sunlit(vec3 n, vec3 w){
  float s = 1., k = 1.; vec3 q = (uSh * vec4(w + n * .05, 1.)).xyz;
  if (uShadowOn > .5 && all(greaterThan(q, vec3(.01))) && all(lessThan(q, vec3(.99)))) {
    float e = .00045, b = q.z - .0008; k = smoothstep(.42, .49, max(abs(q.x - .5), abs(q.y - .5)));
#if LITE
    s = (texture(uShadow, vec3(q.xy + vec2(-e, -e) * .6, b)) + texture(uShadow, vec3(q.xy + vec2(e, e) * .6, b))) * .5;
#else
    s = (texture(uShadow, vec3(q.xy + vec2(-e, -e * .4), b)) + texture(uShadow, vec3(q.xy + vec2(e * .4, -e), b)) + texture(uShadow, vec3(q.xy + vec2(e, e * .4), b)) + texture(uShadow, vec3(q.xy + vec2(-e * .4, e), b))) * .25;
#endif
  }
  float t = 1.;
  if (k > 0. && uFarOn > .5) { vec3 f = (uFh * vec4(w + n * .3, 1.)).xyz; if (all(greaterThan(f, vec3(.002))) && all(lessThan(f, vec3(.998)))) { float e = .0004, b = f.z - .0009;
#if LITE
    t = texture(uFar, vec3(f.xy, b)); } }
#else
    t = (texture(uFar, vec3(f.xy + vec2(-e, -e * .4), b)) + texture(uFar, vec3(f.xy + vec2(e * .4, -e), b)) + texture(uFar, vec3(f.xy + vec2(e, e * .4), b)) + texture(uFar, vec3(f.xy + vec2(-e * .4, e), b))) * .25; } }
#endif
  s = mix(s, t, k);
#if LOOK == 2 || LOOK == 3
  return smoothstep(.35, .65, s);
#elif LITE == 1
  return s;
#else
  return s * (1. - .55 * smoothstep(.52, .7, texture(uNoise, w.xz * .0013 + uT * .0022).r) * (1. - uNight) * uIsle); // the shadows of clouds drifting by
#endif
}
/* How much sky a spot can see. uHigh is the island measured from above: the roof over your head, how high things are round here (close by, and further out), and the ground. */
float open_(vec3 n, vec3 w, out float roof){
  roof = 0.; if (uIsle < .5) return 1.; vec4 h = texture(uHigh, (w.xz + n.xz * .9 - uMap.xy) * uMap.z + .5); float y = w.y + n.y * .1; roof = smoothstep(.5, 1.9, h.r - y);
  return mix(max((1. - .5 * smoothstep(.05, 2.4, h.g - y)) * (1. - .4 * smoothstep(.3, 8., h.b - y)), .42), .8, roof);
}
/* Air. It glows round the sun, and mist lies in the low places at dusk. */
vec3 airy(vec3 d){ float s = max(dot(d, uDisc), 0.); return lin(horizon(d)) + uSunC * vec3(1., .8, .6) * (pow(s, 6.) * .1 + pow(s, 40.) * .16) * (1. - uNight) * smoothstep(-.2, .05, uDisc.y); }
float misty(vec3 w, vec3 v, float l){ float f = clamp((l - uFog.x) / uFog.y, 0., uFog.z); return max(f, (1. - exp(-l * .009)) * exp(-max(w.y - .5, 0.) * .16) * uHaze_); }
/* Squeezes light brighter than a screen can show into something that still looks bright, the way film does. */
vec3 film(vec3 x){ x *= .74; return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec2 side_(vec3 n, vec3 w){ vec3 a = abs(n); return a.y > .6 ? w.xz : a.x > a.z ? w.zy : w.xy; } // lays a flat picture on whichever way a wall faces
/* Lamps and neon mirrored in something wet: long streaks that point at you. */
vec3 gleam(vec3 r, vec3 w){ vec3 c = vec3(0.), q = normalize(vec3(r.x, r.y * .3, r.z)); for (int k = 0; k < uLn; k++) { vec3 d = uLp[k].xyz - w; float a = max(0., 1. - dot(d, d) / (uLp[k].w * uLp[k].w * 4.)); d.y *= .3; c += uLc[k] * a * pow(max(dot(q, normalize(d)), 0.), 60.) * 2.6; } return c; }

#if LOOK == 1 || LOOK == 5
vec3 shade(vec3 base, vec3 n, vec3 w, float still, out float m){
  vec3 v = w - uEye; float l = length(v), roof, big = max(base.r, max(base.g, base.b)), low = min(base.r, min(base.g, base.b)); v /= l; m = 0.;
  vec3 b = lin(base); float shine = 0., near = smoothstep(46., 12., l); bool snow = low > .72 && base.b > base.r + .012, ice = abs(base.r - .6) + abs(base.g - .84) + abs(base.b - .95) < .16;
  if (still > .5 && big < 1.3) { // the island itself isn't one flat colour any more
    vec2 uv = side_(n, w); vec4 g = texture(uNoise, uv * .06); float grain = (g.r - .5) * .26;
#if !LITE
    grain += (texture(uNoise, uv * .9).g - .5) * .11 * near;
#endif

    if (n.y > .6 && base.g > base.r * 1.2 && base.g > base.b * 1.8) grain += (gust(w.xz) - .5) * .5; // wind on the meadows
    b *= 1. + grain;
    if (n.y > .8 && !snow) { // after dark the streets are wet
      float dull = smoothstep(.2, .09, big - low) * step(big, .84), pool = smoothstep(.45, .75, g.a); if (dull > 0. && roof < .5) { shine = dull * uNight * mix(.5, 1., pool); b *= 1. - .3 * shine; } if (ice) shine = .55;
    }
  }
  float open = open_(n, w, roof), s = sunlit(n, w), d = max(dot(n, uSun), 0.); shine *= 1. - roof;
  vec3 up = mix(uDown, uUp, n.y * .5 + .5) * open + uSunC * vec3(1., .92, .75) * (.5 - .5 * n.y) * max(uSun.y, 0.) * .13 * open + (vec3(.5, .28, .1) * uNight + uSunC * vec3(.17, .15, .12)) * roof; // the sky, light bouncing up off the ground, and indoors what comes in through the windows (or a lamp somebody left on)
  if (still < .5) d = max(dot(n, uSun) * .8 + .2, 0.) * mix(1., d, .35);
  vec3 c = b * (uSunC * 1.12 * d * s + up * 1.2 + lamps(n, w));
  if (big > 1.3) { c = b * (.25 + uGlow * .9); m = uGlow; }
#if LITE != 1
  if (snow && near > 0. && s > .1) { vec2 q = side_(n, w) * 22., i = floor(q); float r = hash(i), z = smoothstep(.5, .1, length(fract(q) - .5)) * step(.9, hash(i + 5.)) * pow(.5 + .5 * sin(r * 90. + dot(uEye.xz, vec2(3.1, 2.3)) + v.x * 40.), 12.); c += uSunC * z * near * s * 1.6; m = z * near * s * .7; } // glitter
#endif
  if (pane(base)) { vec3 r = reflect(v, n); float k = .22 + .6 * pow(1. - max(-dot(v, n), 0.), 4.), sp = pow(max(dot(r, uSun), 0.), 160.) * s * (1. - uNight); c = mix(c, film(lin(skyAt(vec3(r.x, abs(r.y), r.z)))) * open, k); c += uSunC * sp * 4.; vec3 q = lit(n, w, uNight); c += q * .75; m = max(sp, step(.01, q.r) * uNight * .38); }
  if (shine > .01) { vec2 rip = (texture(uNoise, w.xz * .31).rg - .5) * .1; vec3 r = reflect(v, normalize(vec3(rip.x, 1., rip.y))); float k = (.06 + .8 * pow(1. - max(-v.y, 0.), 4.)) * shine; vec3 g = gleam(r, w) * shine; c = mix(c, lin(skyAt(r)) + aurora(r, uT) * uNight * .6, k) + g * .5; m = max(m, min(light_(g) * .12, .22)); }
  vec3 fc = airy(v); float f = misty(w, v, l); m *= 1. - f; return pow(mix(film(c), fc, f), vec3(1. / 2.2));
}
#elif LOOK == 2 || LOOK == 3
/* Paint in flat tones, like a cartoon. The comic prints its shade in dots. */
vec3 shade(vec3 base, vec3 n, vec3 w, float still, out float m){
  vec3 v = w - uEye; float l = length(v), roof, big = max(base.r, max(base.g, base.b)); v /= l; m = 0.;
  vec3 b = lin(base); b = max(mix(vec3(light_(b)), b, 1.3), 0.); float open = open_(n, w, roof), s = sunlit(n, w), d = max(dot(n, uSun), 0.) * s;
  float band = smoothstep(.05, .09, d) * .66 + smoothstep(.52, .56, d) * .34, o = floor(open * 3.99) / 3.;
  vec3 up = mix(uDown, uUp, n.y * .25 + .75) * mix(.7, 1.15, o) + (vec3(.5, .28, .1) * uNight + uSunC * .16) * roof, L = lamps(n, w); L = floor(L * 4. + .5) / 4.;
#if LOOK == 3
  float dark = 1. - band * .8 - .2 * o; { float z = exp2(floor(log2(max(l, .8) / 3.4))); vec2 q = side_(n, w) * 7. / z; q = mat2(.8, .6, -.6, .8) * q; float r = length(fract(q) - .5), k = sqrt(clamp(dark, 0., 1.)) * .56, e = max(fwidth(q.x) + fwidth(q.y), .02) * .7; float dot_ = smoothstep(k + e, k - e, r); band = max(band, .5); b *= mix(1.06, .5, dot_ * smoothstep(1.2, .5, e)); }
#endif
  vec3 c = b * (uSunC * band * 1.05 + up * 1.2 + L);
  if (big > 1.3) { c = b * (.3 + uGlow * .8); m = uGlow * .8; }
  if (pane(base)) { vec2 uv = side_(n, w); float k = smoothstep(.02, .0, abs(fract((uv.x + uv.y) * .5) - .3) - .09); c = mix(c, vec3(.75, .92, 1.) * (.4 + .6 * (1. - uNight)), k * .5); vec3 q = lit(n, w, uNight); c += q * .8; m = step(.01, q.r) * uNight * .3; }
  vec3 fc = lin(horizon(v)); float f = misty(w, v, l); m *= 1. - f; return pow(mix(film(c * 1.12), fc, f), vec3(1. / 2.2));
}
#else
/* A world made of light: nearly black, with glowing lines drawn over it. */
vec3 shade(vec3 base, vec3 n, vec3 w, float still, out float m){
  vec3 v = w - uEye; float l = length(v), big = max(base.r, max(base.g, base.b)), low = min(base.r, min(base.g, base.b)); v /= l;
  vec3 hue = base / max(big, .001); hue = big - low < .12 ? mix(vec3(.35, .75, 1.), vec3(.75, .45, 1.), step(.5, hash(floor(w.xz * .02)))) : hue * hue * hue; float d = max(dot(n, uSun), 0.) * sunlit(n, w), edge = 1. - max(-dot(v, n), 0.);
  vec3 c = hue * (.02 + .05 * d + .03 * big) + hue * pow(edge, 3.) * (still > .5 ? .1 : .9) + lamps(n, w) * (.05 + hue * .25); m = 0.;
  if (still > .5) { vec2 uv = side_(n, w) / 2.5, q = abs(fract(uv - .5) - .5) / max(fwidth(uv), vec2(1e-4)); float line = 1. - min(min(q.x, q.y) / 1.3, 1.), fade = smoothstep(120., 20., l), wave = smoothstep(.9, 1., sin(length(w.xz) * .12 - uT * 2.2)); c += hue * line * fade * (.4 + wave * 1.6); m = line * fade * (.22 + wave * .5); } else m = pow(edge, 3.) * .5;
  if (big > 1.3) { c = lin(base) * 1.1; m = 1.; } if (pane(base)) { vec3 q = lit(n, w, 1.); c += q; m = step(.01, q.r) * .5; }
  vec3 fc = lin(horizon(v)); float f = misty(w, v, l); m *= 1. - f; return pow(mix(c, fc, f), vec3(1. / 2.2));
}
#endif
#endif
`;

const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2DShadow;\n';
const BONES = 23;
/* Pictures drawn over the whole screen */
const FLAT = 'out vec2 v; void main(){ v = vec2(gl_VertexID == 1 ? 2. : 0., gl_VertexID == 2 ? 2. : 0.); gl_Position = vec4(v * 2. - 1., 0., 1.); }';

/* Things from the workshop (fine.js), up close. Each knows what it's made of (vK, from STUFF), and gets the grain, the scratches and the shine that go with it.
   uVol is its shade map: how much stuff is near every spot. uFine: is that ready, how close you are, how big one of its dots is, and how big to draw the grain. */
const GLSL_FINE = `
in vec3 vW, vN, vC, vP, vO; flat in int vK; uniform vec3 uTint, uVolO, uVolS; uniform vec4 uFine; uniform float uGrain; uniform float uFlash; uniform highp sampler3D uVol;
/* Tips the light where a pattern goes up and down */
vec3 bumpy(vec3 n, vec3 p, float h){ vec3 a = dFdx(p), b = dFdy(p), r = cross(b, n), s = cross(n, a); float d = dot(a, r); return normalize(abs(d) * n - sign(d) * (dFdx(h) * r + dFdy(h) * s)); }
/* What something shiny sees when it looks along r. k: how blurry */
vec3 around(vec3 r, float k){
  float y = r.y, e = .03 + k * .55; vec3 c = mix(lin(horizon(r)) * .92, lin(uTop) + uUp * .25, smoothstep(0., .8, y));
#if LOOK && !LITE
  c *= mix(.72 + .62 * smoothstep(.44, .6, texture(uNoise, r.xz / (abs(y) + .45) * .09).r), 1., k);
#endif
  c = mix(mix((uDown + uSunC * .1) * vec3(.8, .78, .7), lin(horizon(r)) * .7, exp(min(y, 0.) * 3.4)), c, smoothstep(-e, e, y)); return c + uSunC * .5 * smoothstep(.7 - k * .5, .93, y + r.x * .1);
}
void main(){
  vec3 n = normalize(vN), v = vW - uEye, base = vC * uTint; float l = length(v), big = max(vC.r, max(vC.g, vC.b)), near = uFine.y, m; v /= l;
  if (big > 1.3) { vec3 c = shade(base, n, vW, 0., m); o = vec4(mix(c, vec3(1.), uFlash), max(m, uFlash * .6)); face(n, l); return; }
  float bend = length(vO), ao = 1., gap = 0.; vec3 on = vO / bend, a = abs(on), g = vP; if (uGrain > 1.5) { a = a.zyx; g = g.zyx; } else if (uGrain > .5) { a = a.xzy; g = g.xzy; } vec2 q = (a.x > a.y && a.x > a.z ? g.zy : a.y > a.z ? g.zx : g.xy) * uFine.w; // grain runs along the longest way
  if (uFine.x > .5) { vec3 p = (vP - uVolO) * uVolS, e = on * uVolS * uFine.z; float c = texture(uVol, p + e * 1.8).r, d = texture(uVol, p + e * 4.2).g; ao = (1. - .7 * smoothstep(.03, .62, c)) * (1. - .55 * smoothstep(.03, .5, d)); gap = smoothstep(.1, .6, c); }
  float worn = smoothstep(.955, .8, bend), rough = .3, h = 0., t = 0.; vec3 f0 = vec3(.045), body = base; // edges are where the light turns quickly
  vec4 big_ = texture(uNoise, vec2(dot(g, vec3(.86, .33, .24)), dot(g, vec3(-.18, .58, .79))) * uFine.w * .9 + .37); // one smooth pattern right through the middle of it, so there's never a seam
  if (vK == 6) { // metal: brushed lines, smudges, and bright bare edges
    float line = texture(uNoise, q * vec2(.13, 17.)).g, nick = texture(uNoise, q * vec2(3.3, 4.1)).b, pale = smoothstep(.12, .75, big); rough = mix(.36, .15, pale) + (big_.r - .5) * .07; t = worn * (.3 + .7 * smoothstep(.3, .72, nick)) * near;
    base *= 1. + ((line - .5) * mix(.36, .1, 1. - min(vC.r, min(vC.g, vC.b)) / big) + (big_.b - .5) * .2) * near; base = mix(base, max(base * 1.55, vec3(.5, .52, .57) * mix(vec3(1.), base / big, .7)), t * .72); h = (line - .5) * .00007; body = base * (mix(.66, .46, pale) + .34 * (1. - min(vC.r, min(vC.g, vC.b)) / big) * pale); f0 = max(lin(base) * 1.15, vec3(.09)); rough = mix(rough, .2, t);
  } else if (vK == 7) { // wood: rings that wander, long pores, a coat of varnish
    float wob = texture(uNoise, q * vec2(.42, 1.6)).r, pore = texture(uNoise, q * vec2(.8, 14.)).g, ring = abs(fract(q.y * 34. + wob * 5.2) * 2. - 1.); base *= mix(1., (.7 + .42 * smoothstep(.1, .85, ring)) * (.8 + .42 * pore), near); t = worn * (.35 + .65 * smoothstep(.3, .7, texture(uNoise, q * vec2(2.1, 5.3)).b)) * near; base = mix(base, base * 1.4 + .03, t * .6); h = (pore - .5) * .00022 + ring * .00005; rough = .3 + pore * .16; body = base; f0 = vec3(.05);
  } else if (vK == 8) { // rubber and moulded plastic: fine pimples, soft shine
    float dot_ = texture(uNoise, q * 11.).g; h = (dot_ - .5) * .0003; rough = .52; base *= 1. + (dot_ - .5) * .3 * near; t = worn * near; base += t * .07 * smoothstep(.35, .6, big_.g); body = base; f0 = vec3(.04);
  } else if (vK == 9) { // paint: glossy, a little uneven, chipped at the edges
    float nick = texture(uNoise, q * vec2(3.3, 4.1)).b; base *= 1. + (big_.r - .5) * .16 * near; t = worn * smoothstep(.42, .66, nick) * near; base = mix(base, base * .62 + .3, t * .42); rough = .2 + t * .3 + (big_.b - .5) * .1; body = base; h = (big_.g - .5) * .00006;
  } else if (vK == 5) { // cloth and leather
    vec2 w = q * 420.; float over = sin(w.x) * sin(w.y), thread = texture(uNoise, q * 9.).g; h = over * .00008 * near; base *= 1. + (over * .055 + (thread - .5) * .2) * near; rough = .8; f0 = vec3(.03); body = base; t = worn * near; base += t * .06;
  } else if (vK == 3) { // salt: a pile of tiny crystals
    vec2 i = q * 520., c = floor(i); float r = hash(c), glint = step(.93, r) * pow(.5 + .5 * sin(r * 91. + dot(v, vec3(41., 57., 33.))), 18.); h = (texture(uNoise, q * 13.).g - .5) * .0011; base *= 1. + (texture(uNoise, q * 13.).g - .5) * .26 * near; body = base; rough = .6; f0 = vec3(.04 + glint * near * 2.6);
  } else if (vK == 2) { rough = .12; f0 = vec3(.06); body = base; // eyes and paper: smooth, with nothing on them
  } else if (vK == 4) { f0 = vec3(.16); rough = .04; body = base * .55; // glass
  } else { rough = .62; f0 = vec3(.03); base *= 1. + (big_.g - .5) * .12 * near; body = base; }
#if !LITE
  if (near > .01) n = bumpy(n, vW, h * near * (1. / uFine.w));
#endif
  base = vK == 6 || vK == 4 ? body : base; vec3 c = shade(base * mix(1., ao, .9), n, vW, 0., m), r = reflect(v, n); float up = max(-dot(v, n), 0.), roof = 0.;
#if LOOK && !LITE
  if (uIsle > .5) open_(n, vW, roof);
#endif
  float s = max(dot(r, uSun), 0.), hot = pow(s, mix(900., 9., sqrt(rough))) * mix(7., .22, sqrt(rough)); if (hot > .004) hot *= sunlit(n, vW);
  vec3 F = f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - up, 5.), k = (around(r, rough) * mix(1., .4, roof) * ao + uSunC * hot) * F;
#if LOOK
  k += gleam(r, vW) * F * (1. - rough);
#endif
  k = pow(clamp(k * 1.12 / (1. + k * .55), 0., 1.), vec3(1. / 2.2)) * uFine.y; c += k * (1. - c); // laid over the top, like a coat of varnish
  o = vec4(mix(c, vec3(1.), uFlash), max(max(m, uFlash * .6), min(hot * light_(F) * .5, .5) * uFine.y)); face(n, l);
}`;

/* ---------------- both eyes in one go ----------------
   A headset needs everything twice, seen from two places six centimetres apart. Most of them can do that by themselves: the graphics chip is told once and makes both pictures, which halves the work.
   A program for that has to ask which eye it's busy with. This turns a normal program into one that does. */
const PER_EYE = { uVP: 'mat4', uP: 'mat4', uEye: 'vec3', uX: 'vec3', uY: 'vec3', uZ: 'vec3' }, TWO_EYES = ['solid', 'fine', 'skin', 'ghost', 'sky', 'sea', 'zone', 'dots', 'lines', 'panel', 'grass', 'motes'];
const HEAD_TWO = HEAD.replace('300 es\n', '300 es\n#extension GL_OVR_multiview2 : require\n') + 'layout(num_views = 2) in;\n';
function twinned([vs, fs]) {
  const own = src => { const got = []; return [src.replace(/uniform (mat4|vec3) ([^;]+);/g, (all, type, names) => { const rest = names.split(',').map(s => s.trim()).filter(s => !PER_EYE[s] || (got.push(s), false)); return rest.length ? `uniform ${type} ${rest.join(', ')};` : ''; }), got]; };
  const [v, a] = own(vs), [d, b] = own(fs), all = [...new Set([...a, ...b])];
  return [all.map(n => `uniform ${PER_EYE[n]} ${n}_2[2];\n#define ${n} ${n}_2[gl_ViewID_OVR]\n`).join('') + b.map(n => `flat out ${PER_EYE[n]} ${n}_v;\n`).join('') + v.replace(/void main\(\)\s*\{/, m => m + b.map(n => ` ${n}_v = ${n};`).join('')),
    b.map(n => `flat in ${PER_EYE[n]} ${n}_v;\n#define ${n} ${n}_v\n`).join('') + d, true];
}

/* The programs for one look: { name: [what happens to each corner, what happens to each dot] }. lite: with less work in them. 1: for slow phones, 2: for headsets, 3: for headsets that draw both eyes in one go. */
function shadersFor(key, lite) {
  const L = LOOKS[key].n, edges = LOOKS[key].edges, two = +lite === 3, def = `#define LOOK ${L}\n#define LITE ${two ? 2 : +lite}\n`, wind = L ? GLSL_WIND : '', LIGHT = def + wind + GLSL_LIGHT;
  // Looks with ink lines also remember which way everything faces and how far off it is, to find the edges
  const out = edges ? 'layout(location=0) out vec4 o; layout(location=1) out vec4 oN; void face(vec3 n, float l){ oN = vec4(n * .5 + .5, 1. / (1. + l * .06)); }\n' : 'out vec4 o; void face(vec3 n, float l){}\n';
  const skin = `uniform mat4 uB[${BONES}]; in uvec4 aI; in vec4 aW;\nmat4 bone(){ return uB[aI.x]*aW.x + uB[aI.y]*aW.y + uB[aI.z]*aW.z + uB[aI.w]*aW.w; }\n`;
  const sway = L ? 'if (aN.w < -.5 || dot(aN.xyz, aN.xyz) > 1.44) w.xyz += breeze(w.xyz); ' : ''; // leaves are marked with a longer normal
  const P = {
    solid: [wind + `uniform mat4 uVP, uM; in vec3 aP; in vec4 aN, aC; out vec3 vW, vN, vC; // a 0 at the end of a colour: it comes packed (engine.js, island)
      void main(){ vec4 w = uM * vec4(aP, 1.); ${sway}if (aN.w > .3 && aN.w < .7) w.xyz += normalize(aN.xyz) * max(0., (uVP * w).w * .0008 - .035); vW = w.xyz; vN = mat3(uM) * aN.xyz; vC = aC.rgb * (aC.w < .5 ? 3. : 1.); gl_Position = uVP * w; }`,
      LIGHT + out + `in vec3 vW, vN, vC; uniform vec3 uTint; uniform float uFlash, uStill;
      void main(){ float m; vec3 n = normalize(vN), c = shade(vC * uTint, n, vW, uStill, m); o = vec4(mix(c, vec3(1.), uFlash), max(m, uFlash * .6)); face(n, distance(vW, uEye)); }`],
    fine: [`uniform mat4 uVP, uM; in vec3 aP, aN, aC; out vec3 vW, vN, vC, vP, vO; flat out int vK;
      void main(){ vec4 w = uM * vec4(aP, 1.); float l = length(aN); vK = int(l * 10. + .5); vO = aN / l; vW = w.xyz; vN = mat3(uM) * vO; vC = aC; vC *= 3.; vP = aP; gl_Position = uVP * w; }`,
      LIGHT + (L ? '' : 'uniform sampler2D uNoise;\n') + out + GLSL_FINE],
    skin: [skin + `uniform mat4 uVP; uniform vec3 uTeam; in vec3 aP, aN, aC; out vec3 vW, vN, vC;
      void main(){ mat4 b = bone(); vec4 w = b * vec4(aP, 1.); w /= w.w; vW = w.xyz; vN = mat3(b) * aN; vC = max(max(abs(aC.r - .5), abs(aC.g - .5)), abs(aC.b - .5)) < .012 ? uTeam : aC; gl_Position = uVP * w; }`,
      LIGHT + out + `in vec3 vW, vN, vC; uniform vec3 uTint, uEdge; uniform float uFlash, uRim;
      void main(){ float m; vec3 n = normalize(vN), c = shade(vC * uTint, n, vW, 0., m), e = normalize(uEye - vW); float r = 1. - max(dot(n, e), 0.); r = r * r * r * uRim;
        ${L === 1 || L === 5 ? 'float g = pow(max(dot(n, normalize(e + uSun)), 0.), 36.) * .17 * (1. - uNight * .5), back = pow(max(-dot(e, uSun), 0.), 3.) * r; c += uSunC * (g + back * .5); r *= .8;' : L === 2 || L === 3 ? 'r = step(.3, r) * .3;' : L === 4 ? 'r *= 1.6;' : ''}
        o = vec4(mix(c + uEdge * r, vec3(1.), uFlash), max(max(m, r * .75), uFlash * .6)); face(n * .3, distance(vW, uEye)); }`],
    solidDepth: [wind + `uniform mat4 uVP, uM; in vec3 aP; in vec4 aN; void main(){ vec4 w = uM * vec4(aP, 1.); ${sway}gl_Position = uVP * w; }`, 'void main(){}'],
    skinDepth: [skin + 'uniform mat4 uVP; in vec3 aP; void main(){ gl_Position = uVP * bone() * vec4(aP, 1.); }', 'void main(){}'],
    ghost: [skin + 'uniform mat4 uVP; uniform vec3 uEye; in vec3 aP, aN; out float vR; void main(){ mat4 b = bone(); vec4 w = b * vec4(aP, 1.); vR = 1. - abs(dot(normalize(mat3(b) * aN), normalize(uEye - w.xyz))); gl_Position = uVP * w; }', 'uniform vec4 uCol; in float vR; out vec4 o; void main(){ o = vec4(uCol.rgb, uCol.a * (.42 + .58 * vR)); }'], // somebody seen through a wall
    sky: ['uniform mat4 uP; uniform vec3 uX, uY, uZ; out vec3 v; void main(){ vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); v = uZ + uX * (q.x - uP[2][0]) / uP[0][0] + uY * (q.y - uP[2][1]) / uP[1][1]; gl_Position = vec4(q, 1., 1.); }',
      def + GLSL_SKY + out + SKY_FS],
    sea: ['uniform mat4 uVP; in vec3 aP; out vec3 vW; void main(){ vW = aP; gl_Position = uVP * vec4(aP, 1.); }', LIGHT + out + (L ? SEA_FS : SEA_PLAIN)],
    /* The finishing touches: pick out what shines, blur it, and lay it over the picture. */
    bright: [FLAT, 'uniform sampler2D uTex; uniform vec2 uOne; in vec2 v; out vec4 o; void main(){ vec3 c = vec3(0.); for (int k = 0; k < 4; k++) { vec4 t = texture(uTex, v + uOne * vec2(k & 1, k >> 1) - uOne * .5); c += t.rgb * max(t.a - .008, 0.); } o = vec4(c * .25, 1.); }'],
    blur: [FLAT, 'uniform sampler2D uTex; uniform vec2 uOne; in vec2 v; out vec4 o; void main(){ vec3 c = texture(uTex, v).rgb * .227; c += (texture(uTex, v + uOne * 1.385).rgb + texture(uTex, v - uOne * 1.385).rgb) * .316; c += (texture(uTex, v + uOne * 3.231).rgb + texture(uTex, v - uOne * 3.231).rgb) * .0703; o = vec4(c, 1.); }'],
    finish: [FLAT, def + FINISH_FS],
    zone: ['uniform mat4 uVP; uniform vec4 uZone; uniform vec2 uTall; in vec3 aP, aN; out vec3 v; void main(){ v = vec3(aN.xy, uZone.w); gl_Position = uVP * vec4(aP.x * uZone.w + uZone.x, aN.y > .5 ? uTall.y : uTall.x, aP.z * uZone.w + uZone.z, 1.); }',
      def + ZONE_FS],
    dots: [`uniform mat4 uVP; uniform float uPx; in vec3 aP, aN, aC; out vec4 vc; out float vg;
      void main(){ gl_Position = uVP * vec4(aP, 1.); gl_PointSize = clamp(aN.x * uPx / max(gl_Position.w, .05), 1., 220.); vc = vec4(aC, aN.y); vg = aN.z; }`,
      'in vec4 vc; in float vg; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; o = vec4(vc.rgb, vc.a * (vg > .5 ? (1. - r) * (1. - r) * 1.3 : smoothstep(1., .7, r))); }'],
    lines: ['uniform mat4 uVP; in vec3 aP, aN, aC; out vec4 vc; out vec2 ve; void main(){ gl_Position = uVP * vec4(aP, 1.); vc = vec4(aC, aN.x); ve = aN.yz; }',
      'in vec4 vc; in vec2 ve; out vec4 o; void main(){ float k = 1. - ve.x * ve.x; o = vec4(vc.rgb, vc.a * mix(1., k * k, ve.y)); }'],
    panel: ['uniform mat4 uVP, uM; in vec3 aP, aN; out vec2 v; void main(){ v = aN.xy; gl_Position = uVP * uM * vec4(aP, 1.); }',
      'uniform sampler2D uTex; uniform float uA; in vec2 v; out vec4 o; void main(){ vec4 c = texture(uTex, v); float r = length(v - .5) * 2.; o = uA > 1.5 ? vec4(mix(c.rgb, vec3(.03, .03, .05), smoothstep(.86, .93, r)), 1. - smoothstep(.985, 1., r)) : vec4(c.rgb, c.a * uA); }']
  };
  const done = () => { if (two) for (const k of TWO_EYES) if (P[k]) P[k] = twinned(P[k]); return P; }; if (+lite >= 2) Object.assign(P, eyeShaders(def, two)); if (!L) return done(); // the headset's finishing touches (eyes.js)
  P.mirror = [P.solid[0], LIGHT + `in vec3 vW, vN, vC; out vec4 o; uniform vec3 uTint; uniform float uFlash, uStill; void main(){ float m; o = vec4(mix(shade(vC * uTint, normalize(vN), vW, 0., m), vec3(1.), uFlash), 1.); }`]; // what the sea reflects
  P.mirrorSkin = [P.skin[0], LIGHT + `in vec3 vW, vN, vC; out vec4 o; void main(){ float m; o = vec4(shade(vC, normalize(vN), vW, 0., m), 1.); }`];
  P.survey = ['uniform mat4 uVP; in vec3 aP; in vec4 aN, aC; out vec3 vC; out float vY, vL; void main(){ vC = aC.rgb * (aC.w < .5 ? 3. : 1.); vY = aP.y; vL = aN.w < -.5 ? 2. : dot(aN.xyz, aN.xyz); gl_Position = uVP * vec4(aP, 1.); }', // measures the island from above
    'in vec3 vC; in float vY, vL; out vec4 o; uniform float uSoil, uBare, uTall; void main(){ if (uBare > .5 && vL > 1.44) discard; if (uTall < .5) o = vec4(vC, uSoil); else { vec3 q = fract(clamp((vY + 8.) / 96., 0., .9999) * vec3(1., 255., 65025.)); o = vec4(q - q.yzz * vec3(1. / 255., 1. / 255., 0.), 1.); } }'];
  if (L === 1 || L === 5) P.rays = [FLAT, 'uniform sampler2D uTex; uniform vec2 uTo; uniform float uStep, uFirst; in vec2 v; out vec4 o; void main(){ vec2 d = (uTo - v) * uStep; vec3 c = vec3(0.); float k = 0.; for (int i = 0; i < 12; i++) { vec2 q = v + d * float(i); vec4 t = texture(uTex, q); float z = 1. - float(i) / 13.; vec2 r = (q - uTo) * vec2(1.6, 1.); c += (uFirst > .5 ? pow(t.rgb, vec3(3.)) * smoothstep(.62, .05, length(r)) * step(.004, t.a) : t.rgb) * z * step(0., q.x) * step(q.x, 1.) * step(q.y, 1.); k += z; } o = vec4(c / k, 1.); }'];
  if (edges) { P.hull = [skin + 'uniform mat4 uVP; uniform vec3 uEye; in vec3 aP, aN; void main(){ mat4 b = bone(); vec4 w = b * vec4(aP, 1.); w.xyz += normalize(mat3(b) * aN) * (.006 + .0022 * distance(w.xyz, uEye)) * max(length(b[0].xyz), 1.); gl_Position = uVP * w; }', 'out vec4 o; void main(){ o = vec4(.05, .07, .16, 0.); }']; } // a black shell round each wobbler: ink lines for a headset
  P.grass = [GLSL_WIND + def + GRASS_VS, def + out + 'in vec4 vc; in vec3 vf; in vec2 vg; void main(){ o = vec4(pow(mix(vc.rgb, vf, vc.a), vec3(1. / 2.2)), vg.x); face(vec3(0., 1., 0.), vg.y); }'];
  P.motes = [GLSL_WIND + MOTES_VS, 'in vec4 vc; in float vg; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; o = vec4(vc.rgb, vc.a * mix(smoothstep(1., .5, r), (1. - r) * (1. - r), vg)); }'];
  if (edges) for (const k of ['zone', 'dots', 'lines', 'panel', 'motes']) P[k] = [P[k][0], P[k][1].replace('out vec4 o;', 'layout(location=0) out vec4 o; layout(location=1) out vec4 oN;').replace(/void main\(\)\{/g, 'void main(){ oN = vec4(0.);')]; // see-through things leave the ink alone
  return done();
}

/* ---------------- the sky ---------------- */
const SKY_FS = `in vec3 v; uniform vec4 uHaze; uniform vec3 uDisc, uMoon; uniform float uNight, uT;
#if LOOK
uniform sampler2D uNoise; float heap(vec2 q){ return texture(uNoise, q * .021 + uT * .0007).r * .62 + texture(uNoise, q * .075 - uT * .0011).a * .28 + texture(uNoise, q * .26 + uT * .0016).r * .1; }
#endif
void main(){ vec3 d = normalize(v), c = skyAt(d); float h = d.y, m = 0.; float s = max(dot(d, uDisc), 0.), low = 1. - smoothstep(.02, .5, uDisc.y); // the sun: bigger and redder as it sinks
  vec3 hot = mix(vec3(1., .93, .74), vec3(1., .5, .2), low);
#if LOOK == 0
  vec2 q = d.xz / (h + .16) * 1.5; float thin = h > .015 ? noise(q * vec2(.8, 2.1) + uT * .008) * .6 + noise(q * vec2(2.1, 4.3) - uT * .011) * .4 : 0.; // wisps, high up
  c = mix(c, mix(horizon(d), vec3(1.), .45 * (1. - uNight)), smoothstep(.52, .86, thin) * smoothstep(.015, .16, h) * mix(.55, .22, uNight));
#elif LOOK == 4
  { vec2 q = d.xz / max(h, .02) * .8; vec2 g = abs(fract(q) - .5) / max(fwidth(q), vec2(1e-4)); float line = (1. - min(min(g.x, g.y), 1.)) * smoothstep(.03, .3, h) * smoothstep(1., .3, h); c += mix(vec3(.6, .1, .9), vec3(.1, .6, 1.), h) * line * .22; m += line * .1; }
#else
  if (h > .01) { // heaps of cloud, lit from the sun's side
    vec2 q = d.xz / (h + .14) * 3.6, to = normalize(uDisc.xz + 1e-4) * mix(1.2, .5, smoothstep(.1, .7, uDisc.y)); float a = heap(q), b = heap(q + to), thick = smoothstep(.59, .8, a) * smoothstep(.01, .15, h);
#if LOOK == 2 || LOOK == 3
    thick = smoothstep(.6, .61, a) * smoothstep(.02, .12, h); float lit_ = step(b, a - .015) * .5 + .5;
#else
    float lit_ = clamp(.55 + (a - b) * 4.5, 0., 1.);
#endif
    vec3 bright = mix(mix(vec3(1.04), vec3(1., .74, .52), low), vec3(.36, .34, .62), uNight), dark = mix(mix(vec3(.74, .81, .92), mix(uFogC, vec3(.42, .3, .52), .5), low), vec3(.1, .1, .27), uNight); bright += hot * pow(s, 8.) * .3 * (1. - uNight); // silver linings
    c = mix(c, mix(dark, bright, lit_), thick * mix(.92, .5, uNight));
    s *= 1. - thick * .25; }
#endif
  float edge = mix(.99955, .9978, low), disc = smoothstep(edge, edge + .0003, s) * smoothstep(-.012, .004, h);
  c = mix(c, mix(vec3(1.), vec3(1., .82, .45), low), disc); c += hot * (pow(s, 90.) * .22 + pow(s, 9.) * .17) * smoothstep(-.35, .02, uDisc.y); m += disc * .9 + pow(s, 260.) * .3;
  if (uNight > .02) {
    vec3 g = d * 64., i = floor(g), f = fract(g) - .5; float r = hash(i.xy + i.z * 7.13), tw = .65 + .35 * sin(uT * (1. + r * 40.) + r * 90.), star = step(.94, r) * smoothstep(.2, .0, length(f + (vec3(hash(i.yz), hash(i.zx), r) - .5) * .5)) * tw * smoothstep(.0, .25, h);
    vec3 a = aurora(d, uT); c += (star * .95 + a * .62) * uNight; m += (star * .5 + light_(a) * .3) * uNight;
    float k = dot(d, uMoon); if (k > .97) { // the moon, which has eyes
      vec3 X = normalize(cross(vec3(0., 1., 0.), uMoon)), Y = cross(uMoon, X); vec2 e = vec2(dot(d, X), dot(d, Y)) / .085; float l = length(e), M = smoothstep(1., .97, l);
      vec3 mc = mix(vec3(.98, .97, .86), vec3(.8, .8, .84), smoothstep(.45, .62, noise(e * 2.4 + 3.)) * .5);
      for (int n = 0; n < 2; n++) { vec2 at = vec2(n == 0 ? -.36 : .34, .12), z = e - at, p = z - vec2(sin(uT * .7 + float(n)) * .09, cos(uT * .53) * .07 - .06); mc = mix(mc, vec3(.05, .05, .1), smoothstep(.33, .31, length(z))); mc = mix(mc, vec3(1.), smoothstep(.285, .265, length(z))); mc = mix(mc, vec3(.05, .05, .1), smoothstep(.15, .13, length(p))); }
      vec2 b = e - vec2(-.01, -.3); mc = mix(mc, vec3(.25, .2, .3), smoothstep(.05, .03, abs(length(b) - .2)) * step(b.y, -.02));
      c = mix(c, mc, M * uNight); m = mix(m, .42 * uNight, M); }
    c += vec3(.4, .5, .8) * (pow(max(k, 0.), 60.) * .3 + pow(max(k, 0.), 500.) * .25) * uNight;
  }
  o = vec4(mix(c, uHaze.rgb, uHaze.a), max(m * (1. - uHaze.a), .008)); face(vec3(0.), 1e5); }`; // never quite 0, so the sun's rays can tell the sky from everything in front of it

/* ---------------- the sea ---------------- */
const SEA_PLAIN = `in vec3 vW; uniform sampler2D uShore; uniform float uT, uSpan;
  vec2 swell(vec2 p){ return vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * .42 + uT * 1.3) * .075 + vec2(-.6, .8) * cos(dot(p, vec2(-.6, .8)) * .61 + uT * 1.7) * .06 + vec2(.2, -.98) * cos(dot(p, vec2(.2, -.98)) * 1.13 - uT * 2.1) * .05 + vec2(.95, -.3) * cos(dot(p, vec2(.95, -.3)) * 1.9 + uT * 2.9) * .035; }
  void main(){ vec3 v = vW - uEye; float l = length(v); v /= l; vec2 p = vW.xz, g = p / 2.3, i = floor(g), f = g - i, mid = f.x + f.y < 1. ? vec2(.33) : vec2(.67); // facets, so the sea is low-poly too
    float near = smoothstep(130., 30., l), calmer = 1. / (1. + l * .012); vec2 k = mix(swell(p), swell((i + mid) * 2.3) * 1.35 + (vec2(hash(i + mid), hash(i.yx + mid)) - .5) * .05, near) * calmer; vec3 n = normalize(vec3(-k.x, 1., -k.y));
    float land = texture(uShore, p / uSpan + .5).r * 8. - 6., deep = -1.2 - land, s = sunlit(vec3(0., 1., 0.), vW);
    vec3 body = mix(vec3(.3, .78, .78), vec3(.07, .4, .62), smoothstep(.1, 4.2, deep)), c = lin(body) * (uSunC * (.35 + .65 * max(dot(n, uSun), 0.)) * s + uUp * 1.15 + lamps(n, vW)), fc;
    vec3 r = reflect(v, n); r.y = abs(r.y) + .02; float shine = pow(1. - max(dot(n, -v), 0.), 4.) * .72 + .05; c = mix(c, lin(skyAt(normalize(r))), shine);
    float glint = pow(max(dot(normalize(r), uSun), 0.), 180.) * s * smoothstep(.0, .3, max(uSunC.r, uSunC.b)); c += uSunC * glint * 1.6;
    float lap = sin(uT * .9 + noise(p * .3) * 7.) * .16, foam = smoothstep(.34 + lap, .16 + lap, deep) + smoothstep(.09, .0, abs(deep - .82 - lap * 1.7)) * .5 * step(.42, noise(p * 1.7 + uT * .15)); foam = clamp(foam, 0., 1.) * step(-2., deep); c = mix(c, (uSunC * .55 * s + uUp * 1.5 + lamps(n, vW)) * .85, foam * .85);
    float m = clamp(glint * 1.2, 0., 1.) * .7, q = max(misty(vW, fc), smoothstep(420., 1000., l) * step(.5, uFog.z)); o = vec4(pow(mix(c, fc, q), vec3(1. / 2.2)), m * (1. - q)); face(vec3(0., 1., 0.), l); }`;
/* Water you can see into. The floor under it comes from the picture of the island taken from above, bent by the ripples and crossed by moving lines of light. */
const SEA_FS = `in vec3 vW; uniform sampler2D uPaint, uRipple, uMirror; uniform vec3 uGlass; uniform mat4 uGlassM; // uGlass: one over the picture's size, and whether there is a mirror picture. uGlassM: where to look in it, for a headset
  vec2 swell(vec2 p){ return vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * .42 + uT * 1.3) * .055 + vec2(-.6, .8) * cos(dot(p, vec2(-.6, .8)) * .61 + uT * 1.7) * .045 + vec2(.2, -.98) * cos(dot(p, vec2(.2, -.98)) * 1.13 - uT * 2.1) * .04; }
  float net(vec2 p){ float a = texture(uRipple, p * .16 + vec2(.031, .017) * uT).b, b = texture(uRipple, p * .21 - vec2(.023, .036) * uT + .4).b; return min(a, b); }
  void main(){ vec3 v = vW - uEye; float l = length(v), roof; v /= l; vec2 p = vW.xz; float far = smoothstep(20., 260., l);
    vec2 rip = (texture(uRipple, p * .055 + vec2(.8, .6) * uT * .012).rg - .5) * .5 + (texture(uRipple, p * .17 - vec2(.3, .9) * uT * .024).rg - .5) * .34; vec2 k = swell(p) + rip * mix(.5, .16, far); vec3 n = normalize(vec3(-k.x, 1., -k.y));
    vec4 H = texture(uHigh, (p - uMap.xy) * uMap.z + .5); float deep = clamp(-1.2 - H.a, 0., 9.), slant = max(-v.y, .12), s = sunlit(vec3(0., 1., 0.), vW);
    vec3 sky = uUp * open_(vec3(0., 1., 0.), vW, roof), L = lamps(n, vW);
#if LOOK == 4
    { vec2 uv = p / 5., q = abs(fract(uv + swell(p) * .6) - .5) / max(fwidth(uv), vec2(1e-4)); float line = (1. - min(min(q.x, q.y) / 1.4, 1.)) * smoothstep(260., 20., l), foam = smoothstep(.5, .1, deep) * step(-2., deep), wave = smoothstep(.85, 1., sin(length(p) * .1 - uT * 1.4)); vec3 r = reflect(v, n), hue = vec3(.05, .75, 1.); vec3 c = vec3(.004, .012, .035) + lin(skyAt(vec3(r.x, abs(r.y), r.z))) * (.05 + .5 * pow(1. - slant, 4.)) + hue * (line * (.3 + wave) + foam * .6) + L * .2;
      float f = max(misty(vW, v, l), smoothstep(420., 1000., l) * step(.5, uFog.z)); o = vec4(pow(mix(c, lin(horizon(v)), f), vec3(1. / 2.2)), (line * (.2 + wave * .4) + foam * .3) * (1. - f)); face(vec3(0., 1., 0.), l); return; }
#endif
    // Down through the water: the floor, bent by the ripples, and less of its red the deeper it lies
    vec2 at = p + n.xz * min(deep, 2.4) * 1.1 + v.xz / slant * min(deep, 1.6) * .3; vec3 bed = lin(texture(uPaint, (at - uMap.xy) * uMap.z + .5).rgb); float web = pow(net(at), 2.2) * 2.4 * exp(-deep * .28) * smoothstep(0., .35, deep), path = deep * (1. + .55 / slant);
    vec3 sun = uSunC * max(uSun.y, .12) * s, dim = exp(-path * vec3(.62, .17, .13)), body = mix(vec3(.02, .3, .34), vec3(.004, .1, .22), smoothstep(.5, 6., deep)) * (sun * 1.1 + sky * 1.3 + L * .5);
    vec3 c = bed * (sun * (.62 + web) + sky + L) * dim + body * (1. - dim.g);
    // Up off the surface: the sky, and the island upside down
    vec3 r = reflect(v, n); r.y = abs(r.y) + .015; r = normalize(r); vec3 up = lin(skyAt(r)) + aurora(r, uT) * uNight * .5;
#if LITE == 2
    if (uGlass.z > .5) { vec4 g = uGlassM * vec4(vW, 1.), t = texture(uMirror, clamp(g.xy / g.w * .5 + .5 + n.xz * vec2(.16, .22) / (1. + l * .012), .003, .997)); up = mix(up, lin(t.rgb), t.a); }
#else
    if (uGlass.z > .5) { vec4 t = texture(uMirror, gl_FragCoord.xy * uGlass.xy + n.xz * vec2(.16, .22) / (1. + l * .012)); up = mix(up, lin(t.rgb), t.a); }
#endif
    float shine = .035 + .86 * pow(1. - max(dot(n, -v), 0.), 4.5); shine *= mix(1., .82, far); c = mix(c, up, shine);
    float glint = pow(max(dot(r, uSun), 0.), 260.) * s * smoothstep(0., .3, max(uSunC.r, uSunC.b)), star = pow(max(dot(r, uSun), 0.), 40.) * s * step(.72, texture(uRipple, p * .7 + uT * .05).a) * step(.6, texture(uRipple, p * .9 - uT * .04).a); c += uSunC * (glint * 2.6 + star * .7 * (1. - uNight)) + gleam(r, vW) * .5;
    // Foam where it meets the shore
    float lap = sin(uT * .9 + texture(uNoise, p * .02).r * 12.) * .16, froth = texture(uRipple, p * .3 + uT * .02).a, foam = smoothstep(.4 + lap, .08 + lap, deep + (froth - .5) * .4) + smoothstep(.12, 0., abs(deep - .8 - lap * 1.8)) * smoothstep(.45, .62, froth) * .8; foam = clamp(foam, 0., 1.) * step(-2., -H.a);
#if LOOK == 2 || LOOK == 3
    c = floor(c * 7. + .5) / 7. * .4 + c * .6; foam = step(.45, foam);
#endif
    c = mix(c, (uSunC * .62 * s + sky * 1.35 + L) * .9, foam * .85);
    float m = clamp(glint * 1.6 + star * .5, 0., 1.) * .8, f = max(misty(vW, v, l), smoothstep(420., 1000., l) * step(.5, uFog.z)); o = vec4(pow(mix(film(c), airy(v), f), vec3(1. / 2.2)), m * (1. - f)); face(vec3(0., 1., 0.), l); }`;

/* ---------------- the ring of light where the pillars land ---------------- */
const ZONE_FS = `in vec3 v; out vec4 o; uniform float uT; uniform vec4 uCol;
#if LOOK == 0
  void main(){ float s = step(.5, fract(v.x * 90. + v.y * 6. + uT * .4)); o = vec4(uCol.rgb, uCol.a * (.62 + .38 * s) * pow(1. - v.y, 1.6)); }
#else
  /* A force field: honeycomb, with ripples of power running through it */
  float comb(vec2 p, out float id){ vec2 s = vec2(1., 1.732), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5, g = dot(a, a) < dot(b, b) ? a : b; vec2 c = p - g; id = fract(sin(dot(c, vec2(12.99, 78.23))) * 43758.5); g = abs(g); return .5 - max(dot(g, vec2(.5, .866)), g.x); }
  void main(){ float id, up = v.y * 9., k = floor(v.z * 6.2832 / 2.2), e = comb(vec2(v.x * k, v.y * 7.5), id), line = smoothstep(.1, .02, e), beat = .5 + .5 * sin(uT * 2. + id * 6.28), wave = smoothstep(.75, 1., sin(v.y * 16. - uT * 3.4)); float a = (.24 + line * .75 + beat * .16 + wave * .5) * pow(1. - v.y, 1.5); o = vec4(uCol.rgb * (1. + line * .5 + wave * .5), clamp(uCol.a * a * 1.15, 0., 1.)); }
#endif`;

/* The Pixels look. Everything keeps its own pixels: they're big on what's near you, and get smaller along with whatever is further off, so a wobbler across the island is made of as many as one next to you.
   uDot: how many big dots there are across and up, how many metres away they start to shrink, and how often they can halve. uZ: turns depth into metres. D(p): the depth there, T(p): the colour. */
const GLSL_DOTS = `uniform vec4 uDot; uniform vec2 uZ;
  vec2 dotAt(vec2 v, out vec2 cell, out float k){ cell = uDot.xy; k = 0.; vec2 p = (floor(v * cell) + .5) / cell; for (int i = 0; i < 4; i++) { if (k >= uDot.w || uZ.y / min(D(p) * 2. - 1. - uZ.x, -1e-6) < uDot.z * exp2(k)) break; k += 1.; cell *= 2.; p = (floor(v * cell) + .5) / cell; } return p; }
  vec3 dotOf(vec2 p, vec2 cell){ vec2 e = .25 / cell; return (T(p + e).rgb + T(p - e).rgb + T(p + vec2(e.x, -e.y)).rgb + T(p + vec2(-e.x, e.y)).rgb) * .25; }
  vec3 fewer(vec3 c, vec2 v, vec2 cell, float k, float n){ ivec2 q = ivec2(floor(v * cell)) & 3; float t = (float(((q.x ^ q.y) & 1) * 8 + (q.y & 1) * 4 + (((q.x ^ q.y) >> 1) & 1) * 2 + ((q.y >> 1) & 1)) + .5) / 16. - .5; n *= 1. + k * .6; return floor(clamp(c + t / n, 0., 1.) * n + .5) / n; } // not many colours, mixed by turns
`;
/* How big the biggest dots are, in dots of the screen: an even number, so they halve nicely. tall: how high the picture is, dots: roughly how many big ones should fit in it */
const bigDot = (tall, dots) => Math.max(4, 4 * Math.round(tall / dots / 4)), halves = size => size >= 16 ? 3 : size >= 8 ? 2 : 1;

/* ---------------- the finishing touches ---------------- */
const FINISH_FS = `uniform sampler2D uTex, uA, uB, uR, uN; uniform float uPunch, uGrey, uT; uniform vec2 uShape, uOne; uniform vec4 uRay; in vec2 v; out vec4 o;
#if LOOK == 2 || LOOK == 3 || LOOK == 4
  float ink(vec2 p, float w){ vec2 e = uOne * w; vec4 a = texture(uN, p + e * vec2(-1., -1.)), b = texture(uN, p + e), c = texture(uN, p + e * vec2(1., -1.)), d = texture(uN, p + e * vec2(-1., 1.)); float n = length(a.xyz - b.xyz) + length(c.xyz - d.xyz), far = max(max(a.a, b.a), max(c.a, d.a)), z = (abs(a.a - b.a) + abs(c.a - d.a)) / max(far, .02); return clamp(smoothstep(.22, .5, n) * smoothstep(.03, .16, far) + smoothstep(.16, .4, z) * smoothstep(.012, .05, far), 0., 1.); }
#endif
#if LOOK == 5
  uniform highp sampler2D uDeep; float D(vec2 p){ return texture(uDeep, p).r; } vec4 T(vec2 p){ return texture(uTex, p); }
${GLSL_DOTS}
#endif
  void main(){ vec2 d = v - .5, p = v;
#if LOOK == 5
    vec2 cell; float small; p = dotAt(v, cell, small); vec3 c = dotOf(p, cell);
#else
    vec3 c = texture(uTex, p).rgb;
#endif
    if (uPunch > .01) { vec2 k = d * uPunch * .016; c = vec3(texture(uTex, p - k).r, c.g, texture(uTex, p + k).b); } // colours split for a moment on a big hit
#if LOOK == 2
    c = mix(c, vec3(.07, .08, .18), ink(p, .9));
#elif LOOK == 3
    { vec2 z = v / uOne / (uOne.x < .0012 ? 2. : 1.); vec3 split = vec3(texture(uTex, p + uOne * vec2(1.6, .6)).r, c.g, texture(uTex, p - uOne * vec2(1.6, .6)).b); c = mix(c, split, .8); c = pow(c, vec3(.94)) * vec3(1.03, 1., .93); c = mix(c, vec3(.05, .05, .12), ink(p, 1.35)); c *= 1. - .05 * fract(sin(dot(floor(z), vec2(12.9, 78.2))) * 43758.5); }
#elif LOOK == 4
    { float k = ink(p, .8); vec3 hue = c / max(max(c.r, max(c.g, c.b)), .02); c = mix(c, hue * hue * 1.1, k); }
#endif
    vec3 soft = texture(uA, p).rgb, wide = texture(uB, p).rgb;
#if LOOK == 4
    c += soft * 1.1 + wide * 1.5;
#elif LOOK == 2 || LOOK == 3
    c += soft * .4 + wide * .5;
#else
    c += soft * .62 + wide * .95;
#endif
#if LOOK == 1 || LOOK == 5
    if (uRay.a > .001) c += (1. - c * .6) * texture(uR, p).rgb * uRay.rgb * uRay.a;                      // the sun's rays
    c = mix(c, c * c * (3. - 2. * c), .16); float g = dot(c, vec3(.3, .59, .11)); c += (vec3(.0, .012, .03) * (1. - g) + vec3(.02, .008, -.012) * g) * .8; c = max(mix(vec3(g), c, 1.09), 0.); // a little more punch, cooler shade and warmer light
#endif
    float e = dot(d * uShape, d * uShape); c *= 1. - e * .55; c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, uGrey);
#if LOOK == 5
    c = fewer(c, v, cell, small, 14.);
#endif
    o = vec4(c, 1.); }`;

/* ---------------- grass ----------------
   No mesh at all: every blade works out where it stands from its number. The ground's height and colour come from pictures of the island. */
const GRASS_VS = `uniform mat4 uVP; uniform vec3 uEye, uFogC, uFogW, uSun, uSunC, uUp, uDown, uDisc, uMap, uFog; uniform vec2 uWest; uniform float uNight, uHaze_, uFarOn, uShadowOn; uniform float uSeed; uniform vec4 uPlot, uGrid, uPush[8]; uniform highp sampler2D uLand, uHigh; uniform sampler2D uPaint;
  uniform highp sampler2DShadow uShadow, uFar; uniform mat4 uSh, uFh; uniform int uLn; uniform vec4 uLp[4]; uniform vec3 uLc[4]; out vec4 vc; out vec3 vf; out vec2 vg;
  vec3 lin(vec3 c){ return c * (c * (c * .305306 + .682171) + .012523); }
  uint mess(uvec2 q){ q = q * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; return n ^ (n >> 15u); }
  float T(ivec2 i){ return texelFetch(uLand, clamp(i, ivec2(0), ivec2(int(uGrid.w) - 1)), 0).r; }
  float ground(vec2 p){ vec2 u = (p - uGrid.xy) * uGrid.z; ivec2 i = ivec2(floor(u)); vec2 f = u - vec2(i); float a = T(i), b = T(i + ivec2(1, 1)), c; if (f.y > f.x) { c = T(i + ivec2(0, 1)); return a + f.y * (c - a) + f.x * (b - c); } c = T(i + ivec2(1, 0)); return a + f.x * (c - a) + f.y * (b - c); }
  void main(){ // uPlot: tufts along each side, metres between them, and the middle
    int side = int(uPlot.x), tuft = gl_VertexID / 12, blade = gl_VertexID / 3 % 4, corner = gl_VertexID % 3; ivec2 cell = ivec2(floor(uPlot.zw / uPlot.y)) + ivec2(tuft % side, tuft / side) - side / 2;
    uint h = mess(uvec2(cell + 65536 + int(uSeed) * 977)); vec4 r = vec4(uvec4(h, h >> 8u, h >> 16u, h >> 24u) & 255u) / 255.; vec2 p = (vec2(cell) + .5 + (r.xy - .5) * .95) * uPlot.y;
    float edge = float(side) * .5 * uPlot.y, d = distance(p, uPlot.zw), fade = 1. - smoothstep(.7, .98, d / edge); gl_Position = vec4(0., 0., -9., 1.); vc = vec4(0.); vf = vec3(0.); vg = vec2(0.);
    vec2 at = (p - uMap.xy) * uMap.z + .5; vec4 paint = textureLod(uPaint, at, 0.); float green = paint.g - max(paint.r * 1.12, paint.b * 1.55); if (fade <= 0. || paint.a < .9 || green < .02 || any(greaterThan(abs(at - .5), vec2(.49)))) return;
    vec4 H = textureLod(uHigh, at, 0.); float y = ground(p), roof = smoothstep(.5, 1.9, H.r - y); if (roof > .5) return;
    float patch_ = textureLod(uNoise, p * .035, 0.).a, tall = (.2 + .26 * r.z) * (.55 + patch_ * .95) * fade, t = r.w * 6.283 + float(blade) * 1.7; vec2 foot = p + vec2(cos(t * 2.3), sin(t * 2.3)) * .15 * fract(r.z * 7. + float(blade) * .37); tall *= .72 + .4 * fract(r.x * 5. + float(blade) * .61);
    y = ground(foot); vec3 root = vec3(foot.x, y - .02, foot.y), v = root - uEye; float l = length(v); v /= max(l, .001);
    vec2 across = normalize(mix(vec2(cos(t), sin(t)), vec2(-v.z, v.x), .55)) * (.028 + .02 * r.x) * (1. + l * .035);
    bool flower = r.y > .955 && uSeed < .5, petal = flower && blade > 0; if (flower) { foot = p; y = ground(p); root = vec3(p.x, y - .02, p.y); tall = (.24 + .16 * r.z) * fade; } float g = gust(foot), flick = sin(uT * 4.6 + r.x * 6.3 + foot.x * 1.3) * .5 + .5; vec2 lean = vec2(.8, .6) * (g * g * 1.25 + flick * .16) + (r.yz - .5) * .5; float up = 1.;
    for (int k = 0; k < 8; k++) { vec2 q = foot - uPush[k].xy; float s = 1. - length(q) / max(uPush[k].z, .01); if (s > 0. && abs(y - uPush[k].w) < 1.4) { lean += normalize(q + .001) * s * 2.2; up *= 1. - .75 * s; } } // feet push it over
    vec3 w = root; float tip = 0.; if (petal) { float a = r.w * 6.283 + float(corner) * 2.094 + float(blade) * 1.047, z = (blade == 1 ? .034 : .075) * (.8 + .5 * r.x) * fade * (1. + l * .02); vec3 out_ = normalize(vec3(-v.x, .9 - v.y, -v.z)), X = normalize(cross(vec3(.01, 1., 0.), out_)), Y = cross(out_, X); w.y += tall * up; w.xz += lean * tall * .6; w += (X * cos(a) + Y * sin(a)) * z + out_ * (blade == 1 ? .012 : 0.); tip = 1.; } // a daisy: two triangles make a star, and a small one makes its yellow middle
    else if (corner == 0) w.xz += across; else if (corner == 1) w.xz -= across; else { tip = 1.; w.y += tall * up / (1. + dot(lean, lean) * .35); w.xz += lean * tall * .75; }
    vec3 b = lin(paint.rgb) * (1. + (patch_ - .5) * .5), n = normalize(vec3(lean.x * .5, 1.2, lean.y * .5)); if (petal) b = blade == 1 ? vec3(.95, .55, .03) : r.x < .4 ? vec3(.95, .93, .9) : r.x < .7 ? vec3(.95, .55, .06) : vec3(.8, .25, .6);
    float s = 1.; { vec3 q = (uSh * vec4(root + vec3(0., .06, 0.), 1.)).xyz, f = (uFh * vec4(root + vec3(0., .3, 0.), 1.)).xyz; float e = max(abs(q.x - .5), abs(q.y - .5)); if (uShadowOn > .5 && e < .47) s = (textureLod(uShadow, vec3(q.xy, q.z - .0008), 0.) + textureLod(uShadow, vec3(q.xy + .0006, q.z - .0008), 0.)) * .5; else if (uFarOn > .5) s = textureLod(uFar, vec3(f.xy, f.z - .0009), 0.); }
    float open = (1. - .5 * smoothstep(.05, 2.2, H.g - y)) * (1. - .45 * smoothstep(.3, 7., H.b - y)); vec3 L = vec3(0.); for (int k = 0; k < uLn; k++) { vec3 q = uLp[k].xyz - w; float z = dot(q, q), a = max(0., 1. - z / (uLp[k].w * uLp[k].w)); L += uLc[k] * a * a * (max(dot(n, q * inversesqrt(z + .01)), 0.) * .8 + .2); }
    float back = pow(max(dot(v, uSun), 0.), 3.) * tip; // the sun shining through it from behind
#if LOOK == 2 || LOOK == 3
    vec3 c = b * mix(.8, 1.35, tip) * (uSunC * (max(uSun.y, .2) > .5 ? 1. : .72) * step(.5, s) + uUp * 1.2 * open + L); b = max(b, 0.); c = max(mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.25), 0.); c = c / (c * .35 + .82);
#elif LOOK == 4
    vec3 c = petal ? vec3(1., .2, .8) : mix(vec3(0., .02, .02), vec3(.04, .62, .42), tip * tip) * (.16 + g * g * 1.5) + L * .15 * tip; vg.x = tip * (petal ? .9 : .12 + g * .16);
#else
    vec3 c = b * (mix(.52, 1.3, tip) + (g - .45) * .55 * tip) * (uSunC * 1.12 * max(dot(n, uSun) * .8 + .2, 0.) * s + mix(uDown, uUp, .85) * open * 1.2 + L); c += uSunC * vec3(.5, .62, .1) * back * s * .55 * (petal ? .3 : 1.); { vec3 x = c * .74; c = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
#endif
    float q = dot(normalize(v.xz + 1e-4), uWest) * .5 + .5; vf = lin(mix(uFogC, uFogW, q * q * q)); float f = clamp((l - uFog.x) / uFog.y, 0., uFog.z); f = max(f, (1. - exp(-l * .009)) * exp(-max(y - .5, 0.) * .16) * uHaze_); vc = vec4(c, f); vg.y = l; gl_Position = uVP * vec4(w, 1.); }`;

/* ---------------- things in the air ----------------
   Snowflakes over the snow, pollen over the meadows (and fireflies after dark), dust in the canyon. What floats depends on the ground below. */
const MOTES_VS = `uniform mat4 uVP; uniform vec3 uEye, uMap, uSunC, uUp; uniform float uNight, uPx; uniform sampler2D uPaint; uniform highp sampler2D uHigh; out vec4 vc; out float vg;
  float h1(float n){ return fract(sin(n * 12.9898) * 43758.5453); }
  void main(){ float k = float(gl_VertexID); vec3 r = vec3(h1(k + .1), h1(k + 7.7), h1(k + 31.3)), box = vec3(34., 15., 34.); float z = h1(k + 3.9); gl_Position = vec4(0., 0., -9., 1.); gl_PointSize = 1.; vc = vec4(0.); vg = 0.;
    vec3 fall = vec3(.5, -1.25, .35) * uT, drift = vec3(.35, .02, .25) * uT + vec3(sin(uT * .6 + k), sin(uT * .8 + k * 2.), cos(uT * .5 + k)) * .4; vec2 g0 = uEye.xz + (r.xz - .5) * box.xz; // which kind? ask the ground under it
    vec4 paint = textureLod(uPaint, (g0 - uMap.xy) * uMap.z + .5, 0.); float low = min(paint.r, min(paint.g, paint.b)); bool snow = low > .7 && paint.b > paint.r, grass = paint.g > max(paint.r * 1.12, paint.b * 1.55), dust = paint.r > paint.g * 1.25 && paint.r > .5;
    vec3 move = snow ? fall + vec3(sin(uT + k) * .4, 0., cos(uT * .8 + k) * .4) : dust ? vec3(2.6, .12, 1.7) * uT : drift; vec3 p = r * box + move; p = uEye + (fract((p - uEye) / box) - .5) * box;
    vec4 H = textureLod(uHigh, (p.xz - uMap.xy) * uMap.z + .5, 0.); if (p.y < H.a + .1 || p.y < H.r - .2) return; vec3 sun = uSunC * .8 + uUp; float size, a = smoothstep(1., .72, length((p - uEye) / box) * 2.);
    if (snow) { size = .03 + z * .035; vc = vec4(min(sun * .8, 1.), .85); } else if (grass && uNight > .4) { if (p.y > H.a + 2.6) return; float on = pow(.5 + .5 * sin(uT * (1.1 + r.x * 1.4) + k), 3.); size = .2; vc = vec4(.75, 1., .35, on * uNight); vg = 1.; } else if (grass) { if (z > .5) return; size = .022 + z * .03; vc = vec4(min(sun * vec3(1., .95, .7), 1.), .55); } else if (dust) { if (z > .6) return; size = .02 + z * .03; vc = vec4(min(sun * vec3(.95, .6, .4), 1.), .5); } else return;
    vc.a *= a; gl_Position = uVP * vec4(p, 1.); gl_PointSize = clamp(size * uPx / max(gl_Position.w, .05), 1., 60.); }`;
