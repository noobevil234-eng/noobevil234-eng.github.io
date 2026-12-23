'use strict';
/* The map: a picture of the island from above, drawn once, with you, your squad and the zone on top. */
const LABEL = { 'Frostbite Peaks': [-14, -8], 'Neon Container Yards': [0, 0], 'Chaos Suburbs': [-10, -4], 'Western Canyon': [13, 0], Lighthouse: [-8, 0], 'Ghost Town': [-2, 0], 'Treehouse Woods': [4, 0], Funfair: [-4, 0] }; // nudges, so names don't cover what matters
const chart = {
  size: 1000, span: HALF * 2 + 26, picture: null, wall: null,
  at(x, z, S = this.size) { return [(x / this.span + .5) * S, (.5 - z / this.span) * S]; },
  build() { // a photo of the real island from above, with marks for everything that throws you about
    const c = this.picture = render.aerial([...meshes.world, { mesh: meshes.sea }], this.span, this.size), g = c.getContext('2d'), k = this.size / 640;
    for (const z of zips) { const [a, b] = this.at(z.a[0], z.a[2]), [x, y] = this.at(z.b[0], z.b[2]); g.strokeStyle = 'rgb(20 28 58 / .8)'; g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.stroke(); }
    const spot = (p, r, fill, line) => { const [x, y] = this.at(p[0], p[2]); g.beginPath(); g.arc(x, y, r * k, 0, TAU); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1.4 * k; g.stroke(); } };
    for (const q of pads) if (q.bounce) spot(q.p, 2, '#ff6b9e'); else spot(q.p, 3.6, '#3fe3f5', '#fff'); for (const q of cannons) spot(q.p, 3.2, '#141c3a', '#ffd42e'); for (const q of altars) spot(q.p, 2.2, '#ff5fc4', '#fff'); for (const q of soulStones) spot(q.p, 2.4, '#5fd3ff', '#141c3a'); return c;
  },
  /* Draws into any 2D canvas square. big = with names. */
  draw(g, S, m, big) {
    g.drawImage(this.picture || this.build(), 0, 0, S, S); const you = m.player, k = S / this.span, dot = (x, z, r, col, ring) => { const [a, b] = this.at(x, z, S); g.beginPath(); g.arc(a, b, r, 0, TAU); g.fillStyle = col; g.fill(); if (ring) { g.lineWidth = ring; g.strokeStyle = '#fff'; g.stroke(); } };
    const [zx, zy] = this.at(m.zone.c[0], m.zone.c[2], S); g.save(); g.beginPath(); g.rect(0, 0, S, S); g.arc(zx, zy, m.zone.r * k, 0, TAU, true); g.fillStyle = 'rgb(106 53 201 / .5)'; g.fill('evenodd'); g.restore();
    g.beginPath(); g.arc(zx, zy, m.zone.r * k, 0, TAU); g.lineWidth = big ? 3 : 2; g.strokeStyle = '#6a35c9'; g.stroke();
    if (m.next && m.next.r < m.zone.r - .5) { const [nx, ny] = this.at(m.next.c[0], m.next.c[2], S); g.beginPath(); g.arc(nx, ny, m.next.r * k, 0, TAU); g.lineWidth = big ? 3 : 2; g.strokeStyle = m.coming ? '#ffd42e' : '#fff'; g.stroke(); }
    if (m.cars && you) for (const c of m.cars.list) if (!c.gone) { const [x, y] = this.at(c.p[0], c.p[2], S), q = big ? S * .011 : 3; g.save(); g.translate(x, y); g.rotate(c.yaw); g.fillStyle = `rgb(${c.tint.map(v => Math.round(Math.min(1, v) * 255)).join(' ')})`; g.strokeStyle = '#141c3a'; g.lineWidth = big ? 2 : 1; g.beginPath(); g.rect(-q * (c.C.bike ? .4 : .8), -q * 1.35, q * (c.C.bike ? .8 : 1.6), q * 2.7); g.fill(); g.stroke(); g.restore(); }
    if (big) { // names, over two lines when they're long
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const p of PLACES) { const size = S * (p.small ? .034 : .041), rows = []; for (const w of p.name.split(' ')) if (rows.length && (rows[rows.length - 1] + ' ' + w).length < 10) rows[rows.length - 1] += ' ' + w; else rows.push(w); g.font = `400 ${Math.round(size)}px 'Bagel Fat One','Arial Black',system-ui,sans-serif`; const [a, b] = this.at(p.x + (LABEL[p.name] || [0, 0])[0], p.z - (LABEL[p.name] || [0, 0])[1], S); rows.forEach((t, n) => { const y = b + (n - (rows.length - 1) / 2) * size * 1.02; g.lineWidth = S * (p.small ? .01 : .012); g.strokeStyle = '#141c3a'; g.strokeText(t, a, y); g.fillStyle = p.small ? '#ffe9a8' : '#fff'; g.fillText(t, a, y); }); }
    }
    if (you && (you.souls || you.curses.length)) for (const s of m.souls.stones) { const [x, y] = this.at(s.p[0], s.p[2], S), q = (big ? S * .014 : 5) * (1 + .2 * Math.sin(m.now * 6)); g.beginPath(); g.arc(x, y, q, 0, TAU); g.fillStyle = '#5fd3ff'; g.fill(); g.lineWidth = big ? 3 : 1.5; g.strokeStyle = '#fff'; g.stroke(); }
    if (m.whale) { // the whale, golden crates and Big Wobble
      const w = m.whale.at(m.now), [a, b] = this.at(w.p[0], w.p[2], S), r = big ? S * .03 : 9; if (a > -r && b > -r && a < S + r && b < S + r) { g.save(); g.translate(a, b); g.rotate(w.yaw); g.beginPath(); g.ellipse(0, -r * .15, r * .5, r, 0, 0, TAU); g.moveTo(0, r * .6); g.lineTo(r * .75, r * 1.45); g.lineTo(0, r * 1.15); g.lineTo(-r * .75, r * 1.45); g.closePath(); g.fillStyle = '#4a8be8'; g.strokeStyle = '#fff'; g.lineWidth = big ? 3 : 1.5; g.stroke(); g.fill(); g.restore(); }
      for (const d of m.drops.up) { const [x, y] = this.at(d.p[0], d.p[2], S), q = (big ? S * .02 : 7) * (1 + .15 * Math.sin(m.now * 6)); g.fillStyle = '#ffd42e'; g.strokeStyle = '#141c3a'; g.lineWidth = big ? 4 : 2; g.beginPath(); g.rect(x - q, y - q, q * 2, q * 2); g.fill(); g.stroke(); }
      const G = m.giant; if (G && G.up) { const h = G.where; dot(h[0], h[2], big ? S * .026 : 8, '#a833eb', big ? 4 : 2); }
    }
    for (const f of m.fighters) if (f.squad === 0 && !f.isPlayer && f.alive) dot(f.root[0], f.root[2], big ? S * .013 : 4, '#1f5eea', big ? 3 : 1.5);
    if (you) { // you: an arrow
      const [a, b] = this.at(you.pos[0], you.pos[2], S), look = qrot(you.view(), [0, 0, 1]), r = big ? S * .024 : 9; g.save(); g.translate(a, b); g.rotate(Math.atan2(look[0], look[2])); g.beginPath(); g.moveTo(0, -r); g.lineTo(r * .72, r * .8); g.lineTo(0, r * .4); g.lineTo(-r * .72, r * .8); g.closePath(); g.fillStyle = you.alive ? '#ffd42e' : '#fff'; g.lineWidth = r * .28; g.lineJoin = 'round'; g.strokeStyle = '#141c3a'; g.stroke(); g.fill(); g.restore();
    }
  }
};
