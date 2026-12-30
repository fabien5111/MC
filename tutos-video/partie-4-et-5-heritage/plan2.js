const old = require('./seg/durations.json'), oldN = require('./seg/ndurations.json'), nw = require('./seg2/durations.json');
const dur = n => nw[n] !== undefined ? nw[n] : (n[0] === 's' ? old[+n.slice(1) - 1] : oldN[+n.slice(1) - 1]);
const path = n => nw[n] !== undefined ? `seg2/${n}.wav` : `seg/${n}.wav`;
const G = 0.5, L = 0.3, TAIL = 0.9, TAIL_RES = 2.0;
const starts = list => { const s = {}; let c = 0; for (const k of list) { s[k] = c; c += dur(k) + G; } return s; };
const c1 = starts(['s03', 's04']), c2a = starts(['s06', 's07']), c3 = starts(['s11', 's12', 's13', 's14']), c4b = starts(['s17', 'n05']);
const len = {
  C1: L + c1.s04 + dur('s04') + TAIL, C2a: L + c2a.s07 + dur('s07') + 0.4, C2d: L + dur('s08') + TAIL,
  C2b1: L + 4.4, C2b2: Math.max(3.2, dur('s09') - 4.4) + TAIL_RES, C2c: L + dur('n02') + TAIL_RES,
  C3: L + c3.s14 + dur('s14') + TAIL, C4a: L + dur('s16') + 1.2, C4b: L + c4b.n05 + dur('n05') + 1.5,
};
module.exports = { dur, path, G, L, c1, c2a, c3, c4b, len, TAIL, TAIL_RES };
if (require.main === module) console.log(JSON.stringify(Object.fromEntries(Object.entries(len).map(([k, v]) => [k, +v.toFixed(2)]))));
