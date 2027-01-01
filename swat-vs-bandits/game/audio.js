// Sound. Every single one is a recording found online (see credits.html): real rifles, a real cordless drill, real boots on stone.
import { clamp, rnd, lerp } from './look.js';

export class Sound {
  constructor() { this.buf = {}; this.sets = {}; this.loops = {}; this.last = {}; this.live = 0; this.ear = { x: 0, y: 1.6, z: 0 }; this.vol = 1; }
  // how loud everything is, from the settings menu (0 to 1)
  level(v) { this.vol = v; if (this.out) this.out.gain.setTargetAtTime(.8 * v, this.ctx.currentTime, .03); }
  start() {
    if (this.ctx) return this.ctx; const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; const c = this.ctx = new C({ latencyHint: 'interactive' }); this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -12; this.comp.ratio.value = 5; this.comp.attack.value = .002; this.comp.release.value = .16; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.out = c.createGain(); this.out.gain.value = .8 * this.vol; const soft = c.createWaveShaper(), k = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = (i / 512 - 1) * 2, a = Math.abs(x); k[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } soft.curve = k; const half = c.createGain(); half.gain.value = .5; this.out.connect(this.lp).connect(this.comp).connect(half).connect(soft).connect(c.destination); this.end = soft; this.decode(); return c; }
  // one file holds them all: the length of the list, the list, then the recordings
  async load(url) { const r = await (await fetch(url)).arrayBuffer(); (this.raw ||= []).push(r); if (this.ctx) await this.decode(); }
  async decode() {
    for (const r of (this.raw || []).splice(0)) await this.unpack(r); }
  async unpack(r) {
    // a few at a time, and each one tried twice: the headset's browser can refuse to unpack a hundred recordings at once, and then those sounds were simply missing
    const n = new DataView(r).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(r, 4, n))), at = 4 + n, one = async ([k, o, l, a, b]) => { let got = null; for (let t = 0; t < 2 && !got; t++) try { got = await this.ctx.decodeAudioData(r.slice(at + o, at + o + l)); } catch (_) { } if (!got) { (this.lost ||= []).push(k); return; } this.buf[k] = got; if (b) this.loops[k] = [a, b]; const m = /^(.+)_\d+$/.exec(k); if (m && !(this.sets[m[1]] ||= []).includes(k)) this.sets[m[1]].push(k); };
    for (let i = 0; i < list.length; i += 4) await Promise.all(list.slice(i, i + 4).map(one)); this.wind(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => { }); }
  listen(p, f, u) { this.ear = p; const l = this.ctx && this.ctx.listener; if (!l) return; if (l.positionX) { const t = this.ctx.currentTime; for (const [a, v] of [['positionX', p.x], ['positionY', p.y], ['positionZ', p.z], ['forwardX', f.x], ['forwardY', f.y], ['forwardZ', f.z], ['upX', u.x], ['upY', u.y], ['upZ', u.z]]) l[a].setTargetAtTime(v, t, .012); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  panner(p, ref = 1.6, roll = 1.1, max = 200) { const n = this.ctx.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = roll; n.maxDistance = max; this.move(n, p); return n; }
  move(n, p) { if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z; } else n.setPosition(p.x, p.y, p.z); }
  // several takes of the same thing: never the same one twice in a row
  take(name) { const l = this.sets[name]; if (!l) return this.buf[name]; let i = Math.floor(rnd(l.length)); if (l.length > 1 && i === this.last[name]) i = (i + 1) % l.length; this.last[name] = i; return this.buf[l[i]]; }
  // p = place in the world, or null for "in your own hands"; v volume, r speed, lp muffling in Hz. Loud things far away arrive a little late, as they do outside
  play(name, p = null, { v = 1, r = 1, lp = 0, ref = 1.6, roll = 1.15, wob = .04, late = 0 } = {}) {
    const c = this.ctx; if (!c || c.state !== 'running' || !(v > 0)) return; const b = this.take(name); if (!b) return; if (p) { const d = Math.hypot(p.x - this.ear.x, p.y - this.ear.y, p.z - this.ear.z); if (!(d < 1e4)) return; if (d > 90 && ref < 5) return; const heard = v * ref / (ref + roll * Math.max(0, d - ref)); if (this.live > 48 && heard < .25 || this.live > 96) return; if (d > 12) { const m = 16000 * Math.exp(-d / 42) + 700; lp = lp ? Math.min(lp, m) : m; } if (ref >= 5) late += Math.min(.4, d / 343); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = r * (1 + rnd(-wob, wob)); g.gain.value = v; let n = s.connect(g); if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; n = n.connect(f); } if (p) n = n.connect(this.panner(p, ref, roll)); n.connect(this.out); this.live++; s.onended = () => { this.live--; try { n.disconnect(); } catch (_) { } }; s.start(c.currentTime + late); }
  // a recording that goes round and round; change it with set(volume, speed)
  loop(name, to) { const c = this.ctx, b = this.buf[name]; if (!c || !b) return null; const s = c.createBufferSource(), g = c.createGain(), [a, z] = this.loops[name]; s.buffer = b; s.loop = true; s.loopStart = a; s.loopEnd = z; g.gain.value = 0; s.connect(g).connect(to || this.out); s.start(0, a + rnd(z - a)); return { set(v, r = 1, t = .03) { g.gain.setTargetAtTime(v, c.currentTime, t); s.playbackRate.setTargetAtTime(r, c.currentTime, t); }, stop(t = .05) { g.gain.setTargetAtTime(0, c.currentTime, t); setTimeout(() => { try { s.stop(); g.disconnect(); } catch (_) { } }, t * 6000); } }; }
  wind() { if (this.breeze) return; this.breeze = this.loop('wind'); if (this.breeze) this.breeze.set(...(this.air || [.26, 1]), 1.5); }
  // the drill: one recording of it running free, one of it working its way in
  motor() {
    if (!this.ctx || !this.buf.drill) return null; const pan = this.panner({ x: 0, y: 0, z: 0 }, 1.3, 1.5); pan.connect(this.out); const a = this.loop('drill', pan), b = this.loop('drillIn', pan); let j = 1;
    return { set: (rpm, load, p) => { j = lerp(j, load ? rnd(.82, 1.06) : 1, .25); const s = Math.max(.12, .30 + .72 * rpm) * j, on = rpm > .02 ? clamp(rpm * 1.6, 0, 1) : 0; a.set(on * (load ? .7 : 1.55), s * (load ? .80 : 1)); b.set(load ? on * 1.9 : 0, s * .86); this.move(pan, p); }, stop: () => { a.stop(); b.stop(); setTimeout(() => pan.disconnect(), 400); } }; }
  // a falling bomb: the whistle and the roar of its motor, coming from wherever it is
  bomb() { if (!this.ctx || !this.buf.fall) return null; const pan = this.panner({ x: 0, y: 118, z: 0 }, 11, .95, 500); pan.connect(this.out); const a = this.loop('fall', pan), b = this.loop('roar', pan); return { set: (p, k) => { this.move(pan, p); a.set(.15 + 1.1 * k, 1.28 - .5 * k, .08); b.set(1.1, .8 + .35 * k, .08); }, stop: () => { a.stop(.02); b.stop(.05); setTimeout(() => pan.disconnect(), 600); } }; }
  fire(p, v = 1) { if (!this.ctx || !this.buf.burn) return null; const pan = this.panner(p, 2, 1.3); pan.connect(this.out); const a = this.loop('burn', pan), b = this.loop('burn', pan); a.set(1.2 * v, 1, .3); b.set(1.0 * v, .72, .4); return { stop: () => { a.stop(.3); b.stop(.3); setTimeout(() => pan.disconnect(), 2000); } }; }
  // a recording that goes round and round at one place in the world: set(volume, speed), move(place), stop(seconds)
  around(name, p, ref = 2, roll = 1.2) { if (!this.ctx || !this.buf[name] || !this.loops[name]) return null; const pan = this.panner(p, ref, roll, 300); pan.connect(this.out); const l = this.loop(name, pan); return { set: (v, r = 1, t = .1) => l.set(v, r, t), move: q => this.move(pan, q), stop: (t = .3) => { l.stop(t); setTimeout(() => pan.disconnect(), t * 8000); } }; }
  hiss(p) { const l = this.around('hiss', p, 2.2, 1.3); if (l) l.set(.8, 1, .05); return l; }
  // everything goes dull when you are badly hurt or dead
  hush(k) { if (this.lp) this.lp.frequency.setTargetAtTime(20000 * Math.pow(.03, clamp(k, 0, 1)), this.ctx.currentTime, .1); }
}

// ================================================================== voices, the way the Teapot Map does them: each one comes from that player's head, full volume within 2 m and silent past 25 m
export class Voices {
  constructor(snd) { this.s = snd; this.v = new Map(); this.span = [2, 25]; this.vol = 1; }
  // full volume within a metres, silent past b: in the station everybody can hear everybody
  reach(a, b) { this.span = [a, b]; for (const e of this.v.values()) { e.near.refDistance = a; e.near.maxDistance = b; } }
  add(id, stream) {
    this.drop(id); const c = this.s.start(); if (!c) return; try {
      const src = c.createMediaStreamSource(stream), near = c.createPanner(), g = c.createGain(); near.panningModel = 'HRTF'; near.distanceModel = 'linear'; near.refDistance = this.span[0]; near.maxDistance = this.span[1]; near.rolloffFactor = 1; g.gain.value = 0; src.connect(g).connect(near).connect(c.destination);
      // the same voice again, squeezed through a small radio speaker on your own shoulder
      const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), sh = c.createWaveShaper(), rg = c.createGain(), rp = c.createPanner(), cv = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 5) * .7; } sh.curve = cv; hp.type = 'highpass'; hp.frequency.value = 480; lp.type = 'lowpass'; lp.frequency.value = 2700; rg.gain.value = 0; rp.panningModel = 'equalpower'; rp.refDistance = .6; rp.rolloffFactor = .8; src.connect(hp).connect(lp).connect(sh).connect(rg).connect(rp).connect(c.destination);
      const an = c.createAnalyser(); an.fftSize = 512; src.connect(an); this.v.set(id, { src, near, g, rg, rp, an, buf: new Float32Array(512), hold: 0, on: false });
    } catch (_) { } }
  drop(id) { const e = this.v.get(id); if (!e) return; this.v.delete(id); for (const n of [e.src, e.near, e.g, e.rg, e.rp, e.an]) try { n.disconnect(); } catch (_) { } }
  // is this player talking right now?
  loud(e, dt) { e.an.getFloatTimeDomainData(e.buf); let s = 0; for (let i = 0; i < e.buf.length; i++) s += e.buf[i] * e.buf[i]; if (Math.sqrt(s / e.buf.length) > .02) e.hold = .35; else e.hold -= dt; return e.hold > 0; }
  // head(id) -> {p, radio} or null; ear = where your own radio is
  update(dt, head, ear) { let talk = false; const t = this.s.ctx ? this.s.ctx.currentTime : 0; for (const [id, e] of this.v) { const h = head(id); const lv = this.vol * this.s.vol; e.g.gain.setTargetAtTime(h ? lv : 0, t, .05); if (h) this.s.move(e.near, h.p); const on = !!(h && h.radio); if (on !== e.on) { e.on = on; this.s.play(on ? 'radioOn' : 'radioOff', ear, { v: .55, ref: .6, roll: .8 }); } e.rg.gain.setTargetAtTime(on ? .85 * lv : 0, t, .02); this.s.move(e.rp, ear); if (this.loud(e, dt) && on) talk = true; if (on) talk = talk || 'open'; } this.bed(!!talk, ear); return talk; }
  // the quiet rush of an open channel while a teammate holds the button
  bed(on, ear) { const s = this.s; if (on && !this.rush && s.buf.static) { this.pan = s.panner(ear, .6, .8); this.pan.connect(s.out); this.rush = s.loop('static', this.pan); this.rush.set(.10); } if (this.rush) s.move(this.pan, ear); if (!on && this.rush) { this.rush.stop(); this.rush = null; } }
}
