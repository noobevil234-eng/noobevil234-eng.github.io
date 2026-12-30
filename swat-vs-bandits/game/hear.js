// Understands shouted orders, on a processor core of its own, so the game never has to wait for it. Everything stays on the headset: no internet, nothing recorded.
// PocketSphinx does the listening; it only gets something to do when somebody speaks up while an enemy computer player or the hostage is close.
(() => {                                                                                  // PocketSphinx has names of its own out there
const N = 320, HZ = 50;                                                                 // numbers per block, blocks per second
// There are two lists: 0 = orders to an enemy, 1 = what the hostage understands. `close` says who is near: 1 an enemy, 2 the hostage, 3 both of them.
const TALK = 2, LONG = 130;                                                             // the third search knows no words, only sounds: how good is an order compared with that? And how long an order can be at most
let rec = null, buf = null, seg = null, deaf = false, close = 0, cur = 0, at = -1, sure = [.85, [.8, -40]], floor = 90, on = false, run = 0, quiet = 0, fed = 0, live = false, over = false, same = 0, was = '', early = 6; const pre = [], said = [], ids = [];
const clean = w => w.replace(/\(\d+\)/, '');
self.Module = { locateFile: () => '../lib/ps.wasm', print() { }, printErr() { }, onRuntimeInitialized() { setup(); }, model() {
  const M = Module, dv = new DataView(self.pack), n = dv.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(self.pack, 4, n))); let o = 4 + n; M.FS_createPath('/', 'en', true, true); for (const [k, l] of list) { M.FS_createDataFile('/en', k, new Uint8Array(self.pack, o, l), true, true, false); o += l; } self.pack = null; } };
function setup() {
  const M = self.maps, c = new Module.Config(); for (const k in M[0].params) c.push_back([k, String(M[0].params[k])]); const r = new Module.Recognizer(c); c.delete(); const w = new Module.VectorWords(); for (const x of M[0].words) w.push_back(x); const a = r.addWords(w); w.delete(); let b = 0;
  M.push({ states: 1, end: 0, arcs: M[0].words.filter(x => x[0][0] === '_').map(x => ({ from: 0, to: 0, logp: -40002, word: x[0] })) }); for (const G of M) { const T = new Module.VectorTransitions(); for (const t of G.arcs) T.push_back(t); const id = new Module.Integers(); b += r.addGrammar(id, { start: 0, end: G.end, numStates: G.states, transitions: T }).value; ids.push(id.get(0)); T.delete(); id.delete(); }
  if (a.value || b) { deaf = true; postMessage({ deaf: 1 }); return; } buf = new Module.AudioBuffer(); for (let i = 0; i < N; i++) buf.push_back(0); seg = new Module.Segmentation(); rec = r; at = TALK; self.maps = null; postMessage({ ready: 1 }); }
const give = x => { for (let i = 0; i < N; i++) buf.set(i, x[i]); rec.process(buf); };
// the words so far, and how much of the talking they take up. _ is a loose sound, ^ a word that is no part of an order ("hey", "please")
function read() { rec.getHypseg(seg); let a = 0, all = 0; const w = [], at = []; for (let i = 0; i < seg.size(); i++) { const s = seg.get(i), l = s.end - s.start + 1; if (s.word[0] === '<' || s.word[0] === '(' || s.word[0] === '[') continue; all += l; if (s.word[0] === '_') continue; a += l; at.push([s.start, s.end, s.ascr]); if (s.word[0] !== '^') w.push(clean(s.word)); } return { text: w.join(' '), part: all ? a / all : 0, all, at }; }
const LIST = [new Set(), new Set()], use = k => { if (at !== k) { rec.switchSearch(ids[k]); at = k; } }, again = k => { use(k); rec.start(); for (const x of said) give(x); rec.stop(); };
// how well the words fit, compared with what somebody hears who knows no words at all. The worst of them counts
function fit(r) { again(TALK); rec.getHypseg(seg); const per = []; for (let i = 0; i < seg.size(); i++) { const s = seg.get(i); for (let k = s.start; k <= s.end; k++) per[k] = s.ascr / (s.end - s.start + 1); } let worst = 0; for (const [a, b, v] of r.at) { let d = v; for (let k = a; k <= b; k++) d -= per[k] || 0; worst = Math.min(worst, d / (b - a + 1)); } return worst; }
function tell(r, how, list) { over = true; postMessage({ said: r.text, part: r.part, fit: r.fit, list, how, len: said.length / HZ }); }
// what was it? First an order to an enemy who is close; if it was none, something for the hostage
function judge(how) {
  let r = read(); if (!cur) { if (!(close & 2) || said.length > LONG || r.part >= sure[0] && LIST[0].has(r.text)) { tell(r, how, 0); return true; } again(1); r = read(); }
  const good = () => { r.fit = r.part >= sure[1][0] && LIST[1].has(r.text) && said.length <= LONG ? fit(r) : -99; return r.fit >= sure[1][1]; };
  // the second time round it knows what your voice and your microphone sound like
  if (!good()) { if (how === 'early') return false; if (said.length <= LONG) { again(1); r = read(); good(); } } tell(r, how, 1); return true; }
function hear(x) {
  let s = 0; for (let i = 0; i < N; i++) s += x[i] * x[i]; const r = Math.sqrt(s / N); floor = r < floor ? floor * .9 + r * .1 : Math.min(floor * 1.004 + .2, 1500); const loud = r > Math.max(260, floor * 3), still = r < Math.max(190, floor * 2);
  if (!on) { pre.push(x); if (pre.length > 15) pre.shift(); run = loud ? run + 1 : Math.max(0, run - 1); if (run >= 4) { on = true; over = false; quiet = same = fed = 0; was = ''; said.length = 0; said.push(...pre); pre.length = 0; self.peak = r; postMessage({ start: 1 }); } return; }
  said.push(x); self.peak = Math.max(self.peak, r); quiet = still ? quiet + 1 : 0; if (rec && close && !over) { if (!live) { cur = close & 1 ? 0 : 1; use(cur); rec.start(); live = true; fed = 0; } const end = quiet >= 12; while (fed < said.length) { give(said[fed++]); if (fed % 5 === 0 && fed >= 22 && !end && fed === said.length) { const h = read(); same = h.part >= .85 && LIST[cur].has(h.text) && h.text === was ? same + 1 : 0; was = h.text; if (same >= early) { stop(); same = -99; if (judge('early')) break; } } } }
  if (quiet >= 12 || said.length > 180) { if (live) { stop(); judge('end'); } else if (deaf && close & 1 && !over && said.length > 22 && said.length < 110 && self.peak > 4000) { over = true; postMessage({ loud: 1 }); } on = false; run = 0; if (said.length > 180) pre.push(...said.slice(-6)); said.length = 0; postMessage({ stop: 1 }); }
}
function stop() { rec.stop(); live = false; }
onmessage = e => {
  const d = e.data; if (d.port) { d.port.onmessage = m => m.data === 'ping' ? postMessage({ pong: 1 }) : hear(m.data); return; } if (d.close !== undefined) { close = d.close; return; } if (d.early !== undefined) early = d.early;
  if (d.maps) { self.maps = d.maps; if (d.sure) sure = d.sure; d.lists.forEach((l, i) => { for (const o of l) LIST[i].add(o); }); fetch('../assets/voice_2.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { self.pack = b; importScripts('../lib/ps.js'); }).catch(e => { deaf = true; postMessage({ deaf: 1, why: String(e && e.message || e).slice(0, 200) }); }); } };
})();
