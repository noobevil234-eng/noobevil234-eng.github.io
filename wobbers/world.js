'use strict';
/* The island, laid out like the map picture: the Colosseum in the middle, snow to the north, the port to the east, houses to the south, red rock to the west.
   Everything is built from simple shapes, listed in "pieces". The Unity project reads the same list, so both maps match. */

const PAINT = {
  grass: [.47, .68, .3], crop: [.8, .74, .34], meadow: [.4, .61, .27], sand: [.94, .85, .62], path: [.87, .72, .5], plaza: [.8, .78, .73], rock: [.5, .52, .57], cliff: [.4, .42, .47], snow: [.95, .97, 1], ice: [.6, .84, .95], red: [.87, .5, .31], redDark: [.7, .33, .22], redDeep: [.55, .25, .18], dirt: [.88, .62, .42], concrete: [.66, .67, .69], asphalt: [.31, .33, .38],
  wall: [.88, .82, .7], white: [.96, .95, .92], roof: [.62, .36, .27], slate: [.36, .42, .52], teal: [.2, .58, .56], wood: [.55, .38, .22], plank: [.7, .54, .35], dark: [.33, .24, .18], leaves: [.27, .52, .24], pine: [.13, .37, .28], lime: [.5, .72, .28], hedge: [.24, .47, .22], cactus: [.33, .55, .3],
  stone: [.55, .56, .6], steel: [.43, .46, .52], glass: [.24, .4, .52], ink: [.13, .15, .21], mustard: [.93, .71, .2], orange: [.95, .52, .2], pink: [.95, .5, .6], mint: [.42, .78, .7], lilac: [.7, .6, .86], peach: [.98, .74, .56], lemon: [.98, .85, .42], blush: [.86, .35, .36], denim: [.42, .56, .72], cocoa: [.6, .44, .36],
  marble: [.84, .77, .64], marbleDark: [.62, .55, .45], cream: [1, .95, .82], syrup: [.6, .37, .15], pickle: [.38, .62, .2], purple: [.46, .28, .7], gold: [1, .79, .2], fire: [1, .62, .15], sea: [.2, .62, .74], stage: [.7, .76, .88], blue: [.16, .4, .95], black: [.08, .08, .1], bunker: [.6, .58, .52], bunkerDark: [.45, .44, .41], brick: [.6, .32, .25], rust: [.7, .42, .28], tin: [.6, .63, .67],
  boxRed: [.85, .24, .2], boxBlue: [.18, .42, .78], boxGreen: [.24, .62, .38], boxYellow: [.95, .76, .2], boxOrange: [.95, .5, .18], boxTeal: [.16, .62, .66], cranes: [.98, .78, .12],
  neonPink: [2.7, .5, 1.7], neonBlue: [.5, 1.8, 2.8], neonGreen: [.6, 2.6, .9], soulGlow: [.5, 1.9, 2.6], pillar: [.6, .57, .55], pillarDark: [.4, .38, .4], glowWarm: [2.2, 1.7, .8], glowPad: [.45, 2.1, 2.5], padStone: [.72, .75, .78], bounce: [.98, .42, .62]
};
for (const k of ['pink', 'mint', 'lemon', 'lilac', 'peach', 'denim', 'slate', 'cocoa', 'blush']) PAINT[k + 'Wall'] = mix3(PAINT[k], [1, .97, .92], k === 'pink' || k === 'mint' || k === 'lemon' ? .5 : .62); // paler walls to go with each roof
const SEA = -1.2, SPAN = 350, PIXEL = SPAN / 1024;
const M = (x, y) => [(x - 512) * PIXEL, (512 - y) * PIXEL];            // a spot on the 1024-dot map picture, in metres from the middle
const way = (...p) => p.map(([x, y, h]) => [...M(x, y), h]);           // a bendy line on it, some with a height
const HALF = 215;             // the ground is a square, this far from the middle to each side
const STAGE = [108, 0, -243];   // the lobby stage, on its own little island (its height is filled in below)
const SHOP = { p: [0, 0, 0], yaw: 0 }, RING = [0, 0, 0]; // the store, and the patch of grass where the title screen's brawl happens

/* ---------------- where things are ---------------- */
const PLACES = [ // the five areas: name, where the name sits on the map
  { name: 'The Colosseum & Spire', x: 0, z: 0, r: 56 }, { name: 'Frostbite Peaks', x: 14, z: 108, r: 60 }, { name: 'Neon Container Yards', x: 112, z: 2, r: 60 }, { name: 'Chaos Suburbs', x: 4, z: -108, r: 60 }, { name: 'Western Canyon', x: -104, z: 0, r: 60 },
  { name: 'Lighthouse', x: 149, z: 75, r: 16, small: true }, { name: 'Igloo Village', x: 2, z: 187, r: 26, small: true }, { name: 'Ghost Town', x: -174, z: 0, r: 26, small: true }, { name: 'Treehouse Woods', x: -112, z: -150, r: 26, small: true }, { name: 'Funfair', x: 28, z: -182, r: 28, small: true }, { name: 'Farm', x: 140, z: -118, r: 20, small: true } // round the coast
];
const SPOTS = [ // smaller spots, for bots to land at and wander between
  ['Arena', 0, 14, 12], ['Gardens', 38, -30, 12], ['Bunker', 58, 116, 13], ['Frozen lake', 10, 90, 12], ['Lift base', 12, 63, 9], ['Yard north', 104, 22, 12], ['Yard south', 104, -18, 12], ['Warehouses', 84, -2, 12], ['Docks', 128, -46, 12],
  ['Factory', -124, -6, 14], ['North mesa', -120, 50, 8], ['South mesa', -108, -81, 9], ['Canyon tracks', -76, 4, 12], ['West streets', -48, -88, 14], ['Pool', -18, -88, 12], ['South streets', 8, -128, 14], ['Tall Work', 41, -100, 13], ['East streets', 84, -86, 14],
  ['Lighthouse', 141, 76, 9], ['Igloos', -12, 184, 11], ['Ghost town', -174, 1, 12], ['Woods', -115, -152, 12], ['Funfair', 24, -181, 14], ['Farm', 137, -115, 11], ['Corn', 86, -128, 9]
].map(([name, x, z, r]) => ({ name, x, z, r }));

const ROADS = [
  way([512, 330], [512, 366]), way([512, 658], [512, 742]), way([366, 512], [330, 512]), way([658, 512], [785, 512]),
  way([512, 742], [485, 740], [450, 740], [415, 752], [382, 780], [357, 802], [325, 825], [310, 855]), way([250, 822], [280, 845], [310, 860], [350, 877], [390, 880], [425, 867], [460, 862], [490, 872], [515, 890], [545, 907], [580, 910], [620, 902], [665, 880], [710, 850], [755, 820], [795, 795], [835, 755], [850, 715], [851, 623]),
  way([357, 802], [385, 815], [410, 830], [422, 855], [425, 867]), way([512, 742], [532, 768], [549, 790], [556, 812], [578, 838], [602, 856], [640, 835], [672, 812]), way([578, 842], [545, 868], [520, 890]), way([640, 780], [672, 812], [705, 848]), way([715, 742], [750, 770], [782, 798]),
  way([850, 370], [850, 408]), way([923, 408], [850, 408], [803, 408], [787, 423], [785, 510], [787, 607], [800, 622], [851, 623], [937, 623])
];
const HILL_ROADS = [ // these climb, so they say how high they are
  way([267, 242, 12.5], [305, 217, 14], [345, 215, 14.5], [375, 230, 13.5], [400, 260, 11], [425, 285, 9], [455, 290, 7.5], [490, 295, 6], [517, 307, 5], [512, 330, 3.7], [512, 352, 2.5]),
  way([517, 307, 5], [540, 287, 6.5], [575, 280, 8.5], [597, 275, 10], [615, 250, 14.3], [641, 240, 18.5], [662, 221.500, 21], [669, 209, 21]),
  way([597, 275, 10], [625, 295, 8.6], [660, 320, 7.2], [700, 332, 6.5], [735, 315, 6.3], [770, 307, 5.6], [810, 312, 4.4], [840, 335, 2.9], [850, 370, 1.8])
];
const TRACKS = [ // dusty ones
  way([267, 242], [230, 265], [215, 295], [180, 335], [150, 360], [145, 378]), way([200, 341], [175, 338]), way([257, 366], [290, 380], [302, 400], [300, 425], [283, 447], [285, 490], [300, 520], [295, 580], [277, 610], [272, 645], [280, 672], [320, 680], [365, 652], [392, 630]), way([300, 385], [350, 372], [392, 398]), way([273, 454], [284, 450]), way([290, 512], [330, 512]),
  way([145, 428], [165, 445], [200, 470], [218, 472]), way([202, 472], [204, 530], [198, 600], [212, 622]), way([198, 604], [165, 622], [162, 632]), way([162, 686], [188, 716], [212, 712]), way([188, 716], [226, 752], [252, 815]), way([660, 332], [668, 360], [640, 392], [618, 412]), way([632, 612], [660, 640], [668, 672], [700, 690]), way([735, 712], [770, 735], [812, 740], [850, 760])
];
/* The coast road runs all the way round the outside, from one end of the docks to the other, through all the places by the sea. In metres: x, z, height. */
const COAST_ROAD = [
  [[115.5, 48.5, 1.8], [125, 59, 2.4], [133.5, 74, 3.4], [138, 92, 4.4], [139.5, 113, 5.4], [126, 137, 6.2], [104, 155, 6.6], [78, 166, 6.2], [50, 171, 5.6], [22, 172, 5], [-8, 172, 5], [-36, 171, 5.6], [-64, 164, 6.4], [-92, 151, 6.6], [-118, 134, 6.2], [-137, 113, 5.4], [-152, 88, 4.4], [-164, 62, 3.2], [-172, 42, 2.4], [-174, 29, 2.2]],
  [[-174, -29, 2.2], [-172, -44, 2.4], [-165, -64, 2.6], [-157, -88, 2.8], [-146, -110, 3], [-130, -131, 3.4], [-108, -150, 3.6], [-82, -162, 3.4], [-54, -168, 3], [-24, -168, 2.8], [6, -166, 2.8], [36, -165, 2.8], [64, -160, 3], [90, -150, 3.2], [112, -135, 3.2], [127, -115, 3.2], [131, -95, 3], [126, -80, 2.8], [115.5, -69.4, 2.6]]
];
const RAILS = [way([200, 792], [250, 781], [312, 737], [372, 693], [420, 680], [465, 685], [520, 695], [570, 690], [620, 667], [660, 638], [690, 593], [702, 543], [698, 463], [706, 420], [727, 387], [763, 360], [803, 351], [907, 351]), way([702, 543], [704, 603], [718, 653], [750, 683], [800, 698], [890, 700])];

const toLine = (x, z, line) => { // distance from a point to a bendy line
  let best = 1e9;
  for (let k = 1; k < line.length; k++) { const [ax, az] = line[k - 1], [bx, bz] = line[k], dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); best = Math.min(best, hyp(ax + dx * t - x, az + dz * t - z)); }
  return best;
};
const coastBed = (x, z) => { // the same for the coast road
  let best = { d: 1e9, h: 0 }; if (hyp(x, z) < 105) return best;
  for (const l of COAST_ROAD) for (let k = 1; k < l.length; k++) { const [ax, az, ah] = l[k - 1], [bx, bz, bh] = l[k], dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = hyp(ax + dx * t - x, az + dz * t - z); if (d < best.d) best = { d, h: mix(ah, bh, t) }; }
  return best;
};
const bed = (x, z) => { // the nearest road up a hill: how far away it is, and how high it is there
  let best = { d: 1e9, h: 0 };
  for (const l of HILL_ROADS) for (let k = 1; k < l.length; k++) { const [ax, az, ah] = l[k - 1], [bx, bz, bh] = l[k], dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = hyp(ax + dx * t - x, az + dz * t - z); if (d < best.d) best = { d, h: mix(ah, bh, t) }; }
  return best;
};
const along = (v, list) => { // reads a line graph: list of [v, value], v going up
  if (v <= list[0][0]) return list[0][1]; for (let k = 1; k < list.length; k++) if (v <= list[k][0]) return mix(list[k - 1][1], list[k][1], (v - list[k - 1][0]) / (list[k][0] - list[k - 1][0])); return list[list.length - 1][1];
};

/* ---------------- the ground ---------------- */
const COAST = [134, 137, 152, 180, 196, 203, 202, 200, 203, 206, 204, 199, 197, 199, 197, 196, 194, 194, 196, 194, 193, 197, 202, 203, 204, 202, 200, 203, 206, 203, 200, 203, 201, 184, 156, 137]; // how far out the shore is, every ten degrees from the east
const coast = a => { const k = ((a / DEG % 360) + 360) % 360 / 10, i = Math.floor(k), t = k - i, f = t * t * (3 - 2 * t); return mix(COAST[i % 36], COAST[(i + 1) % 36], f) + 2.6 * Math.sin(a * 17) + 1.8 * Math.sin(a * 29 + 1); };
const near = (a, b, w) => Math.max(0, 1 - Math.abs(angleDelta(a, b * DEG)) / (w * DEG));
const sandy = a => sat(Math.max(near(a, 127, 11), near(a, 44, 9), near(a, 221, 20), near(a, 268, 26), near(a, 338, 9)) * 2.2); // beaches here, cliffs everywhere else
const westEdge = z => along(z, [[-112, -96], [-90, -72], [-66, -47], [-30, -49], [0, -60], [28, -48], [59, -35], [83, -56], [106, -96]]) + 2.5 * Math.sin(z * .31);
const northEdge = x => along(x, [[-100, 106], [-56, 80], [-38, 58], [0, 52], [30, 50], [61, 45], [78, 59], [115, 72], [140, 76]]) + 2 * Math.sin(x * .27);
const inWest = (x, z) => x < westEdge(z) && z < 110 && z > -116, inNorth = (x, z) => !inWest(x, z) && z > northEdge(x), inPort = (x, z) => x > 70 && x < 172 && z < 57 && z > -64;

/* How far outside a wobbly oval you are, in metres. Below zero is inside. */
const oval = (x, z, cx, cz, rx, rz, wob = .08, n = 5, turn = 0) => { const dx = (x - cx) / rx, dz = (z - cz) / rz, a = Math.atan2(dz, dx) + turn; return (hyp(dx, dz) / (1 + wob * Math.sin(a * n) + wob * .6 * Math.sin(a * (n * 2 + 1) + 2)) - 1) * Math.min(rx, rz); };
const drop = (d, edge) => 1 - smoothStep(0, 1, invLerp(0, edge, d)); // 1 on top of a cliff, 0 at its foot
const MESAS = [ // middle, size, height, how wide the cliff is
  [-124, 71, 28, 27, 12, 5], [-122, 76, 18, 15, 18.5, 4.5], [-127, -8.5, 30, 36, 12, 5], [-124, -81, 29, 22, 12, 5], [-130.5, -78, 13.5, 12, 17.5, 4], [-65.6, 62.2, 10.5, 10, 17, 4], [-66.3, -41, 10, 9.5, 17, 4], [-52, 19, 4.5, 6, 9, 3], [-54, -13, 4.5, 5.5, 8.5, 3]
];
const PEAKS = [ // middle, height, reach
  [-31, 137, 47, 48], [90, 137, 47, 44], [-66, 124, 24, 34], [26, 149, 21, 30], [52, 146, 24, 28], [106, 130, 27, 34], [124, 104, 15, 28], [-4, 112, 13, 24]
];
const LAKES = [[11.3, 91, 13.5, 9.5, 8.5], [54.7, 75.9, 12.5, 8.5, 7.5], [4, 189, 13, 7.5, 4.2]]; // frozen: middle, size, height
/* Flat ground for the places round the coast: middle, size, height, and how far it takes to get back to the hill beside it */
const FLATS = [[147, 75, 12, 11, 4.2, 7], [2, 189, 34, 10, 4.6, 7], [-175, 0, 17, 36, 2.2, 9], [-113, -152, 27, 15, 3.6, 10], [28, -180, 42, 13, 2.8, 8], [140, -118, 17, 22, 3.2, 9]];
const BUNKER = { x: 58, z: 116, yaw: 118, h: 21 };
const RUNS = [ // smooth valleys to slide down: x, z, height
  [[-30, 131, 41], [-24, 118, 30], [-12, 106, 19], [2, 97, 10.5], [10, 90, 8.5]], [[90, 136, 41], [101, 124, 31], [106, 110, 21.5], [99, 96, 14.5], [84, 86, 10.5], [70, 80, 8.4], [56, 76, 7.5]], [[12, 82, 8], [22, 68, 5.4], [26, 55, 2.8]], [[-38, 128, 39], [-50, 112, 25], [-50, 98, 15.5], [-44, 82, 11], [-34, 66, 5.5], [-28, 55, 2.8]], [[-27, 142, 42], [-20, 153, 25], [-12, 163, 11.5], [-4, 173, 5.6], [2, 182, 4.6]]
];
const speck = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }; // a number from 0 to 1 that only depends on the spot
/* The mountains are made of big flat faces, ten metres across, like folded paper. */
const FOLD = 10, crags = new Map();
function crag(i, j) { // the height at one corner of the folds
  const k = i * 1000 + j; if (crags.has(k)) return crags.get(k);
  const x = -175 + i * FOLD, z = -175 + j * FOLD, up = Math.max(0, z - northEdge(x)); let top = 0; for (const [px, pz, ph, pr] of PEAKS) { const d = hyp(x - px, z - pz) / pr; if (d < 1) top = Math.max(top, ph * Math.pow(1 - d, 1.1)); }
  const out = smoothStep(0, 1, invLerp(149, 177, hyp(x, z))), y = mix(2.8 + up * .13 + top + (speck(i, j) - .5) * Math.min(13, 1.2 + up * .05 + top * .6), 5.4 + (speck(i, j) - .5) * 2.6, out); crags.set(k, y); return y; // (behind the mountains the snow runs down to the sea)
}
function folds(x, z) { // { h: height, sx, sz: slope, n: a number for this face }
  const u = (x + 175) / FOLD, v = (z + 175) / FOLD, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h0 = crag(i, j), h3 = crag(i + 1, j + 1), h1 = b > a ? crag(i, j + 1) : crag(i + 1, j);
  return b > a ? { h: h0 + b * (h1 - h0) + a * (h3 - h1), sx: (h3 - h1) / FOLD, sz: (h1 - h0) / FOLD, n: speck(i + .3, j) } : { h: h0 + a * (h1 - h0) + b * (h3 - h1), sx: (h1 - h0) / FOLD, sz: (h3 - h1) / FOLD, n: speck(i, j + .3) };
}
const land = (x, z) => {
  const a = Math.atan2(z, x), out = hyp(x, z) - coast(a), bumps = (perlin(x * .05 + 40, z * .05 + 17) - .5), sand = sandy(a);
  let h = 2.6 + bumps * 1.6 * sat((hyp(x, z) - 56) / 12), west = -99;
  h += 2.2 * sat((-z - 118) / 16) * sat((x + 30) / 20);                                   // the south shore is a little higher
  if (inPort(x, z)) h = mix(1.8, h, sat(1 - Math.min(x - 70, 57 - z, z + 64) / 5));
  if (z > 40) { // snow and mountains
    const up = Math.max(0, z - northEdge(x)); let m = mix(h, folds(x, z).h, smoothStep(0, 1, up / 10));
    for (const run of RUNS) { let d = 1e9, y = 0; for (let k = 1; k < run.length; k++) { const [ax, az, ah] = run[k - 1], [bx, bz, bh] = run[k], dx = bx - ax, dz = bz - az, t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), e = hyp(ax + dx * t - x, az + dz * t - z); if (e < d) { d = e; y = mix(ah, bh, t); } } if (d < 11) m = mix(y + Math.max(0, d - 2) ** 2 * .09, m, smoothStep(0, 1, sat((d - 4) / 7))); }
    for (const [lx, lz, rx, rz, lh] of LAKES) m = mix(lh, m, smoothStep(0, 1, invLerp(-.5, 7, oval(x, z, lx, lz, rx, rz, .07, 4))));
    { const t = BUNKER.yaw * DEG, dx = x - BUNKER.x, dz = z - BUNKER.z, u = dx * Math.cos(t) - dz * Math.sin(t), v = dx * Math.sin(t) + dz * Math.cos(t), d = Math.max(Math.abs(u) - 19.5, Math.abs(v) - 24.500); m = mix(BUNKER.h, m, smoothStep(0, 1, invLerp(0, 8, d))); }
    h = m;
  }
  const road = bed(x, z); h = mix(road.h, h, smoothStep(0, 1, invLerp(2.8, 9, road.d)));
  if (x < -30) { // red rock: a canyon floor with flat-topped mesas standing in it, and a long slope down to the middle
    const edge = westEdge(z), floor = 1.1 + 7 * sat((z - 66) / 26) + bumps * .8, in_ = sat((edge + 1 - x) / 5) * sat((z + 112) / 14) * sat((112 - z) / 9), strip = along(z, [[-86, 0], [-74, 1], [80, 1], [90, 0]]), west_ = -82 + 1.6 * Math.sin(z * .12 + 1), slope = mix(2.6, 12, smoothStep(0, 1, sat((edge - 1 - x) / 22)));
    h = mix(h, mix(floor, slope, strip * smoothStep(0, 1, sat((x - west_ + 5) / 5))), in_);
    for (const [mx, mz, rx, rz, mh, e] of MESAS) { const d = oval(x, z, mx, mz, rx, rz, .07, 5 + (mx | 0) % 3, mz); if (d < e) west = Math.max(west, mix(Math.min(h, 1), mh, drop(d, e))); }
  }
  for (const [fx, fz, rx, rz, fh, e] of FLATS) if (Math.abs(x - fx) < rx + 20 && Math.abs(z - fz) < rz + 20) h = mix(fh, h, smoothStep(0, 1, invLerp(0, e, oval(x, z, fx, fz, rx, rz, .05, 3)))); for (const [lx, lz, rx, rz, lh] of LAKES) if (lz > 170) h = mix(lh, h, smoothStep(0, 1, invLerp(-.5, 3, oval(x, z, lx, lz, rx, rz, .07, 4))));
  const loop = coastBed(x, z); if (loop.d < 12) h = mix(loop.h, h, smoothStep(0, 1, invLerp(3.4, 11, loop.d)));
  h = mix(h, -7, smoothStep(0, 1, invLerp(mix(-3, -17, sand), mix(6, 10, sand), out)));
  if (west > -90) h = Math.max(h, west);
  for (const [ix, iz, ir] of ISLETS) h = Math.max(h, mix(1.4, -7, smoothStep(0, 1, invLerp(ir * .3, ir + 6, hyp(x - ix, z - iz) + Math.sin(Math.atan2(z - iz, x - ix) * 4 + ix)))));
  return h;
};
const ISLETS = [[-160, 160, 9], [170, 151, 7], [-164, -166, 9], [168, -170, 8]];
const islet = (x, z) => mix(.35, -7, smoothStep(0, 1, invLerp(13, 23, hyp(x - STAGE[0], z - STAGE[2]) + 1.4 * Math.sin(Math.atan2(z - STAGE[2], x - STAGE[0]) * 5))));

const grounds = []; // { x, z: corner, cell, n: corners along each side, h: heights, t: a colour for each triangle, two to a square }
const SHADES = [], shadeOf = new Map(); // every ground colour, so a triangle only needs a number
function shade(c) { const q = c.map(v => Math.round(clamp(v, 0, 1) * 40) / 40), k = q.join(); if (!shadeOf.has(k)) { shadeOf.set(k, SHADES.length); SHADES.push(q); } return shadeOf.get(k); }
function makeGround(x0, z0, cell, n, f, paint) {
  const g = { x: x0, z: z0, cell, n, h: new Float32Array(n * n), t: new Uint16Array((n - 1) * (n - 1) * 2) };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g.h[j * n + i] = Math.round(f(x0 + i * cell, z0 + j * cell) * 100) / 100;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const h0 = g.h[j * n + i], h1 = g.h[(j + 1) * n + i], h2 = g.h[j * n + i + 1], h3 = g.h[(j + 1) * n + i + 1], X = x0 + (i + .5) * cell, Z = z0 + (j + .5) * cell;
    g.t[(j * (n - 1) + i) * 2] = shade(paint(X - cell / 6, Z + cell / 6, (h0 + h1 + h3) / 3, hyp(h3 - h1, h1 - h0) / cell, Math.max(h0, h1, h3))); g.t[(j * (n - 1) + i) * 2 + 1] = shade(paint(X + cell / 6, Z - cell / 6, (h0 + h2 + h3) / 3, hyp(h2 - h0, h3 - h2) / cell, Math.max(h0, h2, h3)));
  }
  grounds.push(g); return g;
}
function paintLand(x, z, h, steep, top) { // top: its highest corner
  const s = speck(x, z), a = Math.atan2(z, x), out = hyp(x, z) - coast(a), tint = c => mul(c, .96 + s * .08); let c;
  if (h < SEA + .2) return h < -3 && top < SEA - .3 ? [.32, .62, .66] : PAINT.sand;
  if (inWest(x, z) || (x < -84 && z < 104 && z > -104)) {
    if (steep > 1.1) return tint(mix3(PAINT.redDark, PAINT.redDeep, sat(.5 + .5 * Math.sin(h * 1.9)))); let road = 99; for (const r of TRACKS) road = Math.min(road, toLine(x, z, r));
    c = mix3(PAINT.dirt, PAINT.red, sat((h - 2) / 3.500)); if (h < 1.7) c = PAINT.dirt; return tint(road < 2.1 && h > 1.6 ? PAINT.path : steep > .7 ? PAINT.redDark : c);
  }
  if (inNorth(x, z)) {
    for (const [lx, lz, rx, rz] of LAKES) if (oval(x, z, lx, lz, rx, rz, .07, 4) < .3) return tint(PAINT.ice);
    if (out > -14) return tint(mix3(mix3(PAINT.sand, PAINT.snow, sat((h - .6) / 1.6)), PAINT.rock, smoothStep(0, 1, invLerp(1.2, 2.2, steep)) * .7)); if (h < 1.1) return PAINT.sand; const f = folds(x, z), wild = RUNS.every(r => toLine(x, z, r) > 7) && bed(x, z).d > 5; // rock shows on the faces that look away from the wind
    if (wild && steep > .5) return f.sx * -.75 + f.sz * .35 + f.n * .75 > .62 && hyp(f.sx, f.sz) > .5 ? mix3(PAINT.rock, PAINT.cliff, f.n) : steep > 1.7 ? PAINT.cliff : mix3(PAINT.snow, [.76, .85, .95], f.n * .8 + (f.sx < 0 ? .2 : 0));
    return tint(steep > 1.2 ? PAINT.rock : mix3(PAINT.snow, [.8, .88, .97], sat(steep * .6)));
  }
  if (out > -16 && !inPort(x, z) && (h < 1.05 || steep > .6 || sandy(a) > .5 && out > -15)) return tint(mix3(PAINT.sand, steep > 1.3 ? PAINT.cliff : PAINT.rock, smoothStep(0, 1, invLerp(.62, 1.3, steep)) * sat((h - .4) / 1.6))); // the shore: sand that slowly turns into rock where it's steep
  if (h < 1.05 && !inPort(x, z)) return tint(PAINT.sand); if (steep > .95) return tint(PAINT.cliff); if (steep > .6) return tint(PAINT.rock);
  if (inPort(x, z)) return tint(PAINT.concrete); if (sandy(a) > .5 && out > -15) return tint(PAINT.sand);
  c = mix3(PAINT.meadow, PAINT.grass, sat((perlin(x * .07 + 5, z * .07 + 3) - .3) * 2.4)); let road = 99; for (const r of TRACKS) road = Math.min(road, toLine(x, z, r)); return tint(road < 1.9 ? PAINT.path : c);
}
/* How high the ground is. Matches the triangles you see exactly, so feet touch the grass. */
function height(x, z) {
  for (const g of grounds) {
    const u = (x - g.x) / g.cell, v = (z - g.z) / g.cell; if (u < 0 || v < 0 || u >= g.n - 1 || v >= g.n - 1) continue;
    const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * g.n + i, h = g.h, h0 = h[k], h3 = h[k + g.n + 1];
    return b > a ? h0 + b * (h[k + g.n] - h0) + a * (h3 - h[k + g.n]) : h0 + a * (h[k + 1] - h0) + b * (h3 - h[k + 1]);
  }
  return -7;
}
/* Which way is up the hill here, and how steep: [x, z] in metres of climb per metre. Smoothed a little, so nobody jitters between two triangles. */
const uphill = (x, z) => [(height(x + .8, z) - height(x - .8, z)) / 1.6, (height(x, z + .8) - height(x, z - .8)) / 1.6];
/* How slippery it is: 1 on snow and ice, 0 on anything else */
/* What it sounds like to walk here */
const stepOn = p => { const [x, y, z] = p; return y > height(x, z) + .16 ? (inPort(x, z) || inNorth(x, z) ? 'stepRock' : 'stepWood') : inNorth(x, z) ? 'stepSnow' : inWest(x, z) || y < 1.1 ? 'stepSand' : inPort(x, z) ? 'stepRock' : 'step'; };
const slick = (x, z) => inNorth(x, z) && bed(x, z).d > 3.3 ? 1 : 0;

/* ---------------- building things ---------------- */
const pieces = [];    // { kind, col, p, e: turn in degrees, s: full size, solid, group }
const panels = [];    // walls, doors, fences and roofs you can smash: { id, type, hp, parts, group }
const quads = [];     // roads, painted lines and rails, laid on the ground: { c: colour, p: four corners }
const loots = [];     // spots where loot is grouped: { p, n: how many things, best: true for the good stuff }
const altars = [];    // where blessings wait: { p, top }
const soulStones = []; // stone altars, where a soul lifts a curse: { p: the bowl, floor }
const garage = [];     // where cars, trucks and motorbikes are parked: { p, yaw, kind }
const pads = [];      // glowing launch pads and bouncy ones: { p, r, up: how high, to: where to, bounce }
const cannons = [];   // { p, yaw }
const zips = [];      // cables to ride: { a, b }
const belts = [];     // conveyor belts: { p, yaw, w, l, speed }
const wheels = [];     // big wheels: { p: the hub, yaw, R: how far out the seats hang, n: how many, speed: degrees a second }
const beacons = [];    // the lamp of a lighthouse: { p }
const movers = [], leaves = [], scenery = []; // scenery: things with a careful version for up close (scenery.js)
let rng, base, group = '', panel = null;
const R = (a = 0, b = 1) => a + (b - a) * rng.next();
const pickOne = list => list[rng.int(list.length)];

/* Everything below is placed inside a "frame": a spot on the ground with a direction. */
const setFrame = (x, z, yaw = 0, y) => { base = { p: [x, y === undefined ? height(x, z) : y, z], yaw, q: qeuler(0, yaw, 0) }; };
const at = (x, y, z) => add(base.p, qrot(base.q, [x, y, z]));
const piece = (kind, p, s, col, o = {}) => { const e = o.e || [0, o.yaw || 0, 0], q = { kind, col, p: at(...p), e: [e[0], (e[1] + base.yaw) % 360, e[2]], s, solid: o.solid !== false, group }; if (o.fat) q.fat = o.fat; if (o.thin) q.thin = true; (panel ? panel.parts : pieces).push(q); return q; };
/* Everything placed inside "make" is only how it looks from far away (it still stops you). Up close there's a better one. */
const careful = (kind, x, z, o, make) => { const from = pieces.length; scenery.push({ kind, p: at(x, 0, z), q: base.q, k: 1, ...o }); make(); const mine = pieces.slice(from), size = q => Math.max(...q.s), most = Math.max(...mine.map(size)); for (const q of mine) { q.plain = kind === 'container' ? 'c' : 'f'; if (GROWS.has(kind) && size(q) > most * .3) q.big = 99; } }, GROWS = new Set(['tree', 'pine', 'palm', 'cactus', 'slide']); // a tree is never drawn without its leaves
/* y is the bottom of the shape */
const box = (x, y, z, w, h, d, col, o) => piece('box', [x, y + h / 2, z], [w, h, d], col, o);
const cyl = (x, y, z, r, h, col, o) => piece('cyl', [x, y + h / 2, z], [r * 2, h, r * 2], col, o);
const cone = (x, y, z, r, h, col, o) => piece('cone', [x, y + h / 2, z], [r * 2, h, r * 2], col, { solid: false, ...o });
const roofed = (x, y, z, w, h, d, col, o) => piece('prism', [x, y + h / 2, z], [w, h, d], col, o);
const ball = (x, y, z, w, h, d, col, o) => piece('ball', [x, y, z], [w, h, d], col, o);
const ramp = (x, y, z, w, h, d, col, o) => piece('wedge', [x, y + h / 2, z], [w, h, d], col, o);  // climbs from -z to +z
const stairs = (x, y, z, w, h, d, col, o) => piece('stair', [x, y + h / 2, z], [w, h, d], col, o);
const pipe = (x, y, z, r, l, yaw, col, o) => piece('cyl', [x, y, z], [r * 2, l, r * 2], col, { e: [90, yaw, 0], solid: false, ...o }); // lying down
const soft = { solid: false }, plump = { fat: .03 }; // plump: drawn a little bigger than it is, where it lies flush with something of another colour. Otherwise the two flash through each other
const loot = (x, y, z, n = 2, best = false) => loots.push({ p: at(x, y, z), n, best });
/* Walls that hold a roof up: once enough of them are gone, down it comes. Give it the first one's number; the roof is always built last. */
function propped(from, need) { const roof = panels[panels.length - 1], home = { gone: 0, need, roof }; for (let k = from; k < panels.length; k++) panels[k].home = home; }
/* Everything built inside "make" comes loose together. hp: how much it can take. */
function loose(type, hp, make) { panel = { id: panels.length, type, hp, parts: [], group }; make(); panels.push(panel); panel = null; }
const altar = (x, y, z, top) => { cyl(x, y - .4, z, 1.5, .55, 'marbleDark'); cyl(x, y + .15, z, .55, .75, 'marble'); cyl(x, y + .9, z, .8, .14, 'gold', soft); cyl(x, y + .16, z, 1.25, .02, 'neonPink', soft); altars.push({ p: at(x, y + .95, z), top: !!top }); };
/* A launch pad. up: how high it throws you. to: the way it sends you, in this frame, and how far. */
const launch = (x, y, z, up, dx = 0, dz = 0, r = 1.7) => { cyl(x, y - .5, z, r + .35, .62, 'padStone'); cyl(x, y + .12, z, r, .03, 'glowPad', soft); cyl(x, y + .13, z, r * .72, .03, 'padStone', soft); cyl(x, y + .14, z, r * .46, .03, 'glowPad', soft); pads.push({ p: at(x, y + .12, z), r, up, to: qrot(base.q, [dx, 0, dz]), bounce: false }); };
const bouncer = (x, y, z, up = 4.5, r = 1.5) => { cyl(x, y - .4, z, r + .22, .72, 'mustard'); cyl(x, y + .3, z, r, .06, 'bounce', soft); cyl(x, y + .32, z, r * .5, .06, 'cream', soft); pads.push({ p: at(x, y + .32, z), r, up, to: [0, 0, 0], bounce: true }); };
const cannon = (x, y, z, yaw) => { cyl(x, y - .5, z, 1.5, .65, 'dark'); cyl(x, y + .1, z, 1.2, .16, 'gold', soft); cannons.push({ p: at(x, y + .15, z), yaw: (base.yaw + yaw) * DEG }); }; // (the barrel moves, so it is drawn with the toys)
/* A cable from a to b that you can hang from. chairs: it's a ski lift. */
const zip = (a, b, chairs) => { const d = sub(b, a), l = len(d); zips.push({ a, b, chairs: !!chairs }); const n = Math.ceil(l / 30); for (let k = 0; k < n; k++) { const f = base, p = mix3(a, b, (k + .5) / n); base = { p: [0, 0, 0], yaw: 0, q: [0, 0, 0, 1] }; piece('cyl', p, [.07, l / n, .07], 'ink', { e: [90 - Math.asin(d[1] / l) / DEG, Math.atan2(d[0], d[2]) / DEG, 0], solid: false, thin: true }); base = f; } };

/* Paint on the ground: a strip that follows a bendy line, hugging the hills. */
function smooth(line) { // rounds off the corners
  const out = [line[0]]; for (let k = 1; k < line.length - 1; k++) { const [a, b, c] = [line[k - 1], line[k], line[k + 1]], l1 = hyp(b[0] - a[0], b[1] - a[1]), l2 = hyp(c[0] - b[0], c[1] - b[1]), t = Math.min(6, l1 * .45, l2 * .45), p = [mix(b[0], a[0], t / l1), mix(b[1], a[1], t / l1)], q = [mix(b[0], c[0], t / l2), mix(b[1], c[1], t / l2)]; for (let i = 0; i <= 4; i++) { const u = i / 4; out.push([mix(mix(p[0], b[0], u), mix(b[0], q[0], u), u), mix(mix(p[1], b[1], u), mix(b[1], q[1], u), u)]); } }
  out.push(line[line.length - 1]); return out;
}
function walkLine(line, step) { // evenly spaced points: [x, z, direction x, direction z]
  const out = []; let left = 0; for (let k = 1; k < line.length; k++) { const [ax, az] = line[k - 1], [bx, bz] = line[k], l = hyp(bx - ax, bz - az); if (l < 1e-6) continue; const dx = (bx - ax) / l, dz = (bz - az) / l; let t = left; while (t < l) { out.push([ax + dx * t, az + dz * t, dx, dz]); t += step; } left = t - l; }
  const [a, b] = line.slice(-2), l = hyp(b[0] - a[0], b[1] - a[1]); out.push([b[0], b[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l]); return out;
}
function strip(line, width, col, lift = .05, off = 0) { // off: how far to the right of the line
  const n = line.length, closed = hyp(line[0][0] - line[n - 1][0], line[0][1] - line[n - 1][1]) < 1e-6, dir = k => { const [ax, az] = line[k], [bx, bz] = line[k + 1], l = hyp(bx - ax, bz - az) || 1; return [(bx - ax) / l, (bz - az) / l]; };
  const side = line.map(([x, z], k) => { const a = k ? dir(k - 1) : closed ? dir(n - 2) : dir(0), c = k < n - 1 ? dir(k) : closed ? dir(0) : dir(n - 2), mx = a[0] + c[0], mz = a[1] + c[1], l = hyp(mx, mz) || 1, u = [mx / l, mz / l], grow = 1 / Math.max(.5, u[0] * a[0] + u[1] * a[1]); return [-1, 1].map(s => [x + u[1] * (off + s * width / 2) * grow, z - u[0] * (off + s * width / 2) * grow]); });
  for (let k = 1; k < n; k++) quads.push({ c: col, y: lift, p: [side[k - 1][0], side[k][0], side[k][1], side[k - 1][1]] });
}
/* Lays a flat shape on the ground, cut along the folds of the hills so that it fits exactly. */
function drape(q, out) {
  const g = grounds[0], xs = q.p.map(p => (p[0] - g.x) / g.cell), zs = q.p.map(p => (p[1] - g.z) / g.cell), pts = xs.map((x, k) => [x, zs[k]]);
  const cut = (poly, ax, az, bx, bz) => { const r = [], f = p => (p[0] - ax) * (bz - az) - (p[1] - az) * (bx - ax); for (let k = 0; k < poly.length; k++) { const p = poly[k], o = poly[(k + 1) % poly.length], a = f(p), b = f(o); if (a >= -1e-9) r.push(p); if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) { const t = a / (a - b); r.push([mix(p[0], o[0], t), mix(p[1], o[1], t)]); } } return r; };
  for (let i = Math.floor(Math.min(...xs)); i <= Math.floor(Math.max(...xs)); i++) for (let j = Math.floor(Math.min(...zs)); j <= Math.floor(Math.max(...zs)); j++) for (const [bx, bz, cx, cz] of [[i, j + 1, i + 1, j + 1], [i + 1, j + 1, i + 1, j]]) {
    let poly = pts; for (const e of [[i, j, bx, bz], [bx, bz, cx, cz], [cx, cz, i, j]]) { poly = cut(poly, ...e); if (poly.length < 3) break; } if (poly.length < 3) continue;
    let area = 0; for (let k = 1; k < poly.length - 1; k++) area += (poly[k][0] - poly[0][0]) * (poly[k + 1][1] - poly[0][1]) - (poly[k + 1][0] - poly[0][0]) * (poly[k][1] - poly[0][1]); if (Math.abs(area) < .002) continue;
    out(poly.map(p => { const x = g.x + p[0] * g.cell, z = g.z + p[1] * g.cell; return [x, height(clamp(x, g.x + (i + .0001) * g.cell, g.x + (i + .9999) * g.cell), clamp(z, g.z + (j + .0001) * g.cell, g.z + (j + .9999) * g.cell)) + q.y, z]; }));
  }
}
const ringLine = (r, n = 48, x = 0, z = 0) => Array.from({ length: n + 1 }, (_, k) => [x + Math.cos(k / n * TAU) * r, z + Math.sin(k / n * TAU) * r]);
function road(line) {
  const l = smooth(line); strip(l, 5.2, 'asphalt', .075); for (const s of [-1, 1]) strip(l, .9, 'plaza', .045, s * 3.05); // (the road lies over the pavement where two of them cross)
  const pts = walkLine(l, 1.5); for (let k = 1; k < pts.length - 1; k += 4) strip([[pts[k][0], pts[k][1]], [pts[k + 1][0], pts[k + 1][1]]], .18, 'white', .1);
}

/* ---------------- trees and bits ---------------- */
function tree(x, z, k = R(.85, 1.3)) { const y = height(x, z); setFrame(x, z, R(0, 360)); careful('tree', 0, 0, { k }, () => { cyl(0, -.4, 0, .2 * k, 2.6 * k, 'wood'); ball(0, 3.2 * k, 0, 2.9 * k, 2.7 * k, 2.9 * k, 'leaves', soft); ball(.8 * k, 2.6 * k, .3 * k, 1.9 * k, 1.6 * k, 1.9 * k, 'lime', soft); }); leaves.push({ p: [x, y + 3.2 * k, z], r: 1.7 * k }); }
function pine(x, z, k = R(.8, 1.5)) { setFrame(x, z, R(0, 360)); careful('pine', 0, 0, { k }, () => { cyl(0, -.6, 0, .17 * k, 2 * k, 'dark'); cone(0, 1 * k, 0, 1.45 * k, 2.4 * k, 'pine'); cone(0, 2.4 * k, 0, 1.1 * k, 2.1 * k, 'pine'); cone(0, 3.7 * k, 0, .72 * k, 1.7 * k, 'pine'); cone(0, 4.65 * k, 0, .4 * k, .8 * k, 'snow'); cone(0, 3.35 * k, 0, .66 * k, .75 * k, 'snow'); }); }
function palm(x, z) { setFrame(x, z, R(0, 360)); const k = R(.9, 1.25); careful('palm', 0, 0, { k }, () => { cyl(0, -.4, 0, .15, 3.9 * k, 'plank'); for (let a = 0; a < 6; a++) { const r = a * 60 * DEG; piece('box', [Math.sin(r) * .95, 3.45 * k, Math.cos(r) * .95], [.5, .06, 2.1], a % 2 ? 'leaves' : 'lime', { e: [18, a * 60, 0], solid: false }); } ball(.15, 3.35 * k, .1, .3, .3, .3, 'syrup', soft); }); }
function rock(x, z, k = R(.8, 1.5), col = 'stone') { setFrame(x, z, R(0, 360)); careful('rock', 0, 0, { k, look: col === 'red' ? 'red' : inNorth(x, z) ? 'snow' : hyp(x, z) < 140 && height(x, z) > 1.5 ? 'moss' : '' }, () => ball(0, .25 * k, 0, 2.3 * k, 1.5 * k, 1.8 * k, col)); }
function cactus(x, z, k = R(.8, 1.3)) { setFrame(x, z, R(0, 360)); careful('cactus', 0, 0, { k }, () => { cyl(0, -.3, 0, .2 * k, 2.6 * k, 'cactus'); ball(0, 2.3 * k, 0, .4 * k, .4 * k, .4 * k, 'cactus', soft); for (const s of [-1, 1]) { box(s * .35 * k, (s > 0 ? 1.1 : .8) * k, 0, .5 * k, .2 * k, .2 * k, 'cactus', soft); cyl(s * .55 * k, (s > 0 ? 1.1 : .8) * k, 0, .12 * k, .9 * k, 'cactus', soft); } }); }
function crate(x, z, armed) { setFrame(x, z, R(0, 360)); careful('crate', 0, 0, {}, () => { box(0, 0, 0, 1.2, 1.1, 1.2, 'wood'); box(0, .45, 0, 1.24, .16, 1.24, 'plank', soft); }); if (armed) loot(0, 1.12, 0, 1); }
function fence(x0, z0, x1, z1, col = 'white', per = 2.6) { // inside the current frame. Each length comes away on its own.
  const l = hyp(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0) / DEG, n = Math.max(1, Math.round(l / per)), y = (t) => { const p = at(mix(x0, x1, t), 0, mix(z0, z1, t)); return height(p[0], p[2]) - base.p[1]; };
  for (let k = 0; k < n; k++) { const t = (k + .5) / n, px = mix(x0, x1, t), pz = mix(z0, z1, t), Y = y(t), on = at(px, 0, pz); if ([...ROADS, ...COAST_ROAD].some(r => toLine(on[0], on[2], r) < 4.6)) continue; loose('fence', 26, () => { box(px, Y - .1, pz, .1, 1.15, l / n - .02, col, { yaw, solid: true }).ghost = true; for (const h of [.3, .75]) box(px, Y + h, pz, .06, .16, l / n, col, { yaw, solid: false }); for (let q = -1; q <= 1; q++) { const o = qrot(qeuler(0, yaw, 0), [0, 0, q * l / n / 3]); box(px + o[0], Y - .1, pz + o[2], .1, 1.2, .16, col, { yaw, solid: false }); } }); }
}
function car(x, z, yaw, col) { const f = base, a = at(x, 0, z); setFrame(a[0], a[2], f.yaw + yaw); careful('car', 0, 0, { col }, () => { box(0, .35, 0, 1.8, .6, 4, col); box(0, .95, -.2, 1.6, .6, 2.1, 'glass'); box(0, 1.5, -.2, 1.5, .08, 1.9, col, soft); for (const [i, j] of [[-.85, -1.25], [.85, -1.25], [-.85, 1.25], [.85, 1.25]]) piece('cyl', [i, .36, j], [.72, .28, .72], 'ink', { e: [0, 0, 90], solid: false }); box(0, .5, 2.02, 1.5, .18, .06, 'lemon', soft); }); base = f; }
const hay = (x, y, z) => careful('hay', x, z, { p: at(x, y, z) }, () => { box(x, y, z, 1.4, 1.1, 1.4, 'mustard'); });
function lamp(x, z) { careful('lamp', x, z, {}, () => { cyl(x, -.3, z, .07, 4, 'steel'); ball(x, 3.85, z, .5, .5, .5, 'glowWarm', soft); }); }
function bench(x, z, yaw) { careful('bench', x, z, { q: qmul(base.q, qeuler(0, yaw || 0, 0)) }, () => { box(x, .38, z, 1.8, .12, .5, 'plank', { yaw }); box(x, 0, z, 1.4, .38, .3, 'steel', { yaw, solid: false }); }); }
function ruin(x, z, yaw, n = 5) { setFrame(x, z, yaw); for (let k = 0; k < n; k++) { const a = k / n * TAU, r = 3.6, h = [3.2, 1.4, 2.4, .9, 2.8][k % 5]; cyl(Math.cos(a) * r, -.4, Math.sin(a) * r, .42, h + .4, 'marble'); if (h > 2) cyl(Math.cos(a) * r, h, Math.sin(a) * r, .58, .25, 'marbleDark', soft); } box(0, -.4, 0, 4.4, .5, 4.4, 'marbleDark'); box(-3.4, -.4, -2.4, 2.4, 1.5, .5, 'marble', { yaw: 20 }); loot(0, .12, 0, 3); }
/* Chunky block letters, for signs you can read from far away. */
const FONT = { A: '010 101 111 101 101', B: '110 101 110 101 110', H: '101 101 111 101 101', J: '001 001 001 101 010', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100', G: '0111 1000 1011 1001 0111', I: '111 010 010 010 111', K: '101 101 110 101 101', L: '100 100 100 100 111', N: '1001 1101 1011 1001 1001', O: '111 101 101 101 111', P: '110 101 110 100 100', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010', W: '10001 10001 10101 11011 10001', X: '101 101 010 101 101', Y: '101 101 010 010 010' };
function sign(text, x, y, z, u, col, back, yaw = 0) { // u: size of one block. It faces -z in its own direction.
  const from = pieces.length;
  const rows = [...text].map(ch => FONT[ch].split(' ')), total = rows.reduce((a, r) => a + r[0].length + 1, -1) * u, q = qeuler(0, yaw, 0), put_ = (a, b, d, W, H, D, c) => { const o = qrot(q, [a, 0, d]); box(x + o[0], y + b, z + o[2], W, H, D, c, { yaw, solid: false }); };
  if (back) put_(0, -.7 * u, .3 * u, total + 1.6 * u, 6.4 * u, .3 * u, back); let left = -total / 2;
  for (const f of rows) { f.forEach((line, r) => { for (let c = 0; c < line.length; c++) if (line[c] === '1') { let run = 1; while (line[c + run] === '1') run++; put_(left + (c + run / 2) * u, (4 - r) * u, 0, run * u, u, .35 * u, col); c += run; } }); left += (f[0].length + 1) * u; }
  for (let k = from; k < pieces.length; k++) pieces[k].big = u * 5; // letters come and go all together, never one block at a time
}

/* ---------------- things to live in ---------------- */
/* A house you can take apart: posts and a floor that stay, and walls, a door and a roof that don't. The front is at -z. */
function home(w, d, wall, roof) {
  const X = w / 2, Z = d / 2, t = .16, H = 2.35, y = .12, k = panels.length;
  box(0, -1.6, 0, w + .3, 1.72, d + .3, 'stone'); for (const i of [-1, 1]) for (const j of [-1, 1]) box(i * (X - .11), y, j * (Z - .11), .22, H + .1, .22, 'white');
  const glass = (x, z, yaw, wide = 1.2) => { const q = qeuler(0, yaw, 0), put_ = (a, b, dz, W, HH, D, c) => { const o = qrot(q, [a, 0, dz]); box(x + o[0], y + b, z + o[2], W, HH, D, c, { yaw, solid: false }); }; put_(0, .82, 0, wide + .2, 1.2, t + .06, 'white'); put_(0, .92, 0, wide, 1, t + .1, 'glass'); };
  const side = (w - .44 - 1.4) / 2; for (const s of [-1, 1]) loose('wall', 60, () => { box(s * (.7 + side / 2), y, -Z + .1, side - .02, H, t, wall); glass(s * (.7 + side / 2), -Z + .1, 0); });
  loose('door', 24, () => { box(0, y, -Z + .1, 1.3, 2.2, .1, 'cocoa'); box(0, y + 2.2, -Z + .1, 1.4, .15, t, 'white', soft); ball(.48, y + 1.05, -Z + .02, .12, .12, .12, 'gold', soft); });
  const b = (w - .44) / 3; for (let i = -1; i <= 1; i++) loose('wall', 60, () => { box(i * b, y, Z - .1, b - .02, H, t, wall); if (!i) glass(0, Z - .1, 0, 1.5); });
  const c = (d - .44) / 2; for (const s of [-1, 1]) for (const e of [-1, 1]) loose('wall', 60, () => { box(s * (X - .1), y, e * c / 2, t, H, c - .02, wall); if (e < 0) glass(s * (X - .1), e * c / 2, 90); });
  loose('roof', 190, () => { box(0, y + H, 0, w + .1, .34, d + .1, 'white'); roofed(0, y + H + .34, 0, w + .9, 1.9, d + .9, roof); box(X * .5, y + H + .9, Z * .4, .6, 1.7, .6, 'brick'); }); propped(k, 6);
  box(X - 1.2, y, Z - 1, 1.5, .75, .85, 'wood'); box(0, y, .3, w * .42, .03, d * .4, pickOne(['lilac', 'mint', 'lemon', 'peach']), soft); loot(-.6, y + .02, .4, R() < .5 ? 2 : 3); box(0, -.3, -Z - .7, 1.7, .32, 1.2, 'stone');
}
/* Plain sturdy buildings: walls with big doorways that stay up. doors: which sides are open, 'f' -z, 'b' +z, 'l' -x, 'r' +x. */
function hall(w, d, h, wall, roof, { door = 4.5, doorH = 3.6, doors = 'fb', top = 'flat', floor = 'concrete', trim = 'steel', open = '' } = {}) {
  const X = w / 2, Z = d / 2, t = .3; box(0, -1.4, 0, w + .4, 1.5, d + .4, floor);
  for (const [s, len_, off, turned] of [['f', w, -Z + t / 2, false], ['b', w, Z - t / 2, false], ['l', d - 2 * t, -X + t / 2, true], ['r', d - 2 * t, X - t / 2, true]]) {
    const B = (a, y, l, hh) => turned ? box(off, y, a, t, hh, l, wall) : box(a, y, off, l, hh, t, wall); if (!doors.includes(s)) { B(0, .1, len_, h); continue; }
    const side = (len_ - door) / 2; B(-(door + side) / 2, .1, side, h); B((door + side) / 2, .1, side, h); B(0, .1 + doorH, door, h - doorH);
  }
  if (top === 'flat') { box(0, h + .1, 0, w + .3, .3, d + .3, roof); for (const s of [-1, 1]) { if (!open.includes(s < 0 ? 'l' : 'r')) box(s * (X + .05), h + .4, 0, .2, .38, d + .3, trim); if (!open.includes(s < 0 ? 'f' : 'b')) box(0, h + .4, s * (Z + .05), w + .3, .38, .2, trim); } }
  else if (top === 'saw') { const n = 3, l = d / n; for (let k = 0; k < n; k++) { ramp(0, h + .1, -Z + (k + .5) * l, w + .3, 2, l, roof); box(0, h + .5, -Z + (k + 1) * l - .02, w - 1, 1.2, .08, 'glass', soft); } }
  else { box(0, h + .1, 0, w + .1, .15, d + .1, roof); roofed(0, h + .25, 0, w + .8, top, d + .8, roof); }
}
/* A shack of loose boards. */
function shack(w, d, wall, roof) {
  const X = w / 2, Z = d / 2, first = panels.length; box(0, -.9, 0, w, 1, d, 'dark'); for (const i of [-1, 1]) for (const j of [-1, 1]) box(i * (X - .1), .1, j * (Z - .1), .2, 2.5, .2, 'dark', plump);
  const boards = (x, z, l, turned, hp = 34) => loose('board', hp, () => { const n = Math.round(l / .45), s = l / n; turned ? box(x, .1, z, .1, 2.35, l - .03, wall).ghost = true : box(x, .1, z, l - .03, 2.35, .1, wall).ghost = true; for (let k = 0; k < n; k++) { const o = (k + .5) * s - l / 2, hh = 2.25 + ((k * 7) % 4) * .05; turned ? box(x, .1, z + o, .09, hh, s - .03, k % 3 ? wall : 'plank', soft) : box(x + o, .1, z, s - .03, hh, .09, k % 3 ? wall : 'plank', soft); } });
  const half = (w - 1.5) / 2; for (const s of [-1, 1]) boards(s * (.75 + half / 2), -Z + .05, half, false); loose('door', 20, () => { box(0, .1, -Z + .05, 1.4, 2.1, .08, 'syrup'); });
  for (const s of [-1, 1]) boards(s * w / 4, Z - .05, w / 2, false); for (const s of [-1, 1]) for (const e of [-1, 1]) boards(s * (X - .05), e * d / 4, d / 2, true);
  loose('roof', 110, () => { box(0, 2.55, 0, w + .7, .16, d + .7, roof); for (let k = -2; k <= 2; k++) box(k * w / 5, 2.7, 0, .12, .06, d + .7, 'dark', soft); }); propped(first, 5); loot(0, .12, 0, 2);
}
/* A plank bridge from edge to edge. */
function plankBridge(a, b, y) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], reach = (p) => { const dx = p[0] - mid[0], dz = p[1] - mid[1], l = hyp(dx, dz); let t = 2; while (t < 24 && height(mid[0] + dx / l * t, mid[1] + dz / l * t) < y - .35) t += .4; return [mid[0] + dx / l * (t + .3), mid[1] + dz / l * (t + .3)]; }; a = reach(a); b = reach(b); // to solid ground at both ends
  const dx = b[0] - a[0], dz = b[1] - a[1], l = hyp(dx, dz), yaw = Math.atan2(dx, dz) / DEG; setFrame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, yaw, y);
  box(0, -.24, 0, 3, .2, l + 2, 'dark'); const n = Math.round((l + 1.6) / .62); for (let k = 0; k < n; k++) box(R(-.06, .06), -.06, (k + .5) / n * (l + 1.6) - (l + 1.6) / 2, 3.3, .09, .5, k % 3 ? 'plank' : 'wood', soft);
  for (const s of [-1, 1]) { for (let k = 0; k <= 5; k++) box(s * 1.6, -.3, (k / 5 - .5) * l, .16, 1.5, .16, 'dark', soft); for (const h of [.5, 1]) box(s * 1.6, h, 0, .07, .07, l, 'sand', soft); box(s * 1.62, 0, 0, .08, 1.05, l + .6, 'wood', { solid: true }).ghost = true; }
}
/* A shipping container. open: you can walk in, and there's something inside. */
function container(x, y, z, yaw, col, open, neon) {
  const f = base, p = at(x, y, z); setFrame(p[0], p[2], f.yaw + yaw, p[1]); const L_ = 7, W = 2.5, H = 2.6;
  if (open) { box(0, 0, 0, W, .12, L_, 'steel'); box(0, H - .1, 0, W, .1, L_, col); for (const s of [-1, 1]) box(s * (W / 2 - .05), .12, 0, .1, H - .22, L_, col); box(0, .12, L_ / 2 - .05, W, H - .22, .1, col); for (const s of [-1, 1]) box(s * (W / 2 - .13), H - .3, 0, .05, .08, L_ - .4, neon || 'neonBlue', soft); loot(0, .14, .6, 3); }
  else box(0, 0, 0, W, H, L_, col, { fat: { boxOrange: .025, boxBlue: .05, boxGreen: .025, cocoa: .05 }[col] });
  careful('container', 0, 0, { col, open: !!open }, () => { if (!open) { box(0, .12, -L_ / 2 - .03, W - .3, H - .3, .06, 'steel', soft); for (const s of [-.5, .5]) box(s, .1, -L_ / 2 - .07, .07, H - .2, .05, 'white', soft); } for (const s of [-1, 1]) for (let k = 0; k < 4; k++) box(s * (W / 2 + .02), .2, (k - 1.5) * 1.6, .05, H - .4, .7, col, soft); }); if (neon) for (const s of [-1, 1]) box(s * (W / 2 + .02), H - .12, 0, .08, .1, L_, neon, soft); base = f;
}

/* ---------------- the five places ---------------- */
const BUILD = {
  /* A round stone arena with a skyscraper of a spire in the middle, gardens all round, and a launch pad at each corner. */
  Colosseum() {
    const y = 2.6, wide = r => 2 * r * Math.tan(7.5 * DEG); setFrame(0, 0, 0, y); cyl(0, -.9, 0, 18.4, 1.02, 'sand');
    for (let k = 0; k < 24; k++) {
      setFrame(0, 0, k * 15, y); // +z points outwards
      if (k % 6 === 0) { // the four gates
        for (const s of [-1, 1]) { box(s * 3.35, -1.4, 28.4, 1.5, 14.6, 3.6, 'marble'); box(s * 3.35, 13.2, 28.4, 1.9, .5, 4, 'cream', soft); box(s * 3.2, -1, 22.4, 1.9, 6.2, 9, 'marbleDark'); }
        box(0, 5.6, 28.4, 5.3, 6.4, 2.6, 'marble'); box(0, 12, 28.4, 5.6, .5, 3.2, 'cream', soft); box(0, 8.2, 29.75, 2.2, 2.2, .1, 'gold', soft); box(0, 5.35, 28.4, 5.2, .25, 2.7, 'neonPink', soft); continue;
      }
      box(0, -1.4, 29.3, wide(30.1), 13, 1.6, 'marble'); box(0, 11.6, 29.3, wide(30.3), .5, 2.1, 'cream', soft); box(0, 5.3, 30.05, wide(30.2), .4, .3, 'cream', soft);
      for (const s of [-1, 1]) for (const [b, h] of [[-.2, 4.3], [6.1, 3.9]]) { box(s * 1.95, b, 30.08, 2, h, .08, 'marbleDark', { ...soft, ...plump }); piece('cyl', [s * 1.95, b + h, 30.08], [2, .08, 2], 'marbleDark', { e: [90, 0, 0], ...soft, ...plump }); }
      box(0, -1, 18.4, wide(18.9), 2.4, 1.1, 'marbleDark', plump); stairs(0, 1.4, 23, wide(27.2), 7.4, 8.4, 'marble'); box(0, -1, 23, wide(27.2), 2.4, 8.4, 'marble'); box(0, -1, 27.7, wide(28.9), 9.8, 1.9, 'marble'); // seats, and a walk along the top
      if (k % 6 === 1) stairs(0, .1, 16.9, 3, 1.3, 2, 'cream'); if (k % 6 === 3) loot(0, 8.85, 27.6, 2);
    }
    for (const a of [45, 135, 225, 315]) { setFrame(0, 0, a, y); altar(0, .12, 14, false); }
    // The Spire: three steps up, each with pads that throw you to the next
    setFrame(0, 0, 0, y); const S = [[10.8, 0, 16], [6.8, 16, 31], [3.9, 31, 44]];
    for (const [w, a, b] of S) { box(0, a, 0, w, b - a, w, a === 16 ? 'cream' : 'marble'); for (const yaw of [0, 90, 180, 270]) { const q = qeuler(0, yaw, 0), n = Math.floor(w / 1.9); for (let c = 0; c < n; c++) { const o = qrot(q, [(c - (n - 1) / 2) * 1.75, 0, w / 2 + .02]); box(o[0], a + 1.5, o[2], .8, b - a - 3, .08, c % 2 ? 'glass' : 'glowWarm', { yaw, solid: false }); } } box(0, b - .5, 0, w + .7, .5, w + .7, 'marbleDark', plump); }
    for (const [a, b] of [[0, -11.6], [0, 11.6], [-11.6, 0], [11.6, 0]]) launch(a, .12, b, 19, -a * .5, -b * .5, 1.4); for (const s of [-1, 1]) launch(s * 4.45, 16, 0, 18, -s * 1.7, 0, .85); launch(0, 31, 2.75, 15.500, 0, -1, .7);
    box(0, 44, -.8, 7, .5, 5.4, 'marbleDark'); for (const s of [-1, 1]) box(s * 2.45, 44, 2.7, 2.1, .5, 1.6, 'marbleDark'); altar(0, 44.5, -.6, true); // (with a gap in the floor, over the last pad)
    for (const i of [-1, 1]) for (const j of [-1, 1]) { box(i * 3, 44.5, j * 3, .5, 4.6, .5, 'marble'); ball(i * 3.3, 49.6, j * 3.3, .7, .7, .7, 'gold', soft); } box(0, 49, 0, 7, .5, 7, 'cream'); piece('cone', [0, 56, 0], [5.4, 13.5, 5.4], 'gold', { solid: false }); ball(0, 63, 0, 1.3, 1.3, 1.3, 'neonPink', soft);
    // Gardens: a ring path, four launch pads, hedges and trees
    strip(ringLine(47.500, 72), 6, 'plaza', .05); strip(ringLine(33.5, 48), 4, 'plaza', .05); for (const yaw of [0, 90, 180, 270]) { const [s, c] = [Math.sin(yaw * DEG), Math.cos(yaw * DEG)]; strip([[s * 16, c * 16], [s * 30, c * 30]], 4.4, 'plaza', .06); strip([[s * 30, c * 30], [s * 50, c * 50]], 7, 'plaza', .055); }
    for (const [i, j] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const [x, z] = [i * 35.5, j * 34.2]; strip(ringLine(3.8, 24, x, z), 4.4, 'plaza', .07); setFrame(x, z, 0); launch(0, .1, 0, 30, i * 30, j * 30, 2); }
    for (let k = 0; k < 44; k++) { const a = (k + .5) / 44 * 360, off = Math.abs(((a + 45) % 90) - 45), pad = Math.abs((a % 90) - 45); if (off < 8 || pad < 9) continue; for (const r of [38.6, 42.6]) { setFrame(0, 0, a, y); box(0, -.6, r, r > 40 ? 5 : 4.4, 1.6, 1, 'hedge'); } if (k % 3 === 0) { const s = Math.sin(a * DEG), c = Math.cos(a * DEG); setFrame(s * 40.600, c * 40.6, a); cone(0, 0, 0, .7, 2.6, 'leaves'); } }
    for (let k = 0; k < 46; k++) { const a = k / 46 * TAU + .05, r = R(53, 57), x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z, 1.7) && !inWest(x, z) && !inNorth(x, z)) tree(x, z); }
    for (const a of [22, 112, 202, 292]) { const t = a * DEG; setFrame(Math.cos(t) * 40.6, Math.sin(t) * 40.6, 90 - a); bench(0, 0, 0); loot(0, .1, 3.4, 2); }
  },

  /* Snow, slides, ski lifts and a bunker. */
  Frostbite() {
    const B = BUNKER, F = (x, z, yaw = 0, y = 0) => { const q = qeuler(0, B.yaw, 0), o = qrot(q, [x, 0, z]); setFrame(B.x + o[0], B.z + o[2], B.yaw + yaw, B.h + y); }; // the bunker's own directions: +z runs down to the south-east
    F(0, 0); box(0, -.5, 0, 32, .62, 42, 'bunkerDark');
    for (const [x, z, w, d] of [[-15.7, 0, .7, 41], [15.7, -12, .7, 17], [15.7, 14, .7, 13.500], [-6, -20.7, 19, .7], [11, -20.7, 9.5, .7], [-9.500, 20.7, 12, .7], [9.500, 20.7, 12, .7]]) { box(x, -1.5, z, w, 4.3, d, 'bunker'); box(x, 2.8, z, w + .3, .35, d + .3, 'bunkerDark', soft); }
    for (const [x, z] of [[-15.500, 20.500], [15.500, 20.500], [-15.500, -20.500], [15.500, -20.500]]) { box(x, -2, z, 2.6, 5.6, 2.6, 'bunkerDark'); box(x, 3.6, z, 3, .4, 3, 'bunker', soft); }
    F(-4.500, -8, 0); hall(15, 17, 4.4, 'bunker', 'bunkerDark', { door: 2.4, doorH: 2.7, doors: 'fbr', trim: 'bunker' }); loot(-4, .12, -4, 3); loot(4, .12, 5, 2, true); box(0, .1, 0, 3, 1.1, 1.2, 'steel'); box(-6, .1, 4, 1.4, 2, 3, 'pickle'); for (const s of [-1, 1]) loose('door', 45, () => { box(0, .1, s * 8.35, 2.36, 2.66, .14, 'steel'); box(0, 1.2, s * 8.35, 1.8, .16, .2, 'mustard', soft); });
    F(-4.500, -10, 0, 4.8); hall(8, 8, 3, 'bunker', 'bunkerDark', { door: 1.8, doorH: 2.2, doors: 'br', trim: 'bunker' }); loot(0, .12, 0, 2); cyl(-1.5, 3.4, -1, .5, 1.4, 'steel'); piece('ball', [-1.5, 5.5, -.4], [3.6, 3.6, 1], 'white', { e: [-38, 20, 0], solid: false }); piece('cyl', [-1.5, 5.8, .3], [.14, 1.6, .14], 'steel', { e: [52, 20, 0], solid: false });
    F(6.400, -8, 0); stairs(0, .1, 0, 2.4, 4.7, 8.6, 'bunkerDark'); box(0, .1, 5.3, 2.6, 4.7, 2.2, 'bunker'); // up to the roof
    F(-8, 13, 0); hall(9, 8, 3.2, 'bunker', 'bunkerDark', { door: 2.2, doorH: 2.4, doors: 'rf', trim: 'bunker' }); loot(0, .12, 0, 2); loose('door', 45, () => box(0, .1, -3.85, 2.16, 2.36, .14, 'steel'));
    F(7, 11, 0); for (const [x, z] of [[-2, 4], [3, 6], [5, -1]]) box(x, .1, z, 1.3, 1.2, 1.3, 'pickle', { yaw: x * 9 }); box(0, .1, -1, 3.2, 1, .9, 'sand', { yaw: 12 }); cannon(3.500, .15, 3, 20); loot(-1, .12, 2, 2);
    // Ski lifts: towers with a cable you can hang on to, either way
    const tower = (x, z, h, yaw) => { setFrame(x, z, yaw); const y0 = base.p[1]; for (const i of [-1, 1]) for (const j of [-1, 1]) box(i * 1.1, -1.5, j * 1.1, .24, h + 1.5, .24, 'dark'); box(0, h - .2, 0, 3.2, .25, 3.2, 'plank'); for (const s of [-1, 1]) box(s * 1.5, h + .05, 0, .12, .8, 3, 'wood'); cone(0, h + 2.7, 0, 2.3, 1.2, 'steel'); for (const i of [-1, 1]) for (const j of [-1, 1]) box(i * 1.1, h, j * 1.1, .16, 2.8, .16, 'dark', soft); box(0, h * .5, 0, 2.4, .14, .14, 'steel', soft); const [ex, , ez] = at(0, 0, -3.6), y1 = height(ex, ez); setFrame(ex, ez, yaw); bouncer(0, .06, 0, y0 + h - y1 + 1.6, 1.1); pads[pads.length - 1].to = qrot(base.q, [0, 0, 3.7]); return [x, y0 + h + 2.5, z]; };
    const lift = (a, b, ha = 5, hb = 5) => { const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]) / DEG; zip(tower(a[0], a[1], ha, yaw), tower(b[0], b[1], hb, yaw + 180), true); }; // the open sides face along the cable
    lift(M(427, 212), M(612, 140), 5, 7); lift(M(727, 232), M(699, 309), 4, 4.500); lift(M(764, 212), M(819, 284), 5, 4.5); lift([14, 58], [-22, 120], 3.4, 4);
    for (const [x, z, k] of [[...M(702, 118), 1.2], [...M(680, 90), 1], [...M(792, 135), 1.1]]) { setFrame(x, z, R(0, 360)); cyl(0, -1, 0, .5 * k, 3 * k, 'steel'); piece('ball', [0, 3 * k, .4], [3.4 * k, 3.4 * k, .9 * k], 'white', { e: [-35, 0, 0], solid: false }); }
    for (const [x, y, yaw] of [[470, 262, 200], [600, 312, 20], [742, 288, 150]]) { const [a, b] = M(x, y); setFrame(a, b, yaw); home(6.6, 6, 'wood', 'snow'); }
    for (let k = 0, n = 0; k < 1800 && n < 140; k++) { const x = R(-140, 150), z = R(44, 205); if (hyp(x, z) > 194 || (z > 174 && Math.abs(x - 2) < 38)) continue; if (!inNorth(x, z) || height(x, z) > 34 || Math.hypot(...uphill(x, z)) > .8 || !clear(x, z, 2) || LAKES.some(l => oval(x, z, ...l.slice(0, 4), .07, 4) < 2) || RUNS.some(r => toLine(x, z, r) < 4.5)) continue; n % 7 === 6 ? rock(x, z, R(.9, 1.9)) : pine(x, z); n++; }
    for (const [x, z] of [[-31, 134], [89, 135.500]]) { setFrame(x, z, 0); box(0, -3, 0, 5.4, 3.3, 5.4, 'snow'); launch(0, .35, 0, 24, x < 0 ? 26 : -20, -26, 1.5); loot(1.9, .32, 1.9, 2, true); cyl(-2.2, 0, 2.2, .05, 3.6, 'steel', soft); box(-1.500, 3, 2.2, 1.3, .8, .05, 'orange', soft); }
    setFrame(11.3, 91, 40); loot(0, .1, 0, 3, true); box(-5, -.2, 2, 2.2, 1.9, 1.8, 'orange', { yaw: 30 }); box(-5, 1.7, 2, 2.4, .1, 2, 'white', { yaw: 30, solid: false }); setFrame(54.7, 75.9, 0); loot(0, .1, 0, 2);
  },

  /* Containers stacked by the water, cranes, ships, warehouses and neon. */
  Port() {
    const COL = ['boxRed', 'boxBlue', 'boxGreen', 'boxYellow', 'boxOrange', 'boxTeal'], NEON = ['neonPink', 'neonBlue', 'neonGreen'], y = 1.8; let n = 0;
    // Piers: concrete out over the water
    setFrame(0, 0, 0, y); for (const [x0, y0, x1, y1] of [[868, 362, 962, 466], [868, 572, 982, 628], [868, 628, 942, 706], [868, 466, 878, 572]]) { const [a, c] = M(x0, y1), [b, d] = M(x1, y0); box((a + b) / 2, -6.1, (c + d) / 2, b - a, 6.1, d - c, 'concrete'); box((a + b) / 2, -.06, c + .15, b - a, .14, .5, 'mustard', { ...soft, ...plump }); box((a + b) / 2, -.06, d - .15, b - a, .14, .5, 'mustard', { ...soft, ...plump }); box(b - .15, -.06, (c + d) / 2, .5, .14, d - c, 'mustard', { ...soft, ...plump }); }
    const yard = (px, py, cols, rows, turn, high, openAt = -1) => { // rows of containers with lanes just wide enough for two wobblers
      const [cx, cz] = M(px, py); setFrame(cx, cz, turn, y); for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { const k = c * rows + r, h = 1 + rng.int(high), x = (c - (cols - 1) / 2) * 4.7, z = (r - (rows - 1) / 2) * 8.1; for (let l = 0; l < h; l++) { const open = l === 0 && (k === openAt || k === openAt + 4); container(x + R(-.12, .12), l * 2.62, z + R(-.2, .2), open ? 0 : R() < .5 ? 0 : 180, COL[(n + l * 2) % 6], open, open || R() < .35 ? NEON[n % 3] : null); } if (h === 1 && k % 3 === 0) loot(x, 2.62, z, 1); n++; }
    };
    yard(820, 452, 3, 3, 0, 3, 1); yard(819, 562, 3, 4, 0, 3, 2); yard(872, 437, 3, 2, 90, 2, 0); yard(868, 593, 3, 2, 90, 2, 1); yard(958, 598, 3, 1, 90, 2); yard(880, 666, 3, 1, 0, 2, 0); setFrame(...M(828, 388), 90, y); container(0, 0, 0, 0, 'boxOrange', true, 'neonGreen'); container(3, 0, .4, 4, 'boxRed'); container(1.5, 2.62, 0, 2, 'boxOrange');
    // Warehouses
    const W = (px, py, w, d, yaw, wall, roof, o) => { setFrame(...M(px, py), yaw, y); hall(w, d, 5.4, wall, roof, { door: 5, doorH: 4, ...o }); };
    W(745, 462, 13, 21, 0, 'tin', 'steel', { doors: 'fbr' }); loot(-3, .12, 5, 3); loot(3, .12, -6, 2); box(-4, .1, -3, 2.4, 1.3, 2.4, 'wood'); box(3.500, .1, 3, 2.4, 1.3, 2.4, 'wood'); sign('NEON', 7, 3.2, 0, .5, 'neonPink', 'ink', -90);
    W(886, 380, 13, 11, 0, 'tin', 'denim', { doors: 'fb' }); loot(0, .12, 0, 3); W(762, 547, 9, 17, 0, 'rust', 'teal', { doors: 'fb', top: 1.8 }); loot(0, .12, 3, 3); W(775, 648, 15, 11, 0, 'tin', 'denim', { doors: 'fbl' }); loot(0, .12, 0, 3); sign('YARD', 0, 6.6, -5.9, .55, 'neonBlue', 'ink'); W(822, 652, 12, 12, 0, 'brick', 'boxRed', { doors: 'fr', top: 2.4 }); loot(0, .12, 0, 2, true);
    for (const [px, py, yaw] of [[792, 381, 0], [762, 409, 0]]) { setFrame(...M(px, py), yaw, y); shack(7, 6, 'steel', 'tin'); } for (const [px, py, col] of [[727, 531, 'boxTeal'], [727, 549, 'boxOrange'], [728, 566, 'boxBlue'], [730, 597, 'boxGreen'], [731, 625, 'cocoa']]) { setFrame(...M(px, py), 0, y); container(0, 0, 0, 0, col); }
    setFrame(...M(887, 380), 0, y); launch(-10.5, .1, 3, 21, 9, -3, 1.6); setFrame(...M(745, 462), 0, y + 5.500); cannon(0, .3, 4, 90); loot(3, .3, -6, 2);
    // Cranes: a pad at the foot throws you up to the top, and a cable brings you down
    const crane = (px, py, yaw, top) => {
      setFrame(...M(px, py), yaw, y); for (const i of [-1, 1]) for (const j of [-1, 1]) { box(i * 3.6, 0, j * 6, .9, 15, .9, 'cranes'); box(i * 3.6, 0, j * 6, 1.5, .7, 1.8, 'ink'); } for (const i of [-1, 1]) { box(i * 3.6, 9, 0, .5, .6, 12, 'cranes', soft); for (const s of [-1, 1]) piece('box', [i * 3.6, 6, s * 3], [.3, 8.4, .3], 'cranes', { e: [s * 45, 0, 0], solid: false }); }
      box(0, 15, -3, 8, .5, 28, 'steel'); for (const i of [-1, 1]) box(i * 4.1, 15.5, -3, .16, .9, 28, 'cranes'); box(0, 15.5, 6, 4, 2.6, 4, 'white'); box(0, 16.3, 3.95, 3.2, 1.1, .1, 'glass', soft); for (const s of [-1, 1]) { box(s * .9, 18.1, 7, .4, 6, .4, 'cranes', soft); piece('box', [s * .9, 20, -3], [.2, .2, 20.500], 'cranes', { e: [12, 0, 0], solid: false }); } box(0, 14.9, -10, 1.6, .5, 1.6, 'ink', soft); box(0, 9, -10, .12, 6, .12, 'ink', soft); box(0, 6.500, -10, 2.500, 2.6, 6.500, pickOne(COL), { yaw: 90 }); for (const s of [-1, 1]) box(s * 4.25, 15.1, -3, .1, .18, 28, 'neonGreen', soft);
      launch(5.7, .12, 0, 18.5, -4, 0, 1.4); loot(0, 15.52, -8, 2, true); if (top) zip(at(0, 18, 8.5), top);
    };
    crane(940, 432, 270, [82, 10.1, 24]); crane(918, 578, 180, null); crane(922, 668, 270, [95.7, 4.3, -58]);
    // Ships
    const ship = (px, py, yaw, col) => {
      setFrame(...M(px, py), yaw, SEA); box(0, -2, 0, 7, 4.2, 23, col); piece('prism', [0, .1, 13], [7, 3, 4.2], col, { e: [-90, 0, 0], solid: false }); box(0, 2.2, 0, 7.3, .2, 23.200, 'steel', soft); box(0, -.6, 0, 7.1, .5, 23.100, 'white', soft); for (const s of [-1, 1]) box(s * 3.5, 2.2, 0, .15, .4, 23, 'white');
      box(0, 2.2, -9, 6, 4.500, 3.6, 'white'); box(0, 5, -7.15, 5, .9, .1, 'glass', soft); cyl(0, 6.700, -9.500, .7, 2.2, 'orange'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) container((i - .5) * 2.7, 2.2, j * 7.4 - 2, 0, COL[(n += 3) % 6], i === 1 && j === 1, 'neonBlue'); container(0, 4.82, -1.500, 90, COL[(n += 1) % 6]);
    };
    ship(976, 421, 180, 'ink'); ship(926, 485, 270, 'brick'); ship(934, 552, 90, 'brick'); const [gx, gz] = M(884, 480); setFrame(gx, gz, 0, y); box(3, -.35, 0, 7, .3, 1.6, 'plank'); setFrame(...M(884, 556), 0, y); box(2, -.35, 0, 6, .3, 1.6, 'plank');
    setFrame(...M(790, 590), 0, y); for (const [a, b, yaw, col] of [[-6, 8, 0, 'mustard'], [0, 26, 180, 'orange'], [1, -22, 0, 'purple']]) car(a + 6, b, yaw, col); for (const [px, py] of [[783, 440], [783, 480], [783, 560], [783, 600], [850, 412], [890, 412], [860, 617], [905, 617]]) { setFrame(...M(px, py), 0, y); lamp(-3.6, 0); }
  },

  /* Streets of pastel houses, all of them smashable, and one absurdly tall office. */
  Suburbs() {
    const H = [[315, 178, 'slate'], [388, 160, 'mint'], [462, 160, 'pink'], [260, 216, 'pink'], [207, 262, 'mint'], [160, 303, 'pink'], [106, 365, 'lemon'], [80, 466, 'mint'], [160, 512, 'pink'], [222, 524, 'blush'], [290, 520, 'denim'], [352, 505, 'denim'], [410, 487, 'pink'], [470, 506, 'lemon'], [546, 566, 'lemon'], [622, 582, 'blush'], [692, 580, 'pink'], [772, 566, 'denim'], [838, 526, 'denim'], [890, 494, 'pink'], [946, 460, 'cocoa'], [1048, 386, 'cocoa'], [1100, 345, 'mint'], [1147, 313, 'pink'], [1198, 257, 'denim'],
      [392, 242, 'slate'], [462, 242, 'cocoa'], [330, 268, 'pink'], [286, 318, 'mint'], [350, 356, 'mint'], [522, 284, 'pink'], [212, 368, 'pink'], [182, 424, 'lemon'], [226, 440, 'mint'], [276, 438, 'cocoa'], [453, 400, 'pink'], [512, 436, 'pink'], [585, 396, 'lilac'], [604, 494, 'lemon'], [670, 496, 'cocoa'], [775, 462, 'pink'], [610, 222, 'pink'], [782, 100, 'cocoa'], [892, 98, 'pink'], [930, 137, 'mint'], [962, 182, 'lemon'], [1000, 212, 'lilac'], [1038, 246, 'denim'], [1102, 236, 'slate'], [946, 268, 'blush'], [890, 322, 'pink'], [996, 316, 'pink'], [920, 370, 'mint']];
    H.forEach(([cx, cy, wall], k) => { // numbers are dots on the picture; every front door faces the nearest street
      const [x, z] = M(250 + cx / 2, 640 + cy / 2); let best = 1e9, to = [0, 0]; for (const l of ROADS) for (const [a, b] of walkLine(l, 2)) { const d = hyp(a - x, b - z); if (d < best) { best = d; to = [a, b]; } }
      setFrame(x, z, Math.atan2(x - to[0], z - to[1]) / DEG); home(k % 3 ? 7.4 : 8.2, k % 4 ? 6.4 : 7, wall + 'Wall', wall); if (k % 3 === 0) for (const s of [-1, 1]) fence(s * 1.3, -4.900, s * 4.8, -4.9); if (k % 5 === 2) fence(-4.6, 5, 4.6, 5, 'plank');
    });
    // Tall Work: hollow all the way up, with a pad at the bottom that shoots you out of the top
    const T = M(607, 768), A = M(680, 734), yaw = Math.atan2(A[0] - T[0], A[1] - T[1]) / DEG; setFrame(T[0], T[1], yaw); const y0 = base.p[1], X = 5.6, t = .4, top = 66;
    box(0, -1.500, 0, 13.6, 1.6, 13.6, 'stone'); box(0, 0, 0, 15, .1, 15, 'plaza', { ...soft, ...plump }); const side = (turned, s, y, h, gap = 0) => { const L_ = (turned ? X * 2 - t * 2 : X * 2), B = (a, l) => turned ? box(s * (X - t / 2), y, a, t, h, l, 'cocoa') : box(a, y, s * (X - t / 2), l, h, t, 'cocoa'); if (!gap) return void B(0, L_); const w = (L_ - gap) / 2; B(-(gap + w) / 2, w); B((gap + w) / 2, w); };
    for (const turned of [false, true]) for (const s of [-1, 1]) { side(turned, s, .1, 3.2, 2.6); side(turned, s, 3.3, 20.7); side(turned, s, 24, 3, !turned && s > 0 ? 8 : 0); side(turned, s, 27, top - 27); }
    for (const [y, hole] of [[23.7, 5], [44.7, 5], [top - .3, 5.2]]) { const w = X - .4 - hole / 2; for (const s of [-1, 1]) { box(s * (hole / 2 + w / 2), y, 0, w, .3, X * 2 - .8, 'plank'); box(0, y, s * (hole / 2 + w / 2), hole, .3, w, 'plank'); } }
    for (const yy of [0, 90, 180, 270]) { const q = qeuler(0, yy, 0); for (let f = 0; f < 5; f++) for (const c of [-1.5, -.5, .5, 1.5]) { const o = qrot(q, [c * 2.35, 0, X + .02]), b = 4 + f * 12.4; if (yy === 0 && f === 1 && Math.abs(c) > 0) { box(o[0], b, o[2], 1.5, 7, .1, 'glass', { yaw: yy, solid: false }); continue; } box(o[0], b, o[2], 1.5, 11.4, .1, 'glass', { yaw: yy, solid: false }); } for (const b of [3.4, 15.8, 28.200, 40.600, 53, top]) { const o = qrot(q, [0, 0, X + .1]); if (yy === 0 && b === 28.200) continue; box(o[0], b, o[2], X * 2 + .5, .55, .5, 'cream', { yaw: yy, solid: false }); } for (const c of [-1, 1]) { const o = qrot(q, [c * X, 0, X]); box(o[0], .1, o[2], 1, top + 1.3, 1, 'syrup', { yaw: yy, solid: false }); } }
    for (const s of [-1, 1]) { box(0, top, s * (X - .1), X * 2, 1.1, .3, 'cream'); if (s > 0) box(X - .1, top, 0, .3, 1.1, X * 2, 'cream'); else for (const e of [-1, 1]) box(-X + .1, top, e * 3.75, .3, 1.1, 3.7, 'cream'); } sign('TALL', 0, 58.4, -X - .3, .62, 'glowWarm', 'ink'); sign('WORK', 0, 54.4, -X - .3, .62, 'glowWarm', 'ink'); sign('TALL', 0, 58.4, X + .3, .62, 'glowWarm', 'ink', 180); sign('WORK', 0, 54.4, X + .3, .62, 'glowWarm', 'ink', 180);
    launch(0, .12, 0, 71, 0, 0, 2); loot(4, 24, -3, 2, true); loot(-4, 45, 3, 3, true); loot(-4, top, -3.500, 2, true); cannon(3.900, top + .1, 3.9, 200); cyl(-4, top, 4, .12, 9, 'steel'); ball(-4, top + 9, 4, .8, .8, .8, 'neonPink', soft); for (const e of [-1, 1]) box(-4.6, top, e * 1.7, .25, 3.3, .25, 'steel'); box(-4.6, top + 3.1, 0, .25, .25, 3.7, 'steel'); zip(at(-4.6, top + 3.05, 0), [0, 17.2, -28.5]);
    // The flats next door, and two glass bridges between them
    const gap = hyp(A[0] - T[0], A[1] - T[1]); setFrame(A[0], A[1], yaw, y0); hall(14, 14, 23.6, 'bunker', 'tin', { door: 2.6, doorH: 2.8, doors: 'fblr', trim: 'white', open: 'f' }); for (const yy of [0, 90, 180, 270]) { const q = qeuler(0, yy, 0); for (let f = 0; f < 6; f++) for (let c = 0; c < 4; c++) { const o = qrot(q, [(c - 1.500) * 3.3, 0, 7.02]); box(o[0], 4 + f * 3.3, o[2], 1.4, 1.700, .08, (f * 5 + c * 3 + yy) % 7 ? 'glass' : 'glowWarm', { yaw: yy, solid: false }); } }
    loot(-4, .12, -4, 3); loot(4, .12, 4, 2); launch(0, .1, 10.5, 28.5, 0, -7, 1.6); launch(0, 24, 3.4, 30, 0, 34, 2.1); loot(4.800, 24.05, 5, 2); for (const [a, b] of [[-5, 4], [5, -4]]) box(a, 24, b, 1.8, 1.4, 1.8, 'steel');
    for (const s of [-1, 1]) { const l = gap - X - 7 + .8, z = -7 - l / 2 + .2; box(s * 2.900, 23.7, z, 2.4, .3, l, 'steel', plump); for (const e of [-1, 1]) { box(s * 2.9 + e * 1.15, 24, z, .08, 1.1, l, 'glass'); box(s * 2.9 + e * 1.15, 25.1, z, .12, .1, l, 'white', soft); } }
    setFrame(...M(460, 791), 8); box(0, -.5, 0, 11, .72, 7, 'plaza'); box(0, .15, 0, 9, .1, 5, 'sea', soft); for (const s of [-1, 1]) { box(s * 4.5, .3, 5.5, 1.2, .3, 2.4, 'white', soft); box(s * 2.5, .3, 5.5, 1.2, .3, 2.4, 'orange', soft); } loot(6.500, .1, 0, 2);
    setFrame(...M(543, 727), 0); launch(0, .1, 0, 26, -8, 30, 2); setFrame(...M(573, 718), 0); cyl(0, -.4, 0, 2.2, .7, 'stone'); cyl(0, .22, 0, 1.9, .1, 'sea', soft); cyl(0, .2, 0, .3, 1.6, 'white'); setFrame(...M(815, 862), 0); launch(0, .1, 0, 30, -34, 14, 2); strip(ringLine(3.6, 24, ...M(815, 862)), 3, 'plaza', .06);
    for (const [cx, cy] of [[290, 60], [330, 66], [420, 40], [485, 52], [575, 50], [625, 38], [650, 66], [40, 430], [130, 245], [205, 215], [265, 160], [420, 160], [435, 512], [580, 470], [845, 300], [960, 95], [1000, 155], [1065, 390], [1080, 420], [1165, 360], [1075, 205], [1130, 262], [740, 300], [780, 340], [720, 320], [400, 330], [430, 370], [540, 340], [330, 400], [300, 380], [1130, 95], [1230, 150], [440, 280], [380, 290]]) { const [x, z] = M(250 + cx / 2, 640 + cy / 2); if (clear(x, z, 1.4)) tree(x, z); }
    for (const [px, py, yaw_, col] of [[512, 690, 0, 'mustard'], [430, 744, 98, 'purple'], [350, 873, 80, 'teal'], [600, 907, 95, 'orange'], [735, 835, 55, 'mustard'], [592, 850, 60, 'boxBlue']]) { setFrame(...M(px, py), yaw_); car(1.3, 0, 0, col); } for (const [px, py] of [[500, 770], [420, 760], [340, 815], [370, 888], [470, 872], [560, 900], [640, 905], [720, 855], [790, 808], [530, 790]]) { setFrame(...M(px, py), 0); lamp(0, 0); }
    setFrame(...M(476, 712), 0); cannon(0, .15, 0, 180);
  },

  /* Red mesas over a deep canyon, plank bridges, and a factory full of things that move. */
  Canyon() {
    for (const [a, b, c, d, h] of [[200, 341, 257, 366, 12], [145, 376, 145, 429, 12], [217, 472, 273, 454, 12], [210, 621, 263, 650, 12], [162, 631, 162, 686, 12], [212, 713, 273, 681, 12]]) plankBridge(M(a, b), M(c, d), h + .08);
    const F = (x, z, yaw = 0, y) => setFrame(-124 + x, -6 + z, yaw, y === undefined ? 12 : y); // the factory's own middle
    F(-6, 9); hall(13, 17, 8, 'steel', 'tin', { door: 5, doorH: 4.4, doors: 'fbr', top: 'saw', floor: 'bunkerDark' }); loot(-4, .12, 5, 2); loot(4, .12, -6, 3); for (const s of [-1, 1]) { cyl(-3 + s * 1.7, 8, 5.500, 1.05, 11, 'steel'); cyl(-3 + s * 1.7, 18, 5.5, 1.2, .8, 'boxRed', soft); cyl(-3 + s * 1.7, 14, 5.5, 1.1, .7, 'white', soft); }
    F(6, -11); hall(20, 13, 7, 'tin', 'steel', { door: 5, doorH: 4.2, doors: 'fblr', top: 2.6, floor: 'bunkerDark' }); loot(-7, .12, -4, 3); loot(7, .12, 4, 2, true); F(-9.500, -11); hall(9.500, 13, 8, 'brick', 'rust', { door: 4, doorH: 4, doors: 'blr', top: 2.2, floor: 'bunkerDark' }); loot(0, .12, -3, 2);
    // Conveyor belts: through the halls, up a slope and out over the edge
    const belt = (x, z, yaw, l, speed, y = 12) => { F(x, z, yaw, y); box(0, 0, 0, 2.2, .62, l, 'ink'); for (const s of [-1, 1]) { box(s * 1.18, 0, 0, .16, .82, l, 'mustard'); piece('cyl', [0, .42, s * l / 2], [.5, 2.3, .5], 'steel', { e: [0, 0, 90], solid: false }); } belts.push({ p: at(0, .63, 0), yaw: base.yaw * DEG, w: 2.1, l: l - .3, speed }); };
    belt(6, -11, 90, 30, 5); belt(-6, 9, 0, 27, 4.500); belt(23, 3, 0, 17, -5); belt(14.500, 13.5, 270, 15, 5);
    F(5.500, 6); for (const [x, z, yaw] of [[2, 3, 0], [9, 9, 30], [10, -2, 90]]) { pipe(x, .7, z, .45, 6, yaw, 'rust'); box(x, 0, z, .6, .5, .6, 'steel', soft); } for (const [x, z] of [[-1, 10], [5, 15]]) { cyl(x, -.5, z, 2.4, 5, 'tin'); ball(x, 4.5, z, 4.8, 2, 4.8, 'tin', soft); cyl(x, 2, z, 2.46, .35, 'boxRed', soft); } box(-1, .1, 1, 1.5, 1.2, 1.5, 'wood'); box(.6, .1, 1.4, 1.2, 1.1, 1.2, 'wood', { yaw: 20 });
    for (const [x, z, h] of [[2, 25, 6.5], [26, -4, 6], [-20, 22, 6], [18, -26, 7], [-18, -24, 5]]) { F(x, z); bouncer(0, .1, 0, h); } for (const [x, z, yaw] of [[14, 24, 200], [-20, 8, 90], [24, -17, 270]]) { F(x, z, yaw); shack(5.4, 4.6, 'rust', 'tin'); }
    F(21, 8.5); cannon(0, .15, 0, 90); F(-24, -2); loot(0, .1, 0, 2); // in the canyon: big bouncers, so nobody is stuck down there
    for (const [x, z] of [[-89.5, 36], [-89.5, 2], [-89.5, -51], [-115, 36], [-122, -51.5]]) { setFrame(x, z, 0); bouncer(0, .1, 0, 15.500, 1.9); } for (const [x, z] of [[-89.5, 22], [-89.5, -26], [-107, 35.5], [-104, -51.5], [-88, 64]]) { setFrame(x, z, R(0, 360)); loot(0, .1, 0, 2); }
    // Launch pads on the mesas
    for (const [px, py, to, h] of [[145, 279, [30, 6], 30], [320, 330, [26, -26], 26], [318, 632, [26, 26], 26], [130, 735, [34, 4], 30]]) { setFrame(...M(px, py), 0); launch(0, .15, 0, h, to[0], to[1], 2); }
    ruin(...M(168, 312), 20); ruin(...M(118, 765), 130, 4); ruin(-72, 40, 0, 4); setFrame(-74, 22, 90); cannon(0, .15, 0, 0); for (const [x, z, yaw] of [[-78, -14, 80], [-76, -66, 160]]) { setFrame(x, z, yaw); shack(5.6, 5, 'plank', 'rust'); }
    for (let k = 0, n = 0; k < 1100 && n < 100; k++) { const x = R(-190, -40), z = R(-108, 106); if (hyp(x, z) > 188 || (x < -156 && Math.abs(z) < 34)) continue; if (!inWest(x, z) || height(x, z) < .4 || Math.hypot(...uphill(x, z)) > .35 || !clear(x, z, 1.6) || TRACKS.some(t => toLine(x, z, t) < 2.6)) continue; n++ % 5 < 3 ? cactus(x, z) : rock(x, z, R(.6, 1.6), 'red'); }
  },

  /* ---------------- round the coast road ---------------- */
  /* A striped lighthouse on the cliff, with a keeper's cottage. The pad throws you up to the balcony, and a cable takes you down to the docks. */
  Lighthouse() {
    const X = 149, Z = 75; setFrame(X, Z, 0, 4.2); cyl(0, -3, 0, 5.6, 3.3, 'stone'); cyl(0, .3, 0, 5, .3, 'cream'); for (const [a, k] of [[20, 1.5], [75, 1.1], [140, 1.7], [200, 1.2], [255, 1.6], [320, 1]]) { const s = Math.sin(a * DEG) * 6.6, c = Math.cos(a * DEG) * 6.6; rock(X + s, Z + c, k); }
    setFrame(X, Z, 0, 4.2); [[3.2, .6, 4.6, 'white'], [2.95, 5.2, 4.6, 'boxRed'], [2.7, 9.8, 4.6, 'white'], [2.45, 14.4, 4.6, 'boxRed'], [2.2, 19, 2.4, 'white']].forEach(([r, y, h, c]) => { cyl(0, y, 0, r, h, c); cyl(0, y + h - .14, 0, r + .12, .28, 'cream', soft); });
    box(0, .6, -3.16, 1.5, 2.5, .2, 'boxBlue', soft); box(0, 3.1, -3.2, 1.9, .25, .4, 'cream', soft); ball(.5, 1.8, -3.3, .14, .14, .14, 'gold', soft); for (const [a, y] of [[0, 7], [120, 6.4], [240, 8], [60, 11.4], [180, 12], [300, 11], [0, 16], [150, 16.4]]) { const r = y < 5 ? 3.2 : y < 9.8 ? 2.95 : y < 14.4 ? 2.7 : 2.45, q = a * DEG; box(Math.sin(q) * r, y, Math.cos(q) * r, .8, 1.2, .16, 'glass', { yaw: a, solid: false }); box(Math.sin(q) * r, y - .12, Math.cos(q) * r, 1.06, .14, .24, 'cream', { yaw: a, solid: false }); }
    cyl(0, 21.4, 0, 4.2, .4, 'marbleDark'); for (let k = 0; k < 16; k++) { const a = k * 22.5, s = Math.sin(a * DEG) * 4.05, c = Math.cos(a * DEG) * 4.05; box(s, 21.8, c, .1, 1.05, .1, 'ink', { yaw: a, solid: false }); if (k !== 8) { const b = a + 11.25, S = Math.sin(b * DEG) * 4, C = Math.cos(b * DEG) * 4; if (k !== 7) { box(S, 22.78, C, 1.62, .09, .09, 'ink', { yaw: b, solid: false }); box(S, 22.3, C, 1.62, .06, .06, 'ink', { yaw: b, solid: false }); box(S, 21.8, C, 1.62, 1.05, .1, 'ink', { yaw: b }).ghost = true; } } } // (open over the pad, so you can step off)
    cyl(0, 21.8, 0, 1.55, .7, 'white'); cyl(0, 22.5, 0, 1.1, 1.9, 'glowWarm'); for (let k = 0; k < 8; k++) { const a = k * 45; box(Math.sin(a * DEG) * 1.45, 22.5, Math.cos(a * DEG) * 1.45, .12, 1.95, .12, 'boxRed', { yaw: a, solid: false }); } cyl(0, 24.4, 0, 1.75, .2, 'boxRed'); cone(0, 24.6, 0, 1.75, 1.7, 'boxRed', { solid: true }); ball(0, 26.5, 0, .5, .5, .5, 'gold', soft); beacons.push({ p: at(0, 23.45, 0) });
    launch(0, .3, -8.2, 24.5, 0, 5.2, 1.7); loot(2.6, 21.85, .6, 3, true); loot(-2.4, 21.85, 1.2, 1); box(0, 21.8, 3.6, .2, 2.7, .2, 'dark'); zip(at(0, 24.6, 3.9), [120.5, 5.1, 59.5]);
    setFrame(141.8, 69.4, 215); home(7, 6, 'white', 'boxRed'); fence(-4.4, -4.6, -1.4, -4.6); fence(1.4, -4.6, 4.4, -4.6); setFrame(146.5, 84.5, 40); box(0, -.25, 0, 1.5, .7, 3.6, 'boxBlue'); box(0, .4, 0, 1.1, .1, 3, 'plank', soft); for (const z of [-.8, .6]) box(0, .45, z, 1.4, .1, .4, 'wood', soft); loot(1.8, .1, 0, 2); // a rowing boat, a long way from the water
  },

  /* Round snow houses by a frozen lake behind the mountains, and a crowd of snowmen. */
  Igloos() {
    const igloo = (x, z, yaw, r = 3.35) => { // blocks of snow laid in rings, with a tunnel to crawl... to walk in through
      { const a = yaw * DEG, d = r + 1.6; setFrame(x, z, yaw, Math.max(4.6, height(x - Math.sin(a) * d, z - Math.cos(a) * d))); } cyl(0, -1, 0, r + .3, 1.06, 'ice'); cyl(0, .06, 0, r * .62, .03, pickOne(['blush', 'denim', 'mustard']), soft);
      [[4, 1.5, .62], [27, 1.15, .6], [49, 1.05, .56], [69, .95, .5]].forEach(([e, tall, t], row) => { const h = tall * r / 2.9, R_ = r * Math.cos(e * DEG), Y = r * Math.sin(e * DEG) * .97, n = Math.max(5, Math.round(TAU * R_ / 1.3)); for (let k = 0; k < n; k++) { const a = (k + (row % 2) / 2 + .5) / n * 360, off = Math.abs(((a - 180 + 540) % 360) - 180); if (row < 2 && off < 20) continue; const s = Math.sin(a * DEG), c = Math.cos(a * DEG); piece('box', [s * R_, Y + h * .22 + .1, c * R_], [TAU * R_ / n * 1.03, h, t], k % 3 ? 'snow' : 'white', { e: [-e * .92, a, 0], solid: row < 3 }); } });
      cyl(0, r * .92, 0, r * .34, .34, 'snow'); for (const s of [-1, 1]) box(s * 1.08, -.4, -r - .5, .42, 2.5, 1.9, 'snow'); box(0, 2.08, -r - .5, 2.6, .42, 1.95, 'snow'); box(0, 2.46, -r - .5, 1.8, .22, 1.8, 'white', soft); loot(0, .1, .7, R() < .5 ? 3 : 2);
    };
    igloo(-15.5, 190.5, 250); igloo(-24, 183.5, 330); igloo(23.5, 192, 110); igloo(29.5, 184.5, 40, 3.6); igloo(-28.5, 193.5, 200, 3.15);
    const snowman = (x, z, yaw, hat, scarf) => { setFrame(x, z, yaw); ball(0, .55, 0, 1.5, 1.35, 1.5, 'snow'); ball(0, 1.5, 0, 1.08, 1, 1.08, 'snow'); ball(0, 2.25, 0, .76, .74, .76, 'white', soft); cyl(0, 1.9, 0, .36, .16, scarf, soft); box(.22, 1.35, -.52, .18, .6, .08, scarf, { solid: false }); piece('cone', [0, 2.24, -.52], [.13, .46, .13], 'orange', { e: [-90, 0, 0], solid: false }); for (const s of [-1, 1]) { ball(s * .14, 2.38, -.33, .12, .12, .1, 'white', soft); ball(s * .14, 2.38, -.375, .06, .06, .05, 'ink', soft); piece('cyl', [s * .85, 1.75, 0], [.06, .95, .06], 'dark', { e: [0, 0, s * -58], solid: false }); } for (const y of [1.3, 1.6]) ball(0, y, -.52, .09, .09, .07, 'ink', soft); cyl(0, 2.56, 0, .42, .05, hat, soft); cyl(0, 2.6, 0, .27, .44, hat, soft); };
    [[-6, 178.5, 170, 'ink', 'boxRed'], [9.5, 179, 205, 'purple', 'mustard'], [15.5, 180.5, 190, 'ink', 'teal'], [-18.5, 178, 150, 'boxRed', 'boxGreen'], [21, 178.2, 180, 'mustard', 'purple'], [-9.5, 197.5, 30, 'ink', 'boxBlue']].forEach(q => snowman(...q));
    setFrame(4, 189, 0, 4.2); loot(0, .1, 0, 3, true); for (const [x, z] of [[-6, 2.2], [5.5, -2.6], [7.5, 2.5]]) { cyl(x, -.1, z, .62, .16, 'sea', soft); cyl(x, -.12, z, .8, .15, 'white', soft); box(x + 1.2, -.05, z + .2, .5, .5, .5, 'wood'); piece('cyl', [x + .7, .75, z + .1], [.04, 1.7, .04], 'dark', { e: [0, 0, 50], solid: false }); } // fishing holes
    setFrame(-18.5, 187.2, 0, 4.6); for (const a of [0, 60, 120]) piece('cyl', [0, .16, 0], [.2, 1.5, .2], 'dark', { e: [90, a, 0], solid: false }); cone(0, .1, 0, .34, .95, 'glowWarm'); cone(.12, .1, .1, .22, .6, 'fire'); for (const a of [30, 150, 270]) box(Math.sin(a * DEG) * 1.9, -.1, Math.cos(a * DEG) * 1.9, 1.5, .42, .42, 'wood', { yaw: a });
    setFrame(27, 189.5, 20, 4.6); for (const s of [-1, 1]) { box(s * 1.6, -.4, 0, .12, 2.5, .12, 'dark'); } box(0, 1.95, 0, 3.4, .1, .1, 'dark', soft); for (let k = 0; k < 6; k++) { ball(-1.3 + k * .52, 1.52, 0, .16, .62, .3, k % 2 ? 'steel' : 'teal', soft); cone(-1.3 + k * .52, 1.1, 0, .13, .2, 'steel'); } // drying fish
    setFrame(12.5, 181.5, 0); launch(0, .1, 0, 47, -40, -41, 2); setFrame(-33, 187, 0); bouncer(0, .1, 0, 6); setFrame(-30, 178.5, 90); lamp(0, 0); setFrame(33, 178.5, 90); lamp(0, 0); setFrame(2, 178, 90); lamp(0, 0);
  },

  /* One dusty street with a saloon, a bank and nobody about. */
  Ghost() {
    const Y = 2.2, MX = -174, line = [[MX, 30], [MX, 14], [MX, -14], [MX, -30]]; strip(line, 8.4, 'path', .05); for (const s of [-1, 1]) strip(line, .3, 'dirt', .07, s * 1.1);
    const front = (x, z, yaw, w, d, h, wall, face, text, u, inside) => {
      setFrame(MX + x, z, yaw, Y); hall(w, d, h, wall, 'dark', { door: 1.8, doorH: 2.45, doors: 'fb', floor: 'plank', trim: 'dark' }); const Z = -d / 2;
      box(0, h + .1, Z - .02, w + .5, 1.9, .24, face); box(0, h + 2, Z - .02, w * .5, .65, .24, face); box(0, h + 1.95, Z - .06, w + .8, .16, .4, 'dark', soft); box(0, h + 2.6, Z - .06, w * .5 + .3, .14, .4, 'dark', soft); if (text) sign(text, 0, h + .62, Z - .2, u, 'cream');
      box(0, -.5, Z - 1.35, w + .4, .62, 2.5, 'plank'); box(0, -.5, Z - 2.85, w * .5, .34, .6, 'plank'); for (let k = 0; k < 4; k++) { const a = (k / 3 - .5) * (w - .2); if (k === 1 || k === 2) if (w < 7.5) continue; box(a, .12, Z - 2.4, .15, 2.75, .15, 'dark'); } piece('box', [0, 2.98, Z - 1.35], [w + .6, .12, 2.75], 'rust', { e: [-7, 0, 0], solid: true });
      const side = (w - 1.8) / 2; for (const s of [-1, 1]) { const q = s * (.9 + side / 2); box(q, 1, Z - .03, Math.min(1.5, side * .62), 1.25, .1, 'white', soft); box(q, 1.09, Z - .06, Math.min(1.5, side * .62) - .22, 1.06, .1, 'glass', soft); if (h > 4.5) { box(q, 3.9, Z - .03, 1.2, 1.3, .1, 'white', soft); box(q, 4, Z - .06, 1, 1.1, .1, 'glass', soft); } }
      loose('door', 12, () => { for (const s of [-1, 1]) box(s * .45, .75, Z + .15, .84, 1.15, .07, 'syrup'); }); if (inside) inside();
    };
    front(-11.1, 15.5, 270, 11, 8.4, 6, 'plank', 'boxRed', 'SALOON', .3, () => { box(-2.2, .1, 2.6, 5, 1.05, .8, 'dark'); box(-2.2, 1.15, 2.6, 5.2, .08, 1, 'syrup', soft); box(-2.2, 1, 3.8, 4.4, .1, .4, 'wood', soft); for (let k = 0; k < 7; k++) cyl(-4 + k * .6, 1.1, 3.8, .08, .36, ['boxGreen', 'syrup', 'teal'][k % 3], soft); for (const [x, z] of [[2.8, -.6], [3.3, 2.2]]) { cyl(x, .1, z, .7, .75, 'wood'); } loot(-2, .14, 1, 3); loot(3, .14, .9, 2, true); });
    front(-10.5, 2.8, 270, 8, 7.2, 3.6, 'rust', 'teal', 'STORE', .26, () => { for (const x of [-2.6, 2.6]) { box(x, .1, 1.8, 1.4, 1.7, .5, 'wood'); } box(0, .1, 1.2, 2.2, .95, .7, 'plank'); loot(0, .14, -1, 3); }); front(-10.9, -10.5, 270, 9.4, 8, 6, 'wood', 'mustard', 'HOTEL', .3, () => { box(2.6, .1, 2.4, 2, .5, 1.3, 'blush'); box(-2.6, .1, 2.4, 2, .5, 1.3, 'denim'); loot(0, .14, 1, 2); });
    front(10.4, 12.6, 90, 8.6, 7, 4, 'brick', 'cream', 'BANK', .3, () => { box(0, .1, .3, 6.4, 1.15, .3, 'dark'); box(2, .1, 2.4, 1.5, 1.6, 1.2, 'steel'); cyl(2, 1.7, 2.4, .3, .1, 'gold', soft); loot(-1, .14, 2, 4, true); }); front(9.7, 1.6, 90, 7.4, 5.6, 3.4, 'plank', 'denim', 'JAIL', .3, () => { for (let k = 0; k < 7; k++) box(-3 + k * .42, .1, .6, .07, 2.6, .07, 'ink', { solid: k % 2 === 0 }); loot(1.4, .14, 1.6, 2); });
    setFrame(MX + 11, 25, 90, Y); hall(10, 8, 4, 'boxRed', 'dark', { door: 3.6, doorH: 3.1, doors: 'fb', top: 2.6, floor: 'dirt', trim: 'white' }); loot(-2.6, .14, 1.4, 3); for (const [x, z] of [[3.6, 2.4], [3.6, .9], [2.3, 2.6]]) hay(x, .1, z); for (const s of [-1, 1]) box(s * 2.6, .1, -4.2, 1.6, 3, .1, 'white', soft); // the stable
    setFrame(-184, 27.5, 0); for (const i of [-1, 1]) for (const j of [-1, 1]) piece('box', [i * 1.55, 2.9, j * 1.55], [.26, 7, .26], 'dark', { e: [j * -3, 0, i * 3] }); for (const y of [1.6, 4.2]) { for (const s of [-1, 1]) { box(s * 1.6, y, 0, .12, .16, 3.2, 'wood', soft); box(0, y, s * 1.6, 3.2, .16, .12, 'wood', soft); } } box(0, 6, 0, 4.6, .25, 4.6, 'plank'); cyl(0, 6.25, 0, 1.9, 2.9, 'wood'); for (const y of [6.7, 8.4]) cyl(0, y, 0, 1.96, .16, 'steel', soft); cone(0, 9.15, 0, 2.2, 1.5, 'rust', { solid: true }); piece('cyl', [2.4, 5.6, 0], [.18, 1.8, .18], 'steel', { e: [0, 0, 50], solid: false }); loot(2.05, 6.28, 0, 1); bouncer(4.3, .1, 0, 7.2); pads[pads.length - 1].to = [-2, 0, 0]; // the water tower
    setFrame(MX, 0, 0, Y); for (const [x, z, k] of [[-3.9, 9, 0], [3.9, 7.4, 1], [-3.9, -4.6, 0], [3.8, -4.4, 0]]) { for (const e of [-.9, .9]) box(x, -.3, z + e, .13, 1.3, .13, 'dark', soft); box(x, .82, z, .12, .12, 2.3, 'wood', soft); } for (const [x, z] of [[-4.4, 21.6], [4.2, 18.6], [4.6, -6.6], [-4.3, -18.4], [-3.6, -18.9]]) { cyl(x, -.1, z, .42, 1.05, 'wood'); for (const y of [.12, .68]) cyl(x, y, z, .445, .08, 'steel', soft); }
    setFrame(-172.2, 5.8, 24, Y); box(0, .55, 0, 1.5, .14, 2.7, 'plank'); for (const s of [-1, 1]) { box(s * .74, .69, 0, .08, .5, 2.7, 'wood', soft); for (const z of [-.8, .8]) piece('cyl', [s * .86, .46, z], [.92, .1, .92], 'dark', { e: [0, 0, 90], solid: false }); } box(0, .1, 0, 1.4, .5, 2, 'dark'); box(0, .5, 2.2, .1, .1, 1.9, 'wood', soft); loot(0, .72, 0, 2); // a cart
    setFrame(-165, -7.5, 0); launch(0, .1, 0, 17.5, 13, 0, 1.8); setFrame(-174, -26, 0, Y); cannon(0, .05, 0, 90);
    setFrame(-165, -19.5, 0, Y); for (let k = 0; k < 9; k++) { const x = (k % 3 - 1) * 2.5, z = (Math.floor(k / 3) - 1) * 2.9, t = (k * 37 % 5 - 2) * 3; if (k === 4) { box(x, -.3, z, 1.5, 1.2, .3, 'stone'); piece('cyl', [x, .9, z], [1.5, .3, 1.5], 'stone', { e: [90, 0, 0], solid: false }); box(x, -.02, z - 1.2, 1.3, .08, 1.9, 'dirt', soft); loot(x, .1, z - 1.2, 2); continue; } if (k % 2) { piece('box', [x, .55, z], [.16, 1.5, .14], 'wood', { e: [0, 0, t] }); piece('box', [x, .85, z], [.85, .15, .13], 'wood', { e: [0, 0, t], solid: false }); } else { piece('box', [x, .4, z], [.8, 1.1, .2], 'stone', { e: [0, 0, t] }); } box(x, -.03, z - .95, .9, .08, 1.5, 'dirt', soft); } fence(-4.4, -4.6, -4.4, 4.6, 'dark'); fence(-4.4, 4.6, 3.6, 4.6, 'dark'); fence(-4.4, -4.6, 3.6, -4.6, 'dark'); // the graveyard
    for (const [x, z] of [[-188, -21], [-187.5, 8.8], [-190, 22], [-162, 38], [-181, 39], [-182, -37], [-161, -34], [-190, -3]]) if (clear(x, z, 1.2)) cactus(x, z, R(.9, 1.5)); crate(-179.4, -19.6, true); crate(-169.4, 19.4, true);
  },

  /* A thick wood. Three houses up in the biggest trees, with rope bridges between them, right over the road. */
  Woods() {
    const D = 4.7, T = [[-125.5, -147.5, 62.1, 1], [-108.5, -138.500, 152.1, -1], [-97, -161.500, 153.4, 1]].map(([x, z, yaw, side]) => ({ x, z, yaw, side, y: 3.6 + D }));
    for (const q of T) { // a tree house: a deck round the trunk, held up by struts, with a hut on it
      tree(q.x, q.z, 3.9); setFrame(q.x, q.z, q.yaw, q.y); box(0, -.2, 0, 7, .22, 7, 'plank'); for (const s of [-1, 1]) { box(s * 3.4, -.42, 0, .22, .26, 7.1, 'dark'); box(0, -.42, s * 3.4, 7.1, .26, .22, 'dark'); } for (const a of [45, 135, 225, 315]) piece('box', [Math.sin(a * DEG) * 1.7, -1.55, Math.cos(a * DEG) * 1.7], [.2, 3.4, .2], 'dark', { e: [52, a, 0], solid: false });
      for (let k = 0; k < 10; k++) for (const [a, b] of [[-3.3 + k * .73, -3.4], [-3.3 + k * .73, 3.4], [-3.4, -3.3 + k * .73], [3.4, -3.3 + k * .73]]) { if (Math.abs(a) < 1.1 || Math.abs(b) < 1.1) continue; box(a, .02, b, .1, .95, .1, 'wood', soft); } for (const s of [-1, 1]) for (const e of [-1, 1]) { box(s * 2.25, .92, e * 3.4, 2.3, .1, .14, 'wood', soft); box(s * 3.4, .92, e * 2.25, .14, .1, 2.3, 'wood', soft); box(s * 2.25, 0, e * 3.4, 2.3, 1, .1, 'wood').ghost = true; box(s * 3.4, 0, e * 2.25, .1, 1, 2.3, 'wood').ghost = true; }
      const n = panels.length; for (const [x, z, w, d] of [[-2.9, 1.95, .1, 2.6], [-1.75, 3.15, 2.3, .1], [-.6, 1.95, .1, 2.6]]) loose('board', 30, () => { box(x, .02, z, w, 2.1, d, 'wood'); if (w > 1) box(x, .9, z, .8, .7, .16, 'glass', soft); }); loose('roof', 60, () => { box(-1.75, 2.12, 1.95, 2.7, .12, 3, 'dark'); roofed(-1.75, 2.24, 1.95, 3, .95, 3.2, pickOne(['boxRed', 'teal', 'mustard'])); }); propped(n, 2); loot(-1.75, .04, 1.9, 3); loot(2.4, .04, -2.3, 1);
      const [bx, , bz] = at(q.side * 5.6, 0, -.2), g = height(bx, bz); setFrame(bx, bz, q.yaw); bouncer(0, .06, 0, q.y - g + 1.5, 1.2); pads[pads.length - 1].to = qrot(base.q, [q.side * -3.6, 0, 0]);
    }
    const hang = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = hyp(dx, dz), yaw = Math.atan2(dx, dz) / DEG, off = q => { let d = 0; const Q = qeuler(0, q.yaw, 0); for (let t = 2; t < 6; t += .05) { const s = q === a ? 1 : -1, o = [dx / L * t * s, 0, dz / L * t * s], l = qrot([-Q[0], -Q[1], -Q[2], Q[3]], o); if (Math.max(Math.abs(l[0]), Math.abs(l[2])) > 3.45) { d = t; break; } } return d; }, p = off(a), r = off(b), l = L - p - r, m = (p + l / 2) / L; setFrame(mix(a.x, b.x, m), mix(a.z, b.z, m), yaw, a.y);
      const n = Math.round(l / .62); box(0, -.32, 0, 1.5, .1, l + .5, 'dark').ghost = true; for (let k = 0; k < n; k++) { const t = (k + .5) / n * 2 - 1; box(R(-.05, .05), -.2, t * l / 2, 1.7, .08, .46, k % 3 ? 'plank' : 'wood', soft); } box(0, -.22, 0, 1.6, .1, l + .6, 'plank').ghost = true; for (const s of [-1, 1]) { for (const h of [.45, .95]) box(s * .86, h, 0, .06, .06, l, 'sand', soft); for (let k = 0; k <= 7; k++) box(s * .86, -.2, (k / 7 - .5) * l, .06, 1.2, .06, 'sand', soft); box(s * .88, 0, 0, .07, 1, l, 'wood').ghost = true; } };
    hang(T[0], T[1]); hang(T[1], T[2]);
    setFrame(-91, -170, 0); for (const a of [0, 60, 120]) piece('cyl', [0, .16, 0], [.2, 1.5, .2], 'dark', { e: [90, a, 0], solid: false }); cone(0, .1, 0, .34, .95, 'glowWarm'); cone(.12, .1, .1, .22, .6, 'fire'); for (const a of [60, 180, 300]) box(Math.sin(a * DEG) * 2, -.1, Math.cos(a * DEG) * 2, 1.7, .44, .44, 'wood', { yaw: a }); for (const [x, z, yaw, c] of [[-4.6, 1.5, 100, 'mustard'], [3.6, 3.7, 220, 'teal'], [2.6, -4.6, 325, 'boxRed']]) { const f = base, p = at(x, 0, z); setFrame(p[0], p[2], yaw); roofed(0, -.05, 0, 2.6, 1.75, 3, c, soft); for (const s of [-1, 1]) piece('box', [s * .95, .5, 0], [.1, 1.5, 3], c, { e: [0, 0, s * 37] }).ghost = true; box(0, -.02, 0, 1.9, .06, 2.7, 'denim', soft); loot(0, .1, .4, 1); base = f; }
    setFrame(-133, -141, 0); launch(0, .1, 0, 26, 24, 26, 1.8); for (let k = 0, n = 0; k < 900 && n < 62; k++) { const x = R(-150, -78), z = R(-186, -120); if (hyp(x, z) > 190 || inWest(x, z) || !clear(x, z, 1.5) || hyp(x + 91, z + 170) < 9) continue; n++ % 9 === 8 ? rock(x, z, R(.7, 1.4)) : tree(x, z, R(.95, 1.55)); }
  },

  /* A fairground by the beach: a big wheel you can ride, a slide that winds round a tower, a bouncy castle, stalls, and a long pier. */
  Fair() {
    const F = (x, z, yaw = 0, y = 0) => setFrame(28 + x, -180 + z, yaw, 2.8 + y); F(0, 0); const path = (...p) => strip(smooth(p.map(([x, z]) => [28 + x, -180 + z])), 3.4, 'plaza', .05); path([0, 13], [0, 4], [0, -17]); path([-34, -1], [0, -1], [32, -1]);
    F(0, 9.4, 180); for (const s of [-1, 1]) { box(s * 4.2, -.4, 0, .9, 5.6, .9, 'boxRed'); for (const y of [.9, 2.5, 4.1]) box(s * 4.2, y, 0, .94, .7, .94, 'white', soft); ball(s * 4.2, 5.7, 0, 1, 1, 1, 'gold', soft); } box(0, 4.7, 0, 7.6, 2.4, .5, 'purple'); sign('FAIR', 0, 5.05, -.45, .34, 'glowWarm'); sign('FAIR', 0, 5.05, .45, .34, 'glowWarm', null, 180); for (let k = 0; k < 13; k++) for (const y of [4.62, 7.05]) ball(-3.6 + k * .6, y, -.3, .17, .17, .17, ['neonPink', 'neonBlue', 'glowWarm'][k % 3], soft);
    // The big wheel. It turns by itself, and you can stand in the seats (toys.js moves it)
    F(-22, -8); const HY = 11.72; box(0, -.5, 0, 12, .62, 6.4, 'plaza'); for (const s of [-1, 1]) { for (const e of [-1, 1]) piece('box', [e * 2.75, HY / 2, s * 2.15], [.45, HY + 1.1, .45], 'boxBlue', { e: [0, 0, e * 27.4], solid: false }); for (const e of [-1, 1]) box(e * 5.2, 0, s * 2.15, .9, 1.6, .7, 'boxBlue'); box(0, HY * .42, s * 2.15, 6.4, .3, .3, 'boxBlue', soft); } piece('cyl', [0, HY, 0], [.7, 5.2, .7], 'gold', { e: [90, 0, 0], solid: false }); wheels.push({ p: at(0, HY, 0), yaw: base.yaw, R: 9, n: 8, speed: 7.2 });
    // Helter-skelter: up with the launch pad, out through the gap in the railing, and round and round to the bottom
    F(22, -7); cyl(0, -.4, 0, 2.9, 10.4, 'boxYellow'); for (let k = 0; k < 5; k++) cyl(0, 1 + k * 2, 0, 2.94, .9, 'boxRed', soft); cyl(0, 10, 0, 3.3, .3, 'plank'); for (let k = 0; k < 12; k++) { const a = k * 30, b = a + 15; box(Math.sin(a * DEG) * 3.15, 10.3, Math.cos(a * DEG) * 3.15, .12, 1.1, .12, 'white', { yaw: a, solid: false }); if (k === 1) continue; box(Math.sin(b * DEG) * 3.1, 11.3, Math.cos(b * DEG) * 3.1, 1.66, .1, .1, 'white', { yaw: b, solid: false }); box(Math.sin(b * DEG) * 3.1, 10.3, Math.cos(b * DEG) * 3.1, 1.66, 1.05, .1, 'white', { yaw: b }).ghost = true; }
    for (let k = 0; k < 4; k++) { const a = k * 90 + 45; box(Math.sin(a * DEG) * 1.6, 10.3, Math.cos(a * DEG) * 1.6, .2, 2.9, .2, 'boxRed', { yaw: a }); } cone(0, 13.1, 0, 3.7, 2.6, 'boxRed', { solid: true }); ball(0, 15.9, 0, .6, .6, .6, 'gold', soft); loot(0, 10.34, -2.2, 2, true); launch(8.4, .1, 0, 13.4, -6, 0, 1.6);
    { const n = 26, turns = 1.9, H0 = 10, r = 4.15; careful('slide', 0, 0, { turns, H0, R: r, core: 2.75 }, () => { for (let k = 0; k < n; k++) { const a = 30 + (k + .5) / n * turns * 360, y1 = H0 * (1 - k / n) + .25, y0 = H0 * (1 - (k + 1) / n) + .25, l = r * turns * TAU / n * 1.24, s = Math.sin(a * DEG) * r, c = Math.cos(a * DEG) * r; ramp(s, y0, c, 2.1, y1 - y0 + .02, l, k % 2 ? 'white' : 'bounce', { yaw: a - 90 }); box(s, y0 - .22, c, 2.1, .24, l, 'boxBlue', { yaw: a - 90 }); const S = Math.sin(a * DEG) * (r + 1.02), C = Math.cos(a * DEG) * (r + 1.02); box(S, y0 - .1, C, .12, y1 - y0 + .75, l * 1.22, 'boxBlue', { yaw: a - 90 }); belts.push({ p: at(s, (y0 + y1) / 2, c), yaw: (a + 90) * DEG, w: 2.1, l, speed: 7, slide: true }); } });
      box(Math.sin(27 * DEG) * r, 9.7, Math.cos(27 * DEG) * r, 2.2, 1.6, .14, 'boxRed', { yaw: 27 - 90 }); const e = (30 + turns * 360) * DEG, X = Math.cos(e), Z = -Math.sin(e); box(Math.sin(e) * r + X * 1.7, -.06, Math.cos(e) * r + Z * 1.7, 2.4, .24, 3, 'teal', { yaw: 30 + turns * 360 - 90 }); }
    // Bouncy castle
    F(7.6, -9.4); box(0, -.4, 0, 10, .95, 9, 'boxYellow'); box(0, .5, 0, 9.6, .06, 8.6, 'mint', soft); for (const i of [-1, 1]) for (const j of [-1, 1]) { cyl(i * 4.6, -.3, j * 4.1, .85, 4.2, 'bounce'); cone(i * 4.6, 3.9, j * 4.1, 1.05, 1.5, 'purple'); ball(i * 4.6, 5.5, j * 4.1, .35, .35, .35, 'gold', soft); } for (const i of [-1, 1]) { box(i * 4.75, .5, 0, .6, 1.5, 6.6, 'lilac'); for (const z of [-2.4, 0, 2.4]) box(i * 4.75, 2, z, .62, .6, 1.1, 'lilac'); } box(0, .5, -4.2, 7.6, 1.7, .6, 'lilac', plump); for (const x of [-3, -1, 1, 3]) box(x, 2.2, -4.2, 1, .6, .62, 'lilac'); for (const s of [-1, 1]) ball(s * .9, 1.4, -3.86, .8, .8, .2, 'white', soft); for (const s of [-1, 1]) ball(s * .82, 1.36, -3.74, .36, .36, .14, 'ink', soft); for (const [x, z] of [[-2.8, -2], [2.8, -2], [0, .2], [-2.8, 2.3], [2.8, 2.3]]) bouncer(x, .5, z, 5.5, 1.25); box(0, -.3, 5.2, 3, .5, 1.6, 'boxYellow'); loot(0, .6, -2.8, 2);
    // Stalls with striped awnings
    const stall = (x, z, yaw, a, b, n) => { F(x, z, yaw); box(0, -.4, 0, 4, .5, 2.8, 'plank'); box(0, .1, 1.2, 3.8, 2.6, .12, b); for (const s of [-1, 1]) { box(s * 1.85, .1, .35, .12, 2.6, 1.7, b); cyl(s * 1.85, .1, -1.25, .06, 2.75, 'white'); } box(0, .1, -.95, 3.5, 1, .55, a); box(0, 1.1, -.95, 3.7, .08, .7, 'white', soft); for (let k = 0; k < 8; k++) piece('box', [-1.75 + k * .5, 2.86, -.1], [.5, .08, 3.2], k % 2 ? 'white' : a, { e: [-9, 0, 0], solid: false }); box(0, 1.5, 1.05, 3.4, .08, .35, 'white', soft); for (let k = 0; k < 6; k++) n % 2 ? ball(-1.4 + k * .56, 1.76, 1.02, .4, .4, .4, ['boxRed', 'mustard', 'teal', 'purple'][(k + n) % 4], soft) : box(-1.4 + k * .56, 1.58, 1.02, .34, .4, .3, ['mint', 'peach', 'lilac'][(k + n) % 3], soft); loot(0, .16, .3, 2); };
    stall(-8.5, 3.2, 0, 'boxRed', 'cream', 1); stall(9, 3.2, 0, 'teal', 'lemon', 2); stall(15.5, 3.2, 0, 'purple', 'mint', 3); stall(-31, 3.2, 0, 'mustard', 'lilac', 4);
    for (const [x, z] of [[-13.5, 1.4], [-5, -3.4], [4.4, 1.6], [28.5, 1.8], [-31, -4], [-22, 2]]) { F(x, z); lamp(0, 0); } for (const [x, z] of [[-17, 2.2], [21.5, 2.2]]) { F(x, z); bench(0, 0, 0); }
    // The pier
    const px = 28, z0 = -194, L = 24; setFrame(px, z0 - L / 2, 0, 2.6); box(0, -.3, 0, 5, .34, L, 'plank'); for (let k = 0; k < 26; k++) box(0, .03, (k + .5) / 26 * L - L / 2, 4.9, .035, L / 26 - .09, k % 4 ? 'plank' : 'wood', soft); for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) cyl(s * 2.3, -9, (k / 4 - .5) * (L - 1), .17, 9.9, 'dark'); for (const s of [-1, 1]) { box(s * 2.45, .95, 0, .12, .1, L, 'white', soft); box(s * 2.45, .5, 0, .08, .08, L, 'white', soft); box(s * 2.45, 0, 0, .1, 1, L - 1, 'white').ghost = true; }
    for (let k = 0; k < 4; k++) { setFrame(px + (k % 2 ? 2.1 : -2.1), z0 - 3 - k * 6.4, 0, 2.62); lamp(0, 0); } setFrame(px, z0 - L - 5.5, 0, 2.6); cyl(0, -.3, 0, 7, .34, 'plank'); for (let k = 0; k < 6; k++) { const a = k * 60 + 30; cyl(Math.sin(a * DEG) * 6, -9, Math.cos(a * DEG) * 6, .2, 9, 'dark'); } for (let k = 0; k < 14; k++) { const a = (k + .5) / 14 * 360; if (Math.abs(a - 0) < 26 || a > 334) continue; box(Math.sin(a * DEG) * 6.8, .04, Math.cos(a * DEG) * 6.8, 3, 1, .1, 'white', { yaw: a, solid: true }); }
    for (let k = 0; k < 8; k++) { const a = k * 45 + 22.5; box(Math.sin(a * DEG) * 3.4, .04, Math.cos(a * DEG) * 3.4, .22, 3, .22, 'white', { yaw: a }); } cyl(0, 3.05, 0, 3.9, .2, 'cream'); cone(0, 3.25, 0, 4.3, 1.9, 'teal', { solid: true }); ball(0, 5.3, 0, .6, .6, .6, 'gold', soft); loot(0, .1, .4, 4, true); launch(5.2, .1, 0, 25, -4, 34, 1.5);
  },

  /* A red barn, a windmill, and corn tall enough to hide in. */
  Farm() {
    const F = (x, z, yaw = 0) => setFrame(139 + x, -119 + z, yaw, 3.2); F(6.500, 9.500, 200); hall(11, 14, 5.6, 'boxRed', 'slate', { door: 4, doorH: 3.8, doors: 'fb', top: 3.6, floor: 'plank', trim: 'white' });
    for (const s of [-1, 1]) for (const z of [-1, 1]) { box(s * 5.45, .1, z * 6.95, .3, 5.6, .3, 'white', { ...soft, ...plump }); } for (const z of [-7.06, 7.06]) { box(0, 5.65, z, 11.2, .3, .14, 'white', soft); box(0, 6.6, z, 1.5, 1.4, .12, 'white', soft); box(0, 6.7, z * 1.003, 1.2, 1.2, .14, 'dark', soft); for (const s of [-1, 1]) for (const e of [-1, 1]) piece('box', [s * 3.75, 2.2, z], [.22, 3.9, .12], 'white', { e: [0, 0, e * 40], solid: false }); }
    loot(-3, .14, 2, 3); loot(3.3, .14, -3, 2, true); for (const [x, y, z] of [[-4, .1, -4.6], [-4, .1, -3.1], [-2.6, .1, -4.6], [-3.6, 1.2, -4], [4, .1, 4.8], [4, .1, 3.3], [4, 1.2, 4.1]]) hay(x, y, z); box(0, 3, 4.6, 10.4, .2, 4.4, 'plank'); loot(-2, 3.22, 4.6, 2); stairs(3.9, .1, .36, 1.3, 3.1, 4, 'wood', { yaw: 0 });
    F(-2.8, 13.8); cyl(0, -.6, 0, 2, 9.4, 'tin'); for (let k = 0; k < 6; k++) cyl(0, .8 + k * 1.5, 0, 2.04, .12, 'steel', soft); ball(0, 8.8, 0, 4, 2.6, 4, 'steel'); for (const s of [-.3, .3]) box(s, 0, -2.1, .07, 9, .07, 'ink', soft); for (let k = 0; k < 14; k++) box(0, .5 + k * .6, -2.1, .6, .05, .06, 'ink', soft);
    F(-7.500, -5.500, 40); home(8, 6.8, 'lemonWall', 'denim'); fence(-4.800, -5, -1.4, -5); fence(1.4, -5, 4.800, -5); // the farmhouse
    // The windmill: the sails turn towards the road
    F(3.500, -12.500, 325); [[2.7, -.6, 3.4], [2.35, 2.8, 3], [2, 5.8, 2.8]].forEach(([r, y, h], k) => { cyl(0, y, 0, r, h, k % 2 ? 'cream' : 'white'); cyl(0, y + h - .1, 0, r + .05, .2, 'cocoa', soft); }); cone(0, 8.6, 0, 2.5, 2.1, 'cocoa', { solid: true }); box(0, .1, -2.62, 1.3, 2.2, .2, 'cocoa', soft); for (const y of [4.2, 6.8]) box(0, y, y < 5 ? -2.3 : -1.98, .8, .9, .14, 'glass', soft); piece('cyl', [0, 8.1, -2.5], [.4, 1.7, .4], 'dark', { e: [90, 0, 0], solid: false });
    { const list = [{ kind: 'cyl', p: [0, 0, 0], s: [.8, .4, .8], col: 'gold', e: [90, 0, 0] }]; for (let k = 0; k < 4; k++) { const a = k * 90, s = Math.sin(a * DEG), c = Math.cos(a * DEG), P = (x, y) => [s * y + c * x, c * y - s * x, 0], add_ = (x, y, w, h, d, col) => list.push({ kind: 'box', p: [...P(x, y).slice(0, 2), col === 'cream' ? -.04 : .02], s: [w, h, d], col, e: [0, 0, -a] }); add_(0, 3.2, .16, 6.2, .14, 'dark'); add_(.72, 3.7, 1.2, 4.8, .04, 'cream'); for (let j = 0; j < 5; j++) add_(.66, 1.5 + j * 1.1, 1.34, .08, .08, 'dark'); add_(1.32, 3.7, .08, 4.8, .08, 'dark'); } movers.push({ p: at(0, 8.1, -3.3), yaw: base.yaw, speed: 34, pieces: list }); }
    launch(0, .1, 5.4, 13, 0, -3.8, 1.3);
    // Corn, in rows, with a scarecrow in the middle
    { const X = 86, Z = -132.5, w = 22; strip([[X - w / 2, Z], [X, Z], [X + w / 2, Z]], 10.4, 'dirt', .05); for (let k = 0; k < 11; k++) for (let i = 0; i < 23; i++) { const x = X + (i - 11) * .94 + R(-.2, .2), z = Z + (k - 5) * .94 + R(-.12, .12); if (hyp(x - X + 2, z - Z) < 1.9 || k === 5 || i === 17) continue; // (with a path each way)
        setFrame(x, z, R(0, 360)); careful('corn', 0, 0, { k: R(.85, 1.15) }, () => { cone(0, -.1, 0, .32, 2.3, 'lime'); box(.12, 1.05, 0, .13, .4, .13, 'mustard', soft); }); }
      setFrame(X - 2, Z, 200); box(0, -.4, 0, .16, 2.9, .16, 'dark'); box(0, 1.55, 0, 2.3, .14, .14, 'dark', soft); box(0, .95, 0, .8, .95, .4, 'boxRed', soft); for (const s of [-1, 1]) { box(s * .72, 1.46, 0, .75, .3, .32, 'boxRed', soft); ball(s * 1.18, 1.6, 0, .24, .24, .24, 'mustard', soft); ball(s * .13, 2.28, -.26, .15, .15, .1, 'white', soft); ball(s * .13, 2.27, -.31, .07, .07, .06, 'ink', soft); } ball(0, 2.2, 0, .62, .62, .6, 'sand', soft); cyl(0, 2.45, 0, .52, .06, 'syrup', soft); cyl(0, 2.48, 0, .28, .34, 'syrup', soft); loot(.9, .1, -.9, 2); }
    F(-1.5, 1.5); for (const [x, z, k] of [[0, 0, .9], [1.1, .7, .7], [.2, 1.4, .8], [-1, .9, .6], [1.5, -.8, .65], [-.9, -1, .75]]) { ball(x, .28 * k, z, k, .72 * k, k, 'orange'); cyl(x, .6 * k, z, .06, .2, 'pickle', soft); } F(12.500, -3.5, 20); hay(0, .1, 0); hay(1.6, .1, .3); hay(.8, 1.2, .1); loot(-1.6, .1, 0, 2); F(0, 0); fence(-4.4, 19, -6.2, 2.500, 'plank'); fence(14.500, 2, 14, 17, 'plank'); crate(145.5, -99.5, true);
  }
};

/* ---------------- the lobby island: a stage and a store ---------------- */
function buildLobbyIsland() {
  STAGE[1] = .62; setFrame(STAGE[0], STAGE[2], 0, 0);
  cyl(0, -.4, 0, 3.5, 1.02, 'stage'); cyl(0, -.4, 0, 3.72, .94, 'blue'); cyl(0, .612, 0, 2.75, .016, 'blue', soft); cyl(0, .62, 0, 2.5, .016, 'stage', soft);
  const o = 154.7; // the sunny side, where the camera stands
  SHOP.yaw = o; const f = [Math.sin(o * DEG), 0, Math.cos(o * DEG)], r = [f[2], 0, -f[0]]; SHOP.p = add(add(STAGE, mul(r, 2.1)), mul(f, -6)); SHOP.p[1] = .35; add(add(STAGE, mul(r, -5.6)), mul(f, 1.4)).forEach((v, k) => { RING[k] = k === 1 ? height(STAGE[0] - r[0] * 5.6, STAGE[2] - r[2] * 5.6) : v; });
  setFrame(SHOP.p[0], SHOP.p[2], o, .35); // the store: open at the front, striped awning, things for sale on the shelves
  box(0, -.8, 0, 4.6, .9, 3.4, 'plank'); box(0, .1, -1.5, 4.2, 2.6, .16, 'purple'); for (const s of [-1, 1]) { box(s * 2.05, .1, -.6, .16, 2.6, 1.9, 'purple'); cyl(s * 2.050, .1, 1.300, .07, 2.7, 'white'); }
  box(0, .1, .75, 3.6, .95, .6, 'white'); box(0, 1.05, .75, 3.8, .08, .75, 'gold', soft); for (const y of [1, 1.75]) box(0, y, -1.300, 3.7, .06, .4, 'plank', soft);
  for (let k = 0; k < 8; k++) piece('box', [-1.925 + k * .55, 2.86, .15], [.55, .08, 3.5], k % 2 ? 'white' : 'gold', { e: [9, 0, 0], solid: false }); box(0, 2.95, 1.5, 2.6, .62, .1, 'ink', soft); box(0, 3, 1.56, 2.3, .46, .02, 'gold', soft);
  setFrame(STAGE[0], STAGE[2], 0); const spots = [[-9, 6], [8, -9], [-10, -3], [3, 11.500], [11, 4]]; spots.forEach(([a, b]) => palm(STAGE[0] + a, STAGE[2] + b)); rock(STAGE[0] - 6, STAGE[2] + 9.5, 1); rock(STAGE[0] + 9, STAGE[2] + 9, .8);
  setFrame(STAGE[0], STAGE[2], 335, SEA); box(0, .9, 17, 2, .2, 10, 'plank'); for (const e of [13, 17, 21]) for (const s of [-.8, .8]) cyl(s, -3, e, .1, 4.4, 'dark', soft);
}

/* ---------------- putting it together ---------------- */
const CELL = 10, cells = new Map();
let stamp = 0;
/* Is there room here, away from buildings, roads and water? */
function clear(x, z, r) {
  if (height(x, z) < .5) return false;
  for (const road of ROADS) if (toLine(x, z, road) < r + 3.2) return false; for (const road of [...HILL_ROADS, ...RAILS]) if (toLine(x, z, road) < r + 2.4) return false; if (hyp(x, z) > 100) for (const road of COAST_ROAD) if (toLine(x, z, road) < r + 3.6) return false; if (r > 1.5) for (const road of TRACKS) if (toLine(x, z, road) < r + .6) return false;
  const hits_ = p => hyp(p.p[0] - x, p.p[2] - z) < r + Math.max(p.s[0], p.s[2]) * .6; for (const p of pieces) if (p.solid && hits_(p)) return false; for (const l of panels) for (const p of l.parts) if (p.solid && hits_(p)) return false; for (const p of pads) if (hyp(p.p[0] - x, p.p[2] - z) < r + 4) return false;
  return true;
}
/* A lump you can bump into, stand on or hit with a bullet. */
function lump(p) { const [w, h, d] = p.s, yaw = p.e[1] * DEG; return { kind: p.kind === 'stair' ? 'wedge' : p.kind, p: p.p, h: [w / 2, h / 2, d / 2], c: Math.cos(yaw), s: Math.sin(yaw), r: p.kind === 'cyl' || p.kind === 'ball' ? Math.max(w, d) / 2 : hyp(w, d) / 2, seen: 0 }; }
/* The nearest free, flat patch to a spot */
function roomNear(x, z, r) {
  for (let k = 0; k < 420; k++) {
    const a = k * 2.4, d = Math.sqrt(k) * 1.15, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!clear(X, Z, r)) continue; const h = height(X, Z);
    if ([0, 1, 2, 3, 4, 5, 6, 7].every(j => Math.abs(height(X + Math.cos(j * Math.PI / 4) * r, Z + Math.sin(j * Math.PI / 4) * r) - h) < .42)) return [X, Z];
  } return null;
}
/* Stone altars: roughly where they go. Each has a ring of old standing stones and a bowl that glows. */
const STONES = [[-34, -62], [60, -66], [-70, -112], [30, -146], [98, -112], [122, 30], [74, 12], [36, 74], [-24, 96], [-66, 74], [-94, 28], [-82, -40], [-132, -48], [0, -76], [-150, -62], [66, -176], [-62, 180], [156, -90], [-46, -152]];
function soulStone(x, z) {
  setFrame(x, z, Math.atan2(-x, -z) / DEG); cyl(0, -.6, 0, 2.2, .72, 'pillarDark'); cyl(0, .115, 0, 1.75, .02, 'pillar', soft);
  [118, 149, 180, 211, 242].forEach((a, k) => { const s = Math.sin(a * DEG) * 1.78, c = Math.cos(a * DEG) * 1.78, h = [1.25, 1.9, 2.5, 2.05, 1.4][k]; box(s, -.3, c, .62, h + .3, .4, 'stone', { yaw: a }); box(s * .885, h * .38, c * .885, .09, h * .36, .06, 'soulGlow', { yaw: a, solid: false }); box(s * .885, h * .56, c * .885, .3, .08, .06, 'soulGlow', { yaw: a, solid: false }); });
  box(0, .1, 0, .9, .74, .62, 'stone'); box(0, .84, 0, 1.36, .16, 1, 'pillar'); cyl(0, .98, 0, .36, .12, 'pillarDark', soft); cyl(0, 1.09, 0, .29, .02, 'soulGlow', soft); soulStones.push({ p: at(0, 1.12, 0), floor: at(0, .12, 0) });
}
/* Parking spots, along the roads and the dusty tracks. Worked out once everything solid is in place. */
function parkCars() {
  const r = seeded_(77), spots = []; const line = (l, kinds, off) => { for (const [x, z, dx, dz] of walkLine(smooth(l.map(p => p.slice(0, 2))), 5)) for (const s of [-1, 1]) spots.push({ x: x + dz * off * s, z: z - dx * off * s, yaw: Math.atan2(dx, dz) + (s > 0 ? 0 : Math.PI), kinds, k: r() }); };
  for (const l of ROADS) line(l, ['car', 'car', 'bike', 'truck'], 1.5); for (const l of HILL_ROADS) line(l, ['truck', 'bike', 'car'], 1.5); for (const l of TRACKS) line(l, ['truck', 'bike'], .4); for (const l of COAST_ROAD) line(l, ['car', 'bike', 'truck', 'car'], 1.5); spots.sort((a, b) => a.k - b.k);
  for (const q of spots) {
    if (garage.length >= 26) break; const y = height(q.x, q.z), f = [Math.sin(q.yaw), Math.cos(q.yaw)]; if (y < .7 || hyp(q.x, q.z) < 50 || garage.some(g => hyp(g.p[0] - q.x, g.p[2] - q.z) < 34)) continue;
    if ([-2, 0, 2].some(e => { const p = [q.x + f[0] * e, y, q.z + f[1] * e]; pushOut(p, 1.5, y + .25, y + 1.8); return hyp(p[0] - q.x - f[0] * e, p[2] - q.z - f[1] * e) > .01 || Math.abs(height(p[0], p[2]) - y) > .5; }) || Math.abs(floorAt(q.x, q.z, y + 2) - y) > .1) continue;
    if (pads.some(p => hyp(p.p[0] - q.x, p.p[2] - q.z) < 7)) continue; garage.push({ p: [q.x, y, q.z], yaw: q.yaw, kind: q.kinds[garage.length % q.kinds.length] });
  }
}
const seeded_ = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function planWorld() {
  for (const list of [wheels, beacons, scenery, soulStones, garage, pieces, panels, quads, loots, altars, pads, cannons, zips, belts, movers, leaves, grounds]) list.length = 0;
  rng = new SystemRandom(11); group = 'Lobby island';
  makeGround(-HALF, -HALF, 2.5, HALF * 2 / 2.5 + 1, land, paintLand);
  makeGround(STAGE[0] - 26, STAGE[2] - 26, 2, 27, islet, (x, z, h) => h > .1 && hyp(x - STAGE[0], z - STAGE[2]) < 11 ? mul(PAINT.grass, .96 + speck(x, z) * .08) : PAINT.sand);
  buildLobbyIsland(); group = 'Roads';
  for (const l of RAILS) { const s = smooth(l), pts = walkLine(s, 1.7); strip(s, 3, 'marbleDark', .04); for (const o of [-.72, .72]) strip(s, .15, 'rust', .14, o); for (const [x, z, dx, dz] of pts) strip([[x - dz * 1.1, z + dx * 1.1], [x + dz * 1.1, z - dx * 1.1]], .34, 'dark', .08); }
  for (const l of ROADS) road(l); for (const l of [...HILL_ROADS, ...COAST_ROAD]) road(l.map(p => p.slice(0, 2)));
  for (const [name, make] of Object.entries(BUILD)) { group = name; make(); }
  // In between: trees, rocks and the odd crate
  group = 'Countryside';
  for (let k = 0, n = 0; k < 2600 && n < 190; k++) {
    const a = R(0, TAU), d = Math.sqrt(R()) * 197, x = Math.cos(a) * d, z = Math.sin(a) * d; if (inWest(x, z) || inNorth(x, z) || inPort(x, z) || hyp(x, z) < 58 || (Math.abs(x - 86) < 14 && Math.abs(z + 132.5) < 8) || !clear(x, z, 2.2)) continue;
    const kind = n++ % 10; if (kind < 6) (height(x, z) < 1.5 || hyp(x, z) > 181 ? palm : tree)(x, z); else if (kind < 8) rock(x, z); else crate(x, z, true);
  }
  for (const [x, z, r] of ISLETS) { palm(x + 2, z + 1); palm(x - 2.4, z - 1); rock(x - 1, z + 2.6, 1.3); setFrame(x, z, 0); loot(0, .1, 0, 3, true); const a = Math.atan2(-z, -x); setFrame(x + Math.cos(a) * (r + 5), z + Math.sin(a) * (r + 5), 90 - a / DEG, SEA); box(0, 1.1, 0, 2, .2, 11, 'plank'); for (const e of [-4, 0, 4]) for (const s of [-.8, .8]) cyl(s, -3, e, .1, 4.6, 'dark', soft); }
  group = 'Stone altars'; for (const [x, z] of STONES) { const q = roomNear(x, z, 2.7); if (q) soulStone(...q); }
  // Loot lies on whatever is under it. Look-ups for bumping into things come first.
  cells.clear(); for (const p of pieces) if (p.solid && p.kind !== 'cone') addSolid(lump(p));
  for (const l of panels) { const s = l.parts.filter(p => p.solid), mid = k => s.reduce((a, p) => a + p.p[k], 0) / s.length; l.p = [mid(0), mid(1), mid(2)]; l.solids = s.map(p => Object.assign(addSolid(lump(p)), { panel: l })); l.left = l.hp; l.broken = false; }
  for (const l of loots) l.p[1] = floorAt(l.p[0], l.p[2], l.p[1] + .7) + .03; parkCars();
}
/* Meshes for the preview, cut into blocks so the ones out of sight can be skipped. */
const LEAFY = new Set(['leaves', 'lime', 'pine']);
const PART_SIZES = [4, 2.5, 1.6, 1, .6, .35, .2]; // metres
function buildWorld() {
  if (!pieces.length) planWorld();
  const blocks = new Map(), block = (x, z, soil, far) => { const k = (soil ? 'g' : far || 'p') + Math.floor(x / 42) + ',' + Math.floor(z / 42); if (!blocks.has(k)) blocks.set(k, Object.assign(new Geo(), { soil, hard: far === 'c' })); return blocks.get(k); };
  for (const g of grounds) for (let j = 0; j < g.n - 1; j++) for (let i = 0; i < g.n - 1; i++) {
    const X = g.x + i * g.cell, Z = g.z + j * g.cell, H = (a, b) => g.h[(j + b) * g.n + i + a]; if (Math.max(H(0, 0), H(1, 0), H(0, 1), H(1, 1)) < -4.5) continue;
    const b = block(X + .1, Z + .1, true), P = (a, c) => [X + a * g.cell, H(a, c), Z + c * g.cell], t = (j * (g.n - 1) + i) * 2; b.face([P(0, 0), P(0, 1), P(1, 1)], SHADES[g.t[t]]); b.face([P(0, 0), P(1, 1), P(1, 0)], SHADES[g.t[t + 1]]);
  }
  for (const q of quads) drape(q, p => block(p[0][0], p[0][2], true).face(p, PAINT[q.c]));
  for (const s of scenery) { const g = block(s.p[0], s.p[2], false, s.kind === 'container' ? 'c' : 'f'); (g.careful = g.careful || []).push(s); } // trees and such are kept apart, because up close they get swapped for better ones
  // Big pieces first in every block. From far away only the first part of a block gets drawn, because nobody can see a flower pot from there (engine.js, part)
  for (const p of pieces.filter(p => !p.ghost).map(p => ({ p, big: Math.max(p.big || 0, ...p.s) })).sort((a, b) => b.big - a.big)) { const { p: q, big } = p; tidy(q, big); }
  function tidy(p, big) { const g = block(p.p[0], p.p[2], false, p.plain), from = g.count; g.rough = p.plain ? 2 : 1; g.shape(p.kind, p.p, qeuler(...p.e), p.fat ? p.s.map(v => v + Math.min(p.fat, v * .4)) : p.s, PAINT[p.col]); if (LEAFY.has(p.col) && !p.solid) for (let k = from; k < g.count; k++) for (let a = 3; a < 6; a++) g.v[k * 9 + a] *= 1.5; // a longer normal tells the shaders that it sways in the wind
    if (p.thin) for (let k = from; k < g.count; k++) for (let a = 3; a < 6; a++) g.v[k * 9 + a] *= .5; // and a shorter one that it's a cable, which mustn't get too thin to see
    g.parts = g.parts || PART_SIZES.map(() => 0); PART_SIZES.forEach((s, n) => { if (big >= s) g.parts[n] = g.i.length; }); }
  return [...blocks.values()];
}
/* The area you're standing in. */
const placeAt = (x, z) => PLACES.find(p => p.small && hyp(x - p.x, z - p.z) < p.r) || (hyp(x, z) < 50 ? PLACES[0] : inNorth(x, z) ? PLACES[1] : inPort(x, z) ? PLACES[2] : inWest(x, z) || x < -84 ? PLACES[4] : z < -50 ? PLACES[3] : null);

/* ---------------- touching the world ---------------- */
const toLocal = (b, dx, dz) => [dx * b.c - dz * b.s, dx * b.s + dz * b.c];
const toWorld = (b, lx, lz) => [lx * b.c + lz * b.s, -lx * b.s + lz * b.c];
const NONE = [], around = (x, z) => cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) || NONE;
/* Solid things that come and go too: walls from grenades, fallen pillars, and panels until somebody smashes them. */
function addSolid(s) {
  s.keys = []; for (let i = Math.floor((s.p[0] - s.r - .5) / CELL); i <= Math.floor((s.p[0] + s.r + .5) / CELL); i++) for (let j = Math.floor((s.p[2] - s.r - .5) / CELL); j <= Math.floor((s.p[2] + s.r + .5) / CELL); j++) { const key = i * 1000 + j; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(s); s.keys.push(key); }
  return s;
}
function dropSolid(s) { for (const key of s.keys || []) { const l = cells.get(key), k = l ? l.indexOf(s) : -1; if (k >= 0) l.splice(k, 1); } s.keys = []; }

/* The highest surface at or below y. */
function floorAt(x, z, y) {
  let best = height(x, z);
  for (const b of around(x, z)) {
    const dx = x - b.p[0], dz = z - b.p[2]; if (dx * dx + dz * dz > b.r * b.r) continue;
    let top = b.p[1] + b.h[1]; if (top <= best) continue;
    if (b.kind === 'cyl') { if (top <= y) best = top; continue; }
    const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
    if (b.kind === 'ball') { const m = 1 - (lx / b.h[0]) ** 2 - (lz / b.h[2]) ** 2; if (m <= 0) continue; top = b.p[1] + b.h[1] * Math.sqrt(m); }
    else { if (Math.abs(lx) > b.h[0] || Math.abs(lz) > b.h[2]) continue; if (b.kind === 'prism') top -= 2 * b.h[1] * Math.abs(lx) / b.h[0]; else if (b.kind === 'wedge') top -= b.h[1] * (1 - lz / b.h[2]); }
    if (top <= y && top > best) best = top;
  }
  return best;
}

/* What the last pushOut ran into: something you could smash, and whether you were right inside something */
const bumped = { panel: null, deep: false };
/* Slide a standing body (radius r, from y0 to y1) out of walls. Changes p. */
function pushOut(p, r, y0, y1) {
  bumped.panel = null; bumped.deep = false;
  for (const b of around(p[0], p[2])) {
    const lo = b.p[1] - b.h[1], hi = b.p[1] + b.h[1]; if (hi <= y0 || lo >= y1) continue;
    const dx = p[0] - b.p[0], dz = p[2] - b.p[2], dd = dx * dx + dz * dz; if (dd > (b.r + r) ** 2) continue;
    if (b.kind === 'cyl') { const d = Math.sqrt(dd), k = (b.h[0] + r) / (d || 1e-3); if (k > 1) { p[0] = b.p[0] + dx * k; p[2] = b.p[2] + dz * k; } continue; }
    const [lx, lz] = toLocal(b, dx, dz);
    if (b.kind === 'ball') { // its outline at foot height
      const cut = clamp((y0 - b.p[1]) / b.h[1], 0, 1), w = Math.sqrt(1 - cut * cut), e = hyp(lx / (b.h[0] * w + r), lz / (b.h[2] * w + r));
      if (e < 1) { const q = toWorld(b, lx / (e || 1e-3), lz / (e || 1e-3)); p[0] = b.p[0] + q[0]; p[2] = b.p[2] + q[1]; } continue;
    }
    const up = sat((y0 - lo) / (hi - lo)), wide = b.kind === 'prism' ? b.h[0] * (1 - up) : b.h[0], from = b.kind === 'wedge' ? b.h[2] * (2 * up - 1) : -b.h[2], cx = clamp(lx, -wide, wide), cz = clamp(lz, from, b.h[2]), ex = lx - cx, ez = lz - cz, d = hyp(ex, ez); // a ramp is only solid where it's higher than your feet
    if (d >= r) continue; if (b.panel) bumped.panel = b.panel;
    let nx, nz;
    if (d > 1e-5) { nx = cx + ex / d * r; nz = cz + ez / d * r; }
    else if (bumped.deep = true, wide - Math.abs(lx) < Math.min(b.h[2] - lz, lz - from)) { nx = Math.sign(lx || 1) * (wide + r); nz = lz; }
    else { nx = lx; nz = b.h[2] - lz < lz - from ? b.h[2] + r : from - r; }
    const w = toWorld(b, nx, nz); p[0] = b.p[0] + w[0]; p[2] = b.p[2] + w[1];
  }
}

/* Where a line enters one solid shape: writes distance and direction into "hit" if it's nearer than what's there. */
const hit = { t: 0, n: null, b: null };
function castSolid(b, o, d) {
  const px0 = o[0] - b.p[0], py = o[1] - b.p[1], pz0 = o[2] - b.p[2], [hx, hy, hz] = b.h;
  if (b.kind === 'cyl') {
    const a = d[0] * d[0] + d[2] * d[2], q = px0 * d[0] + pz0 * d[2], c = px0 * px0 + pz0 * pz0 - hx * hx, D = q * q - a * c;
    if (c > 0 && a > 1e-9 && D > 0) { const t = (-q - Math.sqrt(D)) / a, y = py + d[1] * t; if (t > 0 && t < hit.t && Math.abs(y) < hy) { hit.t = t; hit.b = b; hit.n = norm([px0 + d[0] * t, 0, pz0 + d[2] * t]); } }
    if (Math.abs(d[1]) > 1e-6 && Math.abs(py) > hy) { const e = Math.sign(py), t = (e * hy - py) / d[1]; if (t > 0 && t < hit.t && (px0 + d[0] * t) ** 2 + (pz0 + d[2] * t) ** 2 < hx * hx) { hit.t = t; hit.b = b; hit.n = [0, e, 0]; } }
    return;
  }
  const px = px0 * b.c - pz0 * b.s, pz = px0 * b.s + pz0 * b.c, dx = d[0] * b.c - d[2] * b.s, dz = d[0] * b.s + d[2] * b.c;
  if (b.kind === 'ball') {
    const P = [px / hx, py / hy, pz / hz], D = [dx / hx, d[1] / hy, dz / hz], a = dot(D, D), q = dot(P, D), c = dot(P, P) - 1, k = q * q - a * c; if (k <= 0 || c <= 0) return;
    const t = (-q - Math.sqrt(k)) / a; if (t > 0 && t < hit.t) { hit.t = t; hit.b = b; const m = mad(P, D, t), w = toWorld(b, m[0] / hx, m[2] / hz); hit.n = norm([w[0], m[1] / hy, w[1]]); } return;
  }
  let t0 = 0, t1 = hit.t, nx = 0, ny = 0, nz = 0, found = false;
  const slab = (dist, speed, a, y, c) => { // a flat side: dist = how far outside we are, speed = how fast that shrinks
    if (Math.abs(speed) < 1e-9) return dist <= 0; const t = dist / speed;
    if (speed > 0) { if (t > t0) { t0 = t; nx = a; ny = y; nz = c; found = true; } } else if (t < t1) t1 = t;
    return t0 <= t1;
  };
  if (b.kind === 'prism') {
    const l = hyp(2 * hy, hx), a = 2 * hy / l, u = hx / l, m = a * hx - u * hy; // sloping sides
    if (!slab(a * px + u * py - m, -(a * dx + u * d[1]), a, u, 0) || !slab(-a * px + u * py - m, -(-a * dx + u * d[1]), -a, u, 0) || !slab(-py - hy, d[1], 0, -1, 0)) return;
  } else if (b.kind === 'wedge') {
    const l = hyp(hy, hz), u = hz / l, w = -hy / l; if (!slab(u * py + w * pz, -(u * d[1] + w * dz), 0, u, w) || !slab(-py - hy, d[1], 0, -1, 0) || !slab(px - hx, -dx, 1, 0, 0) || !slab(-px - hx, dx, -1, 0, 0)) return;
  } else if (!slab(px - hx, -dx, 1, 0, 0) || !slab(-px - hx, dx, -1, 0, 0) || !slab(py - hy, -d[1], 0, 1, 0) || !slab(-py - hy, d[1], 0, -1, 0)) return;
  if (!slab(pz - hz, -dz, 0, 0, 1) || !slab(-pz - hz, dz, 0, 0, -1) || !found || t0 >= hit.t) return;
  hit.t = t0; hit.b = b; hit.n = [nx * b.c + nz * b.s, ny, -nx * b.s + nz * b.c];
}
const TOP = 52; // nothing on the ground is higher than this

/* First thing a straight line hits: { t, n, b: the shape, or null for the ground } or null. */
function castWorld(o, d, max) {
  hit.t = max; hit.n = null; hit.b = null; stamp++;
  // Hills: step along the line, taking smaller steps near the ground.
  let t = 0, gap = o[1] - height(o[0], o[2]);
  if (gap < 0) return { t: 0, n: [0, 1, 0], b: null };
  while (t < max) {
    const t2 = Math.min(max, t + Math.max(.35, gap * .45)), y = o[1] + d[1] * t2, g = height(o[0] + d[0] * t2, o[2] + d[2] * t2);
    if (y < g) {
      let a = t, b = t2;
      for (let k = 0; k < 9; k++) { const m = (a + b) / 2; if (o[1] + d[1] * m < height(o[0] + d[0] * m, o[2] + d[2] * m)) b = m; else a = m; }
      const x = o[0] + d[0] * b, z = o[2] + d[2] * b;
      hit.t = b; hit.n = norm([height(x - .2, z) - height(x + .2, z), .4, height(x, z - .2) - height(x, z + .2)]);
      break;
    }
    if (t2 >= max || (y > TOP && d[1] >= 0)) break;
    t = t2; gap = y - g;
  }
  // Buildings: walk through the squares of the map that the line crosses.
  let i = Math.floor(o[0] / CELL), j = Math.floor(o[2] / CELL); const si = d[0] > 0 ? 1 : -1, sj = d[2] > 0 ? 1 : -1, di = Math.abs(CELL / (d[0] || 1e-9)), dj = Math.abs(CELL / (d[2] || 1e-9));
  let ti = Math.abs(((d[0] > 0 ? i + 1 : i) * CELL - o[0]) / (d[0] || 1e-9)), tj = Math.abs(((d[2] > 0 ? j + 1 : j) * CELL - o[2]) / (d[2] || 1e-9)), from = 0;
  while (from <= hit.t) {
    for (const b of cells.get(i * 1000 + j) || NONE) {
      if (b.seen === stamp) continue; b.seen = stamp;
      const ox = b.p[0] - o[0], oy = b.p[1] - o[1], oz = b.p[2] - o[2], along = ox * d[0] + oy * d[1] + oz * d[2], R2 = b.r * b.r + b.h[1] * b.h[1], q = ox * ox + oy * oy + oz * oz - along * along;
      if (q > R2 || along + Math.sqrt(R2) < 0) continue;
      castSolid(b, o, d);
    }
    if (ti < tj) { from = ti; ti += di; i += si; } else { from = tj; tj += dj; j += sj; }
  }
  return hit.n ? { t: hit.t, n: hit.n, b: hit.b } : null;
}
