// WHAT CAN BE SEEN FROM HERE. A building with four floors is a lot to draw, and most of it is behind walls. Its model is sorted by pieces (one wing on one floor,
// a staircase, the street ...), and its level file says for every metre of every floor which pieces can be in sight from there. Only those are drawn.
const bytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
export class Pieces {
  constructor(level, group) {
    const s = level.see; this.g = level.gloom; this.maps = s.floors.map(b => new Uint32Array(bytes(b).buffer)); this.all = 2 ** s.zones.length - 1; this.floor = s.zones.map(z => /\d$/.test(z) ? +z.slice(-1) : -1); this.mask = this.k = -1; this.l = group.children.filter(o => o.zones);
    // three.js can draw several stretches of one model in one go. It calls that a "batched mesh"; all it needs to know is where each stretch starts and how long it is
    for (const o of this.l) { const n = o.zones.length / 2; o.isBatchedMesh = true; o._multiDrawStarts = new Int32Array(n); o._multiDrawCounts = new Int32Array(n); o._multiDrawCount = 0; } this.show(this.all, 0); }
  // the pieces on your own floor first: what is near covers up what is far away
  show(mask, k) {
    if (mask === this.mask && k === this.k) return; this.mask = mask; this.k = k; for (const o of this.l) {
      const Z = o.zones, size = o.geometry.index.array.BYTES_PER_ELEMENT, A = o._multiDrawStarts, C = o._multiDrawCounts; let c = 0, end = -1; for (const own of [true, false]) for (let i = 0; i < Z.length; i += 2) { if ((this.floor[i / 2] === k) !== own || !Z[i + 1] || !(mask >>> i / 2 & 1)) continue; if (c && end === Z[i]) C[c - 1] += Z[i + 1]; else { A[c] = Z[i] * size; C[c++] = Z[i + 1]; } end = Z[i] + Z[i + 1]; }
      o._multiDrawCount = c; o.visible = c > 0; } }
  // x, z: your eyes; y: your feet. In a lift you may be between two floors
  look(world, x, z, y) {
    const g = this.g, i = Math.floor(x - g.x0), j = Math.floor(z - g.z0), k = world.deck(x, z, y); if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) { this.show(this.all, k); return; } const n = j * g.nx + i; let m = this.maps[k][n]; const l = world.lift(x, z); if (l) for (let f = 0; f < this.maps.length; f++) if (Math.abs(l.H[f] - l.y) < 3.7) m |= this.maps[f][n]; this.show((m >>> 0) || this.all, k); }
}
