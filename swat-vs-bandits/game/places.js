// The maps. Everything that differs from one to the next is here: the building, its air and light, where each team's furniture stands, how a bomb gets in.
// A new map needs a model (.glb), a level file (.json: where you can walk, how bright it is, starting places, the computer players' road map),
// an entry in PLACES, and a line in choices.js.
//   sky, sun, haze, far, clear   can you see the sky, does the sun shine, colour of the haze and how far you see through it, colour behind everything
//   wind                         how loud and how fast the wind blows
//   expo(x, z)                   how wide your eyes open there
//   shift, board                 where each team's tables, bombs and laptop stand, counted from where they stand in the city; where its score board hangs
//   deep, lanes                  how far into the other half the computer players push; ways through the map [x, x] they spread over (each life takes one)
//   bomb                         where it can go [x, x, z, z], how much of the map the laptop shows and how bright, how bright the pilot sees it,
//                                and ceilings it breaks through: everything above `h` inside these fields [x, x, z, z]
import * as THREE from 'three';
import { look, HAZE } from './look.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const PLACES = {
  city: {
    files: ['city_3.glb', 'level_2.json'], sky: true, sun: 1, haze: HAZE, far: 115, clear: 0x999770, wind: [.26, 1],
    expo: (x, z) => Math.abs(x) < 6 && Math.abs(z) > 34 || x > 8.5 && x < 18.5 && z > -9 && z < 3 ? 2.25 : 1.38,
    shift: [[0, 0, 0], [0, 0, 0]], board: [[0, 4.25, 34.42], [0, 4.25, -34.42]], deep: 37,
    bomb: { lim: [-26, 26, -63, 63], plan: [66, 40, 2.05], view: 2.05 } },
  subway: {
    files: ['subway.glb', 'subway.json'], sky: false, sun: 0, haze: V(.046, .056, .048), far: 78, clear: 0x040605, wind: [.08, .5],
    expo: () => 2.2,
    shift: [[0, 1, -9.6], [0, 1, 9.6]], board: [[0, 4.32, 35.47], [0, 4.32, -35.47]], deep: 33, lanes: [[-19, -10.6], [-10.4, -4], [-3.9, 3.9], [4, 10.4], [10.9, 21.4]],
    bomb: { lim: [-10, 21, -30, 30], plan: [56, 33.9, 5], view: 2.4, thin: { h: 4.05, at: [[-10.4, 10.4, -30, 30], [10.9, 21.3, -13.6, 13.6]] } } }
};
// the station between two rounds has its own air
export const STATION = { sky: false, sun: 0, haze: V(.036, .044, .040), far: 62, clear: 0x030504, wind: [.10, .55] };

// what the air is like where you are now
export function weather(G, renderer) {
  const on = G.hall && G.hall.on, a = on ? STATION : G.place, L = G.lobby && G.lobby.on; G.town.visible = !on; G.city.sky.visible = a.sky; look.sun.value = L ? 1 : a.sun; look.haze.value = a.haze; look.far.value = a.far; renderer.setClearColor(a.clear); G.snd.air = a.wind; if (G.snd.breeze && !L) G.snd.breeze.set(...a.wind, .6); }
