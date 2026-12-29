// Курс гитары: звук, микрофон, упражнения и экраны. Общее (S, R, go, toast, back…) берёт из app.js
const AU = { ctx: null, buf: {}, live: [] };
function ac(rec) {
  if (!AU.ctx) AU.ctx = new (window.AudioContext || window.webkitAudioContext)(); try { if (navigator.audioSession) navigator.audioSession.type = rec ? 'play-and-record' : 'playback'; } catch { }
  if (AU.ctx.state !== 'running') AU.ctx.resume(); return AU.ctx;
}
function note(m, t = 0, g = .5, dur = 2.6) {
  const c = ac(!!MIC.st), b = AU.buf[m] ||= (() => { const d = pluck(m, 3, c.sampleRate), q = c.createBuffer(1, d.length, c.sampleRate); q.copyToChannel(d, 0); return q; })(), s = c.createBufferSource(), v = c.createGain(), at = Math.max(c.currentTime, t);
  s.buffer = b; v.gain.setValueAtTime(g, at); v.gain.setTargetAtTime(0, at + dur, .08); s.connect(v).connect(c.destination); s.start(at); s.stop(at + dur + .5); AU.live.push(s); s.onended = () => AU.live = AU.live.filter(x => x !== s);
}
function strum(c, t = 0, up = false, g = .3, dur = 2.4) { let n = notesOf(c).map((m, i) => [m, i]).filter(x => x[0]); if (up) n = n.slice(-4).reverse(); n.forEach(([m], k) => note(m, (t || ac().currentTime) + k * (up ? .009 : .016), g * (up ? .7 : 1), dur)); }
function tick(t, hi) { const c = ac(), o = c.createOscillator(), v = c.createGain(); o.frequency.value = hi ? 1500 : 1000; v.gain.setValueAtTime(.35, t); v.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(v).connect(c.destination); o.start(t); o.stop(t + .06); AU.live.push(o); }
const hush = () => { AU.live.forEach(s => { try { s.stop(); } catch { } }); AU.live = []; };

// ---------- микрофон ----------
const MIC = { st: null, run: 0 };
async function listen(cb, onfail) { // cb(кадр) каждые 50 мс
  unlisten(); const id = ++MIC.run, c = ac(true);
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (id !== MIC.run) { st.getTracks().forEach(t => t.stop()); return false; }
    MIC.st = st; const src = c.createMediaStreamSource(st), an = c.createAnalyser(); an.fftSize = 16384; src.connect(an); MIC.src = src; const X = new Float32Array(16384), past = []; let quiet = 0;
    MIC.tm = setInterval(() => { an.getFloatTimeDomainData(X); let e = 0; for (let i = X.length - 1200; i < X.length; i++) e += X[i] * X[i]; const rms = Math.sqrt(e / 1200), low = Math.min(...past.slice(-3)), onset = past.length > 3 && rms > .006 && rms > low * 1.7 && performance.now() - (MIC.last || 0) > 140; if (onset) MIC.last = performance.now(); past.push(rms); if (past.length > 6) past.shift(); cb({ X, x: X.subarray(X.length - 4096), sr: c.sampleRate, rms, onset, now: performance.now() }); if (rms === 0) { if (++quiet === 60) { toast('Микрофон молчит. Загляни в «Ошибки»'); } } else quiet = 0; }, 50);
    return true;
  } catch (e) { MIC.st = null; toast(e.name === 'NotAllowedError' ? 'Нужно разрешить микрофон' : 'Микрофон не включился'); onfail && onfail(); return false; }
}
function unlisten() { MIC.run++; clearInterval(MIC.tm); if (MIC.st) { MIC.st.getTracks().forEach(t => t.stop()); try { MIC.src.disconnect(); } catch { } } MIC.st = null; MIC.last = 0; }

// слушает одну ноту: 'ok' | {wrong} | 'dull' | null
class NoteEar {
  set(m, prev) { this.m = m; this.prev = prev; this.h = []; this.t0 = 0; this.pk = 0; this.good = 0; }
  feed(q, strict) {
    if (q.onset) { this.t0 = q.now; this.h = []; this.pk = 0; this.good = 0; } this.pk = Math.max(this.pk, q.rms); const age = q.now - this.t0, p = q.rms > .004 ? pitch(q.x, q.sr) : { f: 0 };
    if (this.good) { if (age < 420) return null; this.t0 = 0; return q.rms < this.pk * .05 ? 'dull' : 'ok'; }
    if (this.t0 && age > 60 && age < 900) {
      if (p.f && p.c > .88) this.h.push(midi(p.f)); const l = this.h.slice(-3);
      if (l.length === 3 && Math.max(...l) - Math.min(...l) < .35) { const v = l[1], k = Math.round(v), d = Math.abs(v - this.m); if (d < .5 || Math.abs(d - 12) < .4) { if (strict) { this.good = 1; return null; } this.t0 = 0; return 'ok'; } if (age > 260) { this.t0 = 0; return { wrong: k }; } }
    } else if (this.t0 && age >= 900) { this.t0 = 0; return 'dull'; }
    return null;
  }
}
const place = m => { for (let i = 5; i >= 0; i--) { const f = m - OPEN[i]; if (f >= 0 && f <= 4) return [i, f]; } return [0, Math.max(0, m - 40)]; };
const where = m => { const [i, f] = place(m); return `${6 - i}-я струна, ${f ? f + '-й лад' : 'открытая'}`; };

// ---------- рисунки ----------
const FCOL = ['', '#e8436b', '#e5a51f', '#35a598', '#6b96d8'];
function diag(c, big) {
  const q = CHORDS[c], x = i => 18 + i * 16, y = f => 26 + f * 21; let s = '';
  for (let i = 0; i < 6; i++) s += `<path d="M${x(i)} 26V110" stroke="currentColor" stroke-width="${2.4 - i * .28}"/>` + (q.f[i] <= 0 ? `<text x="${x(i)}" y="19" text-anchor="middle" font-size="14" font-weight="700" fill="currentColor">${q.f[i] ? '×' : '○'}</text>` : '');
  for (let f = 0; f < 5; f++) s += `<path d="M18 ${y(f)}H98" stroke="currentColor" stroke-width="${f ? 1 : 5}" opacity="${f ? .5 : 1}"/>`;
  q.f.forEach((f, i) => { if (f > 0) s += `<circle cx="${x(i)}" cy="${y(f) - 10}" r="8.6" fill="${FCOL[q.p[i]]}"/><text x="${x(i)}" y="${y(f) - 5.6}" text-anchor="middle" font-size="12.5" font-weight="800" fill="${q.p[i] === 2 ? '#1c2a3e' : '#fff'}">${q.p[i]}</text>`; });
  return `<svg class="diag${big ? ' big' : ''}" viewBox="4 2 108 112" role="img" aria-label="Схема аккорда ${c}">${s}</svg>`;
}
function tabs(s) { // мелодия цифрами, лента
  let t = 0, o = ''; const W = 34, len = s.n.reduce((a, n) => a + n[1], 0), X = b => 20 + b * W; for (let i = 0; i < 6; i++) o += `<path d="M0 ${14 + i * 15}H${X(len) + 10}" stroke="currentColor" opacity=".35"/>`;
  for (let b = s.up || 0; b <= len; b += s.bar) o += `<path d="M${X(b) - 11} 14V89" stroke="currentColor" opacity=".5"/>`;
  s.n.forEach(([m, d], k) => { const [i, f] = place(m); o += `<g class="tn" data-k="${k}"><rect x="${X(t) - 9}" y="${14 + (5 - i) * 15 - 9}" width="18" height="18" rx="6"/><text x="${X(t)}" y="${14 + (5 - i) * 15 + 5}" text-anchor="middle" font-size="15" font-weight="750">${f}</text></g>`; t += d; });
  s.c.forEach(([b, c]) => o += `<text x="${X(b) - 7}" y="110" font-size="14" font-weight="750" class="tc">${c}</text>`);
  return `<div class="tabs" id="tab"><svg width="${X(len) + 20}" height="118" viewBox="0 0 ${X(len) + 20} 118">${o}</svg></div>`;
}

// ---------- упражнения ----------
let G = {}; // состояние текущего экрана
function stopG() { unlisten(); hush(); clearInterval(G.tm); cancelAnimationFrame(G.raf); G.dead = 1; if (G.neck) G.neck.dispose(); G = {}; }
const W = {
  tuner: () => `<div class="box tun" id="tun"><div class="big" id="tn">–</div><div id="tt" class="tmsg">Включи микрофон и дёрни струну</div><div class="gauge"><i class="mid"></i><b id="tg"></b></div><div class="strs">${OPEN.map((m, i) => `<button class="chip" data-g="str" data-i="${i}">${6 - i}<small>${NOTE_RU[m % 12]}</small></button>`).join('')}</div><p class="sm mut">Нажми на струну, чтобы услышать, как она должна звучать.</p><button class="btn main" data-g="tune">Включить микрофон</button></div>`,
  notes: (w, k) => `<div class="box" data-w="${k}"><div class="ntgt"><b>${where(w.n[0])}</b><span>${NOTE_RU[w.n[0] % 12]}</span></div><div class="bar"><i style="width:0"></i></div><p class="msg" role="status">Дёрни струну, когда включится микрофон.</p><div class="ctl"><button class="btn main" data-g="notes" data-k="${k}">${w.b}</button><button class="btn sq2" data-g="hear" data-k="${k}">Пример</button></div></div>`,
  chord: (w, k) => `<div data-w="${k}"><div class="stage"><button class="cam" data-g="cam">Вид сначала</button><span class="tip">Крути пальцем</span></div>${w.c.length > 1 ? `<div class="tog" style="margin-top:12px">${w.c.map((c, i) => `<button class="chip" data-g="pick" data-c="${c}" aria-pressed="${!i}">${c}</button>`).join('')}</div>` : ''}<div class="chinfo" id="ci">${chinfo(w.c[0])}</div><p class="msg" id="cm" role="status">Поставь пальцы, как на картинке, и нажми «Проверить аккорд».</p><button class="btn main" data-g="strumck">Проверить аккорд</button><div class="ctl"><button class="btn" data-g="strck">Проверить по струнам</button><button class="btn" data-g="play">Послушать</button></div></div>`,
  change: (w, k) => `<div class="box" data-w="${k}"><h3>Смены ${w.a} и ${w.b}</h3><div class="chg"><div>${diag(w.a)}<b>${w.a}</b></div><div class="cnum"><b>0</b><span>смен</span></div><div>${diag(w.b)}<b>${w.b}</b></div></div><div class="bar"><i style="width:0"></i></div><p class="msg" role="status">${S.best?.[w.a + w.b] ? 'Твой рекорд: ' + S.best[w.a + w.b] : 'Минута. Играй по одному удару на аккорд.'}</p><div class="ctl"><button class="btn main" data-g="chg" data-k="${k}">Начать минуту</button><button class="btn" data-g="chgtap" data-k="${k}">Без микрофона</button></div></div>`,
  strum: (w) => { const p = STRUMS[w.p]; G.sp = w.p; G.bpm = G.bpm || p.bpm; return `<div class="box"><div class="tog">${Object.keys(STRUMS).map(x => `<button class="chip" data-g="sp" data-p="${x}" aria-pressed="${x === w.p}">${STRUMS[x].t}</button>`).join('')}</div><div class="beat" id="bt">${beat(w.p)}</div><label class="rng"><span><b id="bpm">${G.bpm}</b> ударов в минуту</span><input type="range" id="bpmr" min="40" max="140" step="5" value="${G.bpm}"></label><div class="tog"><button class="chip" data-g="sch" data-c="" aria-pressed="false">Только щелчки</button>${['Em', 'Am', 'G'].map((c, i) => `<button class="chip" data-g="sch" data-c="${c}" aria-pressed="${!i}">${c}</button>`).join('')}</div><button class="btn main" style="margin-top:14px" id="stb" data-g="strum">Старт</button></div>`; },
  song: w => { const s = SONGS.find(x => x.id === w.id); G.song = s; return `<div class="box song"><div class="now" id="now">${nowCh(s, 0)}</div>${s.n.length ? tabs(s) : ''}<div class="bar"><i id="sb" style="width:0"></i></div><p class="msg" id="sm" role="status">${s.n.length ? 'Сначала послушай.' : 'Играй по одному удару на счёт.'}</p><div class="tog">${[[.5, 'Медленно'], [.75, 'Средне'], [1, 'Полная']].map(([v, t]) => `<button class="chip" data-g="spd" data-v="${v}" aria-pressed="${(S.spd || .5) === v}">${t}</button>`).join('')}</div><div class="ctl"><button class="btn main" id="sgb" data-g="song">${s.n.length ? 'Послушать и подыграть' : 'Играть вместе'}</button></div>${s.n.length ? `<button class="btn" data-g="wait">Сыграю мелодию сам, подожди меня</button>` : ''}</div>`; },
};
const chinfo = c => `${diag(c, 1)}<div><h3>${c}</h3><p class="mut">${CHORDS[c].ru}</p><p class="sm">Веди от ${6 - CHORDS[c].f.findIndex(f => f >= 0)}-й струны.</p></div>`;
const beat = p => [...STRUMS[p].s].map((c, i) => `<div class="${c === '.' ? 'no' : ''}" data-i="${i}"><b>${c === 'D' ? '↓' : c === 'U' ? '↑' : '·'}</b><span>${i % 2 ? 'и' : i / 2 + 1}</span></div>`).join('');
const nowCh = (s, i) => { const a = s.c[i], b = s.c[i + 1]; return `<div>${diag(a[1], 1)}<b>${a[1]}</b></div><div class="nx"><span class="mut sm">${b ? 'потом' : 'конец'}</span>${b ? diag(b[1]) + `<b>${b[1]}</b>` : ''}</div>`; };
const box = k => document.querySelector(`[data-w="${k}"]`), msg = (e, t, ok) => { if (e) { e.innerHTML = t; e.classList.toggle('ok', !!ok); } };
const widgets = () => G.w || [];

async function neckOn(c) { const el = $('.stage'), g = G; if (!el) return; try { const m = await import('./neck3d.js'); if (g.dead) return; g.neck = new m.Neck(el); g.neck.chord(CHORDS[c], true); g.c = c; let l = 0; const f = n => { if (g.dead) return; g.raf = requestAnimationFrame(f); g.neck.draw(Math.min(.05, (n - l) / 1000 || 0)); l = n; }; g.raf = requestAnimationFrame(f); window.__N = g; } catch (e) { console.error(e); el.innerHTML = '<p style="color:#fff;padding:24px">Объёмный гриф здесь не показывается, смотри схему ниже.</p>'; } }
// удар по струнам: какой это аккорд. want — чего ждём, among — среди кого выбирать
function strumEar(among) { let t0 = 0, acc = {}; return q => { if (q.onset && !(t0 && q.now - t0 < 250)) { t0 = q.now; acc = {}; } const a = q.now - t0; if (!t0 || a < 300) return null; if (a < 560) { const r = chordScores(q.X.subarray(q.X.length - 16384), q.sr, among); if (q.rms > .003) r.forEach(x => acc[x.n] = (acc[x.n] || 0) + x.s), acc.n = (acc.n || 0) + 1; return null; } t0 = 0; if (!acc.n) return null; const l = Object.entries(acc).filter(e => e[0] !== 'n').map(([n, s]) => ({ n, s: s / acc.n })).sort((x, y) => y.s - x.s); acc = {}; return l; }; }
const run = (b, on, off) => { if (b.dataset.on) { b.textContent = off; delete b.dataset.on; unlisten(); hush(); clearInterval(G.tm); return false; } document.querySelectorAll('[data-on]').forEach(x => { x.textContent = x.dataset.off; delete x.dataset.on; }); unlisten(); hush(); clearInterval(G.tm); b.dataset.on = 1; b.dataset.off = off; b.textContent = on; return true; };
const reset = b => { if (b && b.dataset.on) { b.textContent = b.dataset.off; delete b.dataset.on; } unlisten(); clearInterval(G.tm); };

const GA = {
  cam() { G.neck?.look(); }, str(b) { note(OPEN[+b.dataset.i], 0, .6); },
  async tune(b) {
    if (!run(b, 'Выключить', 'Включить микрофон')) return; const h = []; let quiet = 0; msg($('#tt'), 'Слушаю. Дёрни струну');
    await listen(q => {
      const p = q.rms > .004 ? pitch(q.x, q.sr, 60, 500) : { f: 0 }; if (!p.f || p.c < .9) { if (++quiet > 30) h.length = 0; return; } quiet = 0; h.push(midi(p.f)); if (h.length > 5) h.shift(); if (h.length < 3) return;
      const v = [...h].sort((a, c) => a - c)[h.length >> 1]; let i = 0; OPEN.forEach((m, k) => { if (Math.abs(m - v) < Math.abs(OPEN[i] - v)) i = k; }); const c = Math.round((v - OPEN[i]) * 100), ok = Math.abs(c) <= 5;
      $('#tn').textContent = `${6 - i}-я · ${NOTE_RU[OPEN[i] % 12]}`; $('#tg').style.left = 50 + Math.max(-48, Math.min(48, c / 2 * 1.6)) + '%'; $('#tun').classList.toggle('good', ok); msg($('#tt'), ok ? 'Точно!' : Math.abs(c) > 90 ? (c < 0 ? 'Намного ниже. Подтягивай понемногу' : 'Намного выше. Ослабь') : c < 0 ? 'Чуть ниже нужного: подтяни' : 'Чуть выше нужного: ослабь', ok);
      document.querySelectorAll('.strs .chip').forEach((e, k) => { e.setAttribute('aria-pressed', k === i); if (k === i && ok && h.length === 5) e.classList.add('done'); });
    }, () => reset(b));
  },
  hear(b) { const w = widgets()[+b.dataset.k], t = ac().currentTime + .05; hush(); w.n.forEach((m, i) => note(m, t + i * .6, .6, .7)); },
  async notes(b) {
    const w = widgets()[+b.dataset.k], e = box(b.dataset.k); if (!run(b, 'Стоп', w.b)) return; let i = 0, bad = 0; const ear = new NoteEar(); ear.set(w.n[0]);
    const show = () => { e.querySelector('.ntgt').innerHTML = i < w.n.length ? `<b>${where(w.n[i])}</b><span>${NOTE_RU[w.n[i] % 12]}</span>` : '<b>Готово!</b><span>♪</span>'; e.querySelector('.bar i').style.width = i / w.n.length * 100 + '%'; }; show(); msg(e.querySelector('.msg'), 'Слушаю. Дёрни струну.');
    await listen(q => {
      if (i >= w.n.length) return; const r = ear.feed(q); if (!r) return;
      if (r === 'ok') { i++; bad = 0; show(); if (i >= w.n.length) { msg(e.querySelector('.msg'), 'Все ноты верные. Отлично!', 1); reset(b); } else { msg(e.querySelector('.msg'), 'Верно, дальше', 1); ear.set(w.n[i]); } }
      else { bad++; msg(e.querySelector('.msg'), r === 'dull' ? 'Звук глухой. Прижми ближе к порожку и дёрни ещё раз.' : `Слышу ${NOTE_RU[r.wrong % 12]}: ${r.wrong >= 40 && r.wrong <= 68 ? where(r.wrong) : 'другая струна'}. Нужна ${where(w.n[i])}.${bad > 3 ? ' Проверь, настроена ли гитара.' : ''}`); }
    }, () => reset(b));
  },
  pick(b) { G.c = b.dataset.c; document.querySelectorAll('[data-g=pick]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#ci').innerHTML = chinfo(G.c); G.neck?.chord(CHORDS[G.c]); G.streak = 0; reset(document.querySelector('[data-on]')); msg($('#cm'), 'Поставь пальцы и проверь.'); },
  play() { const c = G.c, t = ac().currentTime + .05; reset(document.querySelector('[data-on]')); hush(); notesOf(c).forEach((m, i) => { if (m) { note(m, t + i * .35, .5, 1.6); setTimeout(() => G.neck?.ring(i), i * 350 + 50); } }); strum(c, t + 2.5); setTimeout(() => { if (G.neck) for (let i = 0; i < 6; i++) if (CHORDS[c].f[i] >= 0) G.neck.ring(i); }, 2550); },
  async strumck(b) {
    if (!run(b, 'Стоп', 'Проверить аккорд')) return; const m = $('#cm'), ear = strumEar(); let ok = 0; msg(m, 'Слушаю. Ударь по струнам и дай прозвучать.');
    await listen(q => { const r = ear(q); if (!r) return; const a = r[0]; if (a.n === G.c && a.s > .85) { ok++; for (let i = 0; i < 6; i++) if (CHORDS[G.c].f[i] >= 0) G.neck?.ring(i); if (ok >= 3) { msg(m, `${G.c} три раза. Аккорд твой!`, 1); reset(b); } else msg(m, `Да, это ${G.c}! Ещё ${3 - ok}.`, 1); } else { if (a.s > .85) ok = 0; msg(m, a.s > .85 ? `Больше похоже на ${a.n}. Проверь пальцы или пройди по струнам.` : 'Не разобрал аккорд. Проверь его по струнам: найдём, какая глухая.'); } }, () => reset(b));
  },
  async strck(b) {
    if (!run(b, 'Стоп', 'Проверить по струнам')) return; const L = notesOf(G.c).map((n, i) => [n, i]).filter(x => x[0]), ear = new NoteEar(), res = {}; let k = 0, miss = 0; const m = $('#cm');
    const ask = (p = '') => msg(m, `${p}Дёрни <b>${6 - L[k][1]}-ю струну</b>, держи аккорд.<span class="dots">${L.map(([, i], z) => `<i class="${z === k ? 'on' : res[i] || ''}">${6 - i}</i>`).join('')}</span>`); ear.set(L[0][0]); ask();
    const next = (st) => { res[L[k][1]] = st; k++; miss = 0; if (k >= L.length) { const bad = L.filter(([, i]) => res[i] !== 'y').map(([, i]) => 6 - i + '-я'); msg(m, bad.length ? `Глухие или неверные: ${bad.join(', ')}. ${bad.length > 1 ? 'Поправь пальцы рядом с ними.' : 'Поправь палец рядом с ней.'} Чаще всего её задевает палец с соседней, более толстой струны.` : 'Все струны чистые. Прекрасно!', !bad.length); reset(b); return; } ear.set(L[k][0]); ask(st === 'y' ? 'Чисто! ' : 'Запомнил. '); };
    await listen(q => { if (k >= L.length) return; const r = ear.feed(q, 1); if (!r) return; const [t, i] = L[k]; if (r === 'ok') { G.neck?.ring(i); next('y'); } else if (++miss >= 2) next('n'); else if (r === 'dull') ask('Глухо, попробуй ещё раз. '); else ask(CHORDS[G.c].f[i] > 0 && r.wrong === OPEN[i] ? 'Струна не прижата. ' : `Слышу ${NOTE_RU[r.wrong % 12]}, а нужно ${NOTE_RU[t % 12]}. `); }, () => reset(b));
  },
  chg(b) { change(b, false); }, chgtap(b) { if (G.tap) G.tap(); else change(b, true); },
  sp(b) { G.sp = b.dataset.p; document.querySelectorAll('[data-g=sp]').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#bt').innerHTML = beat(G.sp); }, sch(b) { G.sc = b.dataset.c; document.querySelectorAll('[data-g=sch]').forEach(x => x.setAttribute('aria-pressed', x === b)); },
  strum(b) {
    if (!run(b, 'Стоп', 'Старт')) return; const c = ac(); let i = 0, t = c.currentTime + .15; if (G.sc === undefined) G.sc = 'Em'; const me = G;
    G.tm = setInterval(() => { while (t < c.currentTime + .15) { const s = STRUMS[G.sp].s[i % 8], k = i % 8; if (!(k % 2)) tick(t, k === 0); if (G.sc && s !== '.') strum(G.sc, t, s === 'U', .22, 30 / G.bpm * 1.6); setTimeout(() => { if (me.dead || !b.dataset.on) return; document.querySelectorAll('#bt div').forEach((e, z) => e.classList.toggle('on', z === k)); }, Math.max(0, (t - c.currentTime) * 1000)); t += 30 / G.bpm; i++; } }, 25);
  },
  spd(b) { S.spd = +b.dataset.v; save(); document.querySelectorAll('[data-g=spd]').forEach(x => x.setAttribute('aria-pressed', x === b)); const p = $('#sgb'); if (p?.dataset.on) { reset(p); hush(); GA.song(p); } },
  song(b) {
    const s = G.song, lab = b.dataset.off || b.textContent; if (!run(b, 'Стоп', lab)) return; marks(-1); const c = ac(), sp = 60 / (s.bpm * (S.spd || .5)), up = s.up || 0, cnt = s.bar === 3 ? 3 : 4, t0 = c.currentTime + .2, z = t0 + (cnt - up) * sp, len = s.len || s.n.reduce((a, n) => a + n[1], 0), Q = [];
    for (let i = 0; i < cnt - up; i++) Q.push([t0 + i * sp, () => 0, t => tick(t, !i), 'Считаю: ' + (i + 1)]);
    for (let i = up; i < len; i++) Q.push([z + i * sp, null, t => tick(t, (i - up) % s.bar === 0), '']); let t = 0; s.n.forEach(([m, d], k) => { Q.push([z + t * sp, () => marks(k), q => note(m, q, .55, d * sp * .95)]); t += d; });
    s.c.forEach(([bt, ch], k) => { const e = k + 1 < s.c.length ? s.c[k + 1][0] : len; Q.push([z + bt * sp, () => $('#now').innerHTML = nowCh(s, k), null]); for (let q = bt; q < e; q += s.bar === 3 ? 3 : 2) Q.push([z + q * sp, null, x => strum(ch, x, false, s.n.length ? .13 : .2, 1.6 * sp)]); });
    Q.sort((a, d) => a[0] - d[0]); let i = 0; const me = G; msg($('#sm'), 'Приготовься…'); $('#now').innerHTML = nowCh(s, 0);
    G.tm = setInterval(() => { const n = c.currentTime; while (i < Q.length && Q[i][0] < n + .15) { const q = Q[i++]; q[2] && q[2](q[0]); setTimeout(() => { if (me.dead || !b.dataset.on) return; q[1] && q[1](); if (q[3]) msg($('#sm'), q[3]); else if (q[0] >= z - .01) msg($('#sm'), 'Аккорд меняется вместе с картинкой.'); }, Math.max(0, (q[0] - n) * 1000)); } $('#sb').style.width = Math.max(0, Math.min(100, (n - z) / (len * sp) * 100)) + '%'; if (n > z + len * sp + .4) { reset(b); marks(-1); msg($('#sm'), 'Конец. Ещё раз?', 1); } }, 25);
  },
  async wait(b) {
    const s = G.song; if (!run(b, 'Стоп', 'Сыграю мелодию сам, подожди меня')) return; let i = 0; const ear = new NoteEar(); ear.set(s.n[0][0]); marks(0); const say = p => msg($('#sm'), `${p}Теперь: <b>${where(s.n[i][0])}</b>`); say('Слушаю. ');
    await listen(q => { if (i >= s.n.length) return; const r = ear.feed(q); if (!r) return; if (r === 'ok') { i++; $('#sb').style.width = i / s.n.length * 100 + '%'; if (i >= s.n.length) { marks(-1); msg($('#sm'), 'Мелодия сыграна! Ты играешь на гитаре.', 1); reset(b); return; } ear.set(s.n[i][0]); marks(i); say(''); } else say(r === 'dull' ? 'Глухо. ' : `Слышу ${NOTE_RU[r.wrong % 12]}. `); }, () => reset(b));
  },
};
function marks(k) { const T = $('#tab'); if (!T) return; T.querySelectorAll('.tn').forEach((g, z) => { g.classList.toggle('on', z === k); g.classList.toggle('past', z < k); }); if (k >= 0) { const r = T.querySelector(`[data-k="${k}"] rect`); T.scrollLeft = +r.getAttribute('x') - T.clientWidth * .35; } else T.scrollLeft = 0; }
async function change(b, tap) {
  const k = b.dataset.k, w = widgets()[k], e = box(k), lab = tap ? 'Без микрофона' : 'Начать минуту'; if (!run(b, tap ? 'Сменил!' : 'Стоп', lab)) return; let n = 0, want = 0, end = 0; const P = [w.a, w.b], cells = e.querySelectorAll('.chg>div'), m = e.querySelector('.msg'), me = G;
  const show = () => { cells[0].classList.toggle('on', want === 0); cells[2].classList.toggle('on', want === 1); e.querySelector('.cnum b').textContent = n; }; show(); msg(m, `Начинай с ${w.a}. Время пойдёт с первого удара.`);
  const hit = () => { if (!end) { end = performance.now() + 60000; } else n++; want ^= 1; show(); msg(m, `Теперь ${P[want]}`); };
  const fin = () => { G.tap = null; reset(b); clearInterval(me.cd); cells.forEach(c => c.classList.remove('on')); const key = w.a + w.b, old = S.best?.[key] || 0; S.best = { ...S.best, [key]: Math.max(old, n) }; save(); msg(m, `${plur(n, 'смена', 'смены', 'смен')} за минуту. ${n > old ? 'Новый рекорд!' : 'Рекорд: ' + old + '.'}`, 1); };
  clearInterval(me.cd); me.cd = setInterval(() => { if (me.dead || !b.dataset.on) { clearInterval(me.cd); G.tap = null; return; } if (end) { const l = end - performance.now(); e.querySelector('.bar i').style.width = (1 - l / 60000) * 100 + '%'; if (l <= 0) fin(); } }, 100);
  if (tap) { G.tap = hit; return; }
  const ear = strumEar(P); if (!await listen(q => { const r = ear(q); if (r && r[0].n === P[want] && r[0].s > .78 && r[0].s - r[1].s > .012) hit(); }, () => reset(b))) clearInterval(me.cd);
}

// ---------- экраны ----------
function neckArt() { const d = GL.map(l => !!S.gdone?.[l.id]); let s = '<rect x="0" y="16" width="380" height="104" fill="#4a2d1f"/><rect x="0" y="10" width="9" height="116" rx="2" fill="#f3ead6"/>'; const X = n => 9 + 371 * (1 - 2 ** (-n / 12)) / (1 - 2 ** (-15 / 12)); for (let n = 1; n <= 15; n++) s += `<path d="M${X(n)} 16V120" stroke="#cfd5db" stroke-width="2.6"/>`; for (let i = 0; i < 6; i++) s += `<path d="M0 ${26 + i * 17}H380" stroke="${i < 3 ? '#e6e8ea' : '#cfa05e'}" stroke-width="${1.2 + i * .45}"/>`; d.forEach((v, n) => { const x = (X(n) + X(n + 1)) / 2, y = 26 + [1, 3, 2, 4, 1, 4, 2, 3, 5, 0, 2, 4, 1, 3, 2][n] * 17; s += `<circle cx="${x}" cy="${y}" r="7.6" fill="${v ? FCOL[n % 4 + 1] : '#24364f'}" stroke="${v ? '#fff' : '#8296b0'}" stroke-width="1.6"/>`; }); return `<svg class="scarf" viewBox="0 0 380 172" role="img" aria-label="Гриф: пройдено ${d.filter(Boolean).length} из ${GL.length}">${s}</svg>`; }
Object.assign(R, {
  courses() {
    const kd = LESSONS.filter(l => S.done[l.id]).length, gd = GL.filter(l => S.gdone?.[l.id]).length, card = (id, art, t, sub, d, n) => `<button class="course" data-course="${id}">${art}<span><h2>${t}</h2><p>${sub}</p><span class="bar"><i style="width:${d / n * 100}%"></i></span><small>${d ? `пройдено ${d} из ${n}` : plur(n, 'урок', 'урока', 'уроков')}</small></span></button>`;
    const knit = `<svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice">${[0, 1, 2, 3].map(j => `<path d="${[0, 1, 2, 3, 4, 5].map(i => `M${i * 21 + 1} ${j * 17}l8 17M${i * 21 + 18} ${j * 17}l-8 17`).join('')}" stroke="${['#e8436b', '#f0c25a', '#3fb6a8', '#e8436b'][j]}" stroke-width="7" stroke-linecap="round"/>`).join('')}</svg>`;
    const git = `<svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice"><rect width="120" height="64" fill="#4a2d1f"/><path d="M34 0V64M80 0V64" stroke="#cfd5db" stroke-width="3"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M0 ${7 + i * 10}H120" stroke="${i < 3 ? '#e6e8ea' : '#cfa05e'}" stroke-width="${1 + i * .4}"/>`).join('')}<circle cx="24" cy="17" r="7" fill="#e8436b"/><circle cx="66" cy="27" r="7" fill="#f0c25a"/><circle cx="70" cy="37" r="7" fill="#3fb6a8"/></svg>`;
    const hk = `<svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid slice"><g transform="translate(60 32)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${[0, 1, 2, 3, 4].map(j => { const r = 8 + j * 13, n = 6 * (j + 1); let d = ''; for (let i = 0; i < n; i++) { const p = (q, R) => (Math.cos(q / n * 6.2832) * R).toFixed(1) + ' ' + (Math.sin(q / n * 6.2832) * R).toFixed(1); d += `M${p(i, r - 5)}L${p(i + .5, r + 5)}L${p(i + 1, r - 5)}`; } return `<path d="${d}" stroke="${['#e8436b', '#f0c25a', '#3fb6a8', '#7fa6e0', '#e8436b'][j]}"/>`; }).join('')}</g></svg>`;
    return `<div class="pagehead"><h1>Чему учимся?</h1><p class="mut">Показываю каждое движение, а дальше твои руки.</p></div>${card('knit', knit, 'Вязание спицами', 'С нуля до шапки', kd, LESSONS.length)}${card('hook', hk, 'Вязание крючком', 'Схема, которая рисуется вместе с вещью', CL.filter(l => S.cdone[l.id]).length, CL.length)}${card('guitar', git, 'Гитара', 'Телефон слушает, как ты играешь', gd, GL.length)}<h2>Скоро</h2><p class="mut">Починка вещей, а потом ремонт техники.</p>`;
  },
  ghome() {
    const nx = GL.find(l => !S.gdone?.[l.id]), d = GL.filter(l => S.gdone?.[l.id]).length;
    return `<div class="hero"><button class="allc" data-go="courses">Все курсы</button><h1>Гитара</h1><p>${d ? `Пройдено ${d} из ${GL.length}.` : 'От первой струны до первой песни.'}</p>${neckArt()}</div><div class="go">${nx ? `<button class="btn main" data-go="gl/${nx.id}"><span>${d ? 'Дальше' : 'Начать'}: ${nx.t}<small>${nx.sub}</small></span><span>${nx.time}</span></button>` : `<button class="btn main" data-go="gsongs"><span>Все уроки пройдены<small>Играй песни</small></span></button>`}</div>
    <h2>Уроки</h2><ul class="path">${GL.map((l, i) => `<li><button data-go="gl/${l.id}"><span class="gn${S.gdone?.[l.id] ? ' ok' : l === nx ? ' cur' : ''}" style="--c:${FCOL[i % 4 + 1]}">${i + 1}</span><span><h3>${l.t}</h3><small>${l.sub}</small></span><i>${S.gdone?.[l.id] ? 'готово' : l.time}</i></button></li>`).join('')}</ul>`;
  },
  gl(id) {
    const i = GL.findIndex(l => l.id === id), l = GL[i]; if (!l) return R.ghome(); const nx = GL[i + 1]; G.w = l.w || []; const ch = G.w.find(w => w.k === 'chord'); if (ch) { G.c = ch.c[0]; setTimeout(() => neckOn(ch.c[0])); } const first = ch || !l.w ? '' : l.w.map((w, k) => W[w.k](w, k)).join('');
    return back('ghome', 'Уроки') + `<h1>${l.t}</h1><p>${l.about}</p>${ch ? W.chord(ch, G.w.indexOf(ch)) : ''}<h2>${ch ? 'Куда ставить пальцы' : 'Как делать'}</h2><ol class="ol">${l.list.map(x => `<li>${x}</li>`).join('')}</ol>${ch ? G.w.map((w, k) => w.k === 'chord' ? '' : W[w.k](w, k)).join('') : first}${l.after ? `<p>${l.after}</p>` : ''}
    <h2>Проверь себя</h2><div class="check">${l.check.map(c => `<label><input type="checkbox">${c}</label>`).join('')}</div>${l.trouble ? `<h2>Если не выходит</h2>${l.trouble.map(t => { const x = GT.find(q => q.id === t); return `<button class="row" data-go="ge/${t}"><span>${x.t}</span><i>›</i></button>`; }).join('')}` : ''}${l.video ? `<h2>Посмотреть на живые руки</h2>${l.video.map(v => `<a class="btn" href="${v[1]}" target="_blank" rel="noopener">${v[0]}</a>`).join('')}` : ''}
    <button class="btn main" style="margin-top:24px" data-g="done" data-id="${id}">${S.gdone?.[id] ? (nx ? 'Дальше: ' + nx.t : 'К урокам') : 'Получилось'}</button>${!S.gdone?.[id] && nx ? `<button class="btn" style="margin-top:10px" data-go="gl/${nx.id}">Пока пропустить</button>` : ''}`;
  },
  tuner() { return `<div class="pagehead"><h1>Тюнер</h1><p class="mut">Обычный строй: Ми, Ля, Ре, Соль, Си, Ми.</p></div>${W.tuner()}<p class="mut sm">Звук никуда не отправляется, телефон разбирает его сам.</p>`; },
  chords() { return `<div class="pagehead"><h1>Аккорды</h1></div><div class="chgrid">${Object.keys(CHORDS).map(c => `<button data-go="gc/${c}">${diag(c)}<b>${c}</b><small>${CHORDS[c].ru}</small></button>`).join('')}</div>`; },
  gc(c) { if (!CHORDS[c]) return R.chords(); G.w = [{ k: 'chord', c: [c] }]; G.c = c; setTimeout(() => neckOn(c)); return back('chords', 'Аккорды') + `<h1>${c}, ${CHORDS[c].ru}</h1>` + W.chord(G.w[0], 0); },
  gsongs() { return `<div class="pagehead"><h1>Песни</h1></div>${SONGS.map(s => { const c = [...new Set(s.c.map(x => x[1]))]; return `<button class="row" data-go="gs/${s.id}"><span><h3>${s.t}</h3><small>${s.by}</small><small>${s.lvl}: ${c.join(', ')}</small></span><i>›</i></button>`; }).join('')}<button class="row" data-go="rhythm"><span><h3>Метроном и бой</h3><small>Вниз, вверх и «шестёрка»</small></span><i>›</i></button>`; },
  gs(id) { const s = SONGS.find(x => x.id === id); if (!s) return R.gsongs(); return back('gsongs', 'Песни') + `<h1>${s.t}</h1><p class="mut">${s.by}. ${s.bar === 3 ? 'Счёт на три.' : ''}</p>` + W.song({ id }); },
  rhythm() { return back('gsongs', 'Песни') + `<h1>Метроном и бой</h1>` + W.strum({ p: 'six' }); },
  gerr() { return `<div class="pagehead"><h1>Что не выходит?</h1></div>${GT.map(t => `<button class="row" data-go="ge/${t.id}"><span>${t.t}</span><i>›</i></button>`).join('')}`; },
  ge(id) { const t = GT.find(x => x.id === id); if (!t) return R.gerr(); return back('gerr', 'Ошибки') + `<h1>${t.t}</h1><p class="mut">${t.why}</p><h2>Что делать</h2><ol class="ol">${t.fix.map(x => `<li>${x}</li>`).join('')}</ol>`; },
});
GA.done = b => { const id = b.dataset.id, i = GL.findIndex(l => l.id === id), was = S.gdone?.[id]; S.gdone = { ...S.gdone, [id]: 1 }; save(); if (was && GL[i + 1]) go('gl/' + GL[i + 1].id); else { go('ghome'); if (!was) toast('Ещё один лад на грифе твой'); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-g],[data-course]'); if (!b) return; if (b.dataset.course) go({ guitar: 'ghome', hook: 'chome' }[b.dataset.course] || 'home'); else GA[b.dataset.g](b); });
document.addEventListener('input', e => { if (e.target.id === 'bpmr') { G.bpm = +e.target.value; $('#bpm').textContent = G.bpm; } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { const b = document.querySelector('[data-on]'); if (b) { reset(b); hush(); } } });
const GNAV = [['ghome', 'Уроки', 'M4 4h16v16H4zM8 9h8M8 14h5'], ['tuner', 'Тюнер', 'M4 18a8 8 0 1 1 16 0M12 18l4-7'], ['chords', 'Аккорды', 'M5 4h14M5 4v16M12 4v16M19 4v16M5 10h14M5 16h14'], ['gsongs', 'Песни', 'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3M20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3'], ['gerr', 'Ошибки', 'M12 3 2 20h20zM12 10v4M12 17v.1']];
const GTAB = { ghome: 'ghome', gl: 'ghome', tuner: 'tuner', chords: 'chords', gc: 'chords', gsongs: 'gsongs', gs: 'gsongs', rhythm: 'gsongs', gerr: 'gerr', ge: 'gerr' };
