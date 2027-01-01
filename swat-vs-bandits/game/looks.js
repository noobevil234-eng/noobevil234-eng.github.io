// STAFF LOOKS: clothes only the owner and the mods can wear (staffmenu.js lets them pick, match.js tells everybody, the hub checks they are staff).
// Every outfit in the game, each as a plain copy that does not count as the mode's VIP, hostage or killer (no special parts, just the clothes, radio and cuffs and all).
// The copies go into G.models from place 10 on, in the order of LOOK_NAMES (staff.js). In TTT and Run Hide Fight nobody wears them (match.js applyLooks),
// so that no outfit gives away or fakes a secret part
import { Model } from './avatar.js';
import { LOOK_NAMES } from './staff.js';
const FROM = { urban: [0, 0], woodland: [1, 0], visor: [8, 0], bandit: [2, 1], duct: [3, 1], fur: [7, 1], parka: [9, 1], vip: [4, 0], hostage: [5, 0], killer: [6, 1] };      // which model, which side it is dressed for
export function asClothes(src, team) { const m = Object.assign(Object.create(Model.prototype), src); m.kind = ''; m.team = team; m.meshes = src.meshes; return m; }
export const staffKiller = killer => asClothes(killer, 1);
export function staffLooks(models) { for (const n of LOOK_NAMES) { const [i, t] = FROM[n]; models.push(asClothes(models[i], t)); } }
