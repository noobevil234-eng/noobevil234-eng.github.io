// Orders you shout with your own voice. The microphone of the voice chat is also this one's ear: other players hear you shout, and a computer-run enemy
// within six feet may do as he is told. What was said is worked out by hear.js on the headset itself; the rules are in orders.js; whether it works is up to the hub (match.js).
import { ORDERS, REACH, grammar, kindOf } from './orders.js';
const NEAR = 4.2, SURE = .85;                                                           // metres: from here on it is worth listening; how much of the talking has to be the order itself

export class Ear {
  constructor(G) { this.G = G; this.on = false; this.t = 0; this.was = null; this.marks = null; this.heard = 0; this.log = []; }
  // stream: what the voice chat sends as well
  async open(stream) {
    const c = this.G.snd.start(); if (this.on || !stream || !c || !c.audioWorklet || !window.Worker) return; this.on = true; try {
      const w = this.w = new Worker('game/hear.js'), ch = new MessageChannel(); w.onmessage = e => this.hear(e.data); w.onerror = () => { this.broken = true; }; w.postMessage({ port: ch.port1 }, [ch.port1]); const said = []; for (const k in ORDERS) for (const o of ORDERS[k]) for (const t of [o, o + ' ' + o, o + ' ' + o + ' ' + o]) if (kindOf(t)) said.push(t); w.postMessage({ map: grammar(), orders: said });
      await c.audioWorklet.addModule('game/mic.js'); this.src = c.createMediaStreamSource(stream); const n = this.node = new AudioWorkletNode(c, 'mic', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }); n.port.postMessage({ port: ch.port2 }, [ch.port2]); this.src.connect(n); n.connect(c.destination);                       // its output is silence: it only keeps the sound card asking for more
    } catch (e) { this.broken = true; console.warn('no voice orders', e); } }
  // enemy computer players nearby: how far, and are you behind their back?
  look() {
    const G = this.G, P = G.player, l = []; if (!P.playing || P.dead || G.match.phase || P.away) return l; const h = G.rig.head; for (const a of G.actors.values()) {
      if (!String(a.id).startsWith('bot') || a.team === P.team || a.dead || !a.av || a.meek || a.tied) continue; const m = P.av.hips, x = m.x - a.av.hips.x, z = m.z - a.av.hips.z, d = Math.min(Math.hypot(x, z), Math.hypot(h.x - a.pose.head.x, h.z - a.pose.head.z)); if (d > NEAR || Math.abs(h.y - a.av.headJ.y) > 1.8) continue; const y = a.pose.yaw, f = G.rig.facing(), ahead = (x * Math.sin(y) + z * Math.cos(y)) / Math.max(.01, d), aim = -(x * Math.sin(f) + z * Math.cos(f)) / Math.max(.01, d);
      l.push({ a, d, behind: ahead < -.25, aim, seen: d < .8 || G.world.sees(h, a.av.headJ) }); } return l; }
  update(dt) { this.t -= dt; if (this.t > 0) return; this.t = .15; const near = this.now = this.look(), close = near.length > 0; if (close !== this.was) { this.was = close; if (this.w) this.w.postMessage({ close }); } }
  hear(d) {
    if (d.ready || d.deaf) { this.state = d.ready ? 'ready' : 'deaf'; return; } if (d.start) { this.marks = this.look(); return; }                       // somebody starts to speak: who is close, and which way does he look?
    if (d.said !== undefined) { this.log.push([d.said, d.part, d.how]); if (this.log.length > 20) this.log.shift(); const k = d.part >= SURE ? kindOf(d.said) : null; if (k) this.shout(k); } else if (d.loud) this.shout('down'); }
  // an order was understood. Where he stood when you began to speak counts as well as where he is now
  shout(kind) {
    const l = new Map(); for (const m of [...(this.marks || []), ...this.look()]) { if (!m.seen || m.a.dead || m.a.meek) continue; const o = l.get(m.a); if (!o) l.set(m.a, { ...m }); else { o.d = Math.min(o.d, m.d); o.behind = o.behind || m.behind; } } let best = null, bs = 1e9; for (const o of l.values()) { const s = o.d - o.aim * .6; if (o.d <= REACH && s < bs) { bs = s; best = o; } } if (!best) return false;
    this.heard++; for (const h of this.G.rig.hands) h.buzz(.3, 45); this.G.match.order(best.a, kind, best.behind); return true; }
  // did he do it?
  answer(ok) { this.last = ok; if (ok) for (const h of this.G.rig.hands) h.buzz(.9, 160); }
}
