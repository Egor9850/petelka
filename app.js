const $ = s => document.querySelector(s), app = $('#app');
const S = Object.assign({ done: {}, needles: [], mm: 0, gauge: {}, counters: [{ id: 'free', n: 'Просто ряды', row: 0 }], cur: 'free', rows: 0, voice: false, slow: false, all: true, ask: {} }, (() => { try { return JSON.parse(localStorage.petelka || '{}'); } catch { return {}; } })());
const save = () => { try { localStorage.petelka = JSON.stringify(S); } catch { } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plur = (n, a, b, c) => { const d = n % 100, e = n % 10; return n + ' ' + (d > 10 && d < 20 ? c : e === 1 ? a : e > 1 && e < 5 ? b : c); };
const low = s => s[0].toLowerCase() + s.slice(1);
const mmT = m => String(m).replace('.', ',') + '\u00a0мм';
let tt; const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };
const HUE = ['#e8436b', '#f0c25a', '#3fb6a8', '#f3e6cf', '#7fa6e0', '#f08a4b', '#b58be0', '#8fcf7a', '#e8436b', '#f0c25a', '#3fb6a8', '#f3e6cf', '#7fa6e0'];
const SIZES = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 9, 10, 12];

// ---------- спицы и плотность ----------
const best = () => S.needles.length ? S.needles.slice().sort((a, b) => Math.abs(a - 4.5) - Math.abs(b - 4.5) || b - a)[0] : 4.5;
const mm = () => S.mm && (!S.needles.length || S.needles.includes(S.mm)) ? S.mm : best();
const yarnFor = m => YARNS.find(y => m >= y.a && m < y.b) || YARNS[m < YARNS[0].a ? 0 : YARNS.length - 1];
const gaugeOf = m => { if (S.gauge[m]) return S.gauge[m]; const y = yarnFor(m), k = Math.min(1, Math.max(0, (m - y.a) / (y.b - y.a))); return Math.round(y.g[1] + (y.g[0] - y.g[1]) * k); };

// ---------- объёмная сцена ----------
let P = null; // {st, sc, t, a, b, i, play}
let K3 = null; const load3 = () => K3 ||= import('./knit3d.js');
function stop3() { if (!P) return; cancelAnimationFrame(P.raf); P.dead = 1; P.st && P.st.dispose(); P = null; try { speechSynthesis.cancel(); } catch { } }
async function mount3(name, steps, mod) {
  const el = $('.stage'), me = P = { i: 0, t: 0, play: !matchMedia('(prefers-reduced-motion:reduce)').matches, steps, wait: 0 };
  try {
    const m = await (mod ? import(mod) : load3()); if (me.dead) return; me.sc = m.SCENES[name]; me.st = new m.Stage(el); me.st.look(me.sc.view); window.__P = me;
    if (steps) setStep(0, true); else { me.a = 0; me.b = me.sc.dur; me.sc.run(me.st, 0); }
    let last = 0; const loop = now => {
      if (me.dead) return; me.raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (me.sc.dur && me.play) {
        if (me.wait > 0) { me.wait -= dt; if (me.wait <= 0 && me.next) { const f = me.next; me.next = null; f(); } }
        else { me.t += dt * (S.slow ? .22 : .5); if (me.t >= me.b) { me.t = me.b; me.wait = S.slow ? 1.4 : .9; if (S.voice && steps) me.wait = 3.2; me.next = !steps ? () => { me.t = 0; } : S.all ? () => setStep((me.i + 1) % steps.length, true) : () => { me.play = false; ctl(); }; } me.sc.run(me.st, me.t); }
      }
      me.st.draw();
    }; me.raf = requestAnimationFrame(loop);
  } catch (e) { console.error(e); if (!me.dead) el.innerHTML = '<p style="color:#fff;padding:24px">Не получилось показать объёмную картинку на этом телефоне. Описание шагов ниже работает.</p>'; }
}
function setStep(i, play) {
  if (!P || !P.steps) return; const s = P.steps[i]; P.i = i; P.a = P.t = s[0]; P.b = s[1]; P.wait = 0; P.next = null; P.play = play; if (P.sc) P.sc.run(P.st, P.t);
  document.querySelectorAll('.steps li').forEach((l, k) => { l.classList.toggle('on', k === i); l.firstChild.setAttribute('aria-current', k === i); }); ctl();
  if (S.voice && play) say(s[2] + '. ' + s[3]);
}
const say = t => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/<[^>]+>/g, '')); u.lang = 'ru-RU'; u.rate = .95; speechSynthesis.speak(u); } catch { } };
function ctl() { const b = $('#play'); if (b && P) b.textContent = P.play ? 'Пауза' : 'Показать шаг'; }

// ---------- кусочки ----------
const V = c => `<svg class="st" viewBox="0 0 40 34" style="--c:${c}" aria-hidden="true"><path d="M9 6 18 27M31 6 22 27"/></svg>`;
const LC = { work: '#e8436b', hot: '#dd9a1c', tail: '#3fb6a8', old: '#cdbf9f' };
const legend = l => l ? `<div class="legend">${l.map(([c, t]) => `<span><b style="background:${LC[c]}"></b>${t}</span>`).join('')}</div>` : '';
const stage = (pin) => `<div class="stage${pin ? ' pin' : ''}"><button class="cam" data-a="cam">Вид сначала</button><span class="tip">Крути пальцем</span></div>`;
const back = (h, t) => `<div class="pagehead"><button class="back" data-go="${h}"><svg width="11" height="18" viewBox="0 0 11 18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M9 2 2 9l7 7"/></svg>${t}</button></div>`;
const ICO = { mug: 'M12 18h22v20a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6zM34 23h4a5 5 0 0 1 0 12h-4', scarf: 'M10 14c8 6 24 6 32 0v8c-8 6-24 6-32 0zM30 25l4 20h-9l-3-19', band: 'M8 22c8-6 28-6 36 0v11c-8-6-28-6-36 0zM18 18v10M26 17v10M34 18v10', mitt: 'M17 45V22c0-8 18-8 18 0v23zM17 32l-6-5M17 39h18M23 18v-7M29 18v-7', hat: 'M10 35c0-26 32-26 32 0M8 35h36v9H8zM26 15V9' };
const ico = i => `<svg viewBox="0 0 52 52" fill="none" stroke="var(--red)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO[i]}"/></svg>`;

function scarf() {
  const cols = []; LESSONS.forEach((l, i) => { if (S.done[l.id]) for (let k = 0; k < 3; k++) cols.push(HUE[i % HUE.length]); }); for (let k = 0; k < Math.floor(S.rows / 10); k++) cols.push('#e8436b');
  const show = cols.slice(-24), n = 19, w = 20, h = 13, H = 34 + Math.max(show.length ? 4 : 5.5, show.length) * h + 34; let s = '';
  show.reverse().forEach((c, j) => { let d = ''; for (let i = 0; i < n; i++) { const x = i * w + 10, y = 34 + j * h; d += `M${x - 7} ${y}l6 13M${x + 7} ${y}l-6 13`; } s += `<path d="${d}" stroke="${c}" stroke-width="6.4" stroke-linecap="round"/>`; });
  let loops = ''; const top = show[0] || '#5d7596'; for (let i = 0; i < n; i++) loops += `M${i * w + 4} 36V20a6 6 0 0 1 12 0v16`;
  return `<svg class="scarf" viewBox="0 0 380 ${H}" fill="none" role="img" aria-label="Твой шарф: ${plur(cols.length, 'ряд', 'ряда', 'рядов')}"><path d="M-10 22H362l14 1.5-14 3H-10z" fill="#d9a55f"/>${`<path d="${loops}" stroke="${top}" stroke-width="5" stroke-linecap="round"/>`}${s}${show.length ? '' : '<text x="190" y="70" text-anchor="middle" fill="#c3d0e0" font-size="17">Каждый урок и каждые 10 рядов</text><text x="190" y="92" text-anchor="middle" fill="#c3d0e0" font-size="17">добавят сюда полоску</text>'}</svg>`;
}

// ---------- экраны ----------
const R = {
  home() {
    const nx = LESSONS.find(l => !S.done[l.id]), d = LESSONS.filter(l => S.done[l.id]).length;
    return `<div class="hero"><button class="allc" data-go="courses">Все курсы</button><h1>Спицы</h1><p>${d ? `Пройдено ${d} из ${LESSONS.length}. Шарф растёт.` : 'Научимся вязать спицами с самого нуля.'}</p>${scarf()}</div>
    <div class="go">${nx ? `<button class="btn main" data-go="l/${nx.id}"><span>${d ? 'Дальше' : 'Начать'}: ${nx.t}<small>${nx.sub}</small></span><span>${nx.time}</span></button>` : `<button class="btn main" data-go="things"><span>Все уроки пройдены<small>Выбирай, что свяжешь</small></span></button>`}</div>
    <h2>Уроки</h2><ul class="path">${LESSONS.map((l, i) => `<li class="${S.done[l.id] ? 'done' : l === nx ? 'now' : ''}"><button data-go="l/${l.id}">${V(HUE[i % HUE.length] === '#f3e6cf' ? '#c9b48e' : HUE[i % HUE.length])}<span><h3>${l.t}</h3><small>${l.sub}</small></span><i>${S.done[l.id] ? 'готово' : l.time}</i></button></li>`).join('')}</ul>`;
  },
  l(id) {
    const i = LESSONS.findIndex(l => l.id === id), l = LESSONS[i]; if (!l) return R.home(); const nx = LESSONS[i + 1];
    setTimeout(() => l.scene && mount3(l.scene, l.steps));
    return back('home', 'Уроки') + `<h1>${l.t}</h1><p>${l.about}</p>${l.pre ? `<h2>Сначала</h2><ol class="ol">${l.pre.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}
    ${l.scene ? stage(l.steps) + legend(l.legend) : ''}
    ${l.steps ? `<div class="ctl"><button class="btn sq" data-a="prev" aria-label="Предыдущий шаг">‹</button><button class="btn main" id="play" data-a="play">Пауза</button><button class="btn sq" data-a="next" aria-label="Следующий шаг">›</button></div>
    <ol class="steps">${l.steps.map((s, k) => `<li><button data-step="${k}"><b>${k + 1}. ${s[2]}</b><span>${s[3]}</span></button></li>`).join('')}</ol><div class="tog"><button class="chip" data-t="slow" aria-pressed="${S.slow}">Медленно</button><button class="chip" data-t="all" aria-pressed="${S.all}">Все шаги подряд</button><button class="chip" data-t="voice" aria-pressed="${S.voice}">Читать вслух</button></div>` : ''}
    ${l.list ? `<ol class="ol">${l.list.map(x => `<li>${x}</li>`).join('')}</ol>` : ''}
    ${l.after ? `<p>${l.after}</p>` : ''}${l.needles ? needles() : ''}${l.gauge ? gaugeBox() : ''}
    ${l.task ? `<div class="box"><h3>Теперь руками</h3><p>${l.task.t}</p>${l.task.u.startsWith('ряд') && l.task.n > 1 ? `<button class="btn" data-a="taskcnt" data-id="${l.id}">Считать ряды</button>` : ''}</div>` : ''}
    <h2>Проверь себя</h2><div class="check">${l.check.map(c => `<label><input type="checkbox">${c}</label>`).join('')}</div>
    ${l.trouble ? `<h2>Если не выходит</h2>${l.trouble.map(t => { const x = TROUBLES.find(q => q.id === t); return `<button class="row" data-go="e/${t}"><span>${x.t}</span><i>›</i></button>`; }).join('')}` : ''}
    ${l.video ? `<h2>Посмотреть на живые руки</h2>${l.video.map(v => `<a class="btn" style="margin:8px 0" href="${v[1]}" target="_blank" rel="noopener">${v[0]}</a>`).join('')}` : ''}
    <button class="btn main" style="margin-top:24px" data-a="done" data-id="${l.id}">${S.done[l.id] ? (nx ? 'Дальше: ' + nx.t : 'К урокам') : 'Получилось'}</button>${S.done[l.id] ? '' : nx ? `<button class="btn" style="margin-top:10px" data-go="l/${nx.id}">Пока пропустить</button>` : ''}`;
  },
  things() {
    return `<div class="pagehead"><h1>Что связать</h1><p class="mut">Петли посчитаны под твои спицы: ${mmT(mm())}. <button style="color:var(--red);font-weight:700;padding:8px 0" data-go="needles">Поменять</button></p></div>
    ${PROJECTS.map(p => { const miss = p.need.filter(n => !S.done[n]).length; return `<button class="row" data-go="p/${p.id}">${ico(p.ico)}<span><h3>${p.t}</h3><small>${p.lvl}, ${p.time}</small><small>${miss ? 'осталось пройти ' + plur(miss, 'урок', 'урока', 'уроков') : 'можно начинать'}</small></span><i>›</i></button>`; }).join('')}`;
  },
  p(id) {
    const p = PROJECTS.find(x => x.id === id); if (!p) return R.things(); const m = mm(), g = gaugeOf(m), h = S.ask[id] || p.ask?.[1], n = p.sts(g, h), st = p.st(g, h), wid = p.ask && id !== 'band' ? h : id === 'scarf' ? 20 : 10, tail = Math.ceil((wid * 3 + 20) / 10) * 10, y = yarnFor(m), miss = p.need.filter(x => !S.done[x]).map(x => LESSONS.find(l => l.id === x));
    return back('things', 'Вещи') + `<h1>${p.t}</h1><p class="mut">${p.lvl}, ${p.time}, ${p.size}</p>
    ${p.ask ? `<div class="box"><label><h3>${p.ask[0]}</h3><p class="sm mut">${p.note}</p><input type="number" inputmode="numeric" data-ask="${id}" value="${h}" min="12" max="70"></label></div>` : ''}
    <div class="nums"><div><b>${n}</b>петель набрать</div><div><b>${tail} см</b>хвост для набора</div><div><b>${mmT(m)}</b>спицы</div></div>
    <p><b>Пряжа:</b> ${low(y.n)}, ${p.yarn}. На этикетке будет примерно ${y.m} м в 100 г.</p>${p.ask ? '' : `<p>${p.note}</p>`}
    ${S.gauge[m] ? `<p class="mut sm">Считаю по твоему образцу: ${plur(g, 'петля', 'петли', 'петель')} в 10 см.</p>` : `<p class="mut sm">Пока считаю по средней плотности, ${plur(g, 'петля', 'петли', 'петель')} в 10 см. <button style="color:var(--red);font-weight:700;padding:6px 0" data-go="l/gauge">Свяжи образец</button>, и будет точнее.</p>`}
    <h2>План</h2><ol class="ol">${st.map(s => `<li><b>${s[0]}${s[1] > 1 ? ', примерно ' + plur(s[1], 'ряд', 'ряда', 'рядов') : ''}.</b> ${s[3]}</li>`).join('')}</ol>
    ${miss.length ? `<h2>Сначала пройди</h2>${miss.map(l => `<button class="row" data-go="l/${l.id}"><span><h3>${l.t}</h3></span><i>›</i></button>`).join('')}` : ''}
    <button class="btn main" style="margin-top:20px" data-a="begin" data-id="${id}">Начать и считать ряды</button>`;
  },
  count() {
    const c = S.counters.find(x => x.id === S.cur) || S.counters[0], p = c.pid && PROJECTS.find(x => x.id === c.pid), s = c.st && c.st[c.k], n = c.row + 1, end = c.st && c.k >= c.st.length;
    const hint = end ? 'Готово!' : s ? (HINT[s[2]] || HINT.free)(n) : c.pat ? HINT[c.pat](n) : 'Нажимай после каждого ряда';
    wake(); return `<div class="pagehead"><h1>Счётчик рядов</h1></div><div class="tog" style="margin-top:10px">${S.counters.map(x => `<button class="chip" data-cur="${x.id}" aria-pressed="${x === c}">${esc(x.n)}</button>`).join('')}</div>
    ${end ? `<div class="box"><h3>${esc(c.n)}: готово</h3><p>Поздравляю, вещь связана! Осталось спрятать хвостики и постирать.</p><button class="btn" data-go="l/ends">Как спрятать хвостики</button></div>` : `
    <button class="cnt" data-a="plus"><span>${s ? esc(s[0]) : 'связано рядов'}</span><b>${c.row}</b><span>${s ? (s[1] > 1 ? 'из ' + s[1] : 'последний шаг этапа') : c.max ? 'из ' + c.max : ''}</span><em>${n > 1 || s || c.pat ? (s && s[2] === 'bind' ? '' : 'Ряд ' + n + ': ') : ''}${hint}</em></button>
    ${s && s[1] > 1 ? `<div class="bar"><i style="width:${Math.min(100, c.row / s[1] * 100)}%"></i></div>` : ''}`}
    <div class="ctl" style="margin-top:16px"><button class="btn" data-a="minus">Убрать ряд</button>${s ? `<button class="btn" data-a="stage">Этап готов</button>` : `<button class="btn" data-a="zero">Сначала</button>`}</div>
    ${c.sts ? `<p class="mut">На спице должно быть ${plur(c.sts, 'петля', 'петли', 'петель')}${s && c.k > 0 && c.pid === 'hat' ? ' до макушки' : ''}. Спицы ${mmT(c.mm)}.</p>` : ''}${s ? `<p>${s[3]}</p>` : ''}
    <p class="mut sm">Всего связано ${plur(S.rows, 'ряд', 'ряда', 'рядов')}. Экран на этой странице не гаснет, если телефон это умеет.</p>
    ${c.id !== 'free' ? `<button class="btn" data-a="del">Убрать этот счётчик</button>` : ''}`;
  },
  errs() { return `<div class="pagehead"><h1>Что случилось?</h1><p class="mut">Почти всё чинится за пару минут.</p></div>${TROUBLES.map(t => `<button class="row" data-go="e/${t.id}"><span>${t.t}</span><i>›</i></button>`).join('')}`; },
  e(id) {
    const t = TROUBLES.find(x => x.id === id); if (!t) return R.errs(); if (t.scene) setTimeout(() => mount3(t.scene));
    return back('errs', 'Ошибки') + `<h1>${t.t}</h1><p class="mut">${t.why}</p>${t.scene ? stage() + legend(t.legend) : ''}<h2>Как исправить</h2><ol class="ol">${t.fix.map(x => `<li>${x}</li>`).join('')}</ol>`;
  },
  more() {
    return `<div class="pagehead"><h1>Справка</h1></div><button class="row" data-go="needles"><span><h3>Мои спицы</h3><small>${S.needles.length ? S.needles.map(mmT).join(', ') : 'отметь, какие есть'}</small></span><i>›</i></button>
    <h2>Узоры</h2>${PATTERNS.map(p => `<button class="row" data-go="u/${p.id}"><span><h3>${p.t}</h3><small>${p.sts}</small></span><i>›</i></button>`).join('')}
    <h2>Словарик</h2><dl>${DICT.map(d => `<dt>${d[0]}</dt><dd>${d[1]}</dd>`).join('')}</dl>`;
  },
  needles() { return back('more', 'Справка') + `<h1>Мои спицы</h1>${needles()}`; },
  u(id) {
    const p = PATTERNS.find(x => x.id === id); if (!p) return R.more(); setTimeout(() => mount3('p_' + id));
    return back('more', 'Справка') + `<h1>${p.t}</h1><p>${p.n}</p>${stage()}${legend(p.legend)}<h2>Как вязать</h2><p><b>Петель:</b> ${p.sts.toLowerCase()}</p><ul class="ul">${p.rows.map(r => `<li>${r}</li>`).join('')}</ul>`;
  },
};
function needles() {
  const m = mm(), y = yarnFor(m), b = best();
  return `<div id="nd"><h2>Какие спицы у тебя есть?</h2><p class="mut sm">Размер выбит на спице или на шляпке. Не видно? Измерь толщину линейкой.</p><div class="tog">${SIZES.map(s => `<button class="chip" data-nd="${s}" aria-pressed="${S.needles.includes(s)}">${String(s).replace('.', ',')}</button>`).join('')}</div>
  ${S.needles.length ? `<div class="box"><h3>Начни с ${mmT(b)}</h3><p>${b < 3.5 ? 'Твои спицы тонкие, петли будут мелкими. Получится, но для первых уроков удобнее 4–5 мм.' : b > 6 ? 'Твои спицы толстые: вяжется быстро, но поначалу непривычно держать. Для учёбы удобнее 4–5 мм.' : 'Удобный размер: петли хорошо видно и руки не устают.'}</p>
  ${S.needles.length > 1 ? `<p class="sm mut">Считать проекты для спиц:</p><div class="tog">${S.needles.map(s => `<button class="chip" data-mm="${s}" aria-pressed="${s === m}">${mmT(s)}</button>`).join('')}</div>` : ''}
  <p><b>Пряжа для ${mmT(m)}:</b> ${low(y.n)}, примерно ${y.m} м в 100 г. Если на этикетке другой размер спиц, верь этикетке.</p></div>` : ''}</div>`;
}
const gaugeBox = () => `<div class="box"><label><h3>Петель в 10 см на спицах ${mmT(mm())}</h3><p class="sm mut">Обычно около ${yarnFor(mm()).g.join('–')}.</p><input type="number" inputmode="decimal" id="gg" min="4" max="45" step="0.5" value="${S.gauge[mm()] || ''}"></label></div>`;

// ---------- навигация и события ----------
const NAV = [['home', 'Уроки', 'M4 5l5 14M20 5l-5 14M9 5l3 8 3-8'], ['things', 'Вещи', 'M5 17c0-14 14-14 14 0M4 17h16v4H4zM12 6V3'], ['count', 'Счётчик', 'M12 5v14M5 12h14'], ['errs', 'Ошибки', 'M12 3 2 20h20zM12 10v4M12 17v.1'], ['more', 'Справка', 'M4 5h7v15H4zM13 5h7v15h-7z']];
const TAB = { l: 'home', p: 'things', e: 'errs', u: 'more', needles: 'more' };
let lock; async function wake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch { } }
function render(keep) {
  stop3(); stopG(); const h = location.hash.slice(1) || (S.course ? ({ guitar: 'ghome', hook: 'chome' }[S.course] || 'home') : 'courses'), [r, a] = h.split('/'), f = Object.hasOwn(R, r) ? r : 'courses', y = scrollY, gt = GTAB[f], ct = CTAB[f], tab = gt || ct || TAB[f] || f;
  if (f !== 'courses') { const c = gt ? 'guitar' : ct ? 'hook' : 'knit'; if (S.course !== c) { S.course = c; save(); } }
  app.innerHTML = R[f](a); $('#nav').hidden = f === 'courses'; $('#nav').innerHTML = (gt ? GNAV : ct ? CNAV : NAV).map(n => `<button data-go="${n[0]}"${n[0] === tab ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${n[2]}"/></svg>${n[1]}</button>`).join('');
  scrollTo(0, keep ? y : 0); const w = f === 'count' || f === 'l' || gt || f === 'cl' || f === 'work'; if (w) wake(); else if (lock) lock.release();
}
const go = h => { if (location.hash.slice(1) === h) render(); else location.hash = h; };
addEventListener('hashchange', () => render());
document.addEventListener('visibilitychange', () => { if (!document.hidden && /count|^#(work|cl|l|gl|gs|gc|tuner|rhythm)/.test(location.hash)) wake(); });
const cur = () => S.counters.find(x => x.id === S.cur) || S.counters[0];
function nextStage(c) { c.k++; c.row = 0; toast(c.k >= c.st.length ? 'Вещь связана!' : 'Дальше: ' + c.st[c.k][0]); }
const A = {
  cam() { P?.st?.look(P.sc.view); }, play() { if (!P?.steps) return; if (P.play) { P.play = false; ctl(); } else setStep(P.i, true); },
  prev() { P?.steps && setStep((P.i + P.steps.length - 1) % P.steps.length, true); }, next() { P?.steps && setStep((P.i + 1) % P.steps.length, true); },
  done(b) { const id = b.dataset.id, i = LESSONS.findIndex(l => l.id === id), was = S.done[id]; S.done[id] = 1; save(); if (was && LESSONS[i + 1]) go('l/' + LESSONS[i + 1].id); else { go('home'); if (!was) toast('Плюс три ряда на твоём шарфе'); } },
  taskcnt(b) { const l = LESSONS.find(x => x.id === b.dataset.id), id = 't-' + l.id; if (!S.counters.some(c => c.id === id)) S.counters.push({ id, n: l.t, row: 0, max: l.task.n, pat: { stock: 'stock', rib: 'rib2', purl: 'purl' }[l.id] || 'garter', sts: l.id === 'rib' ? 14 : 20, mm: mm() }); S.cur = id; save(); go('count'); },
  begin(b) { const p = PROJECTS.find(x => x.id === b.dataset.id), m = mm(), g = gaugeOf(m), h = S.ask[p.id] || p.ask?.[1], id = 'p' + Date.now(), same = S.counters.filter(c => c.pid === p.id).length; S.counters.push({ id, pid: p.id, n: p.t + (same ? ' ' + (same + 1) : ''), row: 0, k: 0, st: p.st(g, h), sts: p.sts(g, h), mm: m }); S.cur = id; save(); go('count'); },
  plus() { const c = cur(); c.row++; S.rows++; const s = c.st && c.st[c.k]; if (s && c.row >= s[1]) nextStage(c); else if (c.max && c.row === c.max) toast('Задание выполнено!'); save(); render(true); },
  minus() { const c = cur(); if (c.row) { c.row--; S.rows = Math.max(0, S.rows - 1); } else if (c.k) { c.k--; c.row = c.st[c.k][1] - 1; S.rows = Math.max(0, S.rows - 1); } save(); render(true); },
  stage() { nextStage(cur()); save(); render(true); }, zero() { cur().row = 0; save(); render(true); },
  del(b) { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно убрать? Нажми ещё раз'; return; } S.counters = S.counters.filter(c => c.id !== S.cur); S.cur = 'free'; save(); render(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go) go(d.go); else if (d.a) A[d.a](b); else if (d.step) { setStep(+d.step, true); const s = $('.stage'); if (s && s.getBoundingClientRect().top < -40) s.scrollIntoView({ behavior: 'smooth' }); } // нажал шаг внизу: вернуться к картинке
  else if (d.t) { S[d.t] = !S[d.t]; b.setAttribute('aria-pressed', S[d.t]); save(); if (d.t === 'voice') { if (S.voice) P?.steps && setStep(P.i, true); else speechSynthesis?.cancel(); } }
  else if (d.cur) { S.cur = d.cur; save(); render(true); }
  else if (d.nd || d.mm) { if (d.nd) { const n = +d.nd; S.needles = S.needles.includes(n) ? S.needles.filter(x => x !== n) : [...S.needles, n].sort((a, b) => a - b); if (!S.needles.includes(S.mm)) S.mm = 0; } else S.mm = +d.mm; save(); $('#nd').outerHTML = needles(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'gg') { const v = parseFloat(t.value); if (v >= 4 && v <= 45) { S.gauge[mm()] = v; toast('Запомнил. Проекты пересчитаны'); } else { delete S.gauge[mm()]; if (t.value) toast('Нужно число от 4 до 45'); } save(); }
  if (t.dataset.ask) { const v = +t.value, [a, b] = t.dataset.ask === 'mitts' ? [12, 30] : [35, 70]; if (v >= a && v <= b) { S.ask[t.dataset.ask] = v; save(); render(true); } else toast(`Введи число от ${a} до ${b}`); }
});
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (performance.now() < 15000) location.reload(); }); // вышло обновление: показать сразу
if ('serviceWorker' in navigator && !location.search.includes('nosw')) navigator.serviceWorker.register('sw.js').catch(() => { });
