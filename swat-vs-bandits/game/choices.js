// Everything that can be picked in the station between two rounds. One line for every map and one for every game mode:
//   id     what the game calls it
//   name   what it says under the picture (capitals, numbers and : ? ! - . & ' + /)
//   view   for a map: where its photograph is taken from (x, y, z), what it looks at (x, y, z), and how wide; light: how bright the photograph is
//          (what the map itself is made of stands in places.js under the same id)
//   art    for a mode: which picture hall.js draws for it
// Until there are more of them, the walls show some empty frames.
export const MAPS = [
  { id: 'city', name: 'CITY', view: [38.6, 3.2, 13.5, 51.5, 5.6, .5, 62] },
  { id: 'subway', name: 'SUBWAY', view: [-5.4, 3.2, 23.8, -2.2, 2, 6, 65], light: 2.7 },
  { id: 'office', name: 'OFFICE', view: [-7.6, 5.55, -12.6, -11, 4.3, -21, 72], light: 2.4 }
];
export const MODES = [
  { id: 'fifty', name: 'FIRST TO 50', art: 'versus' },
  { id: 'vip', name: 'VIP EXTRACTION', art: 'vip' },
  { id: 'hostage', name: 'HOSTAGE RESCUE', art: 'hostage' },
  { id: 'ttt', name: 'TTT', art: 'ttt' },
  { id: 'rhf', name: 'RUN HIDE FIGHT', art: 'rhf' }
];
export const FRAMES = 3;                                                                 // how many frames a wall shows at least
