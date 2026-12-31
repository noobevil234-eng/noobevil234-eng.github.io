// Your own settings, kept on this headset or this computer only. menu.js changes them; the rest of the game reads them from G.prefs.
const KEY = 'swat-prefs';
export const DEFAULTS = {
  vol: 1,          // everything you hear, 0 to 1
  voice: 1,        // the other players' voices, 0 to 2
  smooth: false,   // turning with the stick: clicks (false) or a smooth turn (true)
  snap: 45,        // degrees per click: 30, 45, 60 or 90
  speed: 2.5,      // smooth turn, radians a second: 1 to 5
  vig: 0,          // dark edges while the stick moves or turns you: 0 none, 1 a little, 2 more, 3 a lot
  swap: false,     // false: left stick walks, right stick turns. true: the other way round
  gfx: 1           // 0 faster, 1 normal, 2 sharper
};
export const SNAPS = [30, 45, 60, 90];
// not on the menu any more: always the normal picture and no dark edges, whatever was saved before
const FIXED = ['vig', 'gfx'];
// how sharp the picture is: pixels in the headset (from the next time you put it on), fixed foveation, pixels on a screen
export const GFX = [{ scale: .8, fov: 1, ratio: 1 }, { scale: 1, fov: 1, ratio: 1.5 }, { scale: 1.25, fov: .6, ratio: 2 }];

export class Prefs {
  constructor() { Object.assign(this, DEFAULTS); this.load(); this.listeners = []; }
  load() { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const k in DEFAULTS) if (!FIXED.includes(k) && typeof s[k] === typeof DEFAULTS[k]) this[k] = s[k]; } catch (_) { } this.fix(); }
  fix() { const c = (v, a, b) => Math.min(b, Math.max(a, v)); this.vol = c(this.vol, 0, 1); this.voice = c(this.voice, 0, 2); this.speed = c(this.speed, 1, 5); this.vig = Math.round(c(this.vig, 0, 3)); this.gfx = Math.round(c(this.gfx, 0, 2)); if (!SNAPS.includes(this.snap)) this.snap = 45; }
  save() { try { const o = {}; for (const k in DEFAULTS) o[k] = this[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) { } }
  set(k, v) { if (this[k] === v) return; this[k] = v; this.fix(); this.save(); for (const f of this.listeners) f(k, this[k]); }
  on(f) { this.listeners.push(f); }
  // [the hand that walks, the hand that turns]
  sticks(hands) { return this.swap ? [hands[1], hands[0]] : [hands[0], hands[1]]; }
  get look() { return GFX[this.gfx]; }
}
