// STAFF LOOKS: clothes only the owner and the mods can wear (staffmenu.js lets them pick, match.js tells everybody, the hub checks they are staff).
//   staffKiller: the killer from Run Hide Fight, as ordinary clothes (radio, cuffs and all), so that staff can wear him in any mode.
import { Model } from './avatar.js';
export function staffKiller(killer) { const m = Object.assign(Object.create(Model.prototype), killer); m.kind = ''; m.team = 1; m.meshes = killer.meshes; return m; }
