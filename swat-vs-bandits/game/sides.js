// The two sides of the objective modes. The strike team is always the SWAT and the captors are always the bandits; at half-time the people change sides.
import * as THREE from 'three';
export const ATTACK = 0, DEFEND = 1, HOSTAGE = 2;                                       // the hostage belongs to nobody: a side of his own
// where the VIP's two smoke grenades hang, on the body in the pose it was made in
export const SMOKES = [.085, -.02].map(x => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-.08, .1, .05)).setPosition(x, 1.330, .188));
