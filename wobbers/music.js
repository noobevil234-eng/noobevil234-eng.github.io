'use strict';
/* The tune. Eight bars at 112 beats a minute (the same beat the "On the beat" blessing counts), worked out note by note when the page starts.
   There are eight layers that always run in step, and the game turns them up and down: plucky in the lobby, airy on the whale, drums and a wobbling bass when it kicks off, synths after dark. */
const TUNE = (() => {
  const RATE = 22050, BPM = 112, S16 = 60 / BPM / 4, BARS = 8, N = Math.round(RATE * S16 * 16 * BARS), T2 = Math.PI * 2, hz = n => 440 * 2 ** ((n - 69) / 12);
  const ROOTS = [45, 41, 36, 43, 45, 41, 38, 40], CHORDS = [[57, 60, 64], [57, 60, 65], [55, 60, 64], [55, 59, 62], [57, 60, 64], [57, 60, 65], [57, 62, 65], [56, 59, 64]];
  let dice = 7; const noise = () => { dice = dice * 16807 % 2147483647; return dice / 1073741823.5 - 1; };
  /* Nothing is worked out straight away: it goes on a list of small jobs, so a phone can do a few at a time. */
  let jobs = []; const later = f => { jobs.push(f); };
  /* Adds a sound that starts at a sixteenth-note position. f(time, sample number) gives the wave. What runs past the end comes back in at the start, so the loop has no seam. */
  const put = (out, at, seconds, f) => later(() => { const from = Math.round(at * S16 * RATE), n = Math.round(seconds * RATE); for (let i = 0; i < n; i++) out[(from + i) % N] += f(i / RATE, i); });
  const saw = p => 2 * (p - Math.floor(p + .5)), swing = k => k + (k % 2 ? .16 : 0);
  /* A filter that can be swept: call it with a sample and how high to let through */
  const filter = (q = .7) => { let a = 0, b = 0; return (x, cut) => { const g = 2 * Math.sin(Math.PI * Math.min(cut, RATE / 6.2) / RATE); b += g * a; const h = x - b - q * a; a += g * h; return b; }; };
  const level = (out, peak) => { later(() => { let m = 0, dc = 0; for (const v of out) dc += v; dc /= out.length; for (let i = 0; i < out.length; i++) { out[i] -= dc; m = Math.max(m, Math.abs(out[i])); } for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] / m * 1.25) / Math.tanh(1.25) * peak; }); return out; };
  const echo = (out, steps, back, times = 3) => { later(() => { const d = Math.round(steps * S16 * RATE), dry = Float32Array.from(out); let k = back; for (let t = 1; t <= times; t++, k *= back) for (let i = 0; i < N; i++) out[(i + d * t) % N] += dry[i] * k; }); return out; };
  const duck = (out, deep) => { later(() => { const beat = S16 * 4 * RATE; for (let i = 0; i < N; i++) { const p = (i % beat) / beat; out[i] *= 1 - deep * Math.exp(-p * 5.5); } }); return out; }; // everything breathes round the kick drum

  const layers = {
    pad() { const out = new Float32Array(N); CHORDS.forEach((c, b) => { for (const n of [...c, c[0] - 12]) for (const [d, side] of [[-.07, 0], [.06, .37]]) { const f = hz(n + d), lp = filter(1.1); put(out, b * 16, S16 * 18.5, t => { const e = Math.min(1, t / .5) * Math.min(1, Math.max(0, (S16 * 18.5 - t) / .55)); return lp(saw(f * t + side), 620 + 420 * Math.sin(T2 * (b * 16 * S16 + t) / (N / RATE) * 2)) * e * .2; }); } }); return level(duck(out, .3), .7); },
    pluck() { // wooden, off the beat
      const out = new Float32Array(N), when = [2, 5, 8, 11, 14]; CHORDS.forEach((c, b) => { when.forEach((k, j) => { const up = j === 3 && b % 2 ? 12 : 0; for (const n of c) { const f = hz(n + 12 + up); put(out, b * 16 + swing(k), .42, t => (Math.sin(T2 * f * t) + .42 * Math.sin(T2 * f * 3.98 * t) * Math.exp(-t * 30) + .16 * Math.sin(T2 * f * 9.8 * t) * Math.exp(-t * 60)) * Math.exp(-t * 11) * Math.min(1, t * 500) * (j % 2 ? .24 : .33)); } }); }); return level(echo(out, 3, .28, 2), .75); },
    bass() { // round and bouncy
      const out = new Float32Array(N), riff = [[0, 0, 2.6], [3, 0, 1.4], [6, 12, 1.6], [8, 0, 1.6], [10, 7, 1.4], [11, 12, 1.2], [14, 10, 1.6]]; ROOTS.forEach((r, b) => riff.forEach(([k, up, l], j) => { const f = hz(r + (up === 10 && [1, 2, 5].includes(b) ? 11 : up)), lp = filter(.55), glide = j ? 0 : .06; put(out, b * 16 + swing(k), l * S16 + .05, t => { const e = Math.min(1, t * 300) * Math.min(1, Math.max(0, (l * S16 + .05 - t) / .05)), g = f * (1 - glide * Math.exp(-t * 40)); return (lp(saw(g * t) * .7 + Math.sign(Math.sin(T2 * g * t)) * .3, 170 + 1500 * Math.exp(-t * 16)) * .75 + Math.sin(T2 * g * t) * .55) * e; }); })); return level(out, .85); },
    drums() {
      const out = new Float32Array(N); for (let b = 0; b < BARS; b++) {
        for (const k of [0, 4, 8, 12]) put(out, b * 16 + k, .32, t => Math.sin(T2 * (46 * t + 7.5 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 11) * 1.15 + noise() * Math.exp(-t * 380) * .3);
        for (const k of [4, 12]) { let hp = 0; put(out, b * 16 + k, .3, t => { const x = noise(); hp = hp * .72 + x * .28; const burst = Math.exp(-t * 190) + (t > .011 ? Math.exp(-(t - .011) * 190) : 0) + (t > .023 ? Math.exp(-(t - .023) * 19) * .75 : 0); return (x - hp) * burst * .55 + Math.sin(T2 * 190 * t) * Math.exp(-t * 34) * .28; }); }
        for (let k = 0; k < 16; k++) { const open = k % 4 === 2; let hp = 0; put(out, b * 16 + swing(k), open ? .17 : .05, t => { const x = noise(); hp = hp * .35 + x * .65; return (x - hp) * Math.exp(-t * (open ? 17 : 85)) * (open ? .42 : k % 2 ? .14 : .22); }); }
        if (b % 4 === 3) for (const [k, f] of [[13, 210], [14, 170], [15, 125]]) put(out, b * 16 + k, .24, t => Math.sin(T2 * (f * t + 3 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 14) * .6);
      } return level(out, .92); },
    lead() { // somebody whistling, not very well
      const out = new Float32Array(N), song = [[76, 4], [74, 2], [72, 2], [69, 6], [72, 2], [72, 4], [69, 2], [72, 2], [77, 4], [76, 2], [74, 2], [76, 6], [79, 2], [76, 4], [72, 4], [74, 6], [71, 2], [67, 4], [71, 2], [74, 2], [76, 4], [74, 2], [72, 2], [69, 6], [72, 2], [72, 4], [74, 2], [76, 2], [77, 4], [81, 4], [81, 6], [77, 2], [74, 4], [77, 4], [76, 8], [80, 2], [76, 2], [71, 4]];
      let at = 0, was = 76, ph = 0; for (const [n, l] of song) { const s = l * S16, from = was; put(out, swing(at), s * .96 + .06, (t, i) => { if (!i) ph = 0; const slide = Math.exp(-t * 34), note = n + (from - n) * slide + Math.sin(T2 * 5.6 * t) * .16 * Math.min(1, t * 3.2), e = Math.min(1, t * 45) * Math.min(1, Math.max(0, (s * .96 + .06 - t) / .07)); ph += hz(note) / RATE; return (Math.sin(T2 * ph) + .18 * Math.sin(T2 * ph * 2) + .05 * Math.sin(T2 * ph * 3) + noise() * .025) * e * .5; }); was = n; at += l; } return level(echo(out, 3, .3, 3), .62); },
    arp() { // after dark
      const out = new Float32Array(N), walk = [0, 1, 2, 3, 2, 1, 3, 4, 2, 3, 1, 2, 4, 3, 2, 1]; for (let k = 0; k < BARS * 16; k++) { const c = CHORDS[k >> 4], j = walk[k % 16], n = c[j % 3] + 12 * Math.floor(j / 3) + 12, f = hz(n), lp = filter(.32), open = 900 + 2100 * (.5 - .5 * Math.cos(T2 * k / (BARS * 16))); put(out, k, .24, t => lp((saw(f * t) + saw(f * 1.006 * t + .3)) * .5, 260 + open * Math.exp(-t * 13)) * Math.exp(-t * 9) * Math.min(1, t * 400) * (k % 4 ? .75 : 1)); } return level(echo(out, 3, .42, 4), .66); },
    fight() { // the wobble in Wobbers VR
      const out = new Float32Array(N), rate = [4, 4, 6, 8, 4, 3, 6, 16]; ROOTS.forEach((r, b) => { const f = hz(r), lp = filter(.24), hits = b % 2 ? [[0, 5.6], [6, 9.8]] : [[0, 11.6], [12, 3.7]]; for (const [k, l] of hits) put(out, b * 16 + k, l * S16, t => { const p = (k * S16 + t) / (S16 * 16) * rate[b], w = .5 - .5 * Math.cos(T2 * p), e = Math.min(1, t * 200) * Math.min(1, Math.max(0, (l * S16 - t) / .02)), x = saw(f * t) * .5 + saw(f * 1.008 * t + .2) * .5 + Math.sign(Math.sin(T2 * f * 2 * t)) * .22; return Math.tanh(lp(x, 90 + 2300 * w * w) * 2.6) * e * .7 + Math.sin(T2 * f * t) * e * .5; }); });
      for (let b = 0; b < BARS; b++) for (const k of b % 4 === 3 ? [4, 10, 12, 13, 14, 15] : [4, 12]) { let hp = 0; put(out, b * 16 + k, .22, t => { const x = noise(); hp = hp * .6 + x * .4; return ((x - hp) * Math.exp(-t * 20) * .75 + Math.sin(T2 * (185 * t + 2 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 22) * .7) * (k > 12 ? .8 : 1); }); } return level(out, .82); },
    choir() { // big open voices, for the sky
      const out = new Float32Array(N), vowel = [[560, 1], [1000, .55], [2500, .14]]; CHORDS.forEach((c, b) => { for (const n of [c[0], c[2], c[1] + 12, ROOTS[b] + (ROOTS[b] < 41 ? 12 : 0)]) for (const d of [-.09, .08]) { const f = hz(n + d), wave = new Float32Array(2049), L = S16 * 18; for (let h = 1; h < 14; h++) { const F = f * h, a = vowel.reduce((q, [c0, g]) => q + g * Math.exp(-(((F - c0) / (c0 * .2 + 60)) ** 2)), 0) / Math.sqrt(h) + .1 / h; for (let i = 0; i <= 2048; i++) wave[i] += Math.sin(T2 * h * i / 2048) * a; }
        put(out, b * 16, L, t => { const e = Math.min(1, t / .7) * Math.min(1, Math.max(0, (L - t) / .8)), v = f * t + .0035 * f / 5.2 * Math.sin(T2 * 5.2 * t + d * 40) / T2 * Math.min(1, t) + 1, x = (v - Math.floor(v)) * 2048, i = x | 0; return (wave[i] + (wave[i + 1] - wave[i]) * (x - i)) * e * .1; }); } }); return level(echo(out, 6, .35, 3), .7); }
  };
  /* A layer as { out, jobs }: do the jobs in order and the sound is in out. */
  const make = name => { jobs = []; const out = layers[name](); return { out, jobs }; };
  return { RATE, N, seconds: N / RATE, names: ['bass', 'drums', 'pluck', 'lead', 'pad', 'choir', 'arp', 'fight'], make };
})();

const music = {
  on: true, gains: {}, sources: [], bus: null, start_: 0, rate: 1, heat: 0,
  begin() {
    if (this.bus || !audio) return; this.bus = audio.createGain(); this.bus.gain.value = this.on ? 1 : 0; this.bus.connect(audio.out); this.t0 = audio.currentTime + .05; let k = 0, now_ = null;
    const next = () => { // a few milliseconds at a time, so nothing stutters
      if (!audio) return; if (!now_) { if (k >= TUNE.names.length) return; now_ = { name: TUNE.names[k++] }; Object.assign(now_, TUNE.make(now_.name)); now_.n = 0; }
      const until = performance.now() + 5; while (now_.n < now_.jobs.length && performance.now() < until) now_.jobs[now_.n++](); if (now_.n >= now_.jobs.length) { this.add(now_.name, now_.out); now_ = null; } setTimeout(next, 8); };
    setTimeout(next, 250);
  },
  add(name, wave) {
    const b = audio.createBuffer(1, wave.length, TUNE.RATE), g = audio.createGain(), s = audio.createBufferSource(); b.getChannelData(0).set(wave); g.gain.value = 0; s.buffer = b; s.loop = true; s.playbackRate.value = this.rate; s.connect(g); g.connect(this.bus); const now = audio.currentTime + .03;
    s.start(now, Math.max(0, now - this.t0) % TUNE.seconds); this.gains[name] = g; this.sources.push(s);
  },
  toggle() { this.on = !this.on; try { localStorage.setItem('wobbly-music', this.on ? 'on' : 'off'); } catch { /* private window */ } if (this.bus) this.bus.gain.setTargetAtTime(this.on && !muted ? 1 : 0, audio.currentTime, .08); return this.on; },
  /* How loud each layer should be right now */
  mix(m) {
    const off = { pad: 0, pluck: 0, bass: 0, drums: 0, lead: 0, arp: 0, fight: 0, choir: 0 }, v = o => ({ ...off, ...o }); if (['title', 'lobby', 'count', 'store'].includes(app.mode) || !m || m.demo) return v({ pluck: .5, bass: .5, drums: .42, lead: app.mode === 'title' || app.mode === 'count' ? .3 : .2, pad: .22 });
    const you = m.player; if (app.paused) return v({ pad: .22, pluck: .16 }); if (m.over) return m.over.place === 1 ? v({ pluck: .5, bass: .55, drums: .55, lead: .42, arp: .3, choir: .26 }) : v({ pad: .3, choir: .2 });
    if (you.how === 6) return v({ choir: .5, pad: .3, drums: .3, arp: .3, bass: .26 }); if (you.trying && you.trying.scene) return v({ fight: .36, drums: .5, arp: .45 }); if (!you.landed && !this.heat) return v({ choir: .42, pad: .28, arp: .2 }); if (!you.alive) return v({ pad: .3, bass: .15 });
    const h = this.heat, n = render.day.night, end = m.step >= 4 ? .3 : 0; return v({ pad: mix(.2, .1, h) + n * .08, pluck: mix(.2, .06, h) * (1 - n), bass: mix(.14, .42, h) + end, drums: mix(.05, .5, h) + n * .12 + end * .6, arp: n * mix(.26, .36, h) + end * .4, fight: h * .4, choir: m.giant && m.giant.up ? .22 : 0 });
  },
  tend(dt) {
    if (!this.bus) return; const m = app.match, you = m && !m.demo && m.player, now = audio.currentTime; if (you) { const G = m.giant, near = G && G.up && len(sub(G.where, you.pos)) < 60, hot = near || you.quiet < 5 || (m.fighting && m.noise && m.now - m.noise.at < 3 && len(sub(m.noise.p, you.pos)) < 42) || !!m.coming; this.heat = moveTo(this.heat, hot ? 1 : 0, dt * (hot ? 1.1 : .22)); } else this.heat = 0;
    if (now < (this.nextMix || 0)) { /* not yet */ } else { this.nextMix = now + .12; const want = this.mix(m); for (const k in this.gains) this.gains[k].gain.setTargetAtTime(want[k] * .64, now, want[k] > this.gains[k].gain.value ? .25 : .6); this.bus.gain.setTargetAtTime(this.on && !muted ? 1 : 0, now, .08); }
    // Slow motion slows the tune as well. Otherwise it leans a little to stay on the match's beat.
    const slow = m && m.show && (app.mode === 'play' || app.mode === 'over') ? m.show.k || 1 : 1; let rate = slow > .98 ? 1 : slow; this.phase = (this.phase || 0) + dt * this.rate; if (rate === 1 && you && m.playing) { let e = (this.phase - m.now) / BEAT; e -= Math.round(e); rate = 1 - clamp(e * .12, -.03, .03); } if (Math.abs(rate - this.rate) > .002) { this.rate = rate; for (const s of this.sources) s.playbackRate.setTargetAtTime(rate, now, .03); }
  }
};
try { music.on = typeof localStorage === 'undefined' || localStorage.getItem('wobbly-music') !== 'off'; } catch { /* private window */ }
