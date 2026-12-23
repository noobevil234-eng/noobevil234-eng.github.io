'use strict';
/* Sound, controls, what's on the screen, and the loop that runs it all. */
const $ = id => document.getElementById(id);

/* ---------------- sound ----------------
   Guns are real recordings (sounds.js). The little pops, thuds and beeps are made here. */
let audio = null, buffers = {}, muted = false, playing = 0;
function startAudio() {
  if (audio) { audio.resume && audio.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { audio = new AC(); } catch { return; }
  const make = (seconds, f) => { const n = Math.floor(audio.sampleRate * seconds), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = clamp(f(k / audio.sampleRate), -1, 1); return b; };
  const noise = () => Math.random() * 2 - 1; let low = 0;
  buffers = {
    click: make(.05, t => noise() * Math.exp(-t * 180) * .5),
    pop: make(.12, t => Math.sin(TAU * (420 - 1500 * t) * t) * Math.exp(-t * 38) * .8),
    beep: make(.16, t => Math.sin(TAU * 620 * t) * Math.exp(-t * 16) * .5),
    thud: make(.25, t => (Math.sin(TAU * 62 * t) + noise() * .25) * Math.exp(-t * 20) * .9),
    step: make(.09, t => { low = mix(low, noise(), .22); return low * 2.2 * Math.exp(-t * 42) * Math.min(1, t * 400); }),
    pew: make(.2, t => { const f = 1500 * Math.exp(-t * 13) + 190; return (Math.sin(TAU * f * t) + .35 * Math.sign(Math.sin(TAU * f * 1.5 * t))) * Math.exp(-t * 15) * .6; }), // somebody saying "pew"
    spray: make(.22, t => { low = mix(low, noise(), .5); return (noise() - low) * .5 * Math.sin(Math.min(1, t / .22) * Math.PI); }),
    slam: make(.8, t => { low = mix(low, noise(), .06); return Math.sin(TAU * (30 * t + 9 * (1 - Math.exp(-t * 16)))) * Math.exp(-t * 6) * .95 + low * 5 * Math.exp(-t * 5.5); }),
    whoosh: make(.42, t => { const k = t / .42; low = mix(low, noise(), .06 + .3 * Math.sin(k * Math.PI)); return low * 1.7 * Math.sin(k * Math.PI) ** 2; }),
    boing: make(.32, t => Math.sin(TAU * (210 * t + 16 * Math.sin(t * 58) * Math.exp(-t * 9))) * Math.exp(-t * 11) * .6),
    bless: make(.75, t => [523, 659, 784, 1047].reduce((a, f, k) => a + (t > k * .075 ? Math.sin(TAU * f * (t - k * .075)) * Math.exp(-(t - k * .075) * 6) : 0), 0) * .3),
    curse: make(.85, t => [311, 294, 220].reduce((a, f, k) => a + (t > k * .17 ? Math.sign(Math.sin(TAU * (f + 5 * Math.sin(t * 34)) * (t - k * .17))) * Math.exp(-(t - k * .17) * 5) : 0), 0) * .17),
    hic: make(.13, t => Math.sin(TAU * (330 * t + 2300 * t * t)) * Math.sin(Math.min(1, t / .13) * Math.PI) * .7),
    knock: make(.09, t => (Math.sin(TAU * 190 * t) + noise() * .5) * Math.exp(-t * 60) * .7),
    crack: make(.3, t => { low = mix(low, noise(), .35); const k = t < .03 ? 1 : t < .09 ? .5 : .28; return (low * 2.4 + (Math.random() < .012 ? noise() * 1.6 : 0)) * k * Math.exp(-t * 9); }), // boards splitting
    crash: make(.75, t => { low = mix(low, noise(), .2); return (low * 2.6 * Math.exp(-t * 7) + Math.sin(TAU * 70 * t) * Math.exp(-t * 16) * .7 + (Math.random() < .02 * Math.exp(-t * 3) ? noise() * 1.5 : 0)) * .9; }),
    cannon: make(1.1, t => { low = mix(low, noise(), .05); return Math.sin(TAU * (34 * t + 14 * (1 - Math.exp(-t * 14)))) * Math.exp(-t * 4.5) + low * 6 * Math.exp(-t * 5); }),
    splash: make(.8, t => { low = mix(low, noise(), .12 + .3 * Math.exp(-t * 5)); return low * 2.4 * Math.exp(-t * 4.5) * Math.min(1, t * 60); }),
    squash: make(.5, t => { low = mix(low, noise(), .12); return (Math.sin(TAU * (150 - 190 * t) * t) * .7 + low * 2) * Math.exp(-t * 9); }),
    zip: make(.24, t => { low = mix(low, noise(), .7); return (Math.sin(TAU * 470 * t) * .12 + (noise() - low) * .3) * Math.sin(Math.min(1, t / .24) * Math.PI); }),
    whale: make(3.1, t => { const k = t / 3.1, f = 150 + 120 * Math.sin(k * 5.2) * Math.exp(-k * .8) + 210 * Math.max(0, k - .55), e = Math.sin(Math.min(1, k) * Math.PI) ** .7; low = low + TAU * f / audio.sampleRate; return (Math.sin(low + .9 * Math.sin(low * .5)) * .6 + Math.sin(low * 2.01) * .22 + Math.sin(low * 3.02) * .08) * e * (.82 + .18 * Math.sin(TAU * 6 * t)); }), // whale song
    giant: (low = 0, make(1.7, t => { const k = t / 1.7, f = 62 + 34 * Math.sin(k * Math.PI) - 18 * k, e = Math.min(1, t * 9) * Math.min(1, (1.7 - t) * 3), wah = .35 + .65 * Math.sin(k * Math.PI) ** 2; low += f / audio.sampleRate; const p = low % 1, x = (p < .5 ? 1 : -1) * .4 + (2 * p - 1) * .6; return (x * wah + Math.sin(TAU * low * 5) * .28 * wah + noise() * .06) * e * .8; })), // "WOOOAH"
    raspberry: (low = 0, make(2.5, t => { const k = t / 2.5, f = 96 + 150 * k * k + 22 * Math.sin(t * 37) + 9 * noise(); low += f / audio.sampleRate; const p = low % 1; return ((p < .32 ? 1 : -.45) * (.55 + .45 * Math.sin(t * 61)) * .6 + noise() * .22) * Math.min(1, t * 30) * Math.min(1, (2.5 - t) * 5); })),
    thoomp: (low = 0, make(.55, t => { low = mix(low, noise(), .1); return Math.sin(TAU * (58 * t + 11 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 11) + low * 3.4 * Math.exp(-t * 6) * Math.min(1, t * 60); })),
    squeak: make(.34, t => { const a = t < .11 ? t : t - .13, on = t < .11 || t > .13, f = t < .11 ? 1150 + 8200 * a : 1750 - 3300 * a; return on ? (Math.sin(TAU * f * a) * .7 + Math.sin(TAU * f * 2 * a) * .16) * Math.min(1, a * 260) * Math.exp(-a * (t < .11 ? 9 : 14)) : 0; }), // a toy hammer
    clang: make(.6, t => (Math.sin(TAU * 1310 * t) * .5 + Math.sin(TAU * 2067 * t) * .36 + Math.sin(TAU * 3391 * t) * .22 + noise() * Math.exp(-t * 90) * .5) * Math.exp(-t * 9) * .7),
    zing: make(.4, t => (noise() * .3 + Math.sin(TAU * (900 * t + 2600 * t * t)) * .4) * Math.exp(-t * 8) * Math.min(1, t * 200)),
    gong: make(2.2, t => [98, 147, 196, 311, 415].reduce((a, f, k) => a + Math.sin(TAU * f * t + Math.sin(TAU * 3 * t) * .3) * Math.exp(-t * (1.6 + k * .7)) / (1 + k * .4), 0) * .42 * Math.min(1, t * 60)),
    disco: make(3.6, t => { const b = 60 / 112, n = Math.floor(t / (b / 4)), p = t % (b / 4), q = t % b, note = [45, 57, 45, 57, 48, 60, 48, 60, 50, 62, 50, 62, 52, 64, 55, 67][n % 16], f = 440 * 2 ** ((note - 69) / 12), stab = [57, 60, 64, 67].reduce((a, m) => a + Math.sign(Math.sin(TAU * 440 * 2 ** ((m + 12 - 69) / 12) * t)), 0) / 4; return (Math.sin(TAU * (48 * q + 6 * (1 - Math.exp(-q * 40)))) * Math.exp(-q * 13) * .8 + (2 * (f * t % 1) - 1) * Math.exp(-p * 13) * .3 + stab * .22 * ((n % 8 === 2 || n % 8 === 5) ? Math.exp(-p * 12) : 0) + noise() * .16 * Math.exp(-Math.abs(((t + b / 2) % b)) * 40)) * Math.min(1, (3.6 - t) * 6) * .85; }), // a bit of disco
    drum: make(.2, t => Math.sin(TAU * (48 * t + 5 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 17)),
    soul: (low = 0, make(.9, t => { const k = t / .9, f = 360 + 210 * Math.sin(k * 2.6) + 14 * Math.sin(t * 38); low += f / audio.sampleRate; return (Math.sin(TAU * low) * .6 + Math.sin(TAU * low * 2) * .12 + noise() * .05) * Math.sin(k * Math.PI) ** 1.4 * .6; })), // "ooOOoo"
    slurp: (low = 0, make(.5, t => { const k = t / .5; low = mix(low, noise(), .12 + k * .4); return low * 2.2 * (.5 + .5 * Math.sin(TAU * (26 + 30 * k) * t)) * Math.sin(k * Math.PI) ** .6; })),
    yell: (low = 0, make(.62, t => { const k = t / .62, f = (250 + 130 * Math.sin(k * 2.7)) * (1 + .02 * Math.sin(t * 50)); low += f / audio.sampleRate; let s = 0; for (let h = 1; h < 15; h++) { const q = h * f, a = Math.exp(-(((q - 760) / 260) ** 2)) + .7 * Math.exp(-(((q - 1250) / 260) ** 2)) + .3 * Math.exp(-(((q - 2600) / 500) ** 2)) + .06; s += Math.sin(TAU * low * h) * a; } return s * .34 * Math.min(1, t * 22) * Math.min(1, (.62 - t) * 7); })), // "WAAAH!"
    dash: (low = 0, make(.5, t => { low = mix(low, noise(), .1 + .3 * Math.exp(-t * 6)); return low * 2.8 * Math.exp(-t * 5) + Math.sign(Math.sin(TAU * (980 * t - 1100 * t * t))) * .14 * Math.exp(-t * 9); })),
    honk: (low = 0, make(.42, t => { const f = 233 * (1 + .012 * Math.sin(t * 40)) * (t < .04 ? .85 : 1); low += f / audio.sampleRate; let s = 0; for (let h = 1; h < 10; h++) s += Math.sin(TAU * low * h) / h ** .7 * (h === 3 || h === 4 ? 1.5 : 1); return Math.tanh(s * .6) * .5 * Math.min(1, t * 60) * Math.min(1, (.42 - t) * 14); })),
    quack: (low = 0, make(.24, t => { const f = 330 - 420 * t; low += f / audio.sampleRate; let s = 0; for (let h = 1; h < 16; h++) s += Math.sin(TAU * low * h) * (Math.exp(-(((h * f - 1150) / 420) ** 2)) + .5 * Math.exp(-(((h * f - 2500) / 500) ** 2)) + .08); return s * .42 * Math.min(1, t * 70) * Math.exp(-t * 9); })),
    popper: make(.3, t => noise() * Math.exp(-t * 70) * .9 + (Math.random() < .05 ? noise() : 0) * Math.exp(-t * 9) * .6 + Math.sin(TAU * (700 * t - 900 * t * t)) * Math.exp(-t * 30) * .4),
    ding: make(.7, t => (Math.sin(TAU * 1760 * t) + .4 * Math.sin(TAU * 4400 * t)) * Math.exp(-t * 7) * .4),
    punch: make(.22, t => { low = mix(low, noise(), .3); return (Math.sin(TAU * (95 * t + 5 * (1 - Math.exp(-t * 60)))) * Math.exp(-t * 22) + low * 3 * Math.exp(-t * 60)) * 1.1; }),
    slap: make(.16, t => noise() * Math.exp(-t * 55) * (t < .004 ? t * 250 : 1) + Math.sin(TAU * 240 * t) * Math.exp(-t * 40) * .4),
    siren: (low = 0, make(1.5, t => { const f = 420 + 330 * Math.sin(Math.min(1, t / 1.1) * Math.PI / 2) + 12 * Math.sin(t * 40); low += f / audio.sampleRate; return ((low % 1) * 2 - 1) * .22 * Math.min(1, t * 8) * Math.min(1, (1.5 - t) * 5) + Math.sin(TAU * low) * .25 * Math.min(1, (1.5 - t) * 5); })),
    whistle: (low = 0, make(1.05, t => { low += (2100 - 1350 * (t / 1.05) ** 1.3) / audio.sampleRate; return Math.sin(TAU * low) * .3 * Math.min(1, t * 6) * (t / 1.05); })),
    hole: (low = 0, make(2.6, t => { const k = t / 2.6; low += (46 + 120 * k * k) / audio.sampleRate; return (Math.sin(TAU * low) * .55 + ((low * 2.01 % 1) - .5) * .35 + noise() * .1 * k) * Math.min(1, t * 5) * Math.min(1, (2.6 - t) * 9); })),
    ping: make(.3, t => (Math.sin(TAU * 3150 * t) * .4 + Math.sin(TAU * 4720 * t) * .25 + noise() * Math.exp(-t * 160) * .5) * Math.exp(-t * 17)), // the pin
    grab: make(.14, t => { low = mix(low, noise(), .3); return (low * 2.4 * Math.exp(-t * 45) + Math.sin(TAU * 130 * t) * Math.exp(-t * 34) * .5); }),
    engine: (low = 0, make(1, t => { const p = t * 44 % 1, q = t * 22 % 1; low = mix(low, Math.random() * 2 - 1, .3); return ((p < .3 ? 1 - p * 5 : -.25 * (1 - p)) * .42 + (q < .16 ? .4 : 0) + low * .3 * (1 - p)) * .75; })), // goes round and round
    starter: make(.7, t => { low = mix(low, noise(), .3); const on = t < .34; return on ? (Math.sign(Math.sin(TAU * 17 * t)) * .5 + .5) * low * 1.7 : (Math.sin(TAU * (60 * t + 20 * t * t)) * .5 + low * .8) * Math.min(1, (t - .34) * 14) * Math.min(1, (.7 - t) * 5); }),
    skid: make(.42, t => { low = mix(low, noise(), .5); return (Math.sin(TAU * (760 + 70 * Math.sin(t * 90)) * t) * .2 + (noise() - low) * .16 + low * .3) * Math.sin(Math.min(1, t / .42) * Math.PI) * .8; }),
    horn: make(.5, t => { const on = t < .17 || (t > .25 && t < .46); return on ? (Math.sign(Math.sin(TAU * 392 * t)) + Math.sign(Math.sin(TAU * 494 * t))) * .16 : 0; }), // meep meep
    coin: make(.42, t => (Math.sin(TAU * (t < .08 ? 988 : 1319) * t) + .3 * Math.sin(TAU * (t < .08 ? 1976 : 2637) * t)) * Math.exp(-Math.max(0, t - .08) * 11) * .45)
  };
  low = 0; audio.out = audio.createDynamicsCompressor(); audio.out.threshold.value = -14; audio.out.ratio.value = 6; audio.out.connect(audio.destination);
  for (const name in SOUNDS) {
    const text = atob(SOUNDS[name]), bytes = new Uint8Array(text.length); for (let k = 0; k < text.length; k++) bytes[k] = text.charCodeAt(k);
    const done = b => { const d = b.getChannelData(0); let k = 0; while (k < d.length && Math.abs(d[k]) < .02) k++; b.lead = Math.max(0, k / b.sampleRate - .002); buffers[name] = b; }; // skip the silence that MP3s start with
    try { const p = audio.decodeAudioData(bytes.buffer, done, () => {}); if (p && p.catch) p.catch(() => {}); } catch { /* that one stays silent */ }
  }
  music.begin();
}
function sound(name, at, pitch = 1, volume = 1, wait = 0) {
  if (!audio || muted || !buffers[name] || playing > 28) return;
  const you = app.mode === 'play' || app.mode === 'over' ? app.match.player : null;
  if (at && !you) return;                       // the title screen's brawl is silent
  const d = at ? sub(at, you.eye()) : [0, 0, 0], far = len(d); if (far > 190) return;
  const src = audio.createBufferSource(), gain = audio.createGain(), b = buffers[name]; src.buffer = b; src.playbackRate.value = pitch;
  gain.gain.value = volume * .62 / (1 + (far / 13) ** 1.35); let tail = gain; src.connect(gain);
  if (far > 14) { const dull = audio.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 14000 * Math.exp(-far / 48) + 500; gain.connect(dull); tail = dull; } // far shots are a dull thump, and arrive late
  if (audio.createStereoPanner) { const pan = audio.createStereoPanner(); pan.pan.value = far > .8 && you ? clamp(dot(qrot(you.view(), [1, 0, 0]), d) / far, -1, 1) * .8 : 0; tail.connect(pan); tail = pan; }
  tail.connect(audio.out); playing++; src.onended = () => { playing--; }; src.start(audio.currentTime + wait + far / 340, b.lead || 0);
}
const buzz = (ms, strong = .5) => { if (vr.on) return vr.buzz(ms, strong); try { if (input.touch && navigator.vibrate) navigator.vibrate(ms); } catch { /* not allowed here */ } };

/* ---------------- controls ---------------- */
const input = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, jump: false, run: false, reload: false, grab: false, drop: false, nade: false, aim: false, flick: false, shout: false, stow: false, sling: false, runes: [false, false, false], touch: false };
const keys = new Set();
const screen_ = { tall: false, wide: .5 }; // the shape of the picture: wide = how far to the side you can see, one metre ahead
function readKeys() {
  if (input.touch || vr.on) return;
  const k = (...c) => c.some(x => keys.has(x)) ? 1 : 0;
  input.moveX = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'); input.moveY = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
  const l = Math.hypot(input.moveX, input.moveY); if (l > 1) { input.moveX /= l; input.moveY /= l; }
  input.run = !!k('ShiftLeft', 'ShiftRight'); input.jump = !!k('Space');
}
function letGo() { keys.clear(); Object.assign(input, { moveX: 0, moveY: 0, fire: false, jump: false, run: false, aim: false }); fingers.clear(); restStick(); $('fire').classList.remove('on'); }

const fingers = new Map(); // pointer id -> what that finger is doing
function setTouch(on) { if (input.touch !== on) { input.touch = on; document.body.classList.toggle('touch', on); } }
function restStick() { const s = $('stick'); s.style.left = s.style.top = ''; s.firstElementChild.style.transform = ''; s.classList.remove('on'); }

function bindControls() {
  const view = $('view'), stick = $('stick'), nub = stick.firstElementChild;
  const playing = () => app.mode === 'play' && !app.paused;
  view.addEventListener('pointerdown', e => {
    if (!playing()) return;
    if (!app.match.player.alive && !app.match.player.trying) { app.watch = nextFriend(app.watch); return; } // tap to watch someone else
    e.preventDefault(); setTouch(e.pointerType !== 'mouse');
    if (e.pointerType === 'mouse') {
      if (e.button === 2) { input.aim = true; return; } if (document.pointerLockElement === view) { if (e.button === 0) input.fire = true; return; }
      catchMouse();
      fingers.set(e.pointerId, { kind: 'mouse', x: e.clientX, y: e.clientY }); input.fire = !!app.dragAim; app.dragAim = true;
      return;
    }
    try { view.setPointerCapture(e.pointerId); } catch { /* finger already gone */ }
    const box = view.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const moving = [...fingers.values()].some(f => f.kind === 'move');
    if (x < box.width * .45 && !moving) {
      const m = 62; fingers.set(e.pointerId, { kind: 'move', x: Math.max(m, x), y: Math.min(box.height - m, y) });
      stick.style.left = Math.max(m, x) + 'px'; stick.style.top = Math.min(box.height - m, y) + 'px'; stick.classList.add('on');
    } else fingers.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY });
  });
  const turn = (f, e, k) => { input.lookX += (e.clientX - f.x) * k; input.lookY += (e.clientY - f.y) * k * .85; f.x = e.clientX; f.y = e.clientY; };
  addEventListener('pointermove', e => {
    if (document.pointerLockElement === view) { if (playing()) { input.lookX += clamp(e.movementX, -150, 150) * .0022; input.lookY += clamp(e.movementY, -150, 150) * .0022; } return; }
    const f = fingers.get(e.pointerId); if (!f || !playing()) return;
    if (f.kind === 'move') {
      const box = view.getBoundingClientRect(); let dx = e.clientX - box.left - f.x, dy = e.clientY - box.top - f.y; const d = Math.hypot(dx, dy), R = 46;
      if (d > R) { dx *= R / d; dy *= R / d; }
      nub.style.transform = `translate(${dx}px,${dy}px)`;
      const dead = d < 7; input.moveX = dead ? 0 : dx / R; input.moveY = dead ? 0 : -dy / R; input.run = d > R * 1.15;
    } else turn(f, e, f.kind === 'mouse' ? .004 : .0058);
  });
  const up = e => {
    const f = fingers.get(e.pointerId);
    if (e.pointerType === 'mouse') { if (e.button === 2) { input.aim = false; return; } input.fire = false; fingers.delete(e.pointerId); return; }
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.kind === 'move') { input.moveX = input.moveY = 0; input.run = false; restStick(); }
    if (f.kind === 'fire') { input.fire = false; $('fire').classList.remove('on'); }
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);

  // The fire button also turns the view while you hold it, so one thumb can aim and shoot.
  $('fire').addEventListener('pointerdown', e => { e.preventDefault(); setTouch(e.pointerType !== 'mouse'); try { $('fire').setPointerCapture(e.pointerId); } catch { /* ok */ } fingers.set(e.pointerId, { kind: 'fire', x: e.clientX, y: e.clientY }); input.fire = true; $('fire').classList.add('on'); });
  const hold = (id, name) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); input[name] = true; }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { input[name] = false; }); };
  hold('jump', 'jump');
  $('gun').addEventListener('pointerdown', e => { e.preventDefault(); input.reload = true; });
  $('grab').addEventListener('pointerdown', e => { e.preventDefault(); input.grab = true; });
  $('nade').addEventListener('pointerdown', e => { e.preventDefault(); input.nade = true; });
  $('flick').addEventListener('pointerdown', e => { e.preventDefault(); input.flick = true; }); $('stow').addEventListener('pointerdown', e => { e.preventDefault(); input.stow = true; }); $('sling').addEventListener('pointerdown', e => { e.preventDefault(); input.sling = true; });
  $('aim').addEventListener('pointerdown', e => { e.preventDefault(); input.aim = !input.aim; });
  for (const k of [0, 1, 2]) $('rune' + k).addEventListener('pointerdown', e => { e.preventDefault(); input.runes[k] = true; });

  addEventListener('keydown', e => {
    if (app.mode === 'play' && !app.paused && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat || e.target.tagName === 'INPUT') return;
    if (playing()) setTouch(false);
    keys.add(e.code);
    if (e.code === 'KeyE') input.grab = true;
    if (e.code === 'KeyQ') input.nade = true; if (e.code === 'KeyF') input.shout = true; if (e.code === 'KeyB') input.flick = true; if (e.code === 'KeyX') input.stow = true; if (e.code === 'KeyT') input.sling = true; if (/^Digit[123]$/.test(e.code)) input.runes[e.code[5] - 1] = true; if (e.code === 'KeyC') input.aim = !input.aim;
    if (e.code === 'KeyG') input.drop = true;
    if (e.code === 'KeyV' && app.mode === 'play') look3(!app.third);
    if (e.code === 'KeyR') input.reload = true;
    if (e.code === 'KeyM' || e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); openChart(!app.chart); }
    if ((e.code === 'Escape' || e.code === 'KeyP') && app.mode === 'play') { if (app.chart) openChart(false); else pause(!app.paused); } if (e.code === 'Escape' && app.mode === 'store') lobby.back();
    if (e.code === 'Enter' && app.mode === 'over' && app.match.now - app.match.over.at > 1) lobby.open();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.mode === 'play') pause(true); });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && playing() && app.locked) pause(true); app.locked = !!document.pointerLockElement; });
  for (const t of ['touchmove', 'gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(t, e => { if (!e.target.closest || !e.target.closest('.panel')) e.preventDefault(); }, { passive: false });
  $('play').addEventListener('click', () => { startAudio(); lobby.open(); }); for (const id of ['again', 'quit', 'home']) $(id).addEventListener('click', () => lobby.open());
  $('pause').addEventListener('click', () => pause(true)); $('resume').addEventListener('click', () => { pause(false); catchMouse(); });
  $('mini').addEventListener('click', () => openChart(!app.chart)); bag.bind();
  for (const id of ['vr', 'vr2']) $(id).addEventListener('click', () => { startAudio(); vr.enter(); });
  $('look').addEventListener('click', () => look3(!app.third)); look3(app.third);
  $('mute').addEventListener('click', () => { muted = !muted; $('mute').textContent = muted ? 'Sound on' : 'Sound off'; }); const tune = () => { $('tune').textContent = music.on ? 'Music off' : 'Music on'; }; $('tune').addEventListener('click', () => { music.toggle(); tune(); }); tune();
}

/* ---------------- screens ---------------- */
const app = { mode: '', chart: false, mapped: 0, match: null, paused: false, time: 0, orbit: 0, dragAim: false, locked: false, name: '', watch: null, count: 0, go: null, third: true, quake: 0 };
{
  let saved = ''; try { saved = cleanName(localStorage.getItem('wobbly-name')); } catch { /* private window */ }
  try { app.third = localStorage.getItem('wobbly-look') !== 'eyes'; } catch { /* private window */ }
  app.name = saved || pick(['Wobbler', 'Floppy', 'Bouncer', 'Tumbler', 'Jiggler']) + ' ' + (10 + Math.floor(Math.random() * 90));
}
/* See yourself from behind, or look through your own eyes. */
function look3(on) { app.third = on; put('look', 'text', on ? 'Look through my eyes' : 'See myself'); try { localStorage.setItem('wobbly-look', on ? 'behind' : 'eyes'); } catch { /* private window */ } }
function openChart(on) { const you = app.match && app.match.player, was = app.chart; app.chart = !!on && app.mode === 'play' && !vr.on; $('chart').hidden = !app.chart; if (app.chart) { bag.picked = -1; bag.key = ''; app.mapped = -1; letGo(); if (app.locked) freeMouse(); if (you) tips.learn('pack'); sound('RifleReload', null, .9, .35); } else if (was && app.mode === 'play' && !app.paused && !input.touch && !vr.on && you && you.alive) catchMouse(); }
function show(mode) { if (mode === 'lobby' && app.match) app.match.clear(); app.mode = mode; document.body.dataset.mode = mode; app.paused = false; delete document.body.dataset.paused; letGo(); openChart(false); if (mode === 'lobby') net.set({ g: null, q: null, h: null, w: null, go: null, c: null, n: null, p: null, x: null, y: null, z: null }); for (const k of [0, 1, 2]) input.runes[k] = false; if (mode !== 'title') freeMouse(); }
function play() {
  const go = app.go; input.aim = false; app.dragAim = false; app.watch = null; app.quake = 0; if (app.match) app.match.clear();
  app.match = new Match({ ...go, me: net.me || 'me' }); if (vr.on) vr.settle(); show('play'); party.ready = false; party.publish(); catchMouse();
}
/* Asks the browser to keep the mouse in the game. If it says no, dragging turns the view instead. */
function catchMouse() {
  if (input.touch) return;
  try { const v = $('view'), ask = v.requestPointerLock && v.requestPointerLock(); if (ask && ask.catch) ask.catch(() => {}); } catch { /* dragging it is */ }
}
function freeMouse() { app.locked = false; if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock(); }
/* With friends in the match this only opens the menu, because the round can't stop for one person. */
function pause(on) {
  if (app.mode !== 'play') return;
  app.paused = on; letGo();
  if (on) { document.body.dataset.paused = ''; freeMouse(); $('pausedTitle').textContent = app.match.online ? 'Menu' : 'Paused'; } else delete document.body.dataset.paused;
}
const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || Math.floor(n % 100 / 10) === 1 ? 0 : n % 10] || 'th');

let hurtGlow = 0, hitMark = 0, hitHead = false, hurtFrom = null, hurtAge = 9;
function screenHurt(amount, from) { if (vr.on && amount > 1) vr.buzz(70, .8); hurtGlow = Math.min(1, hurtGlow + (amount > 1 ? .55 : .02)); if (from) { hurtFrom = from.aimPoint(); hurtAge = 0; } }
function screenHit(head) { hitMark = 1; hitHead = head; }

const shown = {};
const put = (id, key, value) => { const k = id + key; if (shown[k] === value) return; shown[k] = value; if (key === 'text') $(id).textContent = value; else if (key === 'hidden') $(id).hidden = value; else $(id).style.setProperty(key, value); };

function project(p) {
  const m = render.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return { x: (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / Math.abs(w || 1e-6), y: (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / Math.abs(w || 1e-6), front: w > 0 };
}
/* A small label that points at something, staying inside the screen when it's off to the side. */
function pointer(id, target, text, roam) {
  if (!target) return put(id, 'hidden', true);
  const s = project(target), c = $('view'), W = c.clientWidth, H = c.clientHeight;
  let x = s.x, y = s.y;
  const edge = !s.front || Math.abs(x) > .86 || Math.abs(y) > .62;
  const wide = 1 - (text.length * 9 + 38) / W; if (!edge && roam !== true) x = clamp(x, -wide, wide);
  if (edge && roam) return put(id, 'hidden', true);
  if (edge) { if (!s.front) y = -Math.abs(y); const k = Math.max(Math.abs(x) / Math.min(wide, 1 - 116 / W), Math.abs(y) / .46, .001); x /= k; y /= k; }
  put(id, 'hidden', false); put(id, 'text', text); const px = (x + 1) / 2 * W, half = text.length * 4.4 + 14; let py = (1 - y) / 2 * H - (edge ? 0 : 26);
  if (roam === 'spot') { let n = 0; const was = lifted[id] || 0, clash = (n, gap) => tagged.some(q => Math.abs(q.x - px) < q.half + half + gap && Math.abs(q.y - (py - n * 32)) < 29 + gap); while (n < 5 && clash(n, n === was ? 0 : 8)) n++; lifted[id] = n; py -= n * 32; tagged.push({ x: px, y: py, half }); } // names never sit on top of each other: the further one moves up
  $(id).style.transform = `translate(-50%,-50%) translate(${px}px,${py}px)`;
}
const tagged = [], lifted = {};
/* When you're out: who to watch next. Real friends first. */
function nextFriend(now) {
  const up = app.match.fighters.filter(f => f.alive && f.squad === 0 && !f.isPlayer).sort((a, b) => b.human - a.human || a.idx - b.idx);
  return up.length ? up[(up.indexOf(now) + 1) % up.length] : null;
}

function drawHud(dt) {
  if (app.mode === 'store') return;
  if (app.mode === 'lobby' || app.mode === 'count') { lobby.tags(); if (app.mode === 'count') put('three', 'text', app.count > .2 ? String(Math.min(3, Math.ceil(app.count - .2))) : 'Drop!'); }
  const m = app.match, you = m && m.player;
  hurtGlow = Math.max(0, hurtGlow - dt * 1.6); hitMark = Math.max(0, hitMark - dt * 7); hurtAge += dt;
  put('glow', 'opacity', (app.mode === 'play' || app.mode === 'over' ? hurtGlow : 0).toFixed(2));
  if (!you || (app.mode !== 'play' && app.mode !== 'over')) return;
  const run = you.trying && you.trying.scene ? you.trying : null, out = !you.alive && !m.over && !you.trying, busy = !!you.trying;
  put('hp', 'text', String(Math.ceil(you.health))); put('bar', 'transform', `scaleX(${(you.health / maxHealth(you)).toFixed(3)})`);
  put('left', 'text', String(m.left)); put('kills', 'text', String(you.kills)); put('zone', 'text', m.zoneText);
  const here = you.landed ? placeAt(you.pos[0], you.pos[2]) : null; if (here !== m.place) { if (here && you.alive) m.placeEnd = m.now + 2.6; m.place = here; }
  if (you.landed && !you.ride) tips.learn('glide');
  put('say', 'text', m.message ? m.message : busy ? '' : out && app.watch ? 'Watching ' + app.watch.name : you.landed || you.how === 6 || tips.known('glide') ? '' : input.touch ? 'Left thumb steers, right thumb looks' : 'Steer to the place you want'); put('run', 'hidden', !run); if (run) { put('runBar', 'transform', `scaleX(${run.done.toFixed(3)})`); put('runText', 'text', run.over ? (run.over.end === 'win' ? 'You made it!' : run.over.end === 'cursed' ? 'Back, but cursed' : run.over.end === 'back' ? 'So close! Back you go' : 'Bonk! Out for good') : `Stage ${run.stage + 1} of 3: ${STAGES[run.stage].name}`); }
  put('zone', '--w', m.warn ? '#e02b1c' : '#6a35c9');
  // While you glide, the four nearest places have their names over them.
  const off_ = p => Math.hypot(p.x - you.pos[0], p.z - you.pos[2]), close = you.landed ? 0 : PLACES.map(off_).sort((a, b) => a - b)[3];
  tagged.length = 0; PLACES.map((p, k) => [p, k]).sort((a, b) => off_(a[0]) - off_(b[0])).forEach(([p, k]) => pointer('spot' + k, !you.landed && you.alive && !busy && !app.chart && off_(p) <= close ? [p.x, Math.max(6, height(p.x, p.z) + 9), p.z] : null, p.name, 'spot'));
  if (m.now - app.mapped > .12 || m.now < app.mapped) { app.mapped = m.now; if (app.chart && !vr.on) { bag.draw(); const c = $('chartMap'), S = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)) || 600; if (c.width !== S) c.width = c.height = S; chart.draw(c.getContext('2d'), S, m, true); } }
  $('hud').classList.toggle('out', out); $('hud').classList.toggle('trying', busy);
  // Your squad: a small health bar each, and a name over their heads
  const mates = m.fighters.filter(f => f.squad === 0 && !f.isPlayer);
  for (let k = 0; k < 3; k++) {
    const f = mates[k]; put('mate' + k, 'hidden', !f); if (!f) { put('name' + k, 'hidden', true); continue; }
    put('mateName' + k, 'text', f.name); put('mateBar' + k, 'transform', `scaleX(${(f.health / maxHealth(f)).toFixed(2)})`); $('mate' + k).classList.toggle('gone', !f.alive);
    pointer('name' + k, f.human && f.alive && f !== app.watch && !busy && you.how !== 6 ? add(f.p[CROWN], [0, .12, 0]) : null, f.name, true);
  }
  const g = you.gun, o = you.off, now = m.now, slow = g && g.ready ? g : o && o.ready ? o : null;
  put('gunName', 'text', g ? '' : 'Fists'); const rest = x => x.bare || x.shakes ? '' : ` / ${x.spare}`; put('ammo', 'text', you.how === 5 ? 'Look, then shoot' : !g ? 'Swing!' : g.ready && (!o || o.ready) ? 'Reloading' : g.dry && !g.ammo && !(o && o.ammo) ? 'No ammo!' : o && !o.endless && !g.endless ? `${g.ammo} + ${o.ammo}${rest(g)}` : o && g.endless && !o.endless ? `${o.ammo}${rest(o)}` : `${g.ammo}${rest(g)}`); $('gun').classList.toggle('dry', !!g && g.dry && !g.ammo && you.how !== 5);
  put('load', 'transform', `scaleX(${g ? (slow ? 1 - (slow.ready - now) / slow.refill : g.ammo / g.mag).toFixed(3) : 0})`);
  const o_ = you.offer, inCar = you.ride && you.ride.car, ride = you.ride ? (you.ride.whale ? 'Jump off!' : you.ride.cannon ? 'Climb out' : inCar ? (inCar.speed > 6 ? 'Bail out!' : 'Get out') : 'Let go') : !you.near && o_ ? (o_.cannon ? 'Climb into the cannon' : o_.car ? (o_.car.driver ? 'Hop in' : `Drive the ${o_.car.C.name.toLowerCase()}`) : o_.chest ? 'Open the chest' : o_.stone ? (you.curses.length ? 'Offer a soul' : 'Offer a soul to heal') : o_.swap ? `${o_.swap.name} for ${(o_.swap.kind === 'blessing' ? BLESSINGS[o_.swap.asks(you)] : PARTS_LIST[o_.swap.asks(you)] || { name: '' }).name}` : 'Ride the cable') : ''; put('carBar', 'hidden', !inCar); if (app.low !== !!inCar) { app.low = !!inCar; $('grab').classList.toggle('low', app.low); } if (inCar) put('carBar', 'transform', `scaleX(${sat(inCar.health / inCar.C.health).toFixed(3)})`); put('grab', 'hidden', !((you.near || ride) && you.alive && !busy)); put('grabDo', 'text', ride ? '' : 'Grab '); put('grabName', 'text', ride || (you.near ? gunName(you.near) + (you.fits(you.near) ? ' too' : '') : ''));
  $('gun').classList.toggle('gold', !!(g && g.gold)); if (g && g.endless && !(o && !o.endless)) { put('ammo', 'text', g.legend === 'hook' ? (input.touch ? 'Hold to fly' : 'Hold click to fly') : g.melee.bash ? 'Shove away' : 'Swing away'); put('load', 'transform', 'scaleX(1)'); }
  { // Big Wobble's health, and where the golden crate is
    const G = m.giant, by = G && G.up && (len(sub(G.where, you.pos)) < 130 || m.now - (you.kick || -9) < 6); put('boss', 'hidden', !by || busy); if (by) put('bossBar', 'transform', `scaleX(${sat(G.health / G.most).toFixed(3)})`);
    let gold = null, far = 1e9; if (m.drops && you.alive && !busy && you.how !== 6) for (const d of m.drops.up) { const l = Math.hypot(d.p[0] - you.pos[0], d.p[2] - you.pos[2]); if (l < far) { far = l; gold = d; } } pointer('toGold', gold && far > 3 ? [gold.p[0], Math.min(gold.y + 2.4, gold.p[1] + 26), gold.p[2]] : null, gold ? `\u2605 ${Math.round(far)} m` : '');
  }
  const n = you.nades, tube = [g, o].some(q => q && q.belly === 'launcher'); put('nade', 'hidden', (!n.length && !tube) || !you.alive); if (!n.length && tube) { put('nadeName', 'text', 'Launcher'); put('nadeMore', 'text', ''); } if (n.length) { put('nadeName', 'text', NADES[n[0]].name); put('nadeMore', 'text', n.length > 1 ? `+${n.length - 1}` : ''); }
  for (let k = 0; k < 3; k++) { // the runes you're wearing: some are buttons
    const id = you.gifts[k], e = $('rune' + k), B = id && BLESSINGS[id], ready = B && B.shout ? sat(1 - ((you.cool[id] || 0) - m.now) / B.cool) : 1, on = B && B.lasts && you.rage > m.now, asks = you.ask && you.ask.kind === 'blessing', state = !id ? 'rune none' : 'rune' + (B.shout ? ' shout' + (on || ready >= 1 ? ' hot' : ' cold') : '') + (asks ? ' swap' : '');
    if (shown['rune' + k] !== state) { shown['rune' + k] = state; e.className = state; } if (shown['sign' + k] !== id) { shown['sign' + k] = id; if (id) { e.firstElementChild.firstElementChild.setAttribute('d', runePath(id)); e.style.setProperty('--k', runeColor(id)); e.setAttribute('aria-label', B.name + ' rune'); } } put('rune' + k, '--c', (on ? (you.rage - m.now) / B.lasts : ready).toFixed(2));
    const c = you.curses[k]; put('curse' + k, 'hidden', !c); if (c) put('curse' + k, 'text', CURSES[c].name);
  }
  put('over_', 'transform', `scaleX(${(you.over / OVER.most).toFixed(3)})`); const climbing = you.climb && !vr.on || (you.breath < CLIMB.breath * .98 && you.landed && you.alive); put('breath', 'hidden', !climbing); if (climbing) { put('breathBar', 'transform', `scaleX(${sat(you.breath / CLIMB.breath).toFixed(3)})`); $('breath').classList.toggle('low', you.breath < CLIMB.breath * .3); }
  { const gun = you.gun && you.gun.modes ? you.gun : null; put('flick', 'hidden', !gun || !you.alive || (you.ride && !you.ride.car)); if (gun) put('flick', 'text', { auto: 'Auto', burst: 'Burst', single: 'One', both: 'Both', fan: 'Fan' }[gun.way]); put('stow', 'hidden', !(you.gun || you.stowed) || !you.alive || !you.landed || !!you.ride); put('stow', 'text', you.stowed ? 'Guns' : 'Fists'); put('sling', 'hidden', !(you.slung || (you.gun && !you.gun.bare)) || !you.alive || !you.landed || !!you.ride || vr.on); put('sling', 'text', you.slung ? '\u21C5' : 'Back'); { let mate = false; if (m.ff && you.alive && !you.trying && !vr.on) { const c = you.cam(), d = qrot(c.q, [0, 0, 1]), o = mad(c.p, d, c.far * .9), w = castWorld(o, d, 60), most = w ? w.t : 60; mate = m.fighters.some(f => f !== you && f.squad === you.squad && f.alive && f.cast(o, d, most)); } if (app.mate !== mate) { app.mate = mate; $('cross').classList.toggle('mate', mate); } } const can = input.touch && you.gun && you.gun.takes_ && you.gun.sights.length > 0 && you.alive && you.landed; put('aim', 'hidden', !can); $('aim').classList.toggle('on', you.aiming); const S = you.scoped ? you.gun.sights : [], n = S.length; put('lens', 'hidden', !n); if (n) { const top = S.findLast(id => id !== 'dot') || 'dot'; if (shown.sight !== top) { shown.sight = top; $('lens').className = top; } put('lensX', 'text', top === 'dot' || top === 'peri' ? '' : `${you.gun.zoom}x`); [...$('lens').children].forEach((e, k) => { if (e.tagName === 'I') { e.hidden = k + 1 >= n || top === 'dot'; e.style.setProperty('--s', (.62 - k * .2).toFixed(2)); } }); } put('cross', 'opacity', n ? '0' : '1');
    const g = you.gun, open = g && g.pellets && !g.melee && you.alive && you.landed && !n && !vr.on ? Math.round(clamp(Math.tan((g.cone(you) + (you.fallSpeed === 0 ? 0 : 1)) * DEG) / Math.tan((you.third ? 62 : 68) * DEG / 2) * $('view').clientHeight / 2, 7, 90)) : 0; if (app.open_ !== open) { app.open_ = open; $('cross').style.setProperty('--r', open + 'px'); $('cross').classList.toggle('open', open > 0); } }
  const beat = has(you, 'beat') && g && you.alive; put('beat', 'hidden', !beat); if (beat) { const p = now / BEAT % 1; put('beat', 'transform', `scale(${(2.3 - p * 1.3).toFixed(2)})`); put('beat', 'opacity', (.25 + p * .75).toFixed(2)); } // the ring closes on the beat
  put('mark', 'opacity', hitMark.toFixed(2)); put('mark', '--c', hitHead ? '#ffd42e' : '#fff');
  if (hurtFrom && hurtAge < 1) { const a = Math.atan2(hurtFrom[0] - you.pos[0], hurtFrom[2] - you.pos[2]) - you.yaw; put('from', 'transform', `rotate(${a.toFixed(2)}rad)`); }
  put('from', 'opacity', hurtFrom && you.alive ? sat(1 - hurtAge).toFixed(2) : '0');
  // Pointers: the nearest gun while your hands are empty (or all you have is fingers), and the way to the ring when you're outside it.
  let near = null, best = 1e9;
  if (you.landed && (!g || g.bare) && you.alive && !you.near) for (const x of m.guns) if (!x.holder) { const d = len(sub(x.pos, you.pos)); if (d < best) { best = d; near = x; } }
  pointer('toGun', near && [near.pos[0], near.pos[1] + .2, near.pos[2]], near ? `Gun ${Math.round(best)} m` : '');
  put('miniSouls', 'hidden', !you.souls); if (you.souls) put('miniCount', 'text', you.souls); if (you.souls !== shown.souls) { if (you.souls > (shown.souls || 0)) { const e = $('miniSouls'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } shown.souls = you.souls; $('mini').setAttribute('aria-label', you.souls ? `Open your backpack, ${you.souls} ${you.souls > 1 ? 'souls' : 'soul'} inside` : 'Open your backpack'); }
  { const s = you.alive && you.landed && !busy && (you.curses.length && you.souls) ? m.souls.nearest(you.pos, m.zone) : null, d = s ? Math.hypot(s.p[0] - you.pos[0], s.p[2] - you.pos[2]) : 0; pointer('toStone', s && d > 3 ? add(s.p, [0, 1.6, 0]) : null, `Stone altar ${Math.round(d)} m`); }
  const ring = m.coming || !m.shut ? m.safe : m.zone, gone = Math.hypot(you.pos[0] - ring.c[0], you.pos[2] - ring.c[2]) - ring.r;
  pointer('toZone', you.alive && gone > 0 ? [ring.c[0], you.pos[1] + 1, ring.c[2]] : null, `Ring ${Math.ceil(gone)} m`);
  if (m.over && app.mode === 'play' && m.now - m.over.at > (m.party === 0 ? 1.7 : .9)) {
    const { place } = m.over, crew = mates.length > 0;
    $('result').textContent = place === 1 ? 'Wobbly victory!' : `${crew ? 'Your squad' : 'You'} came ${ordinal(place)}`;
    $('why').textContent = [place > 1 && you.killer ? you.killer.name + ' got you' : '', you.kills ? `You bonked ${you.kills}` : '', m.giant && m.giant.hero === you ? 'You toppled Big Wobble' : '', place === 1 && crew && !you.alive ? 'Your squad finished it for you' : ''].filter(Boolean).join('. ') + '.';
    if ($('why').textContent === '.') $('why').textContent = '';
    put('pay', 'text', `+${store.pay(place, you.kills) + m.prize} coins`); put('coins', 'text', String(store.coins)); sound('coin', null, 1, .7); show('over');
  }
}

/* ---------------- drawing one frame ---------------- */
let render, meshes, meshes_; 
const SUNNY = 2.7; // the side of the stage that the light falls on
/* Which things are big, and how much bigger than something you'd hold */
const GRAND = { paint_car: 5, bits_car: 5, tyre_car: 3, carHelm: 2, paint_truck: 6, bits_truck: 6, tyre_truck: 5, paint_bike: 4, bits_bike: 4, tyre_bike: 3, carBars: 3, cageTrap: 7, pillar: 9, barrel: 4, yoke: 4, chair: 5, goldCrate: 3, chute: 5, umbrella: 3, balloons: 2.5, plane: 3, sheet: 4, towerUp: 6, slab: 4, chestBox: 2, chestLid: 2, bigWheel: 12, seat0: 4, seat1: 4, seat2: 4, seat3: 4, gate: 16, hoop: 10, spike: 10, mirrorBall: 2.5, altarOrb: 1.5, Sword: 2, Shield: 1.6, Hammer: 1.6, straw: 1.5, crown: 1.4, shell: 1.5 };
function loadMeshes() {
  render.cur = null;
  const world = buildWorld().map(g => ({ mesh: render.geo(g), noShadow: g.soil, careful: g.careful, hard: g.hard })).concat(buildPanels().map(mesh => ({ mesh }))), guns = {}, items = {};
  const build = (f, grand = 1, far = 2) => { const shape = r => { const g = new GunGeo(r, grand); f(g); return g; }; return render.later(render.geo(shape(far)), shape); }, model = (list, name) => build(CRAFT[name] || (g => g.list(list)), GRAND[name]), plain_ = list => { const g = new Geo(); for (const [kind, p, s, col, e] of list) g.shape(kind, p, qeuler(...(e || [0, 0, 0])), s, PAINT[col]); return render.geo(g); };
  for (const kind of ['hat', 'glider']) for (const i of SHELF[kind].items) if (i.art) items[i.id] = model(kind === 'hat' && !CRAFT[i.id] ? i.art.map(([k, at, z, ...r]) => [k, [at[0] * 1.78, onHead(at[1]), at[2] * 1.52], [z[0] * 1.78, z[1] * 1.3, z[2] * 1.52], ...r]) : i.art, i.id); items.sheet = model(SHEET, 'sheet');
  for (const n of NADE_NAMES) if (NADES[n].art.length) items[n] = model(NADES[n].art, n); for (const n of BLESSING_NAMES) items['rune_' + n] = model(RUNE_SIGNS[n], 'rune_' + n); for (const n of PART_NAMES) items[n] = model([], n); for (const k of CAR_NAMES) { for (const [n, art] of [['paint_', CAR_ART[k].paint], ['bits_', CAR_ART[k].bits], ['tyre_', TYRES[k]]]) items[n + k] = model(art, n + k); }
  Object.assign(items, { packBody: model(PACK_ART, 'packBody'), packFlap: model(PACK_FLAP, 'packFlap'), chestBox: model(CHEST_ART, 'chestBox'), chestLid: model(CHEST_LID, 'chestLid'), runeStone: model(RUNE_ART, 'runeStone'), juice: model(JUICE_ART, 'juice'), soulBody: model(SOUL_ART, 'soulBody'), soulFace: model(SOUL_FACE, 'soulFace'), towerUp: model(TOWER_ART, 'towerUp'), shell: model(SHELL_ART, 'shell'), pin: model(NADE_PIN, 'pin'), spike: model(COURSE_ART.spike, 'spike'), carHelm: model(HELM_ART, 'carHelm'), carBars: model(BARS_ART, 'carBars'), blackBall: plain_([['ball', [0, 0, 0], [2, 2, 2], 'black']]), yoke: model(YOKE_ART, 'yoke'), barrel: model(BARREL_ART, 'barrel'), chair: model(CHAIR_ART, 'chair'), altarOrb: model(ALTAR_ART, 'altarOrb'), ammoBox: model(AMMO_ART, 'ammoBox'), slab: model(SLAB_ART, 'slab'), cageTrap: model(CAGE_ART, 'cageTrap'), arrowShaft: model(ARROW_ART, 'arrowShaft'), pillar: model(PILLAR_ART, 'pillar'), hoop: model(COURSE_ART.ring, 'hoop'), bar: plain_(COURSE_ART.bar), runes: plain_(COURSE_ART.runes), gate: model(COURSE_ART.gate, 'gate'), gloveFist: model(GLOVE_ART, 'gloveFist'), fanBlades: model(BLADES_ART, 'fanBlades'), gunPupil: model([], 'gunPupil') });
  items.pillar.size = 3.4; // there are dozens of them, so they get simpler sooner
  { const rim = []; for (const z of [-1.3, 1.3]) { for (let k = 0; k < 16; k++) { const t = k / 16 * TAU; rim.push(['box', [Math.sin(t) * 9, -Math.cos(t) * 9, z], [3.6, .28, .28], 'white', [0, 0, k * 22.5]]); } for (let k = 0; k < 4; k++) rim.push(['box', [0, 0, z], [.2, 18, .2], k % 2 ? 'boxRed' : 'white', [0, 0, k * 45]]); } items.bigWheel = model(rim, 'bigWheel'); ['boxRed', 'boxBlue', 'boxGreen', 'purple'].forEach((c, k) => { items['seat' + k] = model([['box', [0, 0, 0], [2.24, .16, 1.84], 'plank'], ...[-1.1, 1.1].map(x => ['box', [x, .5, 0], [.08, .95, 1.7], c]), ['cone', [0, 2.75, 0], [2.7, .75, 2.4], c]], 'seat' + k); }); }
  belts.forEach((b, k) => { const list = []; for (let z = -b.l / 2 + .8; z < b.l / 2 - .2; z += 1.5) for (const s of [-1, 1]) list.push(['box', [s * .42, 0, z], [1, .02, .2], 'mustard', [0, s * 32, 0]]); items['belt' + k] = model(list); });
  const rails = (name, v, n = 9) => { const G = GUNS[name], z0 = G.front ? .02 : -.02, z1 = z0 + .1; let top = -9, low = 9; for (let k = 0; k < v.length; k += n) if (Math.abs(v[k]) < .032) { const z = v[k + 2], y = v[k + 1]; if (z > z0 && z < z1) top = Math.max(top, y); if (z > (G.front || .1) - .05 && z < (G.front || .1) + .06) low = Math.min(low, y); } G.rail = [top > -9 ? top : G.barrel + .03, (z0 + z1) / 2]; G.under = [low < 9 ? low : G.barrel - .04, G.front ? G.front - .02 : .1]; };
  for (const name in GUN_ART) { if (GUN_KIT[name]) continue; guns[name] = model(GUN_ART[name], name); { const g = new Geo(); for (const [kind, p, s, col, e] of GUN_ART[name]) g.shape(kind, p, qeuler(...(e || [0, 0, 0])), s, PAINT[col]); rails(name, g.v); } if (!GUNS[name].tip) GUNS[name].tip = Math.max(...GUN_ART[name].map(([, p, z, , e]) => p[2] + (e && e[0] === 90 ? z[1] : z[2]) / 2)); }
  Object.assign(GUNS.Fingers, { rail: [.052, 0], under: [-.045, .01] });
  meshes_ = { kit: {}, bits: {}, ready: {} };
  for (const name in GUN_KIT) { // the built ones: all in one piece for far away, and in pieces for up close
    const K = GUN_KIT[name], one = (r, f) => { const g = new GunGeo(r); f(g); return g; }, whole = g => { K.body(g); for (const p in K.parts) K.parts[p].make(g); }, body = one(1, K.body), all = one(1, whole); let tip = 0, big = 0; for (let k = 2; k < body.v.length; k += 9) tip = Math.max(tip, body.v[k]); for (let k = 0; k < all.v.length; k += 9) big = Math.max(big, Math.hypot(all.v[k], all.v[k + 1], all.v[k + 2]));
    if (!GUNS[name].melee) GUNS[name].tip = K.tip || tip; rails(name, all.v); let done = null; const m = guns[name] = render.later(render.geo(one(2, whole)), r => r === 1 ? all : one(r, whole), (g, m) => { const piece = f => Object.assign(render.geo(one(0, f)), { size: big * .7, shade: m.shade }), parts = {}; for (const p in K.parts) parts[p] = piece(K.parts[p].make); done = { body: piece(K.body), parts }; });
    Object.defineProperty(meshes_.kit, name, { enumerable: true, get() { if (!done) render.finish_(m); return done; } }); meshes_.ready[name] = () => !!done; // the moving pieces come with the best version
  }
  for (const b in GUN_BITS) meshes_.bits[b] = build(GUN_BITS[b], 1, 1); // (so small that the far-off shape would lose half of them)
  // The wobbler: smooth normals, worked out the way Unity's RecalculateNormals does it.
  const smooth = w => {
  const p = unpack(w.p, Float32Array), t = unpack(w.t, Uint16Array), col = unpack(w.c, Uint8Array), n = new Float32Array(p.length), at = k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], kind = new Uint8Array(p.length / 3).fill(2), index = [];
  for (let k = 0; k < t.length; k += 4) {
    const [a, b, c] = [t[k + 1], t[k + 2], t[k + 3]], q = cross(sub(at(b), at(a)), sub(at(c), at(a)));
    for (const j of [a, b, c]) { n[j * 3] += q[0]; n[j * 3 + 1] += q[1]; n[j * 3 + 2] += q[2]; kind[j] = t[k]; }
    index.push(a, b, c);
  }
  const v = new Float32Array(p.length * 3);
  for (let k = 0; k < p.length / 3; k++) { v.set(at(k), k * 9); v.set(norm([n[k * 3], n[k * 3 + 1], n[k * 3 + 2]]), k * 9 + 3); v.set([col[k * 3] / 255, col[k * 3 + 1] / 255, col[k * 3 + 2] / 255], k * 9 + 6); }
  return Object.assign(render.mesh(v, index, null, { bi: unpack(w.bi, Uint8Array), bw: unpack(w.bw, Uint8Array) }), { triangles: t.length / 4 }); };
  /* Clothes: normals worked out like the wobbler's. near: all of it, own: without the bits round your face, far: without the small bits. */
  const sewn = w => {
    const p = refit(unpack(w.p, Float32Array)), t = unpack(w.t, Uint16Array), c = unpack(w.c, Uint8Array), n = new Float32Array(p.length), v = new Float32Array(p.length * 3), at = k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], [bits, cloth, face] = w.n;
    for (let k = 0; k < t.length; k += 3) { const q = cross(sub(at(t[k + 1]), at(t[k])), sub(at(t[k + 2]), at(t[k]))); for (let e = 0; e < 3; e++) for (let a = 0; a < 3; a++) n[t[k + e] * 3 + a] += q[a]; }
    for (let k = 0; k < p.length / 3; k++) { v.set(at(k), k * 9); v.set(norm([n[k * 3], n[k * 3 + 1], n[k * 3 + 2]]), k * 9 + 3); for (let a = 0; a < 3; a++) v[k * 9 + 6 + a] = c[k * 3 + a] / 255; }
    const make = (a, b) => render.mesh(v, t.slice(a * 3, b * 3), null, { bi: unpack(w.bi, Uint8Array), bw: unpack(w.bw, Uint8Array) }), all = t.length / 3; return { near: make(0, all), own: make(0, bits + cloth), far: make(bits, all), tucked: make(0, bits + cloth + face) };
  };
  const clothes = Object.fromEntries(Object.entries(CLOTHES).map(([k, w]) => [k, sewn(w)]));
  const wobbler = smooth(MODELS.wobbler), wobblerFar = MODELS.wobbler.far ? smooth(MODELS.wobbler.far) : wobbler; // from far away you'd never see the difference
  CLOUD_ART.forEach((list, k) => { items['cloud' + k] = model(list); }); { const W_ = {}, W = q => W_[q] || (W_[q] = whaleArt(q)); for (const [k, n] of [['whaleBody', 'body'], ['whaleTail', 'tail'], ['whaleFinL', 'finL'], ['whaleFinR', 'finR'], ['whaleEye', 'eye']]) { items[k] = render.later(render.geo(W(2)[n]), q => W(q)[n]); } } Object.assign(items, { goldCrate: model(CRATE_ART, 'goldCrate'), chute: model(CHUTE_ART, 'chute'), mirrorBall: model(MIRROR_ART, 'mirrorBall') });
  { // how deep the sea is, as a little picture, so the shore can have foam
    const n = 420, span = 568, gl = render.gl, d = new Uint8Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = clamp((height((i + .5) / n * span - span / 2, (j + .5) / n * span - span / 2) + 6) / 8, 0, 1) * 255;
    const t = render.shoreTex = gl.createTexture(); render.shoreSpan = span; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, d); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0);
  }
  const sea = new Geo(); { const S = 1500; sea.face([[-S, SEA, -S], [-S, SEA, S], [S, SEA, S], [S, SEA, -S]], PAINT.sea); }
  const spinning = movers.map(m => ({ ...m, mesh: model(m.pieces.map(p => [p.kind, p.p, p.s, p.col, p.e])) }));
  const wall = new Geo(); for (let k = 0; k <= 96; k++) { const a = k / 96 * TAU; for (const [y, u] of [[-8, 0], [60, 1]]) wall.vert([Math.cos(a), y, Math.sin(a)], [k / 96, u, 0], [0, 0, 0]); if (k < 96) { const j = k * 2; wall.tri(j, j + 1, j + 2); wall.tri(j + 2, j + 1, j + 3); } }
  render.zoneMesh = render.geo(wall);
  const disc = model([['cyl', [0, .03, 0], [1.1, .06, 1.1], 'white'], ['cyl', [0, .02, 0], [1.24, .04, 1.24], 'gold']]);
  const c = document.createElement('canvas'); c.width = 512; c.height = 104; const g2 = c.getContext('2d'), sign = () => { g2.fillStyle = '#ffd42e'; g2.fillRect(0, 0, 512, 104); g2.fillStyle = '#141c3a'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.font = "400 84px 'Bagel Fat One','Arial Black','Fira Sans Black',system-ui,sans-serif"; g2.fillText('STORE', 256, 57); };
  const f = document.createElement('canvas'); f.width = f.height = 256; { const g = f.getContext('2d'); g.fillStyle = '#141c3a'; g.beginPath(); g.roundRect(0, 0, 256, 256, 60); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(128, 128, 108, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 7; g.strokeStyle = '#ffd42e'; g.beginPath(); g.arc(128, 128, 110, 0, TAU); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgb(255 255 255 / .85)'; g.beginPath(); for (const [a, b, c, d] of [[128, 96, 128, 118], [128, 138, 128, 160], [96, 128, 118, 128], [138, 128, 160, 128]]) { g.moveTo(a, b); g.lineTo(c, d); } g.stroke(); } // the periscope's round window
  sign(); const sq = SHOP.yaw * DEG, face = [Math.sin(sq), 0, Math.cos(sq)], signAt = add(add(SHOP.p, mul(face, 1.585)), [0, 3.23, 0]); // painted on the board over the awning
  const board = m4(signAt, qlook(mul(face, -1))); for (let k = 0; k < 3; k++) { board[k] *= 2.3; board[4 + k] *= .46; }
  meshes = { world, guns, clothes, wobbler, wobblerFar, sea: render.geo(sea), items, spinning, disc, sign: { tex: render.texture(c), m: board }, window: render.texture(f) };
  if (document.fonts && document.fonts.load) document.fonts.load("84px 'Bagel Fat One'").then(f => { if (f.length) { sign(); render.texture(c, meshes.sign.tex); } }).catch(() => {});
}

/* ---------------- shaders ----------------
   Which look you've picked. It's remembered for next time. */
const looks = {
  key: 'epic',
  saved() { try { const k = localStorage.getItem('wobbly-shaders'); if (LOOK_NAMES.includes(k)) this.key = k; } catch { /* private window */ } return this.key; },
  /* The pictures from above are only needed (and only made) for the fancy looks. */
  ready() { if (render.kind.n && !render.maps) render.maps = new Maps(render, meshes.world); this.label(); },
  pick(key) { if (!LOOK_NAMES.includes(key)) return; this.key = key; try { localStorage.setItem('wobbly-shaders', key); } catch { /* private window */ } render.setLook(key); this.ready(); if (!vr.on) pace_.begin(); },
  /* In a headset nothing may stand still: the new look gets ready while you play, and swaps in when it is. */
  tend() { if (!this.wants) return; if (!render.done(this.wants, 2) && performance.now() < this.till) return; this.key = this.wants; this.wants = null; this.busy = false; if (vr.on) render.vr = vr.step(); this.pick(this.key); vr.fit(); },
  /* The next one round. The first time takes the phone a moment, so say so before it starts. */
  next() { if (this.busy) return; if (vr.on) { const list = LOOK_NAMES, key = list[(list.indexOf(this.key) + 1) % list.length]; render.begin(key, 2); this.busy = true; this.wants = key; this.till = performance.now() + 5000; this.label('one moment'); return; } const list = LOOK_NAMES, key = list[(list.indexOf(this.key) + 1) % list.length]; if (render.sets[key]) return this.pick(key); this.busy = true; this.label('one moment'); setTimeout(() => { this.busy = false; this.pick(key); }, 60); },
  label(say = render.look === 'off' ? LOOKS.off.name : LOOKS[this.key].name) { this.said = say === LOOKS[this.key].name ? '' : say === 'one moment' ? 'One moment...' : 'Shaders: ' + say; for (const id of ['shader0', 'shader2']) $(id).textContent = 'Shaders: ' + say; $('shader').lastElementChild.textContent = say; },
  bind() { for (const id of ['shader0', 'shader', 'shader2']) $(id).addEventListener('click', () => { startAudio(); sound('click', null, 1.2, .6); this.next(); }); }
};

/* After dark every lamp has a halo, and the nearest ones really light things up. */
const bulbs = []; let bulbsFor = null;
function lamplight(out, at) {
  const n = render.day.night; if (n < .05) return; if (bulbsFor !== pieces) { bulbsFor = pieces; bulbs.length = 0; for (const p of pieces) if ((p.col === 'glowWarm' && p.kind === 'ball') || p.col.startsWith('neon') && Math.max(...p.s) > 1.5) bulbs.push({ p: p.p, c: p.col === 'glowWarm' ? [1, .72, .34] : PAINT[p.col].map(v => v / 2.8), warm: p.col === 'glowWarm' }); }
  let near = []; for (const b of bulbs) { const d = Math.hypot(b.p[0] - at[0], b.p[2] - at[2]); if (d > 120) continue; if (b.warm) out.dots.push({ p: b.p, size: 3.4, c: b.c, a: .42 * n, glow: 1 }); if (d < 26) near.push({ d, b }); }
  near.sort((a, b) => a.d - b.d); for (const { b } of near.slice(0, 3)) out.lights.push({ p: add(b.p, [0, .2, 0]), r: b.warm ? 13 : 9, c: mul(b.c, (b.warm ? 1.1 : .9) * n) });
}
/* Rings of air (or dust) racing out from a bang */
function shocks(m, out) {
  for (const b of m.blasts) { const u = b.age / .55, r = b.r * (1 - (1 - u) ** 2.4), a = (1 - u) * (b.dust ? .5 : .8), n = 40; for (let k = 0; k < n; k++) { const p = k / n * TAU, q = (k + 1) / n * TAU, y = b.p[1] + .5 + u * .8; out.lines.push({ a: [b.p[0] + Math.cos(p) * r, y, b.p[2] + Math.sin(p) * r], b: [b.p[0] + Math.cos(q) * r, y, b.p[2] + Math.sin(q) * r], c: b.dust ? [.95, .9, .8] : [1, .9, .62], a0: a, a1: a, w: b.r * .09 * (1 - u * .4), tube: true }); } }
}
/* Lights and fireworks for whoever's left */
function partying(m, out, at) {
  const t = app.time; for (const k of [0, 1, 2]) { const a = t * 2.4 + k * 2.1; out.lights.push({ p: add(at, [Math.cos(a) * 3, 1.2, Math.sin(a) * 3]), r: 9, c: mul(hueOf(t * .5 + k / 3), .8) }); }
  if (!calm && m.now > (m.rocketAt || 0)) { m.rocketAt = m.now + .45 + Math.random() * .7; const a = Math.random() * TAU, d = 22 + Math.random() * 40, p = add(at, [Math.cos(a) * d, 20 + Math.random() * 18, Math.sin(a) * d]), c = hueOf(Math.random()), c2 = hueOf(Math.random()); sound('Shotgun2', p, .5, .9); m.show.lamps.flash(p, mul(c, 6), 60, .6); for (let k = 0; k < 110; k++) { const v = norm([Math.random() - .5, Math.random() - .5, Math.random() - .5]); m.dots.push({ p: [...p], v: mul(v, 9 + Math.random() * 3), life: 1.2 + Math.random() * .8, age: 0, size: .42, c: k % 3 ? c : c2, glow: 1, g: 4 }); } }
}
/* The line from your grapple gun */
function ropes(m, out) {
  const you = m.player, o = you && you.rope; if (!o || !you.gun) return; const from = you.gun.muzzle(), tip = o.bit ? o.p : mad(o.from, norm(sub(o.p, o.from)), Math.min(o.out, o.far)), l = len(sub(tip, from)), n = 10, slack = o.bit ? .02 : .22; let was = from;
  for (let k = 1; k <= n; k++) { const u = k / n, p = add(mix3(from, tip, u), [Math.sin(u * 17 + app.time * 30) * slack, Math.cos(u * 13 + app.time * 26) * slack - (o.bit ? 0 : u * (1 - u) * l * .05), 0]); out.lines.push({ a: was, b: p, c: [.55, .97, 1], a0: .95, a1: .95, w: .07, tube: true }); was = p; } out.dots.push({ p: tip, size: .5, c: [.6, 1, 1], a: .9, glow: 1 }); out.lights.push({ p: tip, r: 5, c: [.6, 1.6, 1.8] });
}
/* Everybody leaves a ribbon of colour behind them as they come down. */
function trail(f, out) {
  if (calm) return; if (!f.air || !f.alive) { f.path_ = null; return; } const t = f.path_ || (f.path_ = []), p = [...f.root]; if (!t.length || len(sub(t[t.length - 1], p)) > 1.1) { t.push(p); if (t.length > 16) t.shift(); } const c = EDGE.get(f.team) || mix3(f.team, [1, 1, 1], .35); for (let k = 1; k < t.length; k++) out.lines.push({ a: t[k - 1], b: t[k], c, a0: (k - 1) / t.length * .5, a1: k / t.length * .5, w: .2 + k * .025, tube: true });
}
/* The clothes were cut for a slimmer body with a small head. These make them fit the puppet: everything round the head is stretched over the ball, and trouser legs get roomier. */
const onHead = y => y <= 1.654 ? y : 1.652 + (y - 1.654) * 1.38, stretch = (v, k, most) => { const a = Math.abs(v), s = Math.sign(v); return s * (a < most ? a * k : most * k + (a - most) * .75); };
const refit = p => {
  for (let k = 0; k < p.length; k += 3) {
    const t = Math.max(0, Math.min(1, (p[k + 1] - 1.45) / .07)), x = p[k], y = p[k + 1], z = p[k + 2], s = Math.sign(x); p[k] = x + (stretch(x, 1.78, .1) - x) * t; p[k + 2] = z + (stretch(z, 1.52, .115) - z) * t; p[k + 1] = onHead(y);
    if (y < .6 && Math.abs(x) < .3) { const f = 1 + .42 * Math.min(1, (.6 - y) / .16); p[k] = s * .118 + (x - s * .118) * f; p[k + 2] = -.032 + (z + .032) * f; } else if (y < 1.18 && Math.abs(x) < .215) p[k + 2] *= 1 + .16 * Math.min(1, (1.18 - y) / .12);
  } return p;
};
/* What somebody has on: sewn clothes bend with the body, other hats just sit on the head. */
function clothe(f, team, out, how = 'near') {
  const look = f.look || {}, own = how === 'own'; for (const id of [look.outfit, look.hat]) { const m = id && meshes.clothes[id], mesh = m && m[id === look.hat && look.outfit && how !== 'own' ? 'tucked' : how]; if (mesh && mesh.n) out.skins.push({ mesh, bones: f.bones, shade: own ? f.body.shade : undefined, team, flash: own ? 0 : (f.flash || 0) * .5 }); }
  if (!own && look.hat && meshes.items[look.hat]) out.solids.push({ mesh: meshes.items[look.hat], m: f.hat });
}
/* Adds a fighter to the picture: body, hat, glider and the strings up to it. */
function dress(f, out) {
  const { solids, skins, lines } = out, look = f.look || {}, you = f.isPlayer, e = out.cam ? out.cam.p : null, far = !!e && !!f.root && len(sub(f.root, e)) > 24;
  skins.push(you ? { mesh: meshes.wobbler, bones: f.bones, shade: f.body.shade, team: f.team } : { mesh: far ? meshes.wobblerFar : meshes.wobbler, bones: f.bones, team: f.team, flash: f.flash * .5 });
  clothe(f, f.team, out, you ? 'own' : e && f.root && len(sub(f.root, e)) > 15 ? 'far' : 'near');
  if (!f.alive || f.rise || f.how === 6 || (you ? f.landed : !f.air)) return;
  const L_ = you ? f.hands[0].p : f.p[HAND_L], R_ = you ? f.hands[1].p : f.p[HAND_R], mid = add(mix3(L_, R_, .5), [0, .06, 0]), sway = calm ? 0 : Math.sin(app.time * 1.6 + (f.seed || 0)) * 5, v = f.vel, tip = clamp(Math.hypot(v[0], v[2]), 0, 14) * 1.1, yaw = you ? f.body.yaw : f.yaw, q = qmul(qeuler(0, yaw / DEG, 0), qeuler(tip, 0, sway));
  solids.push({ mesh: meshes.items[look.glider || 'sheet'] || meshes.items.sheet, m: m4(mid, q), tint: look.glider ? undefined : f.team });
  if (!look.glider) for (const [hand, s] of [[L_, -1], [R_, 1]]) for (const z of [-.55, .55]) lines.push({ a: hand, b: add(mid, qrot(q, [s * 1.15, .66, z])), c: [.95, .96, 1], a0: .8, a1: .8, w: .012 });
}
const tintOf = g => { const p = g.holder && g.holder.look && itemOf('paint', g.holder.look.paint); return p ? p.tint : undefined; };
/* A gun and whatever is clipped onto it. Finger guns are just your hands, so there's nothing to draw while you hold them. */
function drawGun(g, out) {
  if (g.packed) return; const parts = g.nose || g.belly || g.tops.length; if (g.bare && g.holder && !parts) return; const f = g.holder, now = app.match ? app.match.now : 0, rage = f && f.rage > now; if (!(g.bare && f)) { const how = { tint: rage ? mul([1.9, 1.5, .55], .85 + .25 * Math.sin(app.time * 22)) : tintOf(g), flash: rage ? .25 : 0 }; if (GUN_KIT[g.type]) WORK.draw(g, out, how); else out.solids.push({ mesh: meshes.guns[g.type], m: m4(g.pos, g.rot), ...how }); } if (!g.takes_ || !parts) return; gunParts(g, out, f, g.pos, g.rot); if (g.bare && f && g.other) gunParts(g, out, f, g.other.pos, g.other.rot);
}
function gunParts(g, out, f, pos, rot) {
  const at = v => add(pos, qrot(rot, v)), M = meshes.items, snap = 1 + g.flip * .5, put_ = (id, n = 0, mesh = M[id]) => out.solids.push({ mesh, m: m4(at(g.spotOf(id, n)), rot, snap), noShadow: true });
  if (g.nose) put_(g.nose); g.tops.forEach((id, n) => put_(id, n)); ANTICS.draw(g, out, at, rot); if (!g.belly) return;
  if (g.belly === 'balloon') { const s = calm ? 0 : 1; out.solids.push({ mesh: M.balloon, m: m4(at(g.spotOf('balloon')), qmul(qeuler(0, Math.atan2(qrot(g.rot, [0, 0, 1])[0], qrot(g.rot, [0, 0, 1])[2]) / DEG, 0), qeuler(Math.sin(app.time * 1.7) * 7 * s, 0, Math.cos(app.time * 1.3) * 7 * s))), noShadow: true }); } else put_(g.belly);
  if (g.belly === 'laser' && f && f.isPlayer && f.alive && f.slung !== g && !f.stowed) { const o = g.muzzle(), d = qrot(g.rot, [0, 0, 1]), h = castWorld(o, d, 45), far = h ? h.t : 45, on = at([0, g.under[0] - .022, g.under[1] + .087]); let t = far; for (const e of targets(app.match, f)) { const k = e.alive && e.cast(o, d, t); if (k) t = k.t; } out.lines.push({ a: on, b: mix3(on, mad(o, d, t), Math.min(1, 1.6 / Math.max(1, t))), c: [1, .12, .1], a0: .55, a1: 0, w: .009, tube: true }); if (h || t < far) out.dots.push({ p: mad(o, d, t - .03), size: .1 + t * .0035, c: [1, .2, .15], a: 1 - t / 60, glow: 1 }); } // only you can see it, and only up close
}
/* The little round window that shows what a periscope barrel is pointing at. m: where to put it. */
function scope(you, out, m) {
  const g = [you.gun, you.off].find(x => x && x.nose === 'periscope'); if (!g || !you.alive || you.scoped) return;
  const q = vr.on ? g.rot : you.cam().q, flip = new Float32Array(m), view = { tex: meshes.window, m: flip, top: !vr.on, a: 2 }; for (let k = 4; k < 7; k++) flip[k] = -flip[k]; // (pictures the game draws itself come out upside down)
  out.lens = () => { view.tex = render.lens(out, app.time, mad(g.muzzle(), qrot(q, [0, 0, 1]), .05), q); };
  const rim = new Float32Array(m); for (let k = 0; k < 3; k++) { rim[k] *= 1.16; rim[4 + k] *= 1.16; rim[12 + k] -= (vr.on ? .002 : 0) * m[8 + k]; } out.panels.push(view, { tex: meshes.window, m: rim, top: !vr.on });
}
/* What's pushing the grass over: feet, bangs, and anything a giant treads on. The nearest eight will do. */
function trample(m, at, out) {
  if (!render.kind.grass) return; const l = [], put_ = (p, r) => { const d = Math.hypot(p[0] - at[0], p[2] - at[2]); if (d < 40) l.push({ p, r, d: d - r }); }, you = m ? m.player : null;
  if (you && you.alive && you.landed) put_(you.pos, .6); if (!m && vr.on && vr.me) put_(vr.me.pos, .6);
  for (const f of m ? m.fighters : lobby.cast.values()) if (!f.isPlayer && f.alive !== false && !f.air) for (const k of [FOOT_L, FOOT_R]) put_(f.p[k], .42);
  if (m && m.giant && m.giant.up) for (const k of [FOOT_L, FOOT_R]) { const q = m.giant.at(k); put_([q[0], height(q[0], q[2]), q[2]], 4.2); }
  if (m) for (const c of m.cars.list) if (!c.gone && c.speed > .5) put_(c.p, 1.7);
  if (m) for (const b of m.blasts) put_(b.p, b.r * Math.min(1, b.age * 6) * (1 - b.age)); out.push = l.sort((a, b) => a.d - b.d).slice(0, 8);
}
/* The second-chance course: a tunnel of stone rushing past in the dark. */
function courseScene(run, you) {
  const view = $('view'), tall = view.clientHeight > view.clientWidth, B = Course.base, out = { solids: [], skins: [], lines: [], dots: [], panels: [], walls: [], lights: [], focus: [...B], shadowRadius: 5, fog: { c: run.hue('fog'), start: 25, range: 125, max: 1, sky: 1 } };
  run.scene(out); const p = [B[0] + run.p[0], B[1] + run.p[1], B[2]];
  for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 2 + k * 37 % 5, z = ((k * 47 % 90) - run.z * 1.4) % 90; out.lines.push({ a: [B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, B[2] + (z < 0 ? z + 90 : z) - 4], b: [B[0] + Math.cos(a) * r, B[1] + Math.sin(a) * r, B[2] + (z < 0 ? z + 90 : z) - 1.4], c: mix3(run.hue('glow'), [1, 1, 1], .5), a0: 0, a1: .5, w: .02 }); } // streaks of speed
  if (vr.on) { dress(you, out); return out; } if (you.double) dress(you.double, out);
  out.cam = { p: [B[0] + run.p[0] * .72, B[1] + run.p[1] * .72 + .75, B[2] - (tall ? 5.2 : 4.3)], q: qlook(norm([run.p[0] * .02, -.06, 1])), fov: tall ? 84 : 66 }; quake(out.cam); return out;
}
/* Shakes the picture after something heavy lands. */
function quake(cam) { const k = app.quake * app.quake; if (k > .001 && !calm) cam.q = qmul(cam.q, qeuler(Math.sin(app.time * 61) * k * 2.4, Math.sin(app.time * 53 + 1) * k * 2.4, Math.sin(app.time * 47 + 2) * k * 1.6)); }

/* Everything there is to see this frame, and where the camera is. The headset uses the same list. */
function sceneNow() {
  const view = $('view'), tall = view.clientHeight > view.clientWidth, m = app.match, inLobby = ['lobby', 'count', 'store'].includes(app.mode);
  render.day = render.kind.n === 4 ? NEON_DAY : mood.tend(); const out = { solids: [...meshes.world], sea: meshes.sea, lights: [], skins: [], lines: [], dots: [], panels: inLobby || (m && m.demo) ? [meshes.sign] : [], walls: [], focus: STAGE, shadowRadius: 13, still: meshes.world, push: [] };
  for (const s of meshes.spinning) out.solids.push({ mesh: s.mesh, m: m4(s.p, qmul(qeuler(0, s.yaw, 0), qeuler(0, 0, calm ? 20 : app.time * s.speed % 360))) });
  clouds(out, app.time); lamplight(out, inLobby || !m || m.demo || !m.player ? STAGE : m.player.pos);
  if (inLobby) {
    const { out: near, side } = lobby.axes(), sway = calm ? 0 : Math.sin(app.time * .35) * .16, H = view.clientHeight, short = H < 480;
    for (const [key, w] of lobby.cast) { if (vr.on && key === 'you') continue; dress(w, out); if (w.gun) drawGun(w.gun, out); }
    trample(null, STAGE, out); if (vr.on) return out;
    let p, look, fov;
    if (app.mode === 'store') { // up close, with room for the shelves
      const w = lobby.cast.get('you'), at = w ? w.home : STAGE, kind = store.picked ? store.picked.kind : 'hat', far = { hat: 2.7, outfit: 4, glider: 8.2, paint: 3.3 }[kind], up = { hat: 1.6, outfit: 1.12, glider: 2.25, paint: 1.25 }[kind], wideShop = view.clientWidth > 700 || short;
      p = add(add(at, mul(near, far)), add([0, up + .35, 0], mul(side, sway * .5))); look = add(at, add([0, wideShop ? up : up - far * .235, 0], mul(side, wideShop ? far * .24 : 0))); fov = tall && !wideShop ? 52 : 40;
      app.cam = app.cam && app.cam.shop ? { shop: 1, p: mix3(app.cam.p, p, .12), look: mix3(app.cam.look, look, .12) } : { shop: 1, p, look }; p = app.cam.p; look = app.cam.look;
    } else {
      app.cam = null; const broad = view.clientWidth > 900, aside = short ? .95 : broad ? 1.05 : 0; // wide screens: squad on the left, buttons on the right
      p = add(add(STAGE, mul(near, tall ? 7 : 6.4)), add(mul(side, sway), [0, 1.75, 0])); look = add(STAGE, add([0, tall ? .1 : short || broad ? .95 : H < 640 ? .4 : .5, 0], mul(side, sway * .4 + aside))); fov = tall ? 51 : short || broad ? 31 : 42;
    }
    out.cam = { p, q: qlook(sub(look, p)), fov }; return out;
  }
  const you = m.player; if (you && you.trying && you.trying.scene) return courseScene(you.trying, you);
  const watching = you && !you.alive && !you.trying && app.watch && !vr.on, behind = you && you.third && !watching && !you.scoped;
  let cam, radius = 30;
  if (watching) { // behind a friend's shoulder
    const f = app.watch, back = norm([-Math.sin(f.yaw), .38, -Math.cos(f.yaw)]), from = add(f.p[CHEST], [0, .5, 0]), far = f.air ? 7 : 4.4, h = castWorld(from, back, far), goal = mad(from, back, h ? Math.max(1.2, h.t - .3) : far);
    app.eye = app.eye && len(sub(app.eye, goal)) < 25 ? mix3(app.eye, goal, .12) : goal;
    cam = { p: app.eye, q: qlook(sub(from, app.eye)), fov: tall ? 72 : 58 }; out.focus = f.root;
  } else if (you && m.party === 0 && you.double && you.alive && !vr.on && m.now - m.over.at > .5) { // the party: once round the winners
    const u = m.now - m.over.at, a = you.yaw + .45 + (calm ? 0 : u * .32), o = [Math.sin(a), .22, Math.cos(a)], from = add(you.double.p[CHEST], [0, .1, 0]), far = tall ? 5.4 : 4.6, h = castWorld(from, norm(o), far), goal = mad(from, norm(o), h ? Math.max(1.6, h.t - .3) : far); app.eye = app.eye ? mix3(app.eye, goal, .07) : you.cam().p; cam = { p: app.eye, q: qlook(sub(add(from, [0, tall ? -.35 : .1, 0]), app.eye)), fov: tall ? 70 : 54 }; out.focus = you.pos; radius = 16; partying(m, out, from);
  } else if (you) {
    app.eye = null; const c = you.cam(), q = c.q, eye = you.eye(), f = qrot(q, [0, 0, 1]);
    const wide = behind ? (tall ? 78 : 62) : tall ? 84 : 68, rush = you.how === 8 && !calm ? sat((Math.hypot(you.vel[0], you.vel[2]) - 8) / 18) * 9 : you.dashing > m.now && !calm ? 10 : 0; app.rush = mix(app.rush || 0, rush, .12); cam = { p: c.p, q, fov: Math.min(150, Math.atan(Math.tan((wide + app.rush) * DEG / 2) / you.zoomed) * 2 / DEG) }; if (behind) cam.p[1] = Math.max(cam.p[1], floorAt(cam.p[0], cam.p[2], cam.p[1] + .3) + .2); quake(cam); out.focus = add([eye[0], floorAt(eye[0], eye[2], eye[1]), eye[2]], mul(norm(flat(f)), 17));
    if (!you.landed) radius = you.how === 6 ? 26 : 90; if (you.how === 6) out.focus = [...you.pos];
  } else {
    const o = SUNNY + .12 + Math.sin(app.orbit) * .3, f = app.look, back = norm([Math.sin(o), .1, Math.cos(o)]), from = add(f, [0, .25, 0]);
    let d = tall ? 6.6 : 6.2; const h = castWorld(from, back, d); if (h) d = Math.max(3, h.t - .5);
    for (const l of leaves) { const to = sub(l.p, from), k = dot(to, back), off = dot(to, to) - k * k; if (k > 0 && off < l.r * l.r) d = Math.min(d, Math.max(3, k - Math.sqrt(l.r * l.r - off) - .4)); }
    const p = mad(from, back, d); p[1] = Math.max(p[1], height(p[0], p[2]) + .7, SEA + .8);
    cam = { p, q: qlook(sub(add(f, [0, tall ? .28 : .3, 0]), p)), fov: tall ? 66 : 48 }; out.focus = f; radius = 22;
  }
  out.cam = cam; out.shadowRadius = radius; screen_.tall = tall; screen_.wide = Math.tan(cam.fov * DEG / 2) * view.clientWidth / view.clientHeight;
  const ahead = qrot(cam.q, [0, 0, 1]);
  for (const f of m.fighters) { if (f.slung || f.stowed) wearBack(f); if (f.human && f.alive && (f.isPlayer ? vr.on || (behind && you.boomed > .95) : len(sub(f.root, cam.p)) < 70)) drawPack(f, out); }
  for (const g of m.guns) { const to = sub(g.pos, cam.p), mine = you && g.holder === you, d2 = dot(to, to); if (mine ? !watching && !you.scoped && (!behind || you.boomed > .95) : dot(to, ahead) > -2 && d2 < (g.holder ? 6400 : 3600)) drawGun(g, out); if (g.lit && d2 < 22500 && dot(to, ahead) > 0) m.toys.beam(out, g.pos, 'gun', 7.5, .36, cam.p); } // skip guns too far away to see
  for (const f of m.fighters) if (!f.isPlayer && f.deadFor < 12) { const to = sub(f.root, cam.p), d2 = dot(to, to); trail(f, out); if (d2 > 62500 || (d2 > 200 && dot(to, ahead) < -3)) continue; dress(f, out); }
  if (you && you.alive && has(you, 'hunt')) { const k = .5 + .3 * Math.sin(app.time * 6); out.ghosts = m.fighters.filter(f => f.squad !== you.squad && f.alive && f.health < 72 && !f.isPlayer && len(sub(f.root, you.pos)) < 95).map(f => ({ mesh: meshes.wobbler, bones: f.bones, col: [2.2, .35, .12, k] })); }
  trample(m, cam.p, out); if (behind) { if (you.double && you.boomed > .95) { dress(you.double, out); trail(you.double, out); } } else if (you && !watching && !you.scoped && you.bones && (you.alive || vr.on)) dress(you, out);
  for (const l of m.loot) { const to = sub(l.pos, cam.p); if (dot(to, ahead) > -2 && dot(to, to) < 3600) l.scene(out, app.time, m.toys, cam.p); }
  m.toys.scene(out, cam.p, ahead); m.cars.scene(out, cam.p, ahead); if (m.chests) m.chests.scene(out, cam.p, ahead); m.souls.scene(out, cam.p, ahead); m.tricks.scene(out); m.legends.scene(out, cam.p); if (m.whale) { m.whale.scene(out, m.now, cam.p, 1, Math.ceil(m.fighters.length / 18)); m.drops.scene(out, cam.p); } if (m.giant) m.giant.scene(out); shocks(m, out); ropes(m, out); m.show.scene(out, cam.p, qrot(cam.q, [0, 1, 0]));
  if (!m.demo) { // pillars, and the glow that shows where they'll land or that the gaps have shut
    const beat = .5 + .5 * Math.sin(app.time * 7); for (const r of m.oldRings) r.scene(out, r.sink || 0); for (const r of [m.ring, m.rising]) if (r) r.scene(out);
    if (m.coming) out.walls.push({ c: m.next.c, r: m.next.r, low: SEA - 1, high: 9 + 16 * sat(1 - m.coming / PILLAR.warn), col: [1, .82, .25, calm ? .4 : .28 + .22 * beat] });
    if (m.ring && m.since > PILLAR.close - 2) out.walls.push({ c: m.ring.c, r: m.ring.r, low: SEA - 1, high: 15, col: [.6, .3, 1, .72 * sat((m.since - PILLAR.close + 2) / 2)] });
  }
  if (you && cursed(you, 'fog') && !watching) { out.solids = out.solids.filter(o => o.tint !== CLOUD_TINT); out.fog = { c: [.66, .68, .74], start: 1.5, range: 15, max: .985, sky: .985 }; }
  if (you && !watching && !vr.on && you.down <= 0 && !you.scoped) { const M = m4(add(cam.p, qrot(cam.q, tall ? [.21, .19, 1] : [0, .3, 1])), cam.q), S = tall ? .25 : .32; for (let k = 0; k < 3; k++) { M[k] *= S; M[4 + k] *= S; } scope(you, out, M); }
  for (const l of m.lines) { const k = 1 - l.age / .07; out.lines.push({ a: l.a, b: l.b, c: l.c, a0: .35 * k, a1: .95 * k }); }
  WORK.sweep(out); out.dots = out.dots.concat(m.dots.map(s => ({ p: s.p, size: s.size, c: s.c, glow: s.glow || 0, a: Math.min(1, (s.life - s.age) / s.life * 2) })));
  return out;
}
function drawScene() { const s = sceneNow(); render.draw(s, app.time); }

/* ---------------- running ---------------- */
function tick(dt) {
  app.time += dt; const m = app.match, view = $('view');
  if (app.mode === 'lobby' || app.mode === 'count' || app.mode === 'store') {
    lobby.update(dt); if (vr.on) vr.lobby(dt);
    if (app.mode === 'count') { const was = Math.ceil(app.count - .2); app.count -= dt; const now = Math.ceil(app.count - .2); if (now !== was || app.count + dt === 3.2) sound('beep', null, now <= 0 ? 1.6 : 1, .7); if (app.count <= 0) play(); }
    return;
  }
  readKeys(); m.update(dt); app.quake = Math.max(0, app.quake - dt * 1.7);
  if (m.player && !m.player.alive && !m.player.trying && !m.over && (!app.watch || (!app.watch.alive && app.watch.deadFor > 1.4))) app.watch = nextFriend(app.watch);
  if (m.demo) {
    // Title screen: follow whoever is still fighting, and start again when it's settled.
    const up = m.fighters.filter(f => f.alive), o = SUNNY + .12 + Math.sin(app.orbit) * .3;
    const looks = f => Math.sin(f.yaw) * Math.sin(o) + Math.cos(f.yaw) * Math.cos(o), score = f => looks(f) * 4 - len(sub(f.aimPoint(), app.look)) * .5;
    const done = m.star && (m.star.alive ? m.now - m.starAt > 3.5 && looks(m.star) < -.2 : m.star.deadFor > 1.3);
    if (up.length && (!m.star || done)) { m.star = up.reduce((a, b) => score(a) > score(b) ? a : b); m.starAt = m.now; }
    const s = m.star, to = s.target ? sub(s.target.aimPoint(), s.aimPoint()) : [0, 0, 0], l = len(to), goal = mad(s.aimPoint(), to, l ? Math.min(.3, (view.clientWidth > view.clientHeight ? 1.4 : .45) / l) : 0);
    app.look = mix3(app.look, goal, 1 - Math.exp(-2.2 * dt)); if (!calm) app.orbit += dt * .16;
    if (up.length <= 1) { m.doneAt = m.doneAt || m.now; if (m.now - m.doneAt > 2.5) demo(); }
  }
}
function demo() { app.match = new Match({ demo: true }); app.look = app.look && app.mode === 'title' ? app.look : add(RING, [0, 1.2, 0]); }

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, slowPhone = matchMedia('(pointer: coarse)').matches;
let last = 0;
/* Slow phone: drop the extras one at a time, then draw fewer pixels. What it settles on is remembered. */
const pace_ = {
  slow: 0, count: 0, wasAt: 0, was: 1, settled: false,
  begin() { this.slow = this.wasAt = 0; this.count = -60; this.settled = false; let n = 3; try { const v = localStorage.getItem('wobbly-level'); if (v !== null) n = clamp(+v + 1, 2, 3); } catch { /* private window */ } render.small = matchMedia('(pointer: coarse)').matches; render.setLevel(n); render.bloom = true; render.quality = 1; },
  save() { try { localStorage.setItem('wobbly-level', String(render.level)); } catch { /* private window */ } },
  watch(raw) { // the first second doesn't count: everything's still warming up
    if (raw >= 200 || this.settled) return; if (++this.count <= 0) return; this.slow += raw; if (this.count < 45) return; const now = this.slow / 45, L = render.kind; this.slow = this.count = 0;
    if (this.wasAt && now > this.wasAt * .93) { render.quality = this.was; this.settled = true; }              // fewer pixels didn't help (battery saver, perhaps), so put it back
    else if (now > 20.5 && L.n && render.level > 1) { render.setLevel(render.level - 1); this.wasAt = 0; this.save(); }                // first the reflections, then the rays and half the grass
    else if (now > 23 && render.bloom && !L.edges && L.n !== 5) { render.bloom = false; this.wasAt = 0; }         // then the glow
    else if (now > 23 && render.quality > .5) { this.wasAt = now; this.was = render.quality; render.quality *= .8; }
    else this.wasAt = 0;
  }
};
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000 || 0), raw = t - last; last = t;
  if (app.hold || vr.on) return;              // held while testing the page; the headset has its own clock
  music.tend(dt); render.punch = Math.max(0, render.punch - raw / 320); render.grey = moveTo(render.grey, app.match && app.match.player && app.mode === 'play' && !app.match.player.alive && !app.match.player.trying && !app.watch ? .2 : 1, raw / 700);
  if (!app.paused || (app.match && app.match.online)) tick(dt * (app.mode === 'play' || app.mode === 'over' ? app.match.show.pace(dt) : 1));
  drawScene(); drawHud(dt);
  pace_.watch(raw);
}

{
  const canvas = $('view');
  try {
    render = new Renderer(canvas, looks.saved()); loadMeshes(); looks.ready(); pace_.begin();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); app.hold = true; });
    canvas.addEventListener('webglcontextrestored', () => { render = new Renderer(canvas, looks.key); words.forget(); loadMeshes(); looks.ready(); pace_.begin(); store.pictures = {}; app.hold = false; });
    bindControls(); setTouch(matchMedia('(pointer: coarse)').matches);
    try { localStorage.removeItem('wobbly-voice'); } catch { /* private window */ } lobby.bind(); store.bind(); looks.bind(); vr.find(); demo(); show('title'); net.start(() => { party.tend(); lobby.refresh(); }); for (let k = 0; k < 100; k++) tick(1 / 60); setTimeout(() => { if (!nav.first) loadNav(); }, 900); // so the first picture is mid-fight
    requestAnimationFrame(frame);
  } catch (e) {
    document.body.dataset.mode = 'broken'; $('broken').textContent = 'This preview needs a browser with WebGL 2, and this one can\'t start it. Try the latest Chrome or Safari.'; console.error(e);
  }
}
