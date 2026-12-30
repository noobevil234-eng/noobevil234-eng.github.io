// Understands shouted orders, on a processor core of its own, so the game never has to wait for it. Everything stays on the headset: no internet, nothing recorded.
// PocketSphinx does the listening; it only gets something to do when somebody speaks up while an enemy computer player is close.
(() => {                                                                                  // PocketSphinx has names of its own out there
const N = 320, HZ = 50;                                                                 // numbers per block, blocks per second
let rec = null, buf = null, seg = null, deaf = false, close = false, want = 0, floor = 90, on = false, run = 0, quiet = 0, fed = 0, live = false, over = false, same = 0, was = '', early = 6; const pre = [], said = [];
const clean = w => w.replace(/\(\d+\)/, '');
self.Module = { locateFile: () => '../lib/ps.wasm', print() { }, printErr() { }, onRuntimeInitialized() { setup(); }, model() {
  const M = Module, dv = new DataView(self.pack), n = dv.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(self.pack, 4, n))); let o = 4 + n; M.FS_createPath('/', 'en', true, true); for (const [k, l] of list) { M.FS_createDataFile('/en', k, new Uint8Array(self.pack, o, l), true, true, false); o += l; } self.pack = null; } };
function setup() {
  const G = self.map, c = new Module.Config(); for (const k in G.params) c.push_back([k, String(G.params[k])]); const r = new Module.Recognizer(c); c.delete(); const w = new Module.VectorWords(); for (const x of G.words) w.push_back(x); const a = r.addWords(w); w.delete(); const T = new Module.VectorTransitions(); for (const t of G.arcs) T.push_back(t); const id = new Module.Integers(), b = r.addGrammar(id, { start: 0, end: G.end, numStates: G.states, transitions: T }); T.delete(); id.delete();
  if (a.value || b.value) { deaf = true; postMessage({ deaf: 1 }); return; } buf = new Module.AudioBuffer(); for (let i = 0; i < N; i++) buf.push_back(0); seg = new Module.Segmentation(); rec = r; self.map = null; postMessage({ ready: 1 }); }
const give = x => { for (let i = 0; i < N; i++) buf.set(i, x[i]); rec.process(buf); };
// the words so far, and how much of the talking they take up
function read() { rec.getHypseg(seg); let a = 0, all = 0; const w = []; for (let i = 0; i < seg.size(); i++) { const s = seg.get(i), l = s.end - s.start + 1; if (s.word[0] === '<' || s.word[0] === '(' || s.word[0] === '[') continue; all += l; if (s.word[0] === '_') continue; a += l; const c = clean(s.word); if (!'hey police swat'.includes(c)) w.push(c); } return { text: w.join(' '), part: all ? a / all : 0, all }; }
const ORDER = new Set();
function tell(r, how) { over = true; postMessage({ said: r.text, part: r.part, how, len: said.length / HZ }); }
function hear(x) {
  let s = 0; for (let i = 0; i < N; i++) s += x[i] * x[i]; const r = Math.sqrt(s / N); floor = r < floor ? floor * .9 + r * .1 : Math.min(floor * 1.004 + .2, 1500); const loud = r > Math.max(260, floor * 3), still = r < Math.max(190, floor * 2);
  if (!on) { pre.push(x); if (pre.length > 15) pre.shift(); run = loud ? run + 1 : Math.max(0, run - 1); if (run >= 4) { on = true; over = false; quiet = same = fed = 0; was = ''; said.length = 0; said.push(...pre); pre.length = 0; self.peak = r; postMessage({ start: 1 }); } return; }
  said.push(x); self.peak = Math.max(self.peak, r); quiet = still ? quiet + 1 : 0; if (rec && close && !over) { if (!live) { rec.start(); live = true; } const end = quiet >= 12; while (fed < said.length) { give(said[fed++]); if (fed % 5 === 0 && fed >= 22 && !end && fed === said.length) { const h = read(); same = h.part >= .85 && ORDER.has(h.text) && h.text === was ? same + 1 : 0; was = h.text; if (same >= early) { stop(); tell(h, 'early'); break; } } } }
  if (quiet >= 12 || said.length > 180) { if (live) { stop(); tell(read(), 'end'); } else if (deaf && close && !over && said.length > 22 && said.length < 110 && self.peak > 4000) { over = true; postMessage({ loud: 1 }); } on = false; run = 0; if (said.length > 180) pre.push(...said.slice(-6)); said.length = 0; postMessage({ stop: 1 }); }
}
function stop() { rec.stop(); live = false; }
onmessage = e => {
  const d = e.data; if (d.port) { d.port.onmessage = m => m.data === 'ping' ? postMessage({ pong: 1 }) : hear(m.data); return; } if (d.close !== undefined) { close = d.close; return; } if (d.early !== undefined) early = d.early;
  if (d.map) { self.map = d.map; for (const o of d.orders) ORDER.add(o); fetch('../assets/voice.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { self.pack = b; importScripts('../lib/ps.js'); }).catch(e => { deaf = true; postMessage({ deaf: 1, why: String(e && e.message || e).slice(0, 200) }); }); } };
})();
