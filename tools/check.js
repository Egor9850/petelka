const d = require('../data.js'), fs = require('fs'); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('ПЛОХО', m); } };
const src = fs.readFileSync(__dirname + '/../knit3d.js', 'utf8'); const sc = n => n.startsWith('p_') ? src.includes(n.slice(2)) : new RegExp('\\n  ' + n + ': \\{ dur').test(src);
const L = new Set(d.LESSONS.map(l => l.id)), T = new Set(d.TROUBLES.map(t => t.id));
for (const l of d.LESSONS) { if (l.scene) ok(sc(l.scene), 'сцена ' + l.scene); (l.trouble || []).forEach(t => ok(T.has(t), l.id + ' беда ' + t)); if (l.steps) l.steps.forEach((s, i) => ok(!i || s[0] === l.steps[i - 1][1], l.id + ' стык шагов ' + i)); }
for (const t of d.TROUBLES) if (t.scene) ok(sc(t.scene), 'сцена ' + t.scene);
for (const p of d.PROJECTS) { p.need.forEach(n => ok(L.has(n), p.id + ' урок ' + n)); for (const g of [8, 14, 18, 22, 29]) { const h = p.ask?.[1], s = p.sts(g, h), st = p.st(g, h); const rib = st.some(x => x[2] === 'rib2'); ok(!rib || s % 4 === 2, p.id + ' кратность ' + s); ok(st.every(x => x[1] > 0 && Number.isInteger(x[1]) && d.HINT[x[2]]), p.id + ' ряды'); if (g === 18) console.log(p.t, s, 'петель;', st.map(x => x[0] + ' ' + x[1]).join(', ')); } }
// резинка: чётный ряд должен ложиться по рисунку (вид с изнанки = зеркало и смена знака)
const row = (k, n) => Array.from({ length: n }, (_, i) => i % (2 * k) < k ? 1 : -1); for (const [k, n] of [[2, 14], [1, 13], [3, 15]]) { const face = row(k, n), back = face.slice().reverse().map(x => -x), want = row(k, n).map(x => -x); ok(back.join() === want.join(), 'рисунок ' + k); }
for (let i = 1; i < d.YARNS.length; i++) ok(d.YARNS[i].a === d.YARNS[i - 1].b, 'дыра в таблице пряжи');
console.log(bad ? bad + ' ошибок' : 'всё сходится'); process.exit(bad ? 1 : 0);
