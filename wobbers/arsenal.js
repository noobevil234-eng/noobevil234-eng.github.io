'use strict';
/* Everything you can hold: guns with rails that you snap things onto, pans and swords and shields, and orbs that do far more than explode. */

/* kick is what makes each gun feel different: up, side and back are how it jumps in your hands (degrees, degrees, metres), spring is how fast it settles,
   view is how much the screen jumps, climb is the part that stays until you pull back down, body is how hard it hits your shoulder and push is how far it shoves you.
   You can hold any two things at once. Big guns in one hand kick harder and wander. chance is how often each turns up. modes: what the little switch on the side does. */
const GUNS = {
  Rifle:    { chance: 5, modes: ['auto', 'burst', 'single'], auto: true,  rate: 8,   pellets: 1, spread: 1.1, damage: 17, push: 7,  mag: 30, refill: 1.6, barrel: .054, front: .265, low: .02,   takes: 3, kick: { up: 3.6, side: 1.1, back: .03,  spring: 25, view: .55, climb: .2,  body: .45, push: .2,  buzz: .5 } },
  SMG:      { chance: 5, modes: ['auto', 'burst'], auto: true,  rate: 13,  pellets: 1, spread: 2.4, damage: 10, push: 4,  mag: 32, refill: 1.3, barrel: .041, front: .085, low: -.023, takes: 3, small: true, kick: { up: 1.8, side: 2.2, back: .016, spring: 34, view: .3,  climb: .09, body: .26, push: .08, buzz: .35 } },
  Pistol:   { chance: 4, modes: ['single', 'burst'], auto: false, rate: 6,   pellets: 1, spread: .8,  damage: 22, push: 6,  mag: 12, refill: 1.1, barrel: .07,  front: 0,    low: 0,     takes: 3, small: true, kick: { up: 15,  side: 2.4, back: .035, spring: 17, view: 1.2, climb: .22, body: .4,  push: .15, buzz: .6 } },
  Shotgun:  { chance: 4, modes: ['single', 'both'], auto: false, rate: 1.3, pellets: 8, spread: 4.8, damage: 11, push: 6,  mag: 6,  refill: 2.1, barrel: .053, front: .385, low: .02,   takes: 2, kick: { up: 21,  side: 3.5, back: .13,  spring: 9,  view: 4.4, climb: .5,  body: 1.35, push: 2.1, buzz: 1 }, after: ['ShotgunPump', .24], trips: .25 },
  Sniper:   { chance: 3, auto: false, rate: .85, pellets: 1, spread: .1,  damage: 75, push: 22, mag: 5,  refill: 2.3, barrel: .071, front: .39,  low: .022,  takes: 2, kick: { up: 25,  side: 2,   back: .17,  spring: 7,  view: 5.6, climb: .6,  body: 1.6, push: 2.5, buzz: 1 }, after: ['SniperBolt', .34], trips: .8 },
  Fingers:  { chance: 3, name: 'Finger guns', modes: ['single', 'burst'], auto: false, rate: 9, pellets: 1, spread: 1.3, damage: 19, push: 6, mag: 10, refill: .8, barrel: .012, front: 0, low: 0, tip: .115, small: true, bare: true, pair: true, voice: 'pew', kick: { up: 30, side: 7, back: .04, spring: 14, view: 1, climb: .12, body: .38, push: .12, buzz: .5 } },
  Revolver: { chance: 3, name: 'Giant revolver', modes: ['single', 'fan'], auto: false, rate: 1.5, pellets: 1, spread: .6, damage: 64, push: 34, mag: 6, refill: 2.4, barrel: .2, front: .24, low: .035, voice: 'boom', kick: { up: 40, side: 6, back: .21, spring: 6, view: 8, climb: 1, body: 2.3, push: 4.2, buzz: 1 }, trips: 1, topples: .3 },
  Water:    { chance: 3, name: 'Water gun', auto: true, rate: 17, pellets: 1, spread: 2.2, damage: 3, push: 11, mag: 100, refill: 1.4, reach: 24, barrel: .062, front: .2, low: .01, voice: 'spray', wet: true, kick: { up: .5, side: .7, back: .008, spring: 30, view: .06, climb: 0, body: .1, push: .12, buzz: .15 }, trips: .055 },
  // Heavy metal. spins: has to get up to speed first. weighs: how fast you can still walk with it
  Rattler:  { chance: 4, as: 'SMG', takes: 3, modes: ['auto', 'burst', 'single'], auto: true, rate: 14.5, pellets: 1, spread: 2.8, damage: 9.5, push: 4, mag: 36, refill: 1.4, barrel: .072, front: 0, low: 0, small: true, kick: { up: 2.1, side: 2.7, back: .017, spring: 33, view: .32, climb: .1, body: .27, push: .08, buzz: .38 } },
  Minigun:  { chance: 2, tip_: 'Hold the trigger while it spins up', as: 'SMG', takes: 3, auto: true, rate: 24, pellets: 1, spread: 2.7, damage: 8, push: 5, mag: 160, spares: 320, refill: 3, barrel: .03, front: .3, low: -.045, spins: .7, weighs: .68, kick: { up: .9, side: 1.5, back: .012, spring: 38, view: .24, climb: .05, body: .3, push: .32, buzz: .6 } },
  Sixpack:  { chance: 2, name: 'Six-pack launcher', tip_: 'Six bouncy bangs', legend: 'lob', bots: true, auto: false, rate: 2.2, pellets: 0, spread: 0, damage: 0, push: 0, mag: 6, spares: 12, refill: 2.8, barrel: .075, front: .38, low: -.01, kick: { up: 17, side: 3, back: .1, spring: 11, view: 2.8, climb: .25, body: 1.2, push: 1.4, buzz: .9 } },
  // The joke shop. shakes: fills itself up again when you shake it. as: whose noises it borrows
  Mac:      { chance: 3, name: 'Mac & Cheese', tip_: 'Extra cheesy. People slip on it', as: 'SMG', takes: 3, modes: ['auto', 'burst'], auto: true, rate: 17, pellets: 1, spread: 3.2, damage: 8, push: 4, mag: 32, refill: 1.3, barrel: .078, front: 0, low: 0, small: true, cheesy: true, trips: .03, kick: { up: 2.4, side: 3.4, back: .018, spring: 32, view: .32, climb: .1, body: .28, push: .09, buzz: .4 } },
  Salt:     { chance: 3, name: 'A Salt Rifle', tip_: 'Stings twice as much if they\'re already hurt', as: 'Rifle', takes: 3, modes: ['auto', 'burst', 'single'], auto: true, rate: 7.5, pellets: 2, spread: 1.5, damage: 7.5, push: 5, mag: 28, refill: 1.7, barrel: .06, front: .27, low: .012, salty: true, kick: { up: 3.2, side: 1.3, back: .028, spring: 25, view: .5, climb: .18, body: .42, push: .2, buzz: .5 } },
  Spray:    { chance: 3, name: 'Buzz Off Spray', tip_: 'Keeps people away. Shake it to fill it up', auto: true, rate: 14, pellets: 1, spread: 5, damage: 1, push: 8, mag: 60, refill: 1.1, reach: 8, barrel: .105, front: 0, low: 0, small: true, wet: true, smelly: true, shakes: true, voice: 'spray', kick: { up: .4, side: .5, back: .005, spring: 30, view: .04, climb: 0, body: .06, push: .05, buzz: .15 } },
  Boom:     { chance: 2, name: 'Single-use power hammer', tip_: 'Hits like a bomb, because it is one. Works once', legend: 'swing', endless: true, auto: true, rate: 1.1, reach: 3, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .5, front: 0, low: 0, tip: .1, kick: { up: 0, side: 0, back: 0, spring: 11, view: 1.4, climb: 0, body: .4, push: -1.8, buzz: .8 }, melee: { reach: 2.7, damage: 45, throws: 9, word: 'boom', noise: 'clang', head: .56, r: .4, takes: 1 }, rest: -58, once: true },
  // Things to swing. They never run out, and they stop bullets. guard: the part that does, as middle, half width and half height.
  Pan:      { chance: 3, name: 'Frying pan', legend: 'swing', endless: true, auto: true, small: true, rate: 2, reach: 3, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .3, front: 0, low: 0, tip: .1, kick: { up: 0, side: 0, back: 0, spring: 14, view: .7, climb: 0, body: .15, push: -.8, buzz: .5 }, melee: { reach: 2.5, damage: 38, throws: 5, word: 'clang', noise: 'clang', head: .52, r: .3, takes: .6 }, guard: { at: [0, .52, 0], w: .25, h: .25 }, rest: 6 },
  Shield:   { chance: 2, name: 'Riot shield', legend: 'swing', endless: true, auto: true, small: true, rate: 1.4, reach: 2.6, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .5, front: 0, low: 0, tip: .1, kick: { up: 0, side: 0, back: 0, spring: 14, view: .9, climb: 0, body: .2, push: -1.8, buzz: .5 }, melee: { reach: 2.1, damage: 20, throws: 8, word: 'bonk', noise: 'thud', head: .1, r: .55, takes: .45, bash: true }, guard: { at: [0, .06, .13], w: .36, h: .62 }, rest: 0 },
  Sword:    { chance: 2, name: 'Colossal sword', legend: 'swing', endless: true, auto: true, rate: 1.05, reach: 4, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .9, front: 0, low: 0, tip: .1, kick: { up: 0, side: 0, back: 0, spring: 10, view: 1.6, climb: 0, body: .5, push: -2.4, buzz: .8 }, melee: { reach: 3.5, damage: 74, throws: 7, word: 'slash', noise: 'zing', head: 1.25, r: .75, takes: .7, wide: true }, rest: -70 },
  // Only found in golden crates. What they do is in legend.js. bots: whether they'd know how to use one.
  Rocket:   { chance: 0, name: 'Bazonka', tip_: 'Shoot your feet to fly', legend: 'rocket', bots: true, auto: false, rate: 1.4, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, spares: 11, refill: 1.5, barrel: .13, front: .3, low: -.03, tip: .62, kick: { up: 24, side: 4, back: .2, spring: 7, view: 6, climb: .3, body: 2.2, push: 3.4, buzz: 1 } },
  Hook:     { chance: 0, name: 'Grapple gun', tip_: 'Hold to be pulled in', legend: 'hook', endless: true, auto: false, rate: 3, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .11, front: 0, low: 0, tip: .5, kick: { up: 9, side: 2, back: .06, spring: 16, view: 1.4, climb: 0, body: .6, push: .2, buzz: .6 } },
  Disco:    { chance: 0, name: 'Disco blaster', tip_: 'Makes everybody dance', legend: 'disco', bots: true, auto: false, rate: 1.3, pellets: 0, spread: 0, damage: 0, push: 0, mag: 3, spares: 12, refill: 1.8, barrel: .12, front: .2, low: -.03, tip: .52, kick: { up: 15, side: 6, back: .1, spring: 11, view: 2.6, climb: 0, body: 1.1, push: 1, buzz: .8 } },
  Hammer:   { chance: 0, name: 'Squeaky hammer', tip_: 'Bonk people into orbit', gold: true, melee: { reach: 3.3, damage: 64, throws: 12.5, word: 'bonk', noise: 'squeak', head: 1.04, r: .4, takes: 1 }, rest: -62, legend: 'swing', bots: true, endless: true, auto: true, rate: 1.7, reach: 3.4, pellets: 0, spread: 0, damage: 0, push: 0, mag: 1, refill: .1, barrel: .9, front: 0, low: 0, tip: .1, kick: { up: 0, side: 0, back: 0, spring: 12, view: 1.2, climb: 0, body: .2, push: -1.6, buzz: .4 }, hurls: 12.5 }
};
for (const n of ['Rocket', 'Hook', 'Disco']) GUNS[n].gold = true;
const GUN_NAMES = Object.keys(GUNS), RANGE = 150, gunName = g => g.name || g.type;
const LOTTERY = GUN_NAMES.flatMap(n => Array(GUNS[n].chance).fill(n)), SHOOTERS = LOTTERY.filter(n => !GUNS[n].melee), FINE_GUNS = ['Rifle', 'Sniper', 'Revolver', 'Shotgun']; // draw a gun from the hat; the good spots only have good ones
const MODE_NAMES = { auto: 'Auto', burst: 'Burst', single: 'Single', both: 'Both barrels', fan: 'Fan' };
Object.assign(PAINT, { iron: [.2, .2, .23], ironEdge: [.32, .32, .36], blade: [.78, .82, .9], bladeEdge: [1.25, 1.3, 1.45], visor: [.5, .85, 1.15], lens: [.35, 1.5, 2.4], laser: [3, .25, .2], redDot: [3, .3, .25] });
/* The things that didn't come in your packs, made from simple shapes. The grip is at 0,0,0 and guns point along Z. Things to swing stand up along Y. */
const GUN_ART = {
  Fingers: [['box', [0, 0, 0], [.036, .08, .085], 'white'], ['cyl', [0, .02, .095], [.03, .12, .03], 'white', [90, 0, 0]], ['cyl', [0, .07, .015], [.026, .085, .026], 'white', [18, 0, 0]], ['box', [0, -.004, -.055], [.046, .086, .03], 'gold']],
  Revolver: [['box', [0, .0, -.012], [.05, .13, .07], 'syrup', [16, 0, 0]], ['box', [0, -.082, -.04], [.054, .075, .085], 'syrup', [24, 0, 0]], ['box', [0, .125, .09], [.056, .15, .25], 'steel'], ['cyl', [0, .15, .115], [.165, .19, .165], 'stone', [90, 0, 0]], ...[0, 60, 120, 180, 240, 300].map(a => ['cyl', [Math.sin(a * DEG) * .052, .15 + Math.cos(a * DEG) * .052, .213], [.034, .01, .034], 'black', [90, 0, 0]]),
    ['cyl', [0, .2, .46], [.078, .52, .078], 'steel', [90, 0, 0]], ['box', [0, .14, .42], [.036, .07, .42], 'steel'], ['cyl', [0, .2, .705], [.094, .045, .094], 'gold', [90, 0, 0]], ['cyl', [0, .2, .73], [.05, .012, .05], 'black', [90, 0, 0]], ['box', [0, .256, .69], [.014, .04, .05], 'orange'], ['box', [0, .235, -.045], [.022, .075, .035], 'gold', [-34, 0, 0]], ['box', [0, .035, .085], [.012, .012, .1], 'steel'], ['box', [0, .06, .135], [.012, .06, .012], 'steel']],
  Pan: [['cyl', [0, .12, 0], [.042, .34, .042], 'wood'], ['cyl', [0, -.03, 0], [.05, .06, .05], 'dark'], ['box', [0, .3, 0], [.05, .06, .022], 'iron'], ['cyl', [0, .52, 0], [.5, .05, .5], 'iron', [90, 0, 0]], ['cyl', [0, .52, .035], [.52, .03, .52], 'ironEdge', [90, 0, 0]], ['cyl', [0, .52, .047], [.44, .012, .44], 'iron', [90, 0, 0]], ['ball', [.05, .5, .05], [.2, .16, .03], 'white'], ['ball', [.045, .505, .062], [.085, .085, .05], 'crop']], // somebody's breakfast is still in it
  Shield: [['box', [0, -.2, .13], [.72, .74, .035], 'ink'], ['box', [0, .62, .13], [.72, .12, .035], 'ink'], ...[-1, 1].flatMap(s => [['box', [s * .315, .36, .13], [.09, .42, .035], 'ink'], ['box', [s * .35, .06, .11], [.05, 1.24, .06], 'steel']]), ['box', [0, .67, .115], [.72, .05, .06], 'steel'], ['box', [0, -.55, .115], [.72, .05, .06], 'steel'], ...[-.13, 0, .13].map(x => ['box', [x, .36, .13], [.008, .42, .012], 'visor']), ['box', [0, .36, .13], [.54, .008, .012], 'visor'], ['box', [0, .16, .135], [.56, .02, .03], 'visor'], ['box', [0, .56, .135], [.56, .02, .03], 'visor'], ['box', [0, -.2, .155], [.5, .15, .012], 'white'], ...[-.17, -.06, .06, .17].map((x, k) => ['box', [x, -.2, .163], [.05, .08, .008], k % 2 ? 'boxBlue' : 'ink']), ['cyl', [0, 0, 0], [.036, .16, .036], 'ink'], ...[-1, 1].map(s => ['box', [0, s * .085, .055], [.036, .03, .13], 'steel'])], // you can see through the window. Bullets can't
  Sword: [['cyl', [0, .02, 0], [.05, .36, .05], 'boxRed'], ['ball', [0, -.19, 0], [.12, .12, .12], 'gold'], ['box', [0, .23, 0], [.09, .08, .5], 'gold'], ...[-1, 1].map(s => ['ball', [0, .23, s * .26], [.12, .12, .12], 'gold']), ['box', [0, 1.08, 0], [.045, 1.62, .3], 'blade'], ...[-1, 1].map(s => ['box', [0, 1.08, s * .155], [.022, 1.62, .04], 'bladeEdge']), ['box', [0, .98, 0], [.055, 1.2, .07], 'steel'], ['cone', [0, 2.02, 0], [.045, .28, .34], 'bladeEdge'], ['ball', [.05, .23, 0], [.09, .09, .09], 'eyeWhite'], ['ball', [.08, .235, .01], [.05, .05, .05], 'pupil'], ['ball', [-.05, .23, 0], [.09, .09, .09], 'eyeWhite'], ['ball', [-.08, .235, -.01], [.05, .05, .05], 'pupil']],
  Water: [['box', [0, -.012, 0], [.036, .11, .055], 'pink', [14, 0, 0]], ['box', [0, .062, .09], [.05, .06, .3], 'lime'], ['ball', [0, .14, .06], [.115, .11, .21], 'sea'], ['cyl', [0, .19, .0], [.04, .03, .04], 'orange'], ['cyl', [0, .062, .26], [.05, .05, .05], 'orange', [90, 0, 0]], ['cyl', [0, .062, .3], [.03, .06, .03], 'lemon', [90, 0, 0]], ['cyl', [0, .015, .2], [.05, .1, .05], 'pink', [90, 0, 0]], ['box', [0, .062, -.075], [.044, .05, .04], 'orange']]
};
const DUCK_ART = [['ball', [0, .045, 0], [.1, .085, .13], 'duck'], ['ball', [0, .1, .035], [.075, .072, .075], 'duck'], ['ball', [0, .092, .08], [.04, .018, .04], 'beak'], ['cone', [0, .07, -.07], [.05, .05, .04], 'duck', [-40, 0, 0]], ...[-1, 1].flatMap(s => [['ball', [s * .022, .115, .064], [.02, .022, .014], 'eyeWhite'], ['ball', [s * .023, .114, .07], [.011, .012, .01], 'pupil'], ['ball', [s * .048, .05, -.005], [.02, .045, .08], 'mustard']])];
/* Things that snap onto a gun's rails. nose: on the end of the barrel. top: scopes, and you can stack three. belly: underneath. art is built round the spot where it sits. */
const PARTS_LIST = {
  periscope: { on: 'nose', name: 'Periscope barrel', tip: 'Shoots round corners', art: s => [['ball', [0, 0, .02], [.05, .05, .05], 'orange'], ['cyl', [s * .29, 0, .02], [.036, .58, .036], 'steel', [0, 0, 90]], ['ball', [s * .58, 0, .02], [.056, .056, .056], 'orange'], ['cyl', [s * .58, 0, .1], [.04, .16, .04], 'steel', [90, 0, 0]], ['cyl', [s * .58, 0, .185], [.052, .03, .052], 'orange', [90, 0, 0]]] },
  rubber: { on: 'nose', name: 'Rubber bullets', tip: 'Shots bounce off walls', art: () => [['cyl', [0, 0, -.03], [.055, .07, .055], 'pink', [90, 0, 0]], ['ball', [0, 0, .02], [.075, .075, .075], 'pink'], ['cyl', [0, 0, .06], [.03, .03, .03], 'white', [90, 0, 0]]] },
  long: { on: 'nose', name: 'Long barrel', tip: 'Hits harder and straighter', long: .34, art: () => [['cyl', [0, 0, .15], [.034, .38, .034], 'steel', [90, 0, 0]], ['cyl', [0, 0, .33], [.05, .05, .05], 'gold', [90, 0, 0]], ['cyl', [0, 0, -.02], [.05, .05, .05], 'gold', [90, 0, 0]]] },
  silencer: { on: 'nose', name: 'Silencer', tip: 'Nobody hears you', long: .2, art: () => [['cyl', [0, 0, .09], [.062, .22, .062], 'ink', [90, 0, 0]], ...[.03, .09, .15].map(z => ['cyl', [0, 0, z], [.067, .02, .067], 'steel', [90, 0, 0]])] },
  splitter: { on: 'nose', name: 'Duckbill', tip: 'Three bullets side by side', long: .1, art: () => [['ball', [0, 0, .06], [.15, .05, .17], 'orange'], ['ball', [0, .022, .02], [.075, .07, .1], 'mustard'], ...[-1, 1].map(s => ['ball', [s * .03, .055, .03], [.03, .03, .03], 'eyeWhite'])] },
  dot: { on: 'top', name: 'Red dot', tip: 'Straighter shots', zoom: 1.4, art: () => [['box', [0, .008, 0], [.04, .016, .07], 'ink'], ['box', [-.024, .04, .01], [.007, .055, .02], 'ink'], ['box', [.024, .04, .01], [.007, .055, .02], 'ink'], ['box', [0, .068, .01], [.055, .008, .02], 'ink'], ['ball', [0, .042, .012], [.011, .011, .006], 'redDot']] },
  scope2: { on: 'top', name: 'Scope', tip: 'Twice as close', zoom: 2, art: () => [['box', [0, .008, 0], [.026, .02, .08], 'steel'], ['cyl', [0, .038, 0], [.036, .17, .036], 'ink', [90, 0, 0]], ['cyl', [0, .038, .08], [.05, .04, .05], 'ink', [90, 0, 0]], ['cyl', [0, .038, .101], [.042, .004, .042], 'lens', [90, 0, 0]], ['cyl', [0, .038, -.087], [.03, .004, .03], 'lens', [90, 0, 0]], ['cyl', [0, .063, 0], [.016, .02, .016], 'gold']] },
  scope4: { on: 'top', name: 'Big scope', tip: 'Four times as close', zoom: 4, art: () => [['box', [0, .008, 0], [.03, .02, .12], 'steel'], ['cyl', [0, .046, 0], [.044, .27, .044], 'boxGreen', [90, 0, 0]], ['cyl', [0, .046, .13], [.074, .08, .074], 'boxGreen', [90, 0, 0]], ['cyl', [0, .046, .172], [.062, .004, .062], 'lens', [90, 0, 0]], ['cyl', [0, .046, -.13], [.054, .04, .054], 'boxGreen', [90, 0, 0]], ['cyl', [0, .046, -.151], [.04, .004, .04], 'lens', [90, 0, 0]], ['cyl', [0, .08, 0], [.022, .03, .022], 'gold'], ['cyl', [.034, .046, 0], [.02, .03, .02], 'gold', [0, 0, 90]]] },
  balloon: { on: 'belly', name: 'Balloon grip', tip: 'Floats, so it barely kicks', art: () => [['cyl', [0, -.05, 0], [.034, .1, .034], 'purple'], ['cyl', [.05, .16, 0], [.006, .42, .006], 'white', [0, 0, -13]], ['ball', [.1, .5, 0], [.2, .25, .2], 'purple'], ['cone', [.1, .375, 0], [.035, .03, .035], 'purple']] },
  laser: { on: 'belly', name: 'Laser', tip: 'Shows where you\'ll hit', art: () => [['box', [0, -.022, .02], [.034, .036, .11], 'ink'], ['cyl', [0, -.022, .078], [.018, .012, .018], 'laser', [90, 0, 0]], ['box', [0, -.022, .02], [.037, .008, .09], 'boxRed']] },
  // The silly ones. any: they go on anything with a trigger, even your fingers (funny.js)
  popper: { on: 'nose', any: true, name: 'Party popper', tip: 'Confetti! People in front can\'t help dancing', long: .08, art: () => [['cone', [0, 0, .07], [.12, .2, .12], 'neonPink', [-90, 0, 0]], ['cyl', [0, 0, .165], [.13, .02, .13], 'boxYellow', [90, 0, 0]], ['cyl', [0, 0, .1], [.088, .02, .088], 'boxBlue', [90, 0, 0]], ['cyl', [0, 0, -.03], [.04, .05, .04], 'boxYellow', [90, 0, 0]]] },
  trumpet: { on: 'nose', any: true, name: 'Trumpet', tip: 'Every shot is a honk that blows people over', long: .22, art: () => [['cyl', [0, 0, .06], [.034, .2, .034], 'gold', [90, 0, 0]], ['cone', [0, 0, .2], [.17, .16, .17], 'gold', [-90, 0, 0]], ['cyl', [0, 0, .28], [.18, .014, .18], 'mustard', [90, 0, 0]], ...[.02, .06, .1].map(z => ['cyl', [0, .035, z], [.016, .05, .016], 'white'])] },
  horn: { on: 'nose', any: true, name: 'Unicorn horn', tip: 'Rainbow shots that go straight through people', long: .24, art: () => [['cone', [0, 0, .13], [.075, .32, .075], 'hornA', [90, 0, 0]], ...[.02, .08, .14].map((z, k) => ['cyl', [0, 0, z], [.078 - k * .013, .016, .078 - k * .013], 'hornB', [80, 0, 0]])] },
  duck: { on: 'top', any: true, zoom: 1, tall: .13, name: 'Rubber duck', tip: 'Quacks, and throws exploding ducks', art: () => DUCK_ART },
  eyes: { on: 'top', any: true, zoom: 1, tall: .1, name: 'Googly eyes', tip: 'Your gun sees them, so shots bend their way', art: () => [['box', [0, .008, 0], [.09, .016, .04], 'ink'], ...[-1, 1].flatMap(s => [['cyl', [s * .036, .05, .012], [.074, .03, .074], 'ink', [90, 0, 0]], ['cyl', [s * .036, .05, .02], [.066, .024, .066], 'eyeWhite', [90, 0, 0]]])] },
  glove: { on: 'belly', any: true, name: 'Boxing glove', tip: 'Punches anybody who gets too close', art: () => [['box', [0, -.03, .02], [.06, .06, .14], 'ink'], ['cyl', [0, -.03, .095], [.07, .02, .07], 'steel', [90, 0, 0]]] },
  toaster: { on: 'belly', any: true, name: 'Toaster', tip: 'Fires hot toast that goes bang', art: () => [['box', [0, -.07, .02], [.1, .12, .17], 'steel'], ['box', [0, -.12, .02], [.106, .02, .176], 'ink'], ...[-.022, .022].map(x => ['box', [x, -.068, .06], [.018, .1, .11], 'toast']), ['box', [.056, -.05, .06], [.014, .02, .03], 'boxRed'], ['cyl', [.052, -.09, -.02], [.03, .012, .03], 'white', [0, 0, 90]]] },
  fan: { on: 'belly', any: true, name: 'Desk fan', tip: 'Blows people away, and slows your fall', art: () => [['cyl', [0, -.02, .02], [.026, .06, .026], 'steel'], ['ball', [0, -.06, .04], [.06, .06, .1], 'boxBlue'], ...[...Array(10).keys()].map(k => ['box', [Math.sin(k * 36 * DEG) * .078, -.06 + Math.cos(k * 36 * DEG) * .078, .1], [.052, .008, .03], 'white', [0, 0, -k * 36]])] },
  launcher: { on: 'belly', name: 'Orb launcher', tip: 'Fires your orbs a long way, and makes its own', art: () => [['cyl', [0, -.045, .03], [.07, .24, .07], 'boxOrange', [90, 0, 0]], ['cyl', [0, -.045, .152], [.078, .03, .078], 'ink', [90, 0, 0]], ['cyl', [0, -.045, .168], [.056, .004, .056], 'black', [90, 0, 0]], ['box', [0, -.09, -.05], [.02, .05, .03], 'ink']] }
};
const PART_NAMES = Object.keys(PARTS_LIST), PART_LOTTERY = PART_NAMES.flatMap(n => PARTS_LIST[n].any ? [n, n] : [n]), SPOT_PARTS = { nose: PART_NAMES.filter(n => PARTS_LIST[n].on === 'nose'), top: PART_NAMES.filter(n => PARTS_LIST[n].on === 'top'), belly: PART_NAMES.filter(n => PARTS_LIST[n].on === 'belly') };
const STACK = 3; // how many scopes you can pile up. Each one looks through the one below it
/* Which of the things you're holding could take this, with an empty spot for it */
const fitOn = (f, id) => [f.gun, f.off].find(g => g && g.takes_ && g.room(id)) || null;
/* What would have to come off to make room, or '' */
function swapOn(f, id) { const g = f.gun; if (!g || !g.can(id) || fitOn(f, id)) return ''; const on = PARTS_LIST[id].on, now = on === 'top' ? g.tops[g.tops.length - 1] : g[on]; return now && now !== id && !g.tops.includes(id) ? now : ''; }
/* Snap it on. Gives back whatever came off. */
function clip(f, id, gun) { const g = gun || fitOn(f, id) || f.gun; if (!g || !g.can(id)) return ''; return g.snap(id); }

const pick = (list, random = Math.random) => list[Math.floor(random() * list.length)];
/* Random numbers that come out the same on every player's screen. */
const seeded = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

class Gun {
  constructor(type, pos) {
    Object.assign(this, GUNS[type], { type, ammo: GUNS[type].mag, spare: GUNS[type].spares || GUNS[type].mag * 2, lit: false, nose: '', tops: [], belly: '', mode: 0, left: 0, flip: 0, holder: null, pos: [...pos], vel: [0, 0, 0], rot: qeuler(0, Math.random() * 360, 0), still: false, next: 0, ready: 0, was: true, wasBy: [true, true], side: 1, turn: false, perfect: false, shotAt: -9, shotN: 0, out: false, outAt: -9, slack: false, wasOut: false, racks: false, takenAt: -9, heat: 0 });
  }
  /* Rails: real guns have them. */
  get takes_() { return !this.melee; }
  /* Would this part go on this gun at all? The silly ones go on anything. */
  can(id) { return !this.melee && (!!PARTS_LIST[id].any || (!this.legend && !this.bare)); }
  room(id) { const on = PARTS_LIST[id].on; return this.can(id) && (on === 'top' ? this.tops.length < STACK && !((id === 'dot' || PARTS_LIST[id].any) && this.tops.includes(id)) : !this[on]); }
  snap(id) { const on = PARTS_LIST[id].on; this.flip = 1; if (on === 'top') { if (this.tops.length < STACK) { this.tops.push(id); return ''; } const old = this.tops.pop(); this.tops.push(id); return old; } const old = this[on]; this[on] = id; return old; }
  unsnap(id) { const on = PARTS_LIST[id].on; if (on === 'top') { const k = this.tops.lastIndexOf(id); if (k >= 0) this.tops.splice(k, 1); } else if (this[on] === id) this[on] = ''; }
  /* Where each thing sits, in the gun's own space */
  spotOf(id, n = 0) { const on = PARTS_LIST[id].on; return on === 'nose' ? [0, this.barrel, this.tip] : on === 'top' ? [0, this.rail[0] + this.tops.slice(0, n).reduce((h, t) => h + (PARTS_LIST[t].tall || .064), 0), this.rail[1]] : [0, this.under[0], this.under[1]]; }
  get zoom() { return Math.min(16, this.tops.reduce((z, id) => z * PARTS_LIST[id].zoom, 1)); }
  get way() { return this.modes ? this.modes[this.mode] : this.auto ? 'auto' : 'single'; }
  /* Flick the switch on the side */
  flick() { if (!this.modes) return false; this.mode = (this.mode + 1) % this.modes.length; this.left = 0; this.flip = 1; sound('click', this.holder && this.holder.isPlayer ? null : this.pos, 1.5, .9); return true; }
  /* Where bullets come out. "at" is the other hand of a pair of finger guns. */
  muzzle(at = this) { return add(at.pos, qrot(at.rot, this.nose === 'periscope' ? [this.side * .58, this.barrel, this.tip + .21] : [0, this.barrel, this.tip + .01 + (this.nose && PARTS_LIST[this.nose].long || 0)])); }
  foregrip() { return add(this.pos, qrot(this.rot, [0, this.low, this.front])); }
  /* Where the other hand should be right now: on the front, or busy with a reload */
  busy(now) { return WORK.kit(this) ? WORK.hand(this, now) : { p: [-.004, this.low - .012, this.front], busy: false }; }
  /* Everything shut and tidy, whatever you were in the middle of */
  settle_() { this.out = this.slack = this.full = false; this.pulled = undefined; }
  /* You carry a couple of magazines and pick up more. Bots never run dry, and nor do your fingers. */
  get dry() { return !!this.holder && this.holder.isPlayer && !this.bare && !this.shakes && !this.endless && this.spare <= 0; }
  reload(now) { if (this.ready || this.ammo >= this.mag || this.dry) return; this.ready = now + this.refill * (has(this.holder, 'mastery') ? .5 : 1); this.left = 0; this.lasts = this.ready - now; this.racks = this.ammo <= 0; this.wasOut = this.out; this.adding = Math.min(this.mag - this.ammo, this.holder && this.holder.isPlayer ? this.spare : 99); this.settle_(); sound((SOUNDS[(this.as || this.type) + 'Reload'] ? this.as || this.type : this.type === 'Revolver' ? 'Sniper' : 'Pistol') + 'Reload', this.pos, this.bare ? 1.6 : 1, .55); }
  take(holder) { this.settle_(); this.takenAt = app.time; this.holder = holder; this.was = true; this.lit = false; this.left = 0; holder.gun = this; holder.unarmed = 0; }
  drop(vel) { this.settle_(); const h = this.holder; if (h) { if (h.slung === this) h.slung = null; if (h.gun === this) { h.gun = h.off || null; h.off = null; } else if (h.off === this) h.off = null; } this.holder = null; this.ready = 0; this.vel = vel; this.still = false; }

  /* Call every frame with the trigger state. True when a shot goes off. */
  trigger(held, from, dir, extra, holder, match, now) {
    if (this.ready && now >= this.ready) { this.ready = 0; const more = holder.isPlayer && !this.bare && !this.shakes ? Math.min(this.mag - this.ammo, this.spare) : this.mag - this.ammo; this.ammo += more; if (holder.isPlayer && !this.bare && !this.shakes) this.spare -= more; }
    const pressed = held && !this.was, way = this.legend ? (this.auto ? 'auto' : 'single') : this.way, rage = holder.rage > now, chain = way === 'burst' || way === 'fan'; this.was = held; if (chain && pressed && !this.left && !this.ready && now >= this.next && this.ammo > 0) this.left = 3;
    if ((this.out || this.slack) && !this.ready) { this.left = 0; if (pressed) sound('Empty', this.pos, 1, .6); return false; }
    if (this.spins) { const dt = Math.min(.1, now - (this.wound || now)); this.wound = now; this.wind = clamp((this.wind || 0) + (held && !this.ready && this.ammo > 0 ? dt / this.spins : -dt / .9), 0, 1); if (held && this.wind < 1 && this.ammo > 0 && !this.ready) { if (now > (this.whir || 0)) { this.whir = now + .1; sound('click', this.pos, .5 + this.wind * 1.1, .5); } return false; } }
    if (this.ready || now < this.next || (chain ? !this.left : !held || (way !== 'auto' && !pressed))) return false;
    if (this.ammo <= 0) { this.left = 0; if (pressed) { sound('Empty', this.pos, 1, .6); if (!vr.manual(this)) this.reload(now); } return false; }
    this.shotAt = now; this.shotN++; if (!this.melee && !this.wet && !this.legend) { this.heat = Math.min(1, this.heat + .5 / Math.max(3, this.rate)); WORK.spent(this); }
    const quick = (way === 'burst' ? 1.6 : way === 'fan' ? 4.6 : 1) * (rage ? 1.35 : 1); this.next = now + 1 / (this.rate * quick); if (chain && !--this.left) this.next = now + (way === 'fan' ? 1.1 : .3); if (this.tops.includes('eyes')) dir = ANTICS.look(this, match, from, dir, holder); if (!this.melee) { ANTICS.show(this, match, from, dir); ANTICS.act(this, match, from, dir, holder); } if (this.legend) { if (!this.endless && !rage) this.ammo--; if (this.legend !== 'swing') match.noise = { p: from, at: now }; if (this.legend === 'hook') { if (holder.isPlayer) holder.throwHook(match, this, from, dir); } else match.legends[this.legend](this, from, dir, holder); return true; }
    const both = way === 'both' && this.ammo > 1; if (!rage) this.ammo -= both ? 2 : 1; if (!this.wet && this.nose !== 'silencer') match.noise = { p: from, at: now };
    this.perfect = pressed && has(holder, 'beat') && beatPhase(now) < .11; this.flash(match, from, dir); const hits = new Map();
    const spray = has(holder, 'spray') ? 2 : 0, tight = (way === 'single' && this.auto ? .4 : way === 'burst' ? .7 : way === 'fan' ? 5 : 1) * (this.nose === 'long' ? .55 : 1) * (this.tops.includes('dot') ? .7 : 1) * (this.belly === 'laser' ? .7 : 1) * (holder.aiming ? .45 : 1) * (this.loose(holder) ? 2.2 : 1), side = this.nose === 'splitter' ? [-1, 0, 1] : [0];
    this.might = (way === 'single' && this.auto ? 1.3 : 1) * (this.nose === 'long' ? 1.25 : 1) * (spray ? .58 : 1) * (side.length > 1 ? .5 : 1);
    for (let k = 0; k < (this.pellets + spray) * (both ? 2 : 1); k++) for (const e of side) match.bullet(from, e ? qrot(qaxis([0, 1, 0], e * 3.4 * DEG), dir) : dir, this.spread * tight + (spray ? 1.6 : 0) + extra, this, holder, false, hits);
    match.land(hits, this, holder);
    return true;
  }
  /* A big gun in one hand, because there's something in the other */
  loose(f) { return !!(f && f.off && this.front > 0); }
  flash(match, from, dir) {
    const holder = this.holder || {}, hush = this.nose === 'silencer', big = this.kick.body > 2 ? 2.4 : this.kick.body > 1 ? 1.6 : 1;
    if (this.smelly) { for (let k = 0; k < 2; k++) match.dots.push({ p: mad(from, dir, .04), v: add(mul(dir, 7 + Math.random() * 4), [(Math.random() - .5) * 1.8, (Math.random() - .3) * 1.4, (Math.random() - .5) * 1.8]), life: .75, age: 0, size: .16 + Math.random() * .22, c: k ? [.62, .9, .35] : [.8, .95, .55], g: -.3 }); if (match.now > (this.hiss || 0)) { this.hiss = match.now + .13; sound('spray', from, 1.5 + Math.random() * .2, .55); } return; }
    if (this.wet) { for (let k = 0; k < 2; k++) match.dots.push({ p: mad(from, dir, .05), v: add(mul(dir, 15 + Math.random() * 6), [(Math.random() - .5) * 1.6, 1.4 + Math.random(), (Math.random() - .5) * 1.6]), life: .7, age: 0, size: .07 + Math.random() * .05, c: [.55, .85, 1], g: 9 }); if (match.now > (this.hiss || 0)) { this.hiss = match.now + .16; sound('spray', from, .9 + Math.random() * .2, .5); } return; }
    if (hush) { sound('pop', from, .55 + Math.random() * .1, .5); sound('spray', from, 1.5, .3); match.dots.push({ p: mad(from, dir, .06), v: mul(dir, 1.5), life: .3, age: 0, size: .16, c: [.8, .8, .82], g: -1 }); return; }
    match.show.lamps.flash(mad(from, dir, .3), mul([3, 1.9, .8], big), 5 + big * 2.5, .07);
    match.dots.push({ p: mad(from, dir, .06), v: holder.vel || [0, 0, 0], life: .055, age: 0, size: .34 * big, c: [1, .78, .3], glow: 1 }, { p: mad(from, dir, .1), v: [0, 0, 0], life: .045, age: 0, size: .13 * big, c: [1, .98, .85], glow: 1 });
    if (this.voice === 'pew') sound('pew', from, .85 + Math.random() * .4, .8);
    else if (this.voice === 'boom') { sound('Sniper1', from, .62, 1.3); sound('Shotgun1', from, .55, 1.1); }
    else sound((this.as || this.type) + (1 + Math.floor(Math.random() * this.takes)), from, .95 + Math.random() * .1, 1);
    if (this.after && holder.isPlayer) sound(this.after[0], from, 1, .5, this.after[1]);
  }
  /* A periscope looks out on whichever side is open. */
  peek() {
    if (this.nose !== 'periscope') return; const f = qrot(this.rot, [0, 0, 1]), open = s => { const p = add(this.pos, qrot(this.rot, [s * .58, this.barrel, this.tip])), h = castWorld(p, f, 14), wall = castWorld(this.pos, norm(sub(p, this.pos)), len(sub(p, this.pos))); return wall ? 0 : h ? h.t : 14; };
    if (open(-this.side) > open(this.side) + 1.5) this.side = -this.side;
  }
  fall(dt) {
    if (this.holder && app.match) WORK.tend(this, app.match.now, dt); this.flip = Math.max(0, this.flip - dt * 5); if (this.tops.includes('eyes')) (this.eyes = this.eyes || new Eyes()).step(this.pos, this.rot, dt); if (this.holder || this.still || this.held_) return;
    const y = this.pos[1]; this.vel[1] -= 9.81 * dt; this.pos = mad(this.pos, this.vel, dt);
    pushOut(this.pos, .12, this.pos[1] - .02, this.pos[1] + .1);
    const f = qrot(this.rot, [0, 0, 1]), g = floorAt(this.pos[0], this.pos[2], y + .3) + (this.type === 'Revolver' ? .09 : this.type === 'Shield' ? .06 : .045);
    this.rot = qmix(this.rot, qmul(qlook(Math.hypot(f[0], f[2]) > .1 ? flat(f) : [0, 0, 1]), qaxis([0, 0, 1], Math.PI / 2)), 1 - Math.exp(-9 * dt)); // ends up lying on its side
    if (this.pos[1] > g) return;
    this.pos[1] = g; this.vel[0] *= .5; this.vel[2] *= .5;
    if (this.vel[1] < -1.6) this.vel[1] *= -.28; else if (Math.abs(qrot(this.rot, [1, 0, 0])[1]) > .995) this.still = true; else this.vel[1] = 0;
  }
}

/* The jump of a gun in somebody's hands: springs that a shot kicks and that swing back. */
class Recoil {
  constructor() { this.up = [0, 0]; this.side = [0, 0]; this.back = [0, 0]; this.view = [0, 0]; this.w = 20; }
  shot(k, grip = 1) { // grip below 1: held steady with both hands
    const w = this.w = k.spring, hit_ = (v, peak) => { v[1] += peak * w / .546 * grip; };
    hit_(this.up, k.up * (.85 + Math.random() * .3)); hit_(this.side, k.side * (Math.random() * 2 - .85)); hit_(this.back, k.back); this.view[1] += k.view * 13 / .546;
  }
  step(dt) {
    for (let left = Math.min(dt, .05); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), go = (v, w) => { v[1] += (-w * w * v[0] - w * v[1]) * h; v[0] += v[1] * h; };
      go(this.up, this.w); go(this.side, this.w * 1.1); go(this.back, this.w * 1.2); go(this.view, 13);
    }
    this.up[0] = clamp(this.up[0], -8, 62); this.back[0] = clamp(this.back[0], -.02, .26);
  }
}

/* ---------------- orbs ----------------
   Pull the pin and throw. Each one lands, then does its thing. Whoever runs the match works out the damage; everyone sees the same show. */
const NADES = {
  boom:  { name: 'Boom ball', chance: 4, tip: 'throw it at somebody', art: [['ball', [0, 0, 0], [.15, .15, .15], 'ink'], ['cyl', [0, .078, 0], [.045, .03, .045], 'steel'], ['cyl', [.012, .11, 0], [.012, .05, .012], 'crop', [0, 0, -18]], ['ball', [.022, .137, 0], [.03, .03, .03], 'fire']] },
  wall:  { name: 'Instant wall', chance: 3, tip: 'cover, wherever it lands', art: [['box', [0, 0, 0], [.15, .11, .1], 'stone'], ['box', [0, 0, .001], [.155, .03, .105], 'glowTeal'], ['box', [0, .06, 0], [.06, .03, .05], 'steel']] },
  cage:  { name: 'Cage', chance: 3, tip: 'shuts people in', art: [['ball', [0, 0, 0], [.09, .09, .09], 'purple'], ...[0, 45, 90, 135].map(a => ['box', [0, 0, 0], [.012, .165, .13], 'steel', [0, a, 0]]), ['cyl', [0, .085, 0], [.1, .016, .1], 'gold'], ['cyl', [0, -.085, 0], [.1, .016, .1], 'gold']] },
  rocket: { name: 'Rocket', chance: 0, art: [] }, glitter: { name: 'Glitter ball', chance: 0, art: [] }, // fired from guns, never carried
  arrow: { name: 'Arrow storm', chance: 3, tip: 'arrows rain down where it lands', art: [['cyl', [0, 0, 0], [.08, .15, .08], 'syrup'], ['cyl', [0, .05, 0], [.088, .02, .088], 'gold'], ...[[.018, .01], [-.02, .012], [0, -.022]].map(([x, z]) => ['cyl', [x, .1, z], [.008, .1, .008], 'plank']), ...[[.018, .01], [-.02, .012], [0, -.022]].map(([x, z]) => ['box', [x, .145, z], [.026, .035, .004], 'white'])] },
  tower: { name: 'Tower', chance: 3, tip: 'a tower shoots up under it', art: [['cyl', [0, 0, 0], [.11, .14, .11], 'marble'], ['cyl', [0, .08, 0], [.135, .03, .135], 'marbleDark'], ...[0, 90, 180, 270].map(a => ['box', [Math.sin(a * DEG) * .05, .11, Math.cos(a * DEG) * .05], [.035, .035, .035], 'marbleDark', [0, a, 0]]), ['cyl', [0, 0, 0], [.115, .03, .115], 'glowTeal'], ['cyl', [0, -.08, 0], [.135, .03, .135], 'marbleDark']] },
  back:  { name: 'Back shield', chance: 2, tip: 'guards your back for a while', art: [['ball', [0, 0, 0], [.13, .13, .13], 'steel'], ['box', [0, 0, .06], [.12, .15, .02], 'glowTeal'], ['box', [0, 0, -.06], [.08, .1, .02], 'ink']] },
  push:  { name: 'Shove field', chance: 3, tip: 'throws everybody back', art: [['ball', [0, 0, 0], [.13, .13, .13], 'boxOrange'], ['cyl', [0, 0, 0], [.17, .025, .17], 'glowGold'], ['cyl', [0, 0, 0], [.17, .025, .17], 'glowGold', [90, 0, 0]], ['cyl', [0, 0, 0], [.17, .025, .17], 'glowGold', [0, 0, 90]]] },
  pull:  { name: 'Implosion', chance: 3, tip: 'sucks everybody in', art: [['ball', [0, 0, 0], [.12, .12, .12], 'black'], ['cyl', [0, 0, 0], [.2, .012, .2], 'glowPurple', [18, 0, 10]], ['cyl', [0, 0, 0], [.17, .012, .17], 'glowPurple', [-34, 0, 24]], ['ball', [0, 0, .05], [.05, .05, .03], 'neonPink']] },
  strike: { name: 'Airstrike', chance: 0, art: [] },
  duck: { name: 'Exploding duck', chance: 0, art: DUCK_ART }, pop: { name: 'Six-pack bang', chance: 0, art: [['cyl', [0, 0, 0], [.1, .1, .1], 'gunOrange'], ['ball', [0, .05, 0], [.1, .09, .1], 'gold'], ['cyl', [0, -.05, 0], [.108, .025, .108], 'ink']] }, toast: { name: 'Toast', chance: 0, art: [['box', [0, 0, 0], [.12, .12, .022], 'toast'], ['box', [0, 0, 0], [.1, .1, .025], 'crop']] } // out of gun parts
};
const NADE_PIN = [['cyl', [0, 0, 0], [.05, .008, .05], 'steel', [90, 0, 0]], ['cyl', [0, 0, 0], [.032, .01, .032], 'ink', [90, 0, 0]], ['cyl', [0, -.03, 0], [.008, .03, .008], 'steel']]; // pull it!
const NADE_NAMES = Object.keys(NADES), NADE_LOTTERY = NADE_NAMES.flatMap(n => Array(NADES[n].chance).fill(n));
PAINT.glowTeal = [.5, 2.1, 1.9]; PAINT.glowGold = [2.6, 1.9, .55]; PAINT.glowPurple = [1.5, .55, 2.6];
const ARROW_ART = [['cyl', [0, 0, 0], [.02, .8, .02], 'plank'], ['cone', [0, -.44, 0], [.06, .1, .06], 'steel', [180, 0, 0]], ['box', [0, .34, 0], [.11, .13, .006], 'white'], ['box', [0, .34, 0], [.006, .13, .11], 'white']];
const SLAB_ART = [['box', [0, 1.5, 0], [1.5, 3, .55], 'stone'], ['box', [0, 3.04, 0], [1.3, .2, .45], 'steel'], ['box', [0, 1.9, 0], [.18, 1.1, .58], 'glowTeal'], ['box', [0, 1.9, 0], [.6, .16, .58], 'glowTeal']];
const CAGE = { r: 2.15, h: 2.9 };
const CAGE_ART = [...Array(16).keys()].map(k => ['cyl', [Math.cos(k / 16 * TAU) * CAGE.r, CAGE.h / 2, Math.sin(k / 16 * TAU) * CAGE.r], [.075, CAGE.h, .075], 'steel']).concat([['cyl', [0, .08, 0], [CAGE.r * 2 + .2, .16, CAGE.r * 2 + .2], 'glowPurple'], ['cone', [0, CAGE.h + .32, 0], [CAGE.r * 2 + .24, .66, CAGE.r * 2 + .24], 'purple'], ['ball', [0, CAGE.h + .75, 0], [.3, .3, .3], 'gold']]);

const TOWER = { h: 6.6, r: 1.55, up: .5, lasts: 17 }, FIELD = { r: 6.2, lasts: 3.4, every: .8 }, HOLE = { r: 10, lasts: 2.6, damage: 42 }, BACKED = 24;
const TOWER_ART = [...[0, 1, 2, 3, 4].flatMap(k => [['cyl', [0, .62 + k * 1.24, 0], [TOWER.r * 2, 1.18, TOWER.r * 2], k % 2 ? 'marble' : 'stone'], ['cyl', [0, 1.24 + k * 1.24, 0], [TOWER.r * 2 + .14, .12, TOWER.r * 2 + .14], 'marbleDark']]), ['cyl', [0, TOWER.h - .16, 0], [TOWER.r * 2 + .4, .32, TOWER.r * 2 + .4], 'marbleDark'], ...[0, 90, 180, 270].flatMap(a => [2.2, 4.6].map(y => ['box', [Math.sin(a * DEG) * TOWER.r, y, Math.cos(a * DEG) * TOWER.r], [.3, .9, .12], 'glowTeal', [0, a, 0]]))];
const SHELL_ART = [-2, -1, 0, 1, 2].flatMap(k => { const a = k * 24 * DEG, x = Math.sin(a) * .62, z = .62 - Math.cos(a) * .62; return [['box', [x, 0, z], [.27, 1.24, .05], k % 2 ? 'visor' : 'shellB', [0, -k * 24, 0]], ['box', [x, .63, z], [.27, .05, .075], 'steel', [0, -k * 24, 0]], ['box', [x, -.63, z], [.27, .05, .075], 'steel', [0, -k * 24, 0]]]; });
PAINT.shellB = [.42, .72, 1.25];
/* All the trick stuff going on in one match. */
class Tricks {
  constructor(match) { this.m = match; this.flying = []; this.walls = []; this.cages = []; this.arrows = []; this.storms = []; this.towers = []; this.fields = []; this.holes = []; this.raids = []; this.bombs = []; this.count = 0; this.log = []; }
  /* id makes the show the same for everyone. told = this came from somebody else's screen. */
  toss(type, pos, vel, owner, id, told) {
    id = id || (owner.idx + 1) * 1000 + ++this.count % 1000; this.flying.push({ type, pos: [...pos], vel: [...vel], owner, id, age: 0, down: 0, spin: Math.random() * 360 }); if (type === 'back') { this.flying.pop(); this.back(owner); } else if (type !== 'rocket' && type !== 'glitter' && type !== 'strike') sound('ping', pos, .9 + Math.random() * .2, .6);
    if (!told) { this.log.push([id, NADE_NAMES.indexOf(type), owner.idx, ...pos.map(v => Math.round(v * 20)), ...vel.map(v => Math.round(v * 20))]); if (this.log.length > 4) this.log.shift(); }
  }
  hear(list) { for (const n of Array.isArray(list) ? list : []) { if (!Array.isArray(n) || this.heard && this.heard.has(n[0])) continue; (this.heard = this.heard || new Set()).add(n[0]); const who = this.m.fighters[n[2]]; if (who && NADE_NAMES[n[1]]) this.toss(NADE_NAMES[n[1]], [n[3] / 20, n[4] / 20, n[5] / 20], [n[6] / 20, n[7] / 20, n[8] / 20], who, n[0], true); } }

  update(dt) {
    const m = this.m, now = m.now;
    this.flying = this.flying.filter(n => {
      if (n.type === 'rocket' || n.type === 'glitter') return m.legends.fly(n, dt);
      n.age += dt; n.spin += 400 * dt; n.vel[1] -= 12 * dt; const l = len(n.vel) * dt, d = norm(n.vel), h = castWorld(n.pos, d, l + .08);
      if (h) { n.pos = mad(n.pos, d, Math.max(0, h.t - .08)); const k = dot(n.vel, h.n); n.vel = mul(mad(n.vel, h.n, -k * 1.42), .62); if (h.n[1] > .5) { n.down = n.down || n.age; if (n.type === 'boom' && Math.abs(k) > 1.5) sound('thud', n.pos, 1.8, .4); } }
      else n.pos = mad(n.pos, n.vel, dt);
      const g = floorAt(n.pos[0], n.pos[2], n.pos[1] + .3); if (n.pos[1] < g + .07) { n.pos[1] = g + .07; n.down = n.down || n.age; if (n.vel[1] < 0) n.vel[1] *= -.35; n.vel[0] *= .8; n.vel[2] *= .8; }
      if (n.age > 5 || (n.down && n.age - n.down > (n.type === 'boom' ? .75 : n.type === 'duck' ? .9 : .12))) { this[n.type](n); return false; }
      if (n.type === 'boom' && Math.random() < dt * 40) m.dots.push({ p: add(n.pos, [0, .12, 0]), v: [0, .6, 0], life: .3, age: 0, size: .06, c: [1, .8, .3], glow: 1 });
      return true;
    });
    this.more(dt); this.walls = this.walls.filter(w => { w.age += dt; if (w.age < 18) return true; w.solids.forEach(dropSolid); return w.age < 18.6; });
    this.cages = this.cages.filter(c => (c.age += dt) < 6.6);
    for (const s of this.storms) { s.age += dt; while (s.sent < 34 && s.age > .35 + s.sent * .042) { const a = s.rnd() * TAU, d = Math.sqrt(s.rnd()) * 4.2, to = [s.at[0] + Math.cos(a) * d, 0, s.at[2] + Math.sin(a) * d]; s.sent++; to[1] = floorAt(to[0], to[2], s.at[1] + 9); this.arrows.push({ to, from: add(to, [6 + s.rnd() * 2, 26, -5]), t: 0, age: 0, owner: s.owner, tilt: [s.rnd() * 10, s.rnd() * 360] }); if (s.sent % 5 === 0) sound('whoosh', to, 1 + Math.random() * .4, .5); } }
    this.storms = this.storms.filter(s => s.sent < 34);
    this.arrows = this.arrows.filter(a => {
      if (a.t < 1) { a.t += dt * 1.9; if (a.t >= 1) { m.puff(a.to, [.8, .74, .62], .07, 1.6); sound('step', a.to, 1.7, .35); for (const f of m.fighters) if (f.alive && f.landed && harms(m, a.owner, f)) { const p = f.aimPoint(); if (Math.hypot(p[0] - a.to[0], p[2] - a.to[2]) < .85 && Math.abs(p[1] - a.to[1]) < 2.4) { if (m.hosting) m.hurt(f, 17, p, [0, -6, 0], 1, a.owner); if (Math.random() < .3) f.flop && f.flop(.5); } } } }
      return (a.age += dt) < 6;
    });
  }

  /* Everyone near a bang gets thrown about. */
  boom(n) { this.burst(n.pos, n.owner, 6.5, 92); }
  duck(n) { sound('quack', n.pos, 1.5, 1.2); this.burst(n.pos, n.owner, 4, 46); }
  pop(n) { this.burst(n.pos, n.owner, 3.8, 48); }
  toast(n) { this.burst(n.pos, n.owner, 2.8, 26); }
  /* A bang: p, who did it, how far it reaches, and how much it hurts in the middle */
  burst(at, owner, R, damage) {
    const m = this.m, n = { pos: at, owner }; sound('Shotgun2', n.pos, .5, 1.6); sound('thud', n.pos, .5, 1.4); m.noise = { p: n.pos, at: m.now }; m.shake(n.pos, 1);
    for (let k = 0; k < 46; k++) { const v = norm([Math.random() - .5, Math.random() * .8, Math.random() - .5]); m.dots.push({ p: mad(n.pos, v, .3), v: mul(v, 3 + Math.random() * 9), life: .35 + Math.random() * .55, age: 0, size: .25 + Math.random() * .6, c: pick([[1, .75, .25], [1, .45, .15], [.35, .33, .36], [1, .93, .6]]), glow: k % 3 ? 1 : 0, g: 2 }); }
    m.toys.blast(n.pos, R * .7); if (m.cars) m.cars.blast(n.pos, R + 1.5, damage, n.owner); m.show.word('boom', n.pos, 2); m.show.lamps.flash(add(n.pos, [0, .8, 0]), [7, 3.6, 1.2], 19, .5);
    for (const f of m.fighters) { if (!f.alive) continue; const p = f.aimPoint(), d = sub(p, n.pos), l = len(d); if (l > R || castWorld(add(n.pos, [0, .3, 0]), norm(add(d, [0, -.3, 0])), l - .5)) continue; const k = 1 - l / R, foe = harms(m, n.owner, f), push = mul(norm(add(d, [0, l * .5 + .6, 0])), 90 * k + 10); if (f.flop) f.flop(.7 + k * .7, push); if (m.hosting && (foe || f === n.owner)) m.hurt(f, damage * k * (foe ? 1 : .4), p, [0, 0, 0], 1, n.owner); }
    if (m.giant) m.giant.blast(n.pos, R, damage, n.owner);
  }
  /* Five stone slabs burst out of the ground, side on to the throw. */
  wall(n) {
    const f = norm(flat(len(flat(sub(n.pos, n.owner.aimPoint()))) > .4 ? flat(sub(n.pos, n.owner.aimPoint())) : [0, 0, 1])), r = [f[2], 0, -f[0]], yaw = Math.atan2(f[0], f[2]), w = { age: 0, slabs: [], solids: [] }; sound('slam', n.pos, 1.3, .9); this.m.shake(n.pos, .4);
    for (let k = -2; k <= 2; k++) { const a = yaw + k * -.16, p = add(add(n.pos, mul(r, k * 1.42)), mul(f, k * k * -.16)); p[1] = floorAt(p[0], p[2], n.pos[1] + 1.2) - .25; w.slabs.push({ p, yaw: a, late: Math.abs(k) * .05 }); w.solids.push(addSolid({ kind: 'box', p: [p[0], p[1] + 1.55, p[2]], h: [.75, 1.6, .28], c: Math.cos(a), s: Math.sin(a), r: .82, seen: 0 })); for (let q = 0; q < 5; q++) this.m.puff(add(p, [0, .3, 0]), [.62, .55, .42], .16, 3.2); }
    this.walls.push(w);
  }
  /* A cage drops on whoever is there. They can shoot, and be shot, but not leave. */
  cage(n) { const g = floorAt(n.pos[0], n.pos[2], n.pos[1] + .5); this.cages.push({ p: [n.pos[0], g, n.pos[2]], age: 0, owner: n.owner, caught: null }); sound('slam', n.pos, 1.7, .8); this.m.shake(n.pos, .3); }
  /* A tower shoots up out of the ground and takes whoever is standing there with it. It's a good place to climb, too. */
  tower(n) {
    const g = floorAt(n.pos[0], n.pos[2], n.pos[1] + .5), p = [n.pos[0], g - .1, n.pos[2]]; this.towers.push({ p, age: 0, top: g, solid: addSolid({ kind: 'cyl', p: [p[0], p[1] + .05, p[2]], h: [TOWER.r, .05, TOWER.r], c: 1, s: 0, r: TOWER.r, seen: 0 }) }); sound('slam', n.pos, .9, 1.1); this.m.shake(n.pos, .7);
    for (let k = 0; k < 26; k++) { const a = Math.random() * TAU; this.m.puff(add(p, [Math.cos(a) * 1.6, .3, Math.sin(a) * 1.6]), [.66, .6, .5], .3, 4); }
  }
  /* Something hard on your back, for when they're behind you */
  back(f) { f.backed = this.m.now + BACKED; sound('clang', f.isPlayer ? null : f.root, 1.5, .5); sound('bless', f.isPlayer ? null : f.root, 1.6, .4); }
  push(n) { this.fields.push({ p: [...n.pos], age: 0, beat: 0, owner: n.owner }); sound('whoosh', n.pos, .7, 1); }
  pull(n) { this.holes.push({ p: add(n.pos, [0, 1.3, 0]), age: 0, owner: n.owner }); sound('hole', n.pos, 1, 1.5); }
  strike(n) { const r = seeded(n.id), a = r() * TAU; this.raids.push({ at: [...n.pos], age: 0, sent: 0, owner: n.owner, rnd: r, d: [Math.cos(a), 0, Math.sin(a)] }); sound('siren', n.pos, 1, 1.5); if (n.owner && n.owner.squad && this.m.player && len(sub(n.pos, this.m.player.pos)) < 16) this.m.say('Airstrike!', 1.6); }
  /* Everything above that goes on for a while */
  more(dt) {
    const m = this.m, each = (c, r, f) => { for (const q of m.fighters) if (q.alive && !(q.ride && q.ride.whale) && q.how !== 6) { const p = q.aimPoint(), d = sub(p, c), l = len(d); if (l < r) f(q, d, l); } };
    this.towers = this.towers.filter(w => {
      const was = w.top, s = w.solid; w.age += dt; const u = w.age / TOWER.up, k = w.age > TOWER.lasts ? 1 - (w.age - TOWER.lasts) / .9 : u < 1 ? 1 - (1 - u) ** 2 : 1; if (k <= 0) { dropSolid(s); return false; } w.top = w.p[1] + .1 + TOWER.h * k; w.k = k; s.h[1] = Math.max(.05, (w.top - w.p[1]) / 2); s.p[1] = w.p[1] + s.h[1];
      if (w.top > was) for (const f of m.fighters) { if (!f.alive || f.ride) continue; const q = f.root || f.pos, feet = f.root ? q[1] - .99 : q[1]; if (Math.hypot(q[0] - w.p[0], q[2] - w.p[2]) > TOWER.r + .2 || feet > w.top + .1 || feet < was - 1.2) continue; const up = w.top - feet; q[1] += up; if (f.p) for (const j of f.p) j[1] += up; if (u >= 1 && f.isPlayer) { f.fallSpeed = 3; f.bounced = .5; } else if (u >= 1 && f.vel) f.vel[1] = 3; } // going up!
      return true;
    });
    this.fields = this.fields.filter(w => {
      w.age += dt; if (w.age >= w.beat * FIELD.every) { w.beat++; sound('thoomp', w.p, 1.3, 1.1); m.blasts.push({ p: w.p, age: 0, r: FIELD.r, dust: true }); each(add(w.p, [0, .8, 0]), FIELD.r, (f, d, l) => { if (!harms(m, w.owner, f)) return; const k = 1 - l / FIELD.r, o = norm(add(flat(d), [1e-3, 0, 0])); if (m.hosting) m.hurt(f, 4, f.aimPoint(), [0, 0, 0], 1, w.owner); if (f.alive) hurl(f, add(mul(o, 8 + 6 * k), [0, 5 + 3 * k, 0])); }); if (m.cars) m.cars.shove(w.p, FIELD.r + 1.5, 8, 4); }
      return w.age < FIELD.lasts;
    });
    this.holes = this.holes.filter(w => {
      w.age += dt; const last = w.age >= HOLE.lasts; each(w.p, last ? 3.6 : HOLE.r, (f, d, l) => {
        if (!harms(m, w.owner, f)) return; if (last) { if (m.hosting) m.hurt(f, HOLE.damage * (1 - l / 5), f.aimPoint(), [0, 0, 0], 1, w.owner); if (f.alive) hurl(f, [(Math.random() - .5) * 12, 9, (Math.random() - .5) * 12]); return; }
        const pull = 34 * (1 - l / HOLE.r) + 7, n = mul(d, -1 / (l || 1)); if (f.isPlayer) { if (!f.ride) f.shove = mad(f.shove, flat(n), pull * dt * (vr.on ? .7 : 1.15)); } else if (!f.puppet) { f.vel[0] += n[0] * pull * dt; f.vel[2] += n[2] * pull * dt; f.stagger = Math.max(f.stagger, .75); for (const v of f.v) for (let a = 0; a < 3; a++) v[a] += n[a] * pull * .8 * dt; }
      });
      if (!last) { for (const g of m.guns) if (!g.holder) { const d = sub(w.p, g.pos), l = len(d); if (l < HOLE.r) { g.still = false; g.vel = mad(g.vel, d, (26 / (l + 1)) * dt); g.vel[1] += 7 * dt; } } for (const l of m.loot) { const d = sub(w.p, l.pos), r = len(d); if (r < HOLE.r) l.pos = add(l.pos, mul(flat(d), dt * 1.6 / (r + .5))); } if (m.cars) m.cars.shove(w.p, HOLE.r, -13 * dt, 0); }
      else { sound('thoomp', w.p, .7, 1.4); sound('cannon', w.p, 1.4, .8); m.blasts.push({ p: add(w.p, [0, -1, 0]), age: 0, r: 7 }); m.shake(w.p, .8); m.show.lamps.flash(w.p, [3.5, 1.2, 5], 16, .5); m.toys.blast(w.p, 3.4); for (let k = 0; k < 40; k++) { const v = norm([Math.random() - .5, Math.random() - .3, Math.random() - .5]); m.dots.push({ p: [...w.p], v: mul(v, 5 + Math.random() * 9), life: .6 + Math.random() * .4, age: 0, size: .3 + Math.random() * .4, c: k % 2 ? [.75, .3, 1] : [1, .5, .85], glow: 1, g: 2 }); } }
      return !last;
    });
    this.raids = this.raids.filter(w => {
      w.age += dt; while (w.sent < RAID.bombs && w.age > RAID.wait + w.sent * .15) { const k = w.sent++ - (RAID.bombs - 1) / 2, x = k * 2.1 + (w.rnd() - .5) * 1.5, z = (w.rnd() - .5) * 5.5, to = add(w.at, [w.d[0] * x - w.d[2] * z, 0, w.d[2] * x + w.d[0] * z]); to[1] = floorAt(to[0], to[2], w.at[1] + 14); this.bombs.push({ to, from: add(to, [w.d[0] * -16, 46, w.d[2] * -16]), t: 0, owner: w.owner }); if (w.sent % 2) sound('whistle', to, .9 + w.rnd() * .3, 1.2); }
      return w.sent < RAID.bombs;
    });
    this.bombs = this.bombs.filter(b => { b.t += dt / .95; if (b.t < 1) return true; this.burst(b.to, b.owner, RAID.reach, RAID.damage); return false; });
  }
  arrow(n) { this.storms.push({ at: [...n.pos], age: 0, sent: 0, owner: n.owner, rnd: seeded(n.id) }); sound('whoosh', n.pos, .8, .8); }

  /* Keeps people in or out of cages. Changes p. */
  hold(f, p) {
    for (const c of this.cages) {
      if (c.age < .28 || c.age > 6) continue; const dx = p[0] - c.p[0], dz = p[2] - c.p[2], d = Math.hypot(dx, dz); if (Math.abs(p[1] - c.p[1]) > 3.2 || d > CAGE.r + .6) continue;
      if (!c.caught) c.caught = new Set(); if (!c.done) { c.done = true; for (const g of this.m.fighters) { const q = g.root || g.pos; if (g.alive && Math.hypot(q[0] - c.p[0], q[2] - c.p[2]) < CAGE.r - .1) c.caught.add(g); } }
      const inside = c.caught.has(f), edge = inside ? CAGE.r - .36 : CAGE.r + .36; if (inside ? d > edge : d < edge) { const k = edge / (d || 1e-3); p[0] = c.p[0] + dx * k; p[2] = c.p[2] + dz * k; }
    }
  }
  scene(out) {
    const M = meshes.items, put_ = (mesh, p, q, extra) => out.solids.push({ mesh, m: m4(p, q), ...extra });
    for (const n of this.flying) { if (n.type === 'rocket') { put_(M.rocket, n.pos, qmul(qlook(n.vel), qeuler(0, 0, n.spin * .5))); out.lights.push({ p: n.pos, r: 9, c: [2.6, 1.4, .5] }); } else put_(M[n.type], n.pos, qeuler(n.spin, n.spin * .6, 0)); }
    for (const w of this.walls) for (const s of w.slabs) { const k = sat((w.age - s.late) * 6), e = k < 1 ? k * (2 - k) * 1.06 : 1, sink = w.age > 18 ? (w.age - 18) / .6 : 0; put_(M.slab, [s.p[0], s.p[1] - 3.2 * (1 - e + sink), s.p[2]], qaxis([0, 1, 0], s.yaw)); }
    for (const w of this.towers) put_(M.towerUp, [w.p[0], w.top - TOWER.h, w.p[2]], [0, 0, 0, 1]);
    const t = app.time, ring = (p, r, c, a, w = .12) => { for (let k = 0; k < 28; k++) { const u = k / 28 * TAU, v = (k + 1) / 28 * TAU; out.lines.push({ a: add(p, [Math.cos(u) * r, 0, Math.sin(u) * r]), b: add(p, [Math.cos(v) * r, 0, Math.sin(v) * r]), c, a0: a, a1: a, w, tube: true }); } };
    for (const w of this.fields) { const k = sat((FIELD.lasts - w.age) * 3) * sat(w.age * 6), u = (w.age / FIELD.every) % 1; put_(M.push, add(w.p, [0, .5 + Math.sin(t * 6) * .1, 0]), qeuler(t * 200, t * 260, 0), {}); for (const y of [.15, 1.1, 2]) ring(add(w.p, [0, y, 0]), FIELD.r * Math.sqrt(1 - (y / 5) ** 2), [1, .75, .25], .5 * k); ring(add(w.p, [0, .3, 0]), FIELD.r * u, [1, .9, .55], (1 - u) * .8 * k, .3); out.lights.push({ p: add(w.p, [0, .8, 0]), r: 9, c: mul([2.2, 1.5, .5], k) }); }
    for (const w of this.holes) { const k = sat(w.age * 4), s = (1.1 + Math.sin(t * 31) * .06) * k * (1 + w.age * .35); out.solids.push({ mesh: M.blackBall, m: m4(w.p, [0, 0, 0, 1], s), noShadow: true }); for (let j = 0; j < 3; j++) { const q = qeuler(24 + j * 50, t * (200 + j * 90), j * 40); let was = null; for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU, p = add(w.p, qrot(q, [Math.cos(a) * s * (1.05 + j * .28), 0, Math.sin(a) * s * (1.05 + j * .28)])); if (was) out.lines.push({ a: was, b: p, c: j % 2 ? [1, .45, .9] : [.65, .35, 1], a0: .85 * k, a1: .85 * k, w: .09, tube: true }); was = p; } }
      for (let j = 0; j < 26; j++) { const u = (t * .9 + j * .137) % 1, a = j * 2.4 + u * 3, r = HOLE.r * .75 * (1 - u), h = Math.sin(j * 5.1) * 2.4 * (1 - u); out.dots.push({ p: add(w.p, [Math.cos(a) * r, h, Math.sin(a) * r]), size: .16 + .2 * (1 - u), c: [.8, .5, 1], a: u * .9 * k, glow: 1 }); } out.lights.push({ p: w.p, r: 11, c: mul([1.6, .6, 2.4], k) }); }
    for (const w of this.raids) { const k = .6 + .4 * Math.sin(t * 16); for (const r of [1.4, 4.4, 7.4]) ring(add(w.at, [0, .16, 0]), r, [1, .16, .1], .85 * k, .2); out.lines.push({ a: w.at, b: add(w.at, [0, 45, 0]), c: [1, .2, .12], a0: .7 * k, a1: 0, w: .5, tube: true }); for (const a of [0, 1, 2, 3]) { const u = a * Math.PI / 2 + t; out.lines.push({ a: add(w.at, [Math.cos(u) * 7.4, .16, Math.sin(u) * 7.4]), b: add(w.at, [Math.cos(u) * 4.4, .16, Math.sin(u) * 4.4]), c: [1, .16, .1], a0: .9 * k, a1: .9 * k, w: .2, tube: true }); } }
    for (const b of this.bombs) { const p = mix3(b.from, b.to, b.t), q = qlook(norm(sub(b.to, b.from))); put_(M.rocket, p, qmul(q, qeuler(0, 0, b.t * 300))); const m = out.solids[out.solids.length - 1].m; for (let k = 0; k < 11; k++) if (k % 4 < 3) m[k] *= 2.1; out.lines.push({ a: p, b: mad(p, norm(sub(b.from, b.to)), 3.2), c: [1, .6, .25], a0: .7, a1: 0, w: .3, tube: true }); }
    for (const f of this.m.fighters) if (f.backed > this.m.now && f.alive && !(f.isPlayer && (vr.on || !f.third || f.boomed < .95))) { const w = f.isPlayer ? f.double : f; if (!w) continue; const z = sizeOf(f), a = shellAt(f, w), k = (f.backed - this.m.now < 3 && Math.sin(t * 18) > 0 ? .4 : 1) * (f.isPlayer ? .62 : 1); out.solids.push({ mesh: M.shell, m: m4(a.p, a.q, z * (f.isPlayer ? .62 : 1)), tint: [k, k, k * 1.1], noShadow: true }); }
    for (const c of this.cages) { const k = sat(c.age / .24), up = c.age > 6 ? (c.age - 6) * 30 : 0; put_(M.cageTrap, add(c.p, [0, 9 * (1 - k * k) + up, 0]), [0, 0, 0, 1]); }
    for (const a of this.arrows) { const t = Math.min(1, a.t), p = mix3(a.from, a.to, t), d = norm(sub(a.from, a.to)); put_(M.arrowShaft, add(p, mul(d, .3)), qmul(qfrom([0, 1, 0], d), qeuler(0, a.tilt[1], 0)), { noShadow: true }); }
  }
}

/* Where the shell on somebody's back is. w: the body to hang it on (yours, when you see yourself from behind). */
function shellAt(f, w) { const z = sizeOf(f), c = w ? scaled(w, w.p[CHEST]) : add(f.pos, [0, 1.15 * z, 0]), yaw = w ? w.yaw : f.body.yaw, b = [-Math.sin(yaw), 0, -Math.cos(yaw)]; return { p: add(mad(c, b, .27 * z), [0, .08 * z, 0]), n: b, q: qlook(b) }; }
/* ---------------- things that stop bullets ----------------
   Pans, riot shields and the shell on your back. Gives back where a line first meets one: { t, n, what }. */
function guardHit(f, o, d, max) {
  const c = f.aimPoint(), to = sub(c, o), m = dot(to, d); if (m < -1.6 || dot(to, to) - m * m > 3) return null; let best = null; const now = app.match ? app.match.now : 0;
  const plate = (p, n, u, w, h, what) => { const k = dot(d, n); if (Math.abs(k) < .06) return; const t = dot(sub(p, o), n) / k; if (t <= 0 || t >= (best ? best.t : max)) return; const q = sub(mad(o, d, t), p); if (Math.abs(dot(q, u)) > h || Math.abs(dot(q, cross(u, n))) > w) return; best = { t, n: k > 0 ? mul(n, -1) : n, what }; };
  for (const g of [f.gun, f.off]) if (g && g.guard && !f.air) plate(add(g.pos, qrot(g.rot, g.guard.at)), qrot(g.rot, [0, 0, 1]), qrot(g.rot, [0, 1, 0]), g.guard.w, g.guard.h, g.type);
  if (f.backed > now) { const a = shellAt(f, f.isPlayer ? (f.third ? f.double : null) : f); if (dot(d, a.n) < 0) plate(a.p, a.n, [0, 1, 0], .6 * sizeOf(f), .64 * sizeOf(f), 'back'); }
  return best;
}
/* Clang! The gun flies out of their hands. */
function disarm(f, m, dir) {
  if (!f.alive || !f.gun || f.gun.bare || f.big || f.puppet) return false; const g = f.off && Math.random() < .5 ? f.off : f.gun, n = norm(flat(dir)); g.drop([n[0] * 5 + (Math.random() - .5) * 3, 5.5, n[2] * 5 + (Math.random() - .5) * 3]); g.lit = true; f.down_ = (f.down_ || 0) + 1; f.unarmed = m.now;
  sound('clang', f.isPlayer ? null : g.pos, 1.3, .7); m.show.word('yoink', g.pos, 1.2); if (f.isPlayer) { m.say('Disarmed!', 1.4); buzz(160, 1); } return true;
}

/* ---------------- a gun on your back ----------------
   f.slung is the one gun on somebody's back. This puts it (and any guns put away for a fist fight) flat against the shoulder blades, wherever the body has got to. */
function wearBack(f) {
  const bones = f.isPlayer && f.third && f.double ? f.double.bones : f.bones; if (!bones || (!f.slung && !f.stowed)) return; const o = BONE.chest * 16, M = bones, at = v => [0, 1, 2].map(a => M[o + a] * v[0] + M[o + 4 + a] * v[1] + M[o + 8 + a] * v[2] + M[o + 12 + a]), way = v => norm(sub(at(v), at([0, 0, 0])));
  const lay = (g, s, z) => { if (!g || g.bare) return; const d = [-.56 * s, .83, 0], up = [.83 * s, .56, 0], long = Math.min(g.tip || .4, 1), Z = way(d), Y_ = way(up), size = len([M[o], M[o + 1], M[o + 2]]); g.pos = at(add([0, 1.27, z], mul(d, -long * .38))); g.rot = qbasis(cross(Y_, Z), Y_, Z); if (!size) g.pos = f.pos || f.root; };
  const deep = f.human ? -.33 : -.185; lay(f.slung, 1, deep); if (f.stowed) f.stowed.forEach((g, k) => lay(g, k ? -1 : 1, (f.slung ? deep - .065 : deep) - k * .05));
}
/* What a friend has on their back */
function wearSlung(match, f, code) {
  const box = { gun: null, off: null, root: f.root, alive: true }, was = f.slung; if (code === (was ? gunCode({ gun: was, off: null }) : '')) return; if (was) { const k = match.guns.indexOf(was); if (k >= 0) match.guns.splice(k, 1); f.slung = null; } if (!code) return;
  wearGuns(match, box, code); const g = box.gun; if (!g) return; g.holder = f; f.slung = g;
}
