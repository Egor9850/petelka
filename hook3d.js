// Крючок в объёме. Вяжем справа налево, крючок в правой руке, нить от клубка на левом указательном.
// Нить одна: каждый столбик = петли, которые она делает по порядку. Петля = 7 точек: вход, перед, перед-верх, верх, зад-верх, зад, выход.
import * as THREE from './vendor/three.module.min.js';
import { Stage } from './knit3d.js';
export { Stage };
const RY = .125, V = (x, y, z) => [x, y, z], mix = (a, b, t) => a + (b - a) * t;
const L = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], mixP = (a, b, t) => a.map((p, i) => L(p, b[i], t));
const ease = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function key(K, t) { let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], u = ease(clamp((t - a.t) / (b.t - a.t))), o = {}; for (const k in a) o[k] = mix(a[k], b[k], u); return o; }
const fill = K => { for (let i = 1; i < K.length; i++) K[i] = { ...K[i - 1], ...K[i] }; return K; };

// ---------- готовые петли. c: центр столбика по x, y0: верх прошлого ряда, y1: верх этого ----------
const top = (c, y, n = 1) => [V(c + .42, y - .3, -.12), V(c + .34, y + .04, .06), V(c - .1, y + .1, .25), V(c - .1 - .8 * n, y - .1, .02), V(c - .1, y + .1, -.25), V(c + .3, y - .02, -.1), V(c + .36, y - .34, -.22)];
// ножки столбика: выходят из-под верхушки прошлого ряда вперёд и расходятся галочкой
const legs = (c, y0, y1, o = {}) => { const b = o.b ?? c, w = o.w ?? .24, z = o.free ? .2 : .42; return [V(b + .1, y0 - .3, -.3), V(b + .09, y0 - .2, z), V(mix(b, c, .6) + w, mix(y0, y1, .52), .26), V(c + .06, y1 - .14, -.04), V(mix(b, c, .6) - w, mix(y0, y1, .52), .26), V(b - .09, y0 - .2, z), V(b - .1, y0 - .3, -.3)]; };
const band = (c, y) => [V(c + .3, y - .28, -.16), V(c + .3, y - .2, .1), V(c + .14, y - .06, .4), V(c - .1, y + .1, .42), V(c - .3, y + .2, .2), V(c - .28, y + .1, -.12), V(c - .05, y - .05, -.28)]; // накид
const upper = (c, a, b) => [V(c + .1, a - .1, -.24), V(c + .12, a, .1), V(c + .2, mix(a, b, .5), .22), V(c + .05, b - .14, -.02), V(c - .2, mix(a, b, .5), .22), V(c - .1, a, .1), V(c - .1, a - .15, -.24)];
export const HS = 1, HD = 2.1; // высота СБН и ССН
export function stitch(kind, c, y0, o) { // без верхушки прошлой петли
  if (kind === 'ch') return top(c, y0);
  if (kind === 'sc') return [...legs(c, y0, y0 + HS, o), ...top(c, y0 + HS)];
  return [...band(c, y0 + .95), ...legs(c, y0, y0 + 1.15, { ...o, w: .17 }), ...upper(c, y0 + 1.05, y0 + HD), ...top(c, y0 + HD)];
}
const turn = P => P.map(p => V(-p[0], p[1], -p[2]));
function row(kind, from, to, y0, flip, o = {}) { const P = [V(from + .9, y0 + (kind === 'ch' ? -.1 : .2), -.1)]; if (kind !== 'ch') P.push(...top(from + 1, y0 + (kind === 'sc' ? HS : HD))); for (let c = from; c >= to; c--) P.push(...stitch(kind, c, y0, o)); P.push(V(to - .8, y0 + (kind === 'ch' ? -.1 : .3), -.1)); return flip ? turn(P) : P; }

// ---------- крючок ----------
function hookMesh(st) {
  const g = st.needles.H = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x9fb4c8, roughness: .28, metalness: .45 }), s = new THREE.Shape();
  s.moveTo(-.02, .02); s.bezierCurveTo(.1, .03, .13, .16, .13, .3); s.lineTo(.12, .36); s.bezierCurveTo(.1, .4, .06, .4, .02, .37); s.bezierCurveTo(-.06, .34, -.07, .44, -.04, .55); s.bezierCurveTo(.0, .75, .1, .85, .11, 1.05); s.lineTo(-.11, 1.05); s.lineTo(-.12, .3); s.bezierCurveTo(-.12, .14, -.08, .03, -.02, .02);
  const e = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelThickness: .09, bevelSize: .075, bevelSegments: 5, curveSegments: 14 }); e.translate(0, 0, -.06);
  const sh = new THREE.LatheGeometry([[0, .95], [.15, .96], [.19, 1.12], [.19, 4.2], [.3, 4.6], [.33, 5], [.33, 12]].map(p => new THREE.Vector2(...p)), 24);
  for (const q of [e, sh]) { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); } st.scene.add(g); return g;
}
function hook(st, tip, d, open) { // open: куда смотрит зев
  const g = st.needles.H || hookMesh(st), y = new THREE.Vector3(...d).normalize(), x = new THREE.Vector3(...open); x.addScaledVector(y, -x.dot(y)).normalize(); const z = x.clone().cross(y); g.visible = true; g.position.set(...tip); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
// петля на крючке: a вход, b выход, s расстояние от носика
const F0 = V(-3.1, 2.3, -1.5);
function finger(st, F) { st.finger('F', V(F[0] - .1, F[1] - .5, F[2]), V(F[0] - 2.6, F[1] - 1.7, F[2] + .3), .42); }
const toBall = F => [F, V(F[0] - .3, F[1] - .2, F[2] - .45), V(F[0] - .35, F[1] - 1, F[2] - .5), V(F[0] - .3, F[1] - 4.5, F[2] - .3)];

// Сцена столбика. segs: [{id, a:[вход], b:[выход], fin:[7 точек]}]; ключи: tip(x,y,z) dir(dx,dy,dz) open(ox,oy,oz) и для каждой петли id: f поймана, s место на крючке, e готова
function work(segs, K, base, o = {}) {
  return (st, t) => {
    const p = key(K, t), tip = V(p.x, p.y, p.z), d = norm(V(p.dx, p.dy, p.dz)), F = V(F0[0] + (p.fx || 0), F0[1] + (o.fy || 0), F0[2]);
    const up = norm(V(-d[0] * d[1], 1 - d[1] * d[1], -d[2] * d[1])), sd = V(up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]); // вокруг оси: up вверх, sd вбок
    const sg = sd[2] >= 0 ? 1 : -1, ring = (s, deg, r = .32) => { const q = deg * Math.PI / 180, c = Math.cos(q) * r * sg, n = Math.sin(q) * r; return tip.map((v, i) => v + d[i] * s + sd[i] * c + up[i] * n); };
    base(st, p); let P = [...o.pre], hot = [], prev = P[P.length - 1];
    for (const g of segs) {
      const f = p[g.id + 'f'], s = p[g.id + 's'], e = p[g.id + 'e'], r = p[g.id + 'r'] ?? .32, a = g.a, b = g.b, w = .06;
      const on = [a, L(a, ring(s - w, -35, r + .05), .6), ring(s - w, 15, r), ring(s, 90, r), ring(s + w, 165, r), L(b, ring(s + w, 215, r + .05), .6), b];
      if (g.wrap) { on[0] = ring(s - .3, 200, .36); on[1] = ring(s - .24, 270, .34); on[2] = ring(s - .12, 340, .32); on[3] = ring(s, 60, .32); on[4] = ring(s + .1, 130, .32); on[5] = ring(s + .12, 200, .33); on[6] = ring(s + .1, 250, .42); }
      const line = on.map((_, i) => L(prev, F, .05 + i * .035)); let q = f >= 1 ? on : mixP(line, on, f); if (e > 0) q = mixP(q, g.fin, e);
      if (g.hot) for (let i = 0; i < 7; i++) hot[P.length + i] = g.hot; P.push(...q); prev = q[6];
    }
    P.push(L(prev, F, .35), L(prev, F, .7), ...toBall(F)); st.yarn('N', P, 'work', RY, hot);
    hook(st, tip, d, V(p.ox, p.oy, p.oz)); finger(st, F);
  };
}
const R0 = { x: -.2, y: 1.5, z: .12, dx: 1, dy: .16, dz: .3, ox: 0, oy: 1, oz: .2, fx: 0 }; // крючок в покое над x = 0, y от верха
const at = (x, y, o = {}) => ({ ...R0, x: R0.x + x, y: y + .42, ...o });
const IN1 = (x, y) => ({ x: x + .05, y: y - .12, z: .95, dx: .75, dy: 1.25, dz: 1.1, ox: 0, oy: 1, oz: .3 }), IN2 = (x, y) => ({ x: x - .3, y: y - .38, z: -.75, dx: .8, dy: 1.15, dz: 1.5 });
const DN = { ox: -.2, oy: -1, oz: .2 }, UPO = { ox: 0, oy: 1, oz: .2 };
const oldRows = (kind, y0, n = 3, o = {}) => st => { for (let j = 0; j < n; j++) { const h = kind === 'dc' ? HD : HS; st.yarn('o' + j, row(kind, 5, -6, y0 - h * (j + 1), j % 2 === 0, o), 'old', RY); } };
const done = (kind, from, to, y0) => { const P = row(kind, from, to, y0); P.pop(); return P; };

// ---------- воздушная петля ----------
const chPre = (() => { const P = [V(6, -.4, 0)]; for (let c = 5; c >= 1; c--) P.push(...top(c, 0)); return P.slice(0, -7); })();
const ch = work([{ id: 'a', a: top(1, 0)[0], b: top(1, 0)[6], fin: top(1, 0) }, { id: 'n', a: top(0, 0)[0], b: top(0, 0)[6], fin: top(0, 0), hot: 1 }], fill([
  { t: 0, ...at(0, 0), as: .95, af: 1, ae: 0, nf: 0, ns: .42, ne: 0 },
  { t: 1, ...UPO, nf: 1, x: -.55 },
  { t: 1.6, ...DN, x: -.3 },
  { t: 2.3, x: .75, as: .1 },
  { t: 2.9, x: .6, ae: 1, ns: .6 },
  { t: 3.6, ...at(-1, 0), ns: .95 }, { t: 4 }]), () => { }, { pre: chPre });

// ---------- столбики. y0 = 0: верх прошлого ряда ----------
const A = (c, y) => ({ id: 'a', a: top(c, y)[0], b: top(c, y)[6], fin: top(c, y) }), NEW = (c, y) => ({ id: 'n', a: top(c, y)[0], b: top(c, y)[6], fin: top(c, y), hot: 1 });
const LEG = (id, c, o = {}) => { const f = o.fin || legs(c, 0, HS); return { id, a: f[1], b: f[5], fin: f, hot: .55 }; };
const cut = P => P.slice(0, -7);
const sc = work([A(1, HS), LEG('b', 0), NEW(0, HS)], fill([
  { t: 0, ...at(0, HS), as: .95, af: 1, ae: 0, bf: 0, bs: .42, be: 0, nf: 0, ns: .42, ne: 0 },
  { t: .8, ...IN1(0, 0), as: 1.5 }, { t: 1.5, ...IN2(0, 0), as: 2.5 },
  { t: 2.2, bf: 1 }, { t: 2.6, ...DN },
  { t: 3.1, ...IN1(0, 0), ...DN, as: 1.6 }, { t: 3.8, ...at(-.15, HS), bs: .62, as: 1.15 },
  { t: 4.6, nf: 1, x: -.75, bs: .95, as: 1.45 }, { t: 5, ...DN },
  { t: 5.8, x: .8, bs: .05, as: .15 }, { t: 6.4, x: .7, be: 1, ae: 1, ns: .6 }, { t: 7.1, ...at(-1, HS), ns: .95 }, { t: 7.5 }]), oldRows('sc', 0), { pre: cut(done('sc', 5, 1, 0)) });
const ss = work([A(1, 0), { id: 'n', a: V(.1, -.2, .42), b: V(-.1, -.2, .42), fin: top(0, .12), hot: 1 }], fill([
  { t: 0, ...at(0, .1), as: .95, af: 1, ae: 0, nf: 0, ns: .42, ne: 0 }, { t: .8, ...IN1(0, 0), as: 1.5 }, { t: 1.5, ...IN2(0, 0), as: 2.5 }, { t: 2.2, nf: 1 }, { t: 2.6, ...DN }, { t: 3.2, ...IN1(0, 0), ...DN, as: 1.3 },
  { t: 4, x: .9, y: .5, z: .4, dx: 1, dy: .16, dz: .3, as: .15 }, { t: 4.6, ae: 1, ns: .6 }, { t: 5.3, ...at(-1, .1), ns: .95 }, { t: 5.7 }]), oldRows('sc', 0), { pre: cut([V(6, -.2, 0), ...[5, 4, 3, 2, 1].flatMap(c => top(c, .1))]) });
const dl = legs(0, 0, 1.15, { w: .17 }), du = upper(0, 1.05, HD);
const dc = work([A(1, HD), { id: 'y', wrap: 1, a: V(0, 0, 0), b: V(0, 0, 0), fin: band(0, .95), hot: .3 }, LEG('b', 0, { fin: dl }), { id: 'c', a: V(.12, 1.05, .1), b: V(-.12, 1.05, .1), fin: du, hot: .7 }, NEW(0, HD)], fill([
  { t: 0, ...at(0, HD), as: .95, af: 1, ae: 0, yf: 0, ys: .5, ye: 0, bf: 0, bs: .42, be: 0, cf: 0, cs: .42, ce: 0, nf: 0, ns: .42, ne: 0 },
  { t: .8, yf: 1, x: -.4, as: 1.2 }, { t: 1.6, ...IN1(0, 0), ys: 1.2, as: 1.9 }, { t: 2.2, ...IN2(0, 0), ys: 2.2, as: 2.9 },
  { t: 2.8, bf: 1 }, { t: 3.1, ...DN }, { t: 3.6, ...IN1(0, 0), ...DN, ys: 1.1, as: 1.8 }, { t: 4.2, ...at(-.1, 1.3), bs: .6, ys: 1, as: 1.5 },
  { t: 4.9, cf: 1, x: -.75, bs: .95, ys: 1.35, as: 1.85 }, { t: 5.2, ...DN }, { t: 5.9, x: .45, bs: .05, ys: .15, as: .75, cs: .42 }, { t: 6.5, ...at(.05, HD), ...DN, be: 1, ye: 1, cs: .55, as: .95 },
  { t: 7.2, ...UPO, nf: 1, x: -.75, cs: .95, as: 1.4 }, { t: 7.5, ...DN }, { t: 8.2, x: .8, cs: .05, as: .15 }, { t: 8.8, x: .7, ce: 1, ae: 1, ns: .6 }, { t: 9.5, ...at(-1, HD), ns: .95 }, { t: 9.9 }]), oldRows('sc', 0), { pre: cut(done('dc', 5, 1, 0)), fy: .9 });
// убавка: два начатых столбика закрываем вместе
const dec = work([A(1, HS), LEG('b', 0, { fin: legs(-.42, 0, HS, { b: 0 }) }), LEG('c', -1, { fin: legs(-.58, 0, HS, { b: -1 }) }), NEW(-.5, HS)], fill([
  { t: 0, ...at(0, HS), as: .95, af: 1, ae: 0, bf: 0, bs: .42, be: 0, cf: 0, cs: .42, ce: 0, nf: 0, ns: .42, ne: 0 },
  { t: .7, ...IN1(0, 0), as: 1.5 }, { t: 1.2, ...IN2(0, 0), as: 2.5 }, { t: 1.8, bf: 1 }, { t: 2.1, ...DN }, { t: 2.6, ...IN1(0, 0), ...DN, as: 1.6 }, { t: 3.2, ...at(-.2, HS), bs: .62, as: 1.2 },
  { t: 4, ...IN1(-1, 0), bs: 1.4, as: 2.1 }, { t: 4.6, ...IN2(-1, 0), bs: 2.4, as: 3.1 }, { t: 5.2, cf: 1 }, { t: 5.5, ...DN }, { t: 6, ...IN1(-1, 0), ...DN, bs: 1.4, as: 2.1 }, { t: 6.6, ...at(-.9, HS), cs: .6, bs: 1.2, as: 1.8 },
  { t: 7.3, nf: 1, x: -1.4, cs: .95, bs: 1.5, as: 2.1 }, { t: 7.6, ...DN }, { t: 8.5, x: .7, cs: .05, bs: .12, as: .2 }, { t: 9.1, be: 1, ce: 1, ae: 1, ns: .6 }, { t: 9.8, ...at(-1.5, HS), ns: .95 }, { t: 10.2 }]), oldRows('sc', 0), { pre: cut(done('sc', 5, 1, 0)) });

// ---------- круг: столбики по кольцу ----------
function polar(P, R0, n, turnA = 0) { // x -> угол, y -> радиус; лежит лицом к зрителю
  return P.map(([x, y, z]) => { const a = turnA - x / n * 2 * Math.PI + Math.PI / 2, r = R0 + y; return V(Math.cos(a) * r, Math.sin(a) * r, z); });
}
function ringPart(st, k, close) { // k: сколько столбиков связано (0..6), close: стянуто
  const R = mix(1.25, .42, close), n = Math.ceil(k), P = [], C = [];
  for (let i = 0; i <= 40; i++) { const a = i / 40 * 2 * Math.PI + .9; C.push(V(Math.cos(a) * R, Math.sin(a) * R, .03 * Math.sin(a * 2))); }
  const e = C[C.length - 1]; C.push(V(e[0] + .15, e[1] + .2, -.35), V(1.9, .2 + close * .3, -.6), V(2.5, -1.2 - close * .4, -.45), V(3 + close, -2.6 - close, -.3)); st.yarn('C', C, 'tail', RY);
  const wide = mix(8.5, 6, close), spin = -Math.max(0, k - .5) / wide * 2 * Math.PI * (1 - close * .15); for (let i = 0; i < Math.max(1, n); i++) { const u = clamp(k - i); if (i === 0) P.push(...polar(top(1, .85), R, wide, spin)); if (k > 0) { const s = polar(stitch('sc', -i, -.15), R, wide, spin); P.push(...(u < 1 ? s.map(p => L(P[P.length - 1] || p, p, u)) : s)); } }
  const l = P[P.length - 1]; P.push(L(l, F0, .4), ...toBall(F0)); st.yarn('N', P, 'work', RY); finger(st, F0);
}
// первая петля: нить колечком, крючок внутрь, подцепить рабочую нить и вытянуть
const startK = fill([
  { t: 0, x: 1.6, y: 1.5, z: 1.9, dx: .8, dy: .5, dz: .9, ox: 0, oy: 1, oz: .2, w: 0, b: 0, tight: 0 }, { t: .6, w: 1 }, { t: 1, w: 1 },
  { t: 1.7, x: .1, y: .15, z: .9 }, { t: 2.2, x: -.25, y: -.1, z: -1 }, { t: 2.8, b: 1 }, { t: 3.1, ox: .2, oy: -1, oz: .2 },
  { t: 3.8, x: .2, y: .75, z: 1.05, dx: 1, dy: .35, dz: .4 }, { t: 4.8, tight: 1, x: -.1, y: 1.05, z: .5 }, { t: 5.2 }]);
function start(st, t, noTight) {
  const p = key(startK, t), T = noTight ? 0 : p.tight, R = mix(1.15, .3, T), tip = V(p.x, p.y, p.z), d = norm(V(p.dx, p.dy, p.dz)), C = [], cy = mix(0, .35, T);
  C.push(V(3.4, -2.8, .1), V(2.2, -1.7, .15), V(1.2, -1.05, .2));
  for (let i = 0; i <= 14; i++) { const a = (-50 + i / 14 * 330 * mix(.3, 1, p.w)) * Math.PI / 180; C.push(V(Math.cos(a) * R, Math.sin(a) * R + cy, mix(.18, -.18, i / 14))); }
  // рабочая нить проходит за колечком; крючок вытягивает её вперёд петлёй
  const e = C[C.length - 1], F = V(-2.8, 1.5, -1.3), s = .42, up = V(0, 1, 0), th = tip.map((v, i) => v + d[i] * s), k = p.b, back = V(.25, -.1 + cy, -.7);
  const line = [L(e, F, .1), L(e, F, .2), L(e, F, .3), L(e, F, .4), L(e, F, .5)]; if (p.w >= .99 || 1) { line[0] = L(line[0], V(.55, -.5 + cy, -.55), p.w); line[1] = L(line[1], V(.2, -.1 + cy, -.72), p.w); line[2] = L(line[2], V(-.3, .25 + cy, -.85), p.w); line[3] = L(line[3], V(-.9, .6 + cy, -1), p.w); line[4] = L(line[4], V(-1.6, .95 + cy, -1.12), p.w); }
  const hk = [L(back, V(.18, cy, .1), clamp((tip[2] + .6) / 1)), V(th[0] + .2, th[1] - .28, th[2] + .28), V(th[0], th[1] + .3, th[2]), V(th[0] - .15, th[1] - .22, th[2] - .3), L(V(-.2, cy + .02, -.4), F, .06)];
  C.push(...mixP(line, hk, k), L(C[C.length - 1], F, .5), ...toBall(F)); const P = C; P[P.length - 5] = L(mixP(line, hk, k)[4], F, .5);
  const hot = []; for (let i = 18; i < 23; i++) hot[i] = k; st.yarn('N', P, 'work', RY, hot); hook(st, tip, d, V(p.ox, p.oy, p.oz)); finger(st, F);
}
function ringScene(st, t) { st.clear(); if (t < 4) start(st, t, true); else ringPart(st, clamp((t - 4) / 3 * 6, 0, 6), ease(clamp((t - 7.2) / 1.2))); }

// ---------- полотна ----------
const still = f => ({ dur: 0, view: [10, 14, 13, 0, 0], run: f });
const flat = (kind, n, o = {}) => still(st => { const h = kind === 'sc' ? HS : HD; for (let j = 0; j < n; j++) { const m = o.lose ? 8 - j : 9, f = j % 2; const P = f ? row(kind, 4, 5 - m, (j - n / 2) * h, true) : row(kind, m - 5, -4, (j - n / 2) * h, false); st.yarn('f' + j, P, j % 2 ? 'old' : 'work', .15); } });
export function disc(st, rounds, o = {}) { // rounds: [6,12,...]
  rounds.forEach((n, j) => { const P = [], r = .35 + j * HS, w = o.wave || 0; for (let i = 0; i < n; i++) P.push(...polar(stitch('sc', -i, 0), r, n)); st.yarn('d' + j, P.map(p => { const R = Math.hypot(p[0], p[1]), a = Math.atan2(p[1], p[0]); return V(p[0], p[1], p[2] + w * (R / 5) ** 2 * Math.sin(a * 7) + (o.cup || 0) * (R / 4) ** 2); }), j % 2 ? 'old' : 'work', RY); });
}
const inc = st => { oldRows('sc', 0)(st); const P = [V(5.9, .2, -.1), ...top(6, HS)]; for (let c = 5; c >= 1; c--) P.push(...stitch('sc', c, 0)); const h = []; for (const [c, b] of [[.05, -.35], [-.75, -.35]]) { for (let i = 0; i < 14; i++) h[P.length + i] = i < 7 ? 1 : .6; P.push(...stitch('sc', c, 0, { b: b + (c > -.5 ? .12 : -.12) })); } for (let c = -1.75; c > -5; c--) P.push(...stitch('sc', c, 0, { b: c + .35 })); st.yarn('N', P, 'work', RY, h); };
export const SCENES = {
  start: { dur: 5.2, view: [10, 14, 11, -.3, .1], run: start }, ch: { dur: 4, view: [8, 26, 10, -.2, .25], run: ch },
  sc: { dur: 7.5, view: [14, 24, 10.5, -.2, .5], run: sc }, ss: { dur: 5.7, view: [14, 26, 10, -.2, .2], run: ss },
  dc: { dur: 9.9, view: [14, 20, 12.5, -.2, 1], run: dc }, dec: { dur: 10.2, view: [14, 24, 10.5, -.5, .5], run: dec },
  inc: { dur: 0, view: [8, 18, 10, 0, .2], run: inc }, ring: { dur: 8.8, view: [4, 12, 12.5, -.2, 0], run: ringScene },
  f_sc: flat('sc', 7), f_dc: flat('dc', 4), f_lose: { ...flat('sc', 6, { lose: 1 }), view: [10, 14, 16, 0, 0] },
  flat: { dur: 0, view: [0, 24, 17, 0, 0], run: st => disc(st, [6, 12, 18, 24]) }, wave: { dur: 0, view: [0, -40, 17, 0, 0], run: st => disc(st, [6, 12, 18, 24], { wave: 1.1 }) }, cup: { dur: 0, view: [0, -40, 17, 0, 0], run: st => disc(st, [6, 12, 18, 24], { cup: 1.7 }) },
};
