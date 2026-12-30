// SCENE SETUP of the two objective modes: VIP Extraction and Hostage Rescue.
//
// Everything that differs from map to map is in this one table, so a new map only needs a new entry (see MODES.md for a walk-through).
// All positions are metres on the ground: x to the left when you look along +z, z towards the SWAT base. Angles are in radians, 0 looks along +z.
//
//   fence        warm-up and preparation: nobody gets past the two lines z = fence and z = -fence. They run through the doors of the two bases.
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
  city: {
    fence: 34,
    vip: {
      sharp: [1.25, .72],
      zones: [
        { kind: 'van', box: [18.9, 21.2, -27.6, -22.6], at: [22.5, -25.1], turn: Math.PI },
        { kind: 'heli', box: [-16, -10, -33.4, -28.8], at: [-13, -31.1], turn: Math.PI / 2, high: 17 },
        { kind: 'gate', box: [-24.2, -20.6, -26.6, -21.6], at: [-23.6, -24.1], turn: Math.PI / 2 }
      ]
    },
    hostage: {
      sharp: [1.0, .92],
      zones: [
        { kind: 'van', box: [-21.2, -18.9, 22.6, 27.6], at: [-22.5, 25.1], turn: 0 },
        { kind: 'heli', box: [10, 16, 28.8, 33.4], at: [13, 31.1], turn: -Math.PI / 2, high: 17 },
        { kind: 'gate', box: [20.6, 24.2, 21.6, 26.6], at: [23.6, 24.1], turn: -Math.PI / 2 }
      ],
      rooms: [
        { at: [-4.2, -37.6], face: 1.2 },        // the front hall of the bandits' warehouse
        { at: [-4.3, -47.3], face: 1.57 },       // behind the crates in the middle of it
        { at: [12.6, -48.0], face: -.6 },        // the far corner of the yard
        { at: [16.4, -6.6], face: -.8 }          // the burnt-out shop half way
      ]
    }
  },
  subway: {
    fence: 35.3,
    vip: {
      sharp: [1.35, .66],
      zones: [
        { kind: 'rail', box: [-3.3, .7, -30.2, -24.6], at: [2.25, -24.7], turn: Math.PI },
        { kind: 'hoist', box: [6.4, 9.9, -25.4, -19.6], at: [8.2, -22.6], turn: 0, high: 3.4 },
        { kind: 'gate', box: [-17.7, -15.1, -19.9, -17.35], at: [-16.4, -18], turn: Math.PI }
      ]
    },
    hostage: {
      sharp: [1.6, .62],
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
  }
};
