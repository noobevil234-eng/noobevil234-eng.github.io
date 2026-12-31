// Your profile: a name and what you have done, kept on this headset or this computer only. No account and no sign-in.
// The first time the game starts here it makes up a name; the settings menu (menu.js) can roll a new one or type your own.
// The name goes to the others in a match (match.js) and is written on a tape on your chest (tapes.js).
const KEY = 'swat-profile';
export const LONG = 10;                                                                  // letters a name may have, spaces included: what fits on a name tape
// only what the pixel letters on the tape can show: A to Z, 0 to 9 and single spaces
export const clean = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/ +/g, ' ').trim().slice(0, LONG).trim();
export const fine = s => clean(s).length >= 2;
const FIRST = ['GRIM', 'IRON', 'LUCKY', 'QUIET', 'RUSTY', 'SLY', 'BOLD', 'DUSTY', 'SWIFT', 'COLD', 'WILD', 'LOUD', 'TOUGH', 'SHADY', 'ROWDY', 'FUZZY', 'SALTY', 'MOSSY', 'STONY', 'FOGGY', 'BRAVE', 'SNEAKY', 'GRUMPY', 'DIZZY', 'SPICY'];
const LAST = ['FOX', 'OWL', 'CROW', 'MOLE', 'BEAR', 'WOLF', 'HAWK', 'MOTH', 'NEWT', 'YAK', 'ELK', 'RAM', 'BOAR', 'TOAD', 'CRAB', 'MULE', 'LYNX', 'BISON', 'OTTER', 'RAVEN', 'GECKO', 'MOOSE', 'PIKE', 'WASP'];
const any = l => l[Math.floor(Math.random() * l.length)];
// two words that fit on the tape together
export function madeUp() { for (;;) { const n = any(FIRST) + ' ' + any(LAST); if (n.length <= LONG) return n; } }
export const STATS = ['kills', 'deaths', 'wins', 'matches'];

export class Profile {
  constructor() { this.name = ''; for (const k of STATS) this[k] = 0; this.listeners = []; this.load(); if (!fine(this.name)) { this.name = madeUp(); this.save(); } }
  load() { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (typeof s.name === 'string') this.name = clean(s.name); for (const k of STATS) if (Number.isFinite(s[k]) && s[k] >= 0) this[k] = Math.floor(s[k]); } catch (_) { } }
  save() { try { const o = { name: this.name }; for (const k of STATS) o[k] = this[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch (_) { } }
  on(f) { this.listeners.push(f); }
  tell(k) { for (const f of this.listeners) try { f(k); } catch (e) { setTimeout(() => { throw e; }); } }
  // a new name: false if it is too short or the same as before
  rename(s) { const n = clean(s); if (n.length < 2 || n === this.name) return false; this.name = n; this.save(); this.tell('name'); return true; }
  roll() { let n; do n = madeUp(); while (n === this.name); this.rename(n); }
  count(k) { if (!STATS.includes(k)) return; this[k]++; this.save(); this.tell(k); }
  // kills for every death, with one figure after the point
  get ratio() { return (this.kills / Math.max(1, this.deaths)).toFixed(1); }
}
