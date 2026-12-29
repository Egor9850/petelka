// Звук: ноты, определение высоты, распознавание аккордов, синтез струны. Работает и в node (для проверок).
const NOTE_RU = ['До', 'До♯', 'Ре', 'Ре♯', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Си♭', 'Си'], NOTE_EN = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const OPEN = [40, 45, 50, 55, 59, 64]; // открытые струны с 6-й по 1-ю, MIDI
const hz = m => 440 * 2 ** ((m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440);
// аппликатуры: лады с 6-й струны по 1-ю, -1 = не играть; пальцы 1–4
const CHORDS = {
  Em: { f: [0, 2, 2, 0, 0, 0], p: [0, 2, 3, 0, 0, 0], ru: 'ми минор' }, E: { f: [0, 2, 2, 1, 0, 0], p: [0, 2, 3, 1, 0, 0], ru: 'ми мажор' },
  Am: { f: [-1, 0, 2, 2, 1, 0], p: [0, 0, 2, 3, 1, 0], ru: 'ля минор' }, A: { f: [-1, 0, 2, 2, 2, 0], p: [0, 0, 1, 2, 3, 0], ru: 'ля мажор' },
  Dm: { f: [-1, -1, 0, 2, 3, 1], p: [0, 0, 0, 2, 3, 1], ru: 'ре минор' }, D: { f: [-1, -1, 0, 2, 3, 2], p: [0, 0, 0, 1, 3, 2], ru: 'ре мажор' },
  C: { f: [-1, 3, 2, 0, 1, 0], p: [0, 3, 2, 0, 1, 0], ru: 'до мажор' }, G: { f: [3, 2, 0, 0, 0, 3], p: [2, 1, 0, 0, 0, 3], ru: 'соль мажор' },
};
const notesOf = c => CHORDS[c].f.map((f, i) => f < 0 ? null : OPEN[i] + f);

// ---------- высота одной ноты (нормированная разность, метод Маклеода) ----------
function pitch(x, sr, lo = 70, hi = 1000) {
  const n = x.length; let e = 0; for (let i = 0; i < n; i++) e += x[i] * x[i]; const rms = Math.sqrt(e / n); if (rms < .004) return { f: 0, c: 0, rms };
  const L = Math.min(n >> 1, Math.ceil(sr / lo) + 2), W = n - L, d = new Float32Array(L + 1); let m = 0; const s0 = Math.floor(sr / hi);
  let a = 0, b = 0; for (let i = 0; i < W; i++) { a += x[i] * x[i]; } b = a;
  for (let t = 0; t <= L; t++) { let r = 0; for (let i = 0; i < W; i++) r += x[i] * x[i + t]; d[t] = 2 * r / (a + b + 1e-12); b += (x[W + t] || 0) ** 2 - x[t] ** 2; }
  let t = 1; while (t < L && d[t] > 0) t++; const pk = [];
  for (; t < L; t++) if (d[t] > 0 && d[t] >= d[t - 1] && d[t] > d[t + 1] && t >= s0) { pk.push(t); if (d[t] > m) m = d[t]; }
  if (m < .6) return { f: 0, c: m, rms };
  const k = pk.find(p => d[p] >= m * .93), y0 = d[k - 1], y1 = d[k], y2 = d[k + 1];
  return { f: sr / (k + .5 * (y0 - y2) / (y0 - 2 * y1 + y2)), c: y1, rms };
}

// ---------- спектр ----------
function fftMag(x) {
  const n = x.length, re = new Float32Array(n), im = new Float32Array(n); let j = 0;
  for (let i = 0; i < n; i++) { re[j] = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n)); let b = n >> 1; while (b && j & b) { j ^= b; b >>= 1; } j |= b; }
  for (let s = 2; s <= n; s <<= 1) { const h = s >> 1, a = -2 * Math.PI / s, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += s) { let cr = 1, ci = 0; for (let k = i; k < i + h; k++) { const q = k + h, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr; re[q] = re[k] - tr; im[q] = im[k] - ti; re[k] += tr; im[k] += ti; const z = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = z; } } }
  const o = new Float32Array(n >> 1); for (let i = 0; i < o.length; i++) o[i] = Math.hypot(re[i], im[i]); return o;
}
function chroma(x, sr) {
  const M = fftMag(x), n = x.length, c = new Float32Array(12); let top = 0; const a = Math.ceil(75 * n / sr), b = Math.floor(1400 * n / sr);
  for (let i = a; i < b; i++) if (M[i] > top) top = M[i];
  let tone = 0, all = 0; for (let i = a; i < b; i++) { all += M[i]; if (M[i] > top * .03 && M[i] > M[i - 1] && M[i] >= M[i + 1]) { const y0 = M[i - 1], y2 = M[i + 1], f = (i + .5 * (y0 - y2) / (y0 - 2 * M[i] + y2)) * sr / n, m = midi(f), k = Math.round(m), w = Math.exp(-(((m - k) / .3) ** 2)) * (f > 700 ? 700 / f : 1); c[((k % 12) + 12) % 12] += Math.sqrt(M[i]) * w; tone += y0 + M[i] + y2; } }
  const l = Math.hypot(...c) || 1; for (let i = 0; i < 12; i++) c[i] /= l; return { c, tone: tone / (all || 1) };
}
const TPL = {}; for (const k in CHORDS) { const t = new Float32Array(12); for (const m of notesOf(k)) if (m) for (let h = 1; h <= 6; h++) { const q = Math.round(m + 12 * Math.log2(h)); if (hz(q) < 1400) t[q % 12] += .72 ** (h - 1); } const s = t.map(Math.sqrt), l = Math.hypot(...s); TPL[k] = s.map(v => v / l); }
// -> [{n, s}] по убыванию похожести
function chordScores(x, sr, names = Object.keys(CHORDS)) { const { c, tone } = chroma(x, sr), r = names.map(n => ({ n, s: TPL[n].reduce((a, v, i) => a + v * c[i], 0) })).sort((a, b) => b.s - a.s); r.tone = tone; r.c = c; return r; }

// ---------- синтез струны (Карплус — Стронг) ----------
function pluck(m, sec, sr, o = {}) {
  const f = hz(m), P = sr / f - .5, N = Math.floor(P), fr = P - N, out = new Float32Array(Math.floor(sec * sr)), d = new Float32Array(N + 1), pick = Math.floor(N * .18); let seed = o.seed || m * 7919; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const z = Array.from({ length: N + 1 }, rnd); let lp = 0; for (let i = 0; i <= N; i++) { lp += .45 * (z[i] - z[(i + N - pick) % N] - lp); d[i] = lp; }
  const g = o.mute ? .9 : .9965 - Math.max(0, m - 52) * .00012; let i = 0, pv = 0;
  for (let k = 0; k < out.length; k++) { const a = d[i], b = d[(i + 1) % (N + 1)], y = a + (b - a) * (1 - fr); out[k] = y; const q = g * (.5 * y + .5 * pv); pv = y; d[i] = q; i = (i + 1) % (N + 1); }
  let top = 0; for (const v of out) top = Math.max(top, Math.abs(v)); const e = Math.floor(sr * .03); for (let k = 0; k < out.length; k++) { out[k] /= top; if (k > out.length - e) out[k] *= (out.length - k) / e; } return out;
}
if (typeof module !== 'undefined') module.exports = { NOTE_RU, NOTE_EN, OPEN, hz, midi, CHORDS, notesOf, pitch, chroma, chordScores, pluck };
