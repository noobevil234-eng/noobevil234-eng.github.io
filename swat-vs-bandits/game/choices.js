// Everything that can be picked in the station between two rounds. One line for every map and one for every game mode:
//   id     what the game calls it
//   name   what it says under the picture (capitals, numbers and : ? ! - . & ' + /)
//   view   for a map: where its photograph is taken from (x, y, z), what it looks at (x, y, z), and how wide
//   art    for a mode: which picture hall.js draws for it
// Until there are more of them, the walls show some empty frames.
export const MAPS = [
  { id: 'city', name: 'CITY', view: [7.5, 7.5, 24, -3, 2.2, -14, 62] }
];
export const MODES = [
  { id: 'fifty', name: 'FIRST TO 50', art: 'versus' }
];
export const FRAMES = 3;                                                                 // how many frames a wall shows at least
