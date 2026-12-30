// The maps. Everything that differs from one to the next is here: the building, its air and light, where each team's furniture stands, how a bomb gets in.
// A new map needs a model (.glb), a level file (.json: where you can walk, how bright it is, starting places, the computer players' road map),
// an entry in PLACES, and a line in choices.js.
//   sky, sun, haze, far, clear   can you see the sky, does the sun shine, colour of the haze and how far you see through it, colour behind everything
//   wind                         how loud and how fast the wind blows
//   expo(x, z, y)                how wide your eyes open there
//   below                        the air under the ground: eyes at height [none of it, all of it], haze, far, wind
//   shift, board                 where each team's tables, bombs and laptop stand, counted from where they stand in the city; where its score board hangs
//   deep, lanes                  how far into the other half the computer players push; ways through the map [x, x] they spread over (each life takes one).
//                                A third number says whether it leads through the tunnels: -1 under the ground, 1 over it
//   bomb                         where it can go [x, x, z, z], how much of the map the laptop shows and how bright, how bright the pilot sees it,
//                                and ceilings it breaks through: everything above `h` inside these fields [x, x, z, z].
//                                Without this line there are no air bombs on that map: no laptop on the table and no bombs in the rack
import * as THREE from 'three';
import { look, HAZE, clamp, lerp } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const PLACES = {
  city: {
    files: ['city_4.glb', 'level_4.json'], sky: true, sun: 1, haze: HAZE, far: 115, clear: 0x999770, wind: [.26, 1],
    // the tunnels; the bases, the shop and the room with the cellar stairs; the church and the machine hall; the market and the garage; the streets
    expo(x, z, y) { const a = Math.abs(x), b = Math.abs(z); return y < -.6 ? 2.1 : a < 6 && b > 34 || x > 8.5 && x < 18.5 && z > -9 && z < 3 || x < -8.5 && x > -18.5 && z < -7 && z > -14.5 ? 2.25 : a > 50.4 && b < 5.3 ? 2.0 : a > 24.5 && a < 35.5 && b < 10.5 ? 1.75 : 1.38; },
    below: { at: [.7, -1.5], haze: V(.040, .036, .025), far: 62, wind: [.06, .5] },
    shift: [[0, 0, 0], [0, 0, 0]], board: [[0, 4.25, 34.42], [0, 4.25, -34.42]], deep: .74, lanes: [[-8.5, 8.5, 1], [-35.6, -8.5, 1], [8.5, 35.6, 1], [-66, -35.5, 1], [-66, -35.5, 1], [35.5, 66, 1], [35.5, 66, 1], [-25, 25, -1], [-25, 25, -1], [-66, 4, -1], [-4, 66, -1]],
    bomb: { lim: [-52, 52, -63, 63], plan: [86, 52.4, 2.05], view: 2.05 } },
  subway: {
    files: ['subway.glb', 'subway_3.json'], sky: false, sun: 0, haze: V(.046, .056, .048), far: 78, clear: 0x040605, wind: [.08, .5],
    expo: () => 2.2,
    shift: [[0, 1, -9.6], [0, 1, 9.6]], board: [[0, 4.32, 35.47], [0, 4.32, -35.47]], deep: .74, lanes: [[-19, -10.6], [-10.4, -4], [-3.9, 3.9], [4, 10.4], [10.9, 21.4]] },
  // four floors round an open hall, with stairs and lifts between them (lift.js), doors (doors.js) and only those pieces drawn that can be seen (pieces.js).
  // deep: here it is how much of the way to the other base, 0 to 1
  office: {
    files: ['office.glb', 'office_3.json'], sky: true, sun: 0, haze: V(.150, .162, .130), far: 118, clear: 0x7d7c60, wind: [.10, .6],
    expo: x => x < -12.9 ? 1.5 : 2.0,
    shift: [[0, 0, -22.6], [0, 10.8, 22.6]], board: [[0, 3.32, 22.47], [0, 14.12, -22.47]], deep: .8, lanes: [[-13, -4.5], [-4.6, 4.6], [4.5, 13]] }
};
// the station between two rounds has its own air
export const STATION = { sky: false, sun: 0, haze: V(.036, .044, .040), far: 62, clear: 0x030504, wind: [.10, .55] };

// what the air is like where you are now
export function weather(G, renderer) {
  const on = G.hall && G.hall.on, a = on ? STATION : G.place, L = G.lobby && G.lobby.on; G.town.visible = !on; G.city.sky.visible = a.sky; look.sun.value = L ? 1 : a.sun; look.haze.value = a.haze; look.far.value = a.far; renderer.setClearColor(a.clear); G.snd.air = a.wind; if (G.snd.breeze && !L) G.snd.breeze.set(...a.wind, .6); }

// under the streets the air is another one: as your eyes sink below the pavement it gets dark and thick, and the wind stays outside. y: how high your eyes are
const mist = V(); let deep = 0;
export function below(G, y) {
  const a = G.place, b = a.below; if (!b) { deep = 0; return; } let k = clamp((b.at[0] - y) / (b.at[0] - b.at[1]), 0, 1); k = k * k * (3 - 2 * k); look.haze.value = mist.copy(a.haze).lerp(b.haze, k); look.far.value = lerp(a.far, b.far, k);
  if (Math.abs(k - deep) > .06 || k !== deep && (k === 0 || k === 1)) { deep = k; G.snd.air = a.wind.map((v, i) => lerp(v, b.wind[i], k)); if (G.snd.breeze) G.snd.breeze.set(...G.snd.air, .25); } }
