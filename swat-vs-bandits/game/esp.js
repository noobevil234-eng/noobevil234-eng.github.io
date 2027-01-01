// OWNER POWERS (staffmenu.js Powers, the owner only; both off each time the game is opened, and only while the database says this headset is the owner):
//   ESP: a marker over everybody else, seen through walls, drawn only in the owner's own game. SWAT blue, bandits orange; in TTT and Run Hide Fight all of them
//        white, so it shows where people are and not their secret part. Twenty markers with one shared picture each: cheap enough for the Quest.
//   Aim help (player.js bang): a shot goes to the nearest enemy you can see within 12 degrees of where the gun points. The gun and your view are never turned.
import * as THREE from 'three';
const SIZE = 64, COLORS = { 0: '#4f9bff', 1: '#ff8a2a', n: '#f3f0dc' }, N = 24, a1 = new THREE.Vector3();
function mark(color) {
  const c = document.createElement('canvas'); c.width = c.height = SIZE; const g = c.getContext('2d'); g.lineWidth = 6; g.strokeStyle = '#101a17'; g.fillStyle = color;
  g.beginPath(); g.moveTo(32, 6); g.lineTo(54, 30); g.lineTo(32, 54); g.lineTo(10, 30); g.closePath(); g.stroke(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, fog: false });
}
export const owner = G => !!(G.staff && G.staff.role === 'owner');
export class Esp {
  constructor(G) { this.G = G; this.mats = {}; for (const k in COLORS) this.mats[k] = mark(COLORS[k]); this.list = []; this.group = new THREE.Group(); G.scene.add(this.group);
    for (let i = 0; i < N; i++) { const s = new THREE.Sprite(this.mats.n); s.renderOrder = 999; s.visible = false; s.frustumCulled = false; this.group.add(s); this.list.push(s); } }
  update() {
    const G = this.G, P = G.player, on = owner(G) && G.staff.esp && P && P.playing && !(G.hall && G.hall.on); let n = 0;
    if (on) { const secret = G.match && G.match.secret && G.match.secret(), eye = G.rig.head;
      for (const b of G.bodies()) { if (b === P || b.dead || !b.av || n >= N) continue; const s = this.list[n++], at = a1.copy(b.av.headJ); at.y += .38; s.position.copy(at); s.material = this.mats[secret || b.team > 1 ? 'n' : b.team]; const d = Math.max(1, at.distanceTo(eye)); s.scale.setScalar(.018 * d + .12); s.visible = true; } }
    for (let i = n; i < N; i++) this.list[i].visible = false; }
}
// aim help: the direction a shot from p along d should take, or d itself
export function aim(G, s, p, d) {
  if (!owner(G) || !G.staff.aim || s !== G.player) return d; let best = null, bc = Math.cos(12 * Math.PI / 180);
  for (const b of G.bodies()) { if (b === s || b.dead || !b.av || !G.modes.foe(s, b)) continue; for (const t of [b.av.neck.clone().lerp(b.av.hips, .3), b.av.neck.clone(), b.av.headJ.clone()]) { const v = t.clone().sub(p), l = v.length(); if (l < .3 || l > 120) continue; v.divideScalar(l); if (!G.world.sees(p, t)) continue; const c = v.dot(d); if (c > bc) { bc = c; best = v; } break; } }
  return best || d; }
