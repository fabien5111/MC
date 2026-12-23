const d = require('./seg/durations.json'); // d[0] = s01
const dur = k => d[k - 1];
const G = 0.5, L = 0.3;
const TAIL = 0.9, TAIL_RES = 2.0, FIN = 2.2;
// positions de départ des segments d'un chapitre, relatives au début de la parole (hors L)
function starts(list) { const s = {}; let c = 0; for (const k of list) { s[k] = c; c += dur(k) + G; } return s; }
const ch1 = starts([3, 4]), ch2a = starts([6, 7, 8]), ch3 = starts([11, 12, 13, 14]), ch4b = starts([17, 18]);
const len = {
  intro: L + dur(1) + 0.6,
  card1: L + dur(2) + 0.6, card2: L + dur(5) + 0.6, card3: L + dur(10) + 0.6, card4: L + dur(15) + 0.6,
  C1: L + ch1[4] + dur(4) + TAIL,
  C2a: L + ch2a[8] + dur(8) + TAIL,
  C2b1: L + 4.4,
  C2b2: Math.max(3.2, dur(9) - 4.4) + TAIL_RES,
  C3: L + ch3[14] + dur(14) + TAIL,
  C4a: L + dur(16) + TAIL_RES,
  C4b: L + ch4b[18] + dur(18) + FIN,
};
module.exports = { dur, G, L, ch1, ch2a, ch3, ch4b, len };
