// STAFF: the owner and the mods. You sign in behind you while you pick your side (staffpad.js), by typing a code.
// Everything in this page can be read by anybody on GitHub, so the codes are never checked here: the game's database (Supabase) keeps them
// only as scrambled hashes and answers yes or no. A headset that typed a right code gets a secret of its own, kept here, that stands for it.
//
// In a match nobody has to believe you: the hub asks your headset a fresh question ('SQ'), your headset hands that question to the database
// together with its secret, and the hub then asks the database what it was told ('SA'). Only then does the hub put your role on the list it
// sends to everybody (match.js), and your name tape turns gold (owner) or blue (mod) (tapes.js).
//
// The very first time, there is no owner code yet: a one-time setup code (not in this page) lets the owner choose it on the keypad.
// The owner can then make one-time mod codes, see the mods and take one away.
const URL_ = 'https://tvgebeumarjnwjvuffva.supabase.co/rest/v1/rpc/', KEY = 'sb_publishable_iRu43g7bCeuxvzPI2ac6eQ_ftaGT4PS', STORE = 'swat-staff';
// what staff wear and carry: a look from LOOK_NAMES (or '' for the team's own clothes) and a gun from GUNS (or none); kept on the headset.
// Every outfit in the game (looks.js makes a plain copy of each in G.models, from place 10 on) and every gun; not the girl, who was taken out
export const LOOK_NAMES = ['urban', 'woodland', 'visor', 'bandit', 'duct', 'fur', 'parka', 'vip', 'hostage', 'killer'], LOOK_SAY = ['SWAT city', 'SWAT woods', 'SWAT visor', 'Bandit', 'Bandit tape', 'Fur coat', 'Parka', 'VIP suit', 'Hostage', 'Killer'];
export const GUNS = ['toy', 'm4', 'carbine', 'smg', 'shotgun', 'lmg', 'pistol', 'drill'], GUN_SAY = ['Toy carbine', 'M4', 'Carbine', 'SMG', 'Shotgun', 'Machine gun', 'Pistol', 'Drill'], DRESS = 'swat-staff-dress';
export const LOOK_AT = Object.fromEntries(LOOK_NAMES.map((n, i) => [n, 10 + i]));     // LOOK_AT: where main.js puts each look in G.models. A look saved or sent that is not listed (like the old girl) means the team's own clothes     // LOOK_AT: where main.js puts each look in G.models. A look saved or sent that is not listed (like the old girl) means the team's own clothes
export const ROLES = ['owner', 'mod'];
// codes are letters and numbers only, 4 to 12 of them
export const CODE = 12, tidy = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE), okCode = s => tidy(s).length >= 4;
// what staff may do to whom: the owner to anybody, a mod to players who are not staff. Nobody to himself
export const KICK = 10 * 60e3, MUTE = 15 * 60e3;          // KICK: only how long a kick message may say; a kick keeps nobody out once the game is opened again
export const may = (by, target) => !!by && (target !== 'owner' || by === 'owner') && (target !== 'mod' || by === 'owner');
// this headset, so that a kicked or muted player is still known when he comes back with a new number. (A cheater can get a new one; a real ban would need accounts.)
export function deviceId(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  let d = ''; try { d = store && store.getItem('swat-device') || ''; } catch (_) { } if (/^[a-z0-9]{12,24}$/.test(d)) return d;
  d = Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); try { store && store.setItem('swat-device', d); } catch (_) { } return d; }
// a fresh question for one player
export function question() { const b = new Uint8Array(16); crypto.getRandomValues(b); return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); }

export class Staff {
  constructor(opts = {}) {
    this.f = opts.fetch || ((...a) => fetch(...a)); this.s = opts.store || (typeof localStorage !== 'undefined' ? localStorage : null); this.key = ''; this.role = ''; this.cbs = [];
    try { const j = JSON.parse(this.s && this.s.getItem(STORE) || 'null'); if (j && typeof j.key === 'string' && ROLES.includes(j.role)) { this.key = j.key; this.role = j.role; } } catch (_) { }
    this.fly = false; this.speed = 1; this.esp = false; this.aim = false;
    this.look = ''; this.gun = ''; try { const d = JSON.parse(this.s && this.s.getItem(DRESS) || 'null'); if (d && LOOK_NAMES.includes(d.look)) this.look = d.look; if (d && GUNS.includes(d.gun)) this.gun = d.gun; } catch (_) { }
    if (this.key && !opts.quiet) this.check();
  }
  dress(look, gun) { if (look !== undefined) this.look = LOOK_NAMES.includes(look) ? look : ''; if (gun !== undefined) this.gun = GUNS.includes(gun) ? gun : ''; try { this.s && this.s.setItem(DRESS, JSON.stringify({ look: this.look, gun: this.gun })); } catch (_) { } }
  on(f) { this.cbs.push(f); }
  tell() { for (const f of this.cbs) try { f(this.role); } catch (e) { setTimeout(() => { throw e; }); } }
  save() { try { if (!this.s) return; if (this.key) this.s.setItem(STORE, JSON.stringify({ key: this.key, role: this.role })); else this.s.removeItem(STORE); } catch (_) { } }
  async rpc(fn, body) { const r = await this.f(URL_ + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(fn + ' ' + r.status); const t = await r.text(); return t ? JSON.parse(t) : null; }
  keep(j) { if (j && typeof j.key === 'string' && ROLES.includes(j.role)) { this.key = j.key; this.role = j.role; this.save(); this.tell(); return j.role; } return null; }
  // { role } when it worked, { setup: true } for the one-time setup code, or { err: 'wrong' | 'wait' | 'net' }
  async signIn(code, name) { try { const j = await this.rpc('swat_staff_sign_in', { code: tidy(code), nm: name || '' }); if (j && j.setup) return { setup: true }; const r = this.keep(j); return r ? { role: r } : { err: j && j.err === 'wait' ? 'wait' : 'wrong' }; } catch (_) { return { err: 'net' }; } }
  async setOwner(setup, code, name) { try { const j = await this.rpc('swat_staff_set_owner', { setup: tidy(setup), code: tidy(code), nm: name || '' }); const r = this.keep(j); return r ? { role: r } : { err: (j && j.err) || 'wrong' }; } catch (_) { return { err: 'net' }; } }
  // still staff? A mod who was taken away hears it here. With no internet, it stays as it was
  async check() { if (!this.key) return this.role; try { const r = await this.rpc('swat_staff_me', { k: this.key }); if (!ROLES.includes(r)) { this.key = ''; this.role = ''; this.save(); this.tell(); } else if (r !== this.role) { this.role = r; this.save(); this.tell(); } } catch (_) { } return this.role; }
  async signOut() { const k = this.key; this.key = ''; this.role = ''; this.save(); this.tell(); if (k) try { await this.rpc('swat_staff_sign_out', { k }); } catch (_) { } }
  // in a match: answer the hub's question, and (as the hub) read the answer
  async vouch(c) { if (!this.key || typeof c !== 'string') return null; try { const r = await this.rpc('swat_staff_vouch', { k: this.key, c }); return ROLES.includes(r) ? r : null; } catch (_) { return null; } }
  async answer(c) { try { const r = await this.rpc('swat_staff_check', { c }); return ROLES.includes(r) ? r : null; } catch (_) { return null; } }
  // the owner only
  async newModCode() { try { const c = await this.rpc('swat_staff_new_mod_code', { k: this.key }); return typeof c === 'string' ? c : null; } catch (_) { return null; } }
  async mods() { try { const j = await this.rpc('swat_staff_list', { k: this.key }); return j && Array.isArray(j.mods) ? j : null; } catch (_) { return null; } }
  async remove(id) { try { return !!await this.rpc('swat_staff_remove', { k: this.key, who: id }); } catch (_) { return false; } }
  // bans: staff ban a headset (its game id, with the made-up name), see the list and lift one; anybody may ask whether a headset is banned
  async ban(dev, nm) { if (!this.key) return false; try { return !!await this.rpc('swat_staff_ban', { k: this.key, d: dev, nm: nm || '' }); } catch (_) { return false; } }
  async unban(dev) { if (!this.key) return false; try { return !!await this.rpc('swat_staff_unban', { k: this.key, d: dev }); } catch (_) { return false; } }
  async bans() { if (!this.key) return null; try { const j = await this.rpc('swat_staff_bans', { k: this.key }); return Array.isArray(j) ? j : null; } catch (_) { return null; } }
  async banned(dev) { try { return (await this.rpc('swat_staff_banned', { d: dev })) === true; } catch (_) { return null; } }    // null: could not ask
}
