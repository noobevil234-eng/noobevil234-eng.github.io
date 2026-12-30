// SCENE SETUP of the two objective modes: VIP Extraction and Hostage Rescue.
//
// Everything that differs from map to map is in this one table, so a new map only needs a new entry (see MODES.md for a walk-through).
// All positions are metres on the ground: x to the left when you look along +z, z towards the SWAT base. Angles are in radians, 0 looks along +z.
//
//   fence        warm-up and preparation: nobody gets past the two lines z = fence and z = -fence. They run through the doors of the two bases.
//   field        [x, x, z, z]: the modes without two sides (TTT) spread people and guns over this part of the map. Without it: everywhere. rhf.field: the same for Run Hide Fight only.
//   rhf          Run Hide Fight: wait = seconds until the police come, sharp = how good the computer players are, [killer, police], things = how many things lie about
//   ttt          guns = how many guns lie about
//   spawn        optional: { attack: [[x, z, angle], ...], defend: [...] }. Without it both teams start where the level file says.
//   vip          zones: where the VIP can be picked up. They lie on the defenders' half. Every round two of them, chosen by luck, are open.
//                sharp: how good the computer players are, [attackers, defenders], 1 being normal. It keeps the two sides about even on this map
//   hostage      zones: where the hostage can be picked up. They lie on the attackers' half. Again two of them are open.
//                rooms: where the hostage can be kept, one of them each round: at = [x, z], face = which way he looks.
//
// One zone:
//   kind         'van' an armoured van, 'rail' the same van on rail wheels, 'heli' a helicopter with a rope, 'hoist' a rope through the ceiling,
//                'gate' an evacuation gate in a wall
//   box          [x from, x to, z from, z to]: the VIP or the hostage has to stay in here for five seconds
//   at, turn     where the vehicle or the gate stands, and which way it looks. A gate is pushed back against the wall behind it by itself
//   high         helicopter and hoist: how high above the ground the rope starts
export const SITES = {
  // The tunnels under the city lie 4.4 metres down: a third number in a room, and y in a zone, say so
  city: {
    fence: 34, field: [-45, 45, -33, 33], ttt: { guns: 36 }, rhf: { wait: 178, sharp: [.80, .78], field: [-37, 37, -33, 33], things: 84 },
    vip: {
      sharp: [1.47, .64],
      zones: [
        { kind: 'van', box: [18.9, 21.2, -27.6, -22.6], at: [22.5, -25.1], turn: Math.PI },
        { kind: 'heli', box: [37.6, 43.2, -31.6, -27.0], at: [40.4, -29.3], turn: Math.PI / 2, high: 17 },
        { kind: 'gate', box: [-24.2, -20.6, -26.6, -21.6], at: [-23.6, -24.1], turn: Math.PI / 2 },
        { kind: 'van', box: [-40.7, -38.3, -14.4, -9.4], at: [-42.3, -11.9], turn: 0 }
      ]
    },
    hostage: {
      sharp: [1.29, .73],
      zones: [
        { kind: 'van', box: [-21.2, -18.9, 22.6, 27.6], at: [-22.5, 25.1], turn: 0 },
        { kind: 'heli', box: [-43.2, -37.6, 27.0, 31.6], at: [-40.4, 29.3], turn: -Math.PI / 2, high: 17 },
        { kind: 'gate', box: [20.6, 24.2, 21.6, 26.6], at: [23.6, 24.1], turn: -Math.PI / 2 },
        { kind: 'van', box: [38.3, 40.7, 9.4, 14.4], at: [42.3, 11.9], turn: Math.PI }
      ],
      rooms: [
        { at: [-4.2, -37.6], face: 1.2 },        // the front hall of the bandits' warehouse
        { at: [-4.3, -47.3], face: 1.57 },       // behind the crates in the middle of it
        { at: [12.6, -48.0], face: -.6 },        // the far corner of the yard
        { at: [16.4, -6.6], face: -.8 },         // the burnt-out shop half way
        { at: [-62.4, 1.9, -4.4], face: 1.9 },   // the cellar of the machine hall
        { at: [7.4, -4.8, -4.4], face: 2.6 }     // a side room of the tunnels, half way
      ]
    }
  },
  subway: {
    fence: 35.3, field: [-24, 24, -34, 34], rhf: { wait: 195, sharp: [.94, .75] },
    vip: {
      sharp: [1.95, .49],
      zones: [
        { kind: 'rail', box: [-3.3, .7, -30.2, -24.6], at: [2.25, -24.7], turn: Math.PI },
        { kind: 'hoist', box: [6.4, 9.9, -25.4, -19.6], at: [8.2, -22.6], turn: 0, high: 3.4 },
        { kind: 'gate', box: [-17.7, -15.1, -19.9, -17.35], at: [-16.4, -18], turn: Math.PI }
      ]
    },
    hostage: {
      sharp: [1.51, .66],
      zones: [
        { kind: 'rail', box: [-.7, 3.3, 24.6, 30.2], at: [-2.25, 24.7], turn: 0 },
        { kind: 'hoist', box: [-9.9, -6.4, 19.6, 25.4], at: [-8.2, 22.6], turn: 0, high: 3.4 },
        { kind: 'gate', box: [-17.7, -15.1, 17.35, 19.9], at: [-16.4, 18], turn: 0 }
      ],
      rooms: [
        { at: [19.6, -11.2], face: -1.9 },       // the staff room behind the ticket hall
        { at: [-17.3, -20.4], face: 1.57 },      // the bandits' store
        { at: [-2.25, -22.9], face: 0 },         // the rear end of the parked train
        { at: [-17.4, -11.0], face: .9 }         // the pump room
      ]
    }
  },
  // floors above each other: every place also says how high it lies, y in a zone and the third number of a room
  office: {
    fence: 22.2, field: [-20, 20, -22, 22], rhf: { wait: 235, sharp: [1.06, .62] },
    vip: {
      sharp: [2.16, .44],
      zones: [
        { kind: 'hoist', box: [-9.6, -6.0, 14.7, 17.3], at: [-7.8, 16], turn: 0, high: 3, y: 10.8 },       // the corner office on the fourth floor
        { kind: 'gate', box: [-2.4, .4, -21.9, -20.1], at: [-1, -21.2], turn: 0, y: 7.2 },                 // behind the cubicles on the third
        { kind: 'heli', box: [-6.5, -2.7, -.2, 2.2], at: [-3.55, 1], turn: Math.PI, high: 17, y: 10.8 }    // through the broken roof of the hall, at the top of the open stairs
      ]
    },
    hostage: {
      sharp: [1.42, .73],
      zones: [
        { kind: 'van', box: [-15.9, -13.2, 12.6, 17.4], at: [-17.2, 15], turn: 0, y: 0 },                  // in the street
        { kind: 'gate', box: [3.1, 5.8, 19.2, 21.9], at: [4.45, 21.2], turn: Math.PI, y: 3.6 },            // the end of the big room on the second floor
        { kind: 'hoist', box: [-6.1, -2.8, -18.6, -14.8], at: [-4.45, -16.7], turn: 0, high: 3, y: 0 }     // between the cubicles on the first
      ],
      rooms: [
        { at: [-10, -2.4, 7.2], face: .6 },      // the server room
        { at: [11.4, 20.4, 10.8], face: -2.4 },  // the corner office
        { at: [-10.3, 1.9, 10.8], face: 2.2 },   // the boss
        { at: [10.6, -20.6, 7.2], face: -.8 }    // the conference room
      ]
    }
  }
};
