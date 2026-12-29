// Объёмные петли: нить = трубка по контрольным точкам, спицы = цилиндры.
// x вправо, y вверх, z к зрителю. Столбики петель стоят через 1 по x, ряды через HR по y.
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const RY = .115, RN = .2, D = .15, HR = .75, LY = 1.75, RR = RN + RY * 1.3;
const V = (x, y, z) => [x, y, z];
const mix = (a, b, t) => a + (b - a) * t;
const mixP = (a, b, t) => a.map((p, i) => [mix(p[0], b[i][0], t), mix(p[1], b[i][1], t), mix(p[2], b[i][2], t)]);
const ease = t => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---------- форма петель (10 точек, справа налево) ----------
export function inFabric(c, y0, T, Ta, Tp = T, Tn = T) {
  const s = (x, y, z) => V(c + x, y0 + y, z);
  return [s(.5, 0, -(T + Tp) / 2 * D), s(.25, .2, -T * D * .55), s(.17, .62, T * D), s(.29, 1, T * D * .45), s(.22, 1.28, -Ta * D * .8),
    s(0, 1.4, -Ta * D), s(-.22, 1.28, -Ta * D * .8), s(-.29, 1, T * D * .45), s(-.17, .62, T * D), s(-.25, .2, -T * D * .55)];
}
// ax(x) -> точка оси спицы; o.m = -1 петля сидит задом наперёд (перекручена)
export function onNeedle(c, y0, T, ax, o = {}) {
  const m = o.m || 1, a = o.a ?? .15, zf = o.zf || 0, cx = o.x ?? c, r = o.r || RR;
  const ring = (deg, dx, f = 0) => { const p = ax(cx + dx), q = deg * Math.PI / 180; return V(p[0], p[1] + r * Math.sin(q), p[2] + m * (r * Math.cos(q) + f)); };
  const k = a / .15;
  return [V(c + .5, y0, -T * D), V(c + .25, y0 + .2, -T * D * .55), V(c + .15 * Math.min(k, 1.6), y0 + .55, m > 0 ? T * D : T * D * .3),
    ring(-25, a, zf), ring(38, a * .7, zf * .8), ring(90, 0, zf * .15), ring(142, -a * .7), ring(205, -a),
    V(c - .15 * Math.min(k, 1.6), y0 + .55, m > 0 ? T * D * .2 : T * D), V(c - .25, y0 + .2, -T * D * .55)];
}

// ---------- трубка, которую можно менять каждый кадр ----------
const SEG = 4, RAD = 9;
class Tube {
  constructor(mat, r = RY) { this.mat = mat; this.r = r; this.n = 0; this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; }
  set(P, tint) {
    const n = (P.length - 1) * SEG + 1;
    if (n !== this.n) this.alloc(n);
    const C = this.C, pos = this.pos, nor = this.nor, uv = this.uv, L = P.length - 1;
    for (let i = 0; i < n; i++) {
      const k = Math.min(L - 1, i / SEG | 0), t = i / SEG - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(L, k + 2)], t2 = t * t, t3 = t2 * t;
      for (let j = 0; j < 3; j++) C[i * 3 + j] = .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
    }
    let nx = 0, ny = 0, nz = 1, len = 0;
    for (let i = 0; i < n; i++) {
      const p = Math.max(0, i - 1) * 3, q = Math.min(n - 1, i + 1) * 3;
      let tx = C[q] - C[p], ty = C[q + 1] - C[p + 1], tz = C[q + 2] - C[p + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (i) len += Math.hypot(C[i * 3] - C[i * 3 - 3], C[i * 3 + 1] - C[i * 3 - 2], C[i * 3 + 2] - C[i * 3 - 1]);
      let dd = nx * tx + ny * ty + nz * tz; nx -= dd * tx; ny -= dd * ty; nz -= dd * tz; l = Math.hypot(nx, ny, nz);
      if (l < 1e-4) { nx = -ty; ny = tx; nz = 0; l = Math.hypot(nx, ny) || 1; } nx /= l; ny /= l; nz /= l;
      const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      for (let j = 0; j <= RAD; j++) {
        const co = COS[j], si = SIN[j], o = (i * (RAD + 1) + j) * 3, x = co * nx + si * bx, y = co * ny + si * by, z = co * nz + si * bz;
        pos[o] = C[i * 3] + this.r * x; pos[o + 1] = C[i * 3 + 1] + this.r * y; pos[o + 2] = C[i * 3 + 2] + this.r * z;
        nor[o] = x; nor[o + 1] = y; nor[o + 2] = z; uv[o / 3 * 2] = len / .62; uv[o / 3 * 2 + 1] = j / RAD;
      }
    }
    for (let i = 0; i < n; i++) { const k = i / SEG | 0, u = i / SEG - k, a = tint ? mix(tint[k] || 0, tint[Math.min(L, k + 1)] || 0, u) : 0; for (let j = 0; j <= RAD; j++) { const o = (i * (RAD + 1) + j) * 3; for (let q = 0; q < 3; q++) this.col[o + q] = 1 + (this.hot[q] - 1) * a; } }
    const g = this.mesh.geometry; g.attributes.color.needsUpdate = g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
  }
  alloc(n) {
    this.n = n; this.C = new Float32Array(n * 3); const v = n * (RAD + 1);
    this.pos = new Float32Array(v * 3); this.nor = new Float32Array(v * 3); this.uv = new Float32Array(v * 2); this.col = new Float32Array(v * 3).fill(1);
    const ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = this.mesh.geometry; this.mesh.geometry = new THREE.BufferGeometry(); g.dispose(); const h = this.mesh.geometry;
    h.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); h.setAttribute('normal', new THREE.BufferAttribute(this.nor, 3)); h.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); h.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); h.setIndex(ix);
  }
}
const HOTS = { old: [1.05, .6, .06], work: [1.05, 5.2, .25] }; // подсветка петли, с которой работаем
const COS = [], SIN = []; for (let j = 0; j <= RAD; j++) { COS.push(Math.cos(j / RAD * 2 * Math.PI)); SIN.push(Math.sin(j / RAD * 2 * Math.PI)); }

function plyTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const f = ((x + y) / 128 * 2) % 1, v = 205 + 50 * Math.pow(Math.sin(f * Math.PI), .6) - Math.random() * 14, o = (y * 128 + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = v; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export const COLORS = { old: 0xf0dfc0, work: 0xe8436b, tail: 0x3fb6a8, needle: 0xc99a5b, needle2: 0x9fb4c8 };

// ---------- сцена ----------
export class Stage {
  constructor(el) {
    this.el = el; const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; el.appendChild(r.domElement);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x7f8fb0, 2.6));
    const s = new THREE.DirectionalLight(0xfff3df, 3.4); s.position.set(-3, 7, 8); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); Object.assign(s.shadow.camera, { left: -7, right: 7, top: 6, bottom: -5 }); s.shadow.bias = -.0006; s.shadow.normalBias = .03; s.shadow.radius = 4; this.scene.add(s);
    this.ply = plyTexture(); this.mats = {}; this.tubes = {}; this.needles = {}; this.ctl = new OrbitControls(this.cam, r.domElement); this.ctl.enablePan = false; this.ctl.enableZoom = false; this.ctl.minPolarAngle = .5; this.ctl.maxPolarAngle = 2.3; this.ctl.enableDamping = true;
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); this.size();
  }
  size() { const w = this.el.clientWidth || 300, h = this.el.clientHeight || 300; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.view) this.look(this.view); }
  look(v) { this.view = v; const [az, el, dist, tx, ty, tz = 0] = v, k = Math.max(1, .95 / this.cam.aspect) * dist, a = az * Math.PI / 180, e = el * Math.PI / 180; this.ctl.target.set(tx, ty, tz); this.cam.position.set(tx + k * Math.sin(a) * Math.cos(e), ty + k * Math.sin(e), tz + k * Math.cos(a) * Math.cos(e)); this.ctl.update(); }
  mat(c) { return this.mats[c] ||= new THREE.MeshStandardMaterial({ color: COLORS[c] ?? c, map: this.ply, bumpMap: this.ply, bumpScale: .8, vertexColors: true, roughness: .92 }); }
  yarn(id, P, color = 'old', r = RY, tint) { let t = this.tubes[id]; if (!t) { t = this.tubes[id] = new Tube(this.mat(color), r); this.scene.add(t.mesh); } t.mesh.visible = true; t.hot = HOTS[color] || HOTS.old; t.mesh.material = this.mat(color); t.set(P, tint); }
  // спица от острия tip в сторону dir
  needle(id, tip, dir, o = {}) {
    let g = this.needles[id];
    if (!g) {
      g = this.needles[id] = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: o.color || COLORS.needle, roughness: .38, metalness: .05 }), R = o.r || RN;
      const pts = [[0, 0], [.03, .01], [.055, .05], [.09, .2], [R * .8, .55], [R, .85], [R, 14]].map(p => new THREE.Vector2(p[0], p[1])); const k = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), m); k.castShadow = k.receiveShadow = true; g.add(k); this.scene.add(g);
    }
    g.visible = true; g.position.set(...tip); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  }
  finger(id, a, b, r = .42) {
    let m = this.needles[id]; const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    if (!m) { m = this.needles[id] = new THREE.Mesh(new THREE.CapsuleGeometry(r, A.distanceTo(B), 10, 24), new THREE.MeshStandardMaterial({ color: 0xe9b393, roughness: .7 })); m.receiveShadow = true; this.scene.add(m); }
    m.visible = true; m.position.copy(A).lerp(B, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  }
  clear() { for (const k in this.tubes) { this.scene.remove(this.tubes[k].mesh); this.tubes[k].mesh.geometry.dispose(); } for (const k in this.needles) this.scene.remove(this.needles[k]); this.tubes = {}; this.needles = {}; }
  draw() { this.ctl.update(); this.r.render(this.scene, this.cam); }
  dispose() { this.ro.disconnect(); this.ctl.dispose(); this.clear(); this.ply.dispose(); this.r.dispose(); this.r.forceContextLoss?.(); this.r.domElement.remove(); }
}

// ---------- полотно по схеме: pat(ряд снизу, столбик) -> 1 лицевая, -1 изнаночная ----------
export function fabric(st, cols, rows, pat, o = {}) {
  const color = o.color || (() => 'work'), drop = o.drop;
  for (let j = 0; j < rows; j++) {
    const P = [], hot = [];
    for (let i = cols - 1; i >= 0; i--) {
      const c = i - (cols - 1) / 2, y = (j - rows / 2) * HR, T = pat(j, i), Ta = j + 1 < rows ? pat(j + 1, i) : T, Tp = i + 1 < cols ? pat(j, i + 1) : T;
      let S = inFabric(c, y, T, Ta, Tp);
      if (o.twist && o.twist(j, i)) { const b = S.map(p => p.slice()); for (const k of [1, 2]) { S[k][0] = 2 * c - b[k][0]; S[9 - k + 1][0] = 2 * c - b[10 - k][0]; } S[2][2] += .1; S[8][2] -= .06; S[1][0] = c + .1; S[9][0] = c - .1; }
      if (drop && drop.col === i && j > drop.row) { const a = V(c + .5, y, -T * D), b = V(c - .5, y, -T * D); S = S.map((_, k) => V(mix(a[0], b[0], k / 10), y + .06 * Math.sin(k / 10 * Math.PI * 2), -T * D)); }
      const rel = o.relief ? T * o.relief : 0; if (rel) for (let k = 1; k < 10; k++) S[k][2] += rel;
      const h = o.hot ? o.hot(j, i, T) : 0; for (let k = 1; k < 10; k++) hot[P.length + k] = h;
      P.push(...S);
    }
    const c0 = (cols - 1) / 2, y = (j - rows / 2) * HR; P.push(V(-c0 - .5, y, 0));
    st.yarn('f' + j, P, color(j), o.r || .15, hot);
  }
}

// ---------- ключевые кадры ----------
function key(K, t) { // K: [{t, ...числа}] -> числа в момент t
  let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++;
  const a = K[i], b = K[i + 1], u = ease(clamp((t - a.t) / (b.t - a.t))), o = {};
  for (const k in a) o[k] = typeof a[k] === 'number' ? mix(a[k], b[k], u) : a[k];
  o.i = i; o.u = u; return o;
}
const fill = K => { for (let i = 1; i < K.length; i++) K[i] = { ...K[i - 1], ...K[i] }; return K; };

const N = 6; // столбиков в каждую сторону
// Основа для лицевой, изнаночной, двух вместе. T: 1 лицевая, -1 изнаночная
function stitchScene(T, K, two) {
  return (st, t) => {
    const p = key(K, t), L = x => V(x, LY, 0);
    const Rl = x => V(x, p.ry - p.sy * x, p.rz - p.sz * x);           // ось правой спицы
    const rest = x => LY + .62 + .04 * x;
    const w = x => ease(clamp((x - .25) / .7));
    const sh = q => { const k = w(q[0]); return V(q[0], q[1] + (Rl(q[0])[1] - rest(q[0])) * k, q[2] + Rl(q[0])[2] * k); }; // правая часть полотна едет за спицей
    const last = two ? -1 : 0, sx = two ? p.gx : 0;
    for (let j = 1; j <= 4; j++) { const P = []; for (let c = N; c >= -N; c--) P.push(...inFabric(c, -j * HR, T, T).map(sh)); st.yarn('r' + j, P); }
    // старый ряд
    let P = []; const hot = [];
    for (let c = N; c >= -N; c--) {
      if (c <= 0 && c >= last) for (let i = 1; i < 10; i++) hot[P.length + i] = i > 1 && i < 9 ? 1 - .75 * p.off : .3;
      const fab = inFabric(c, 0, T, T);
      if (c > 0) P.push(...fab.map(sh));
      else if (c >= last) { const n = onNeedle(c, 0, T, L, { a: p.a, zf: p.zf, x: c + sx * (c ? 1 : -.0) }), f = c ? fab.map(q => V(mix(q[0], 0, q[1] > .5 ? .8 : .25), q[1], q[2] - T * (q[1] > .5 ? .2 : 0))) : fab; P.push(...mixP(n, f, p.off)); }
      else P.push(...onNeedle(c, 0, T, L));
    }
    st.yarn('A', P, 'old', RY, hot);
    // новый ряд на правой спице и рабочая нить
    P = [];
    for (let c = N; c >= 1; c--) { const n = onNeedle(c, HR, T, Rl); for (const i of [0, 1, 2, 8, 9]) n[i] = sh(n[i]); P.push(...n); }
    const F = V(p.fx, p.fy, p.fz), s0 = sh(V(.5, HR, -T * D));
    const line = Array.from({ length: 10 }, (_, k) => V(mix(s0[0], F[0], k / 14), mix(s0[1], F[1], k / 14) - .12 * Math.sin(k / 14 * Math.PI), mix(s0[2], F[2], k / 14) - T * .12 * Math.sin(k / 9 * Math.PI)));
    const wrap = onNeedle(0, HR, T, Rl, { x: p.nx, a: .1 }); wrap[0] = s0;
    const a = Rl(p.nx + .25), b = Rl(p.nx - .12);
    if (T > 0) { wrap[1] = V(mix(s0[0], a[0], .45), mix(s0[1], a[1], .4) - .1, Math.min(a[2], -.1) - .3); wrap[2] = V(a[0] - .02, a[1] - .42, a[2] - .12); wrap[8] = V(b[0] - .1, b[1] + .05, b[2] - .55); wrap[9] = V(mix(b[0], F[0], .3), mix(b[1], F[1], .25), mix(b[2], F[2], .35)); }
    else { wrap[1] = V(mix(s0[0], a[0], .4), mix(s0[1], a[1], .3), a[2] + .32); wrap[2] = V(a[0] - .05, a[1] - .3, a[2] + .36); wrap[7] = V(b[0] - .02, b[1] - .1, b[2] - RR); wrap[8] = V(b[0] - .12, b[1] - .38, b[2] - .12); wrap[9] = V(mix(b[0], F[0], .25), mix(b[1], F[1], .1) - .25, mix(b[2], F[2], .45)); }
    const thr = onNeedle(0, HR, T, Rl, { x: p.nx, a: .12 }); thr[0] = s0; // протянута сквозь петлю
    thr[1] = V(.3, .92, -T * .3); thr[2] = V(.12, 1.05, -T * .02); thr[8] = V(-.12, 1.05, -T * .02); thr[9] = V(-.34, .95, -T * .3);
    const fin = onNeedle(0, HR, T, Rl);
    let q = mixP(line, wrap, p.w1); q = mixP(q, thr, p.w2); q = mixP(q, fin, p.w3); P.push(...q);
    const e = q[9]; const go = V(mix(e[0], F[0], .5), mix(e[1], F[1], .5) - .05, mix(e[2], F[2], .5));
    P.push(go, F, V(F[0] - .3, F[1] - .15, F[2] - .4), V(F[0] - .45, F[1] - .9, F[2] - .5), V(F[0] - .5, F[1] - 4, F[2] - .5));
    st.yarn('N', P, 'work');
    st.needle('L', L(p.lt), [-1, -.02, 0]);
    st.needle('R', Rl(p.tip), [1, -p.sy, -p.sz], { color: COLORS.needle2 });
    st.finger('F', V(F[0] - .12, F[1] - .5, F[2] - .02), V(F[0] - 2.6, F[1] - 1.5, F[2] + .1));
  };
}

const knitK = fill([
  { t: 0, ry: LY + .45, rz: .55, sy: -.12, sz: -.05, tip: .75, lt: .95, a: .15, zf: 0, off: 0, nx: -.9, w1: 0, w2: 0, w3: 0, fx: -2.5, fy: 3.2, fz: -1.7, gx: 0 },
  { t: .5, ry: 1.2, rz: .5, sy: .5, sz: -.8, tip: .5, a: .22 },
  { t: 1, ry: 1.2, rz: 0, sy: .55, sz: -.85, tip: -1.5, a: .36 },
  { t: 1.5, tip: -1.6 },
  { t: 2, w1: 1, nx: -1.05 },
  { t: 2.5, ry: 1.14, rz: .02, sy: .35, sz: -.7, tip: -.5, nx: -.02, w2: .6 },
  { t: 3, ry: 1.72, rz: .62, sy: .12, sz: -.2, tip: -.9, nx: -.12, w2: 1, a: .26 },
  { t: 3.5, lt: -.42, ry: 1.95, rz: .5 },
  { t: 4, off: 1, w3: 1, nx: 0, ry: LY + .62, rz: 0, sy: -.04, sz: 0, tip: -.55, a: .15 },
  { t: 4.4 }]);
const purlK = fill([
  { t: 0, ry: LY + .4, rz: .1, sy: -.12, sz: -.05, tip: .85, lt: .95, a: .15, zf: 0, off: 0, nx: -.5, w1: 0, w2: 0, w3: 0, fx: -2.8, fy: 2.75, fz: 1.3, gx: 0 },
  { t: .5, ry: 1.62, rz: .4, sy: .22, sz: .25, tip: .6, a: .2, zf: .1 },
  { t: 1, rz: .46, tip: -1.05, a: .26, zf: .52 },
  { t: 1.5, tip: -1.1 },
  { t: 2, w1: 1, nx: -.42 },
  { t: 2.5, ry: 1.16, rz: .05, sy: .2, sz: .35, tip: -.5, nx: 0, w2: .6, zf: .15, a: .3 },
  { t: 3, ry: 1.75, rz: -.6, sy: .1, sz: .15, tip: -.75, nx: -.1, w2: 1, zf: 0, a: .26 },
  { t: 3.5, lt: -.42, ry: 1.95, rz: -.45 },
  { t: 4, off: 1, w3: 1, nx: 0, ry: LY + .62, rz: 0, sy: -.04, sz: 0, tip: -.55, a: .15 },
  { t: 4.4 }]);

// ---------- закрытие петель ----------
const bindK = fill([
  { t: 0, lx: -1.1, ly: LY, lz: 0, ls: 0, lift: 0, over: 0, down: 0 },
  { t: 1, lx: 1.32, ly: LY + .28, lz: .62, ls: .1 },          // левая спица вошла в дальнюю петлю
  { t: 1.6, ly: LY + 1.15, lz: .62, lift: 1 },               // приподняла
  { t: 2.4, lx: -.55, ly: LY + 1.05, lz: .7, over: 1 },      // перенесла через ближнюю и через остриё
  { t: 3.1, lx: -1.1, ly: LY, lz: 0, down: 1 },        // отпустила
  { t: 3.6 }]);
function bindScene(st, t) {
  const p = key(bindK, t), tx = p.lx + .5, Lx = x => { const k = Math.max(0, (x + 4) / (tx + 4)); return V(x, mix(LY, p.ly, k), p.lz * k); }, Rl = x => V(x, LY + .55 + .02 * x, 0), T = 1;
  for (let j = 1; j <= 3; j++) { const P = []; for (let c = N; c >= -N; c--) P.push(...inFabric(c, -j * HR, 1, 1)); st.yarn('r' + j, P); }
  let P = []; for (let c = N; c >= -N; c--) P.push(...(c >= 0 ? inFabric(c, 0, 1, 1) : onNeedle(c, 0, 1, Lx))); st.yarn('A', P);
  P = []; const hot = [];
  // уже закрытые: каждая петля лежит на соседней слева
  const lying = c => { const s = (x, y, z) => V(c + x, HR + y, z); return [s(.5, 0, -D), s(.25, .2, -D * .5), s(.15, .55, D), s(.12, .92, .24), s(-.2, 1.1, .3), s(-.98, 1.02, .24), s(-1.12, 1.16, -.05), s(-.62, 1.2, -.28), s(-.12, .8, -.2), s(-.25, .2, -D * .5)]; };
  for (let c = N; c >= 2; c--) P.push(...lying(c));
  const n1 = onNeedle(1, HR, 1, Rl, { r: RR }), lp = a => V(p.lx + .22 + a[0], p.ly + a[1], p.lz + a[2]);
  const up = n1.map(q => q.slice()); up[3] = lp([.16, -.1, .3]); up[4] = lp([.12, .22, .24]); up[5] = lp([0, .33, 0]); up[6] = lp([-.1, .2, -.24]); up[7] = lp([-.12, -.12, -.32]);
  if (p.over > 0) { const k = Math.sin(p.over * Math.PI / 2); up[2] = V(1 + .1, HR + mix(.55, .8, k), mix(D, .3, k)); up[8] = V(mix(.85, .75, k), HR + mix(.55, .9, k), mix(0, -.32, k)); }
  let q = mixP(n1, up, p.lift); q = mixP(q, lying(1), p.down); for (let i = 1; i < 10; i++) hot[P.length + i] = 1 - .7 * p.down; P.push(...q);
  P.push(...onNeedle(0, HR, 1, Rl));
  const F = V(-2.5, 3.2, -1.7), e = P[P.length - 1]; P.push(V(-.6, .95, -.45), V(mix(e[0], F[0], .5), mix(e[1], F[1], .5) - .2, -1.1), F, V(F[0] - .3, F[1] - .15, F[2] - .4), V(F[0] - .45, F[1] - .9, F[2] - .5), V(F[0] - .5, F[1] - 4, F[2] - .5));
  st.yarn('N', P, 'work', RY, hot);
  st.needle('R', Rl(-.65), [1, .02, 0], { color: COLORS.needle2 }); st.needle('L', V(tx, p.ly, p.lz), [-(tx + 4), LY - p.ly, -p.lz]);
  st.finger('F', V(F[0] - .12, F[1] - .5, F[2]), V(F[0] - 2.6, F[1] - 1.5, F[2] + .1));
}

// ---------- набор петель: большой палец = хвост (бирюзовый), указательный = клубок ----------
const TH = V(-2.3, .1, 1.1), IX = V(-2.3, 1.1, -1.5);
const castK = fill([
  { t: 0, x: -.55, y: 1.3, z: 0, dy: .12, dz: 0, a: 0, b: 0, c: 0, d: 0, e: 0 },
  { t: 1, x: -1.75, y: -.15, z: 1.25, dy: -.32, dz: .3, a: 1 },       // под переднюю нить большого пальца
  { t: 2, x: -1.75, y: .95, z: -.95, dy: .1, dz: -.5, b: 1 },          // подцепили нить указательного
  { t: 2.5, x: -1.75, y: .1, z: .35, dy: -.2, dz: 0 },
  { t: 3, x: -1.6, y: -.15, z: 1.35, dy: -.3, dz: .3, c: 1 },          // вынесли обратно через петлю
  { t: 4, x: -1.1, y: 1.4, z: 0, dy: .12, dz: 0, d: 1 },              // палец вынут, петля на спице
  { t: 5, x: -.9, y: 1.3, e: 1 },
  { t: 5.5 }]);
function castScene(st, t) {
  const p = key(castK, t), tip = V(p.x, p.y, p.z), dl = Math.hypot(1, p.dy, p.dz), dir = [1 / dl, -p.dy / dl, -p.dz / dl];
  const ax = s => V(tip[0] + dir[0] * s, tip[1] + dir[1] * s, tip[2] + dir[2] * s);
  const ring = (s, deg, r = RR, m = 1) => { const c = ax(s), q = deg * Math.PI / 180; return V(c[0], c[1] + r * Math.sin(q), c[2] + r * Math.cos(q) * m); };
  // готовые петли: красная петля на спице, бирюзовая косичка под ней
  const base = 1.15 + p.e * .0, R = [], B = [];
  for (let i = 5; i >= 0; i--) {
    const s = base + i * .62;
    R.push(ring(s + .3, -90, .62), ring(s + .13, -50, .42), ring(s + .1, 10), ring(s, 90), ring(s - .1, 170), ring(s - .13, 230, .42));
    B.push(ring(s + .3, -90, .6, 1), ring(s + .2, -62, .56), ring(s - .05, -58, .6), ring(s - .16, -90, .72), ring(s - .02, -122, .6), ring(s + .1, -110, .5));
  }
  const nb = ring(base - .3, -90, .6), L = (a, b, k) => V(mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k));
  // петля на большом пальце: от спицы к внутренней стороне пальца, вокруг и вниз спереди в ладонь
  const palm = V(-2.9, -3.2, .2), iPalm = V(-2.9, -3.4, -.5), th = p.d;
  const tin = V(TH[0] + .15, TH[1] + .42, TH[2] - .52), tb = V(TH[0] - .1, TH[1] + .56, TH[2]), tf = V(TH[0] + .12, TH[1] + .3, TH[2] + .55), tl = V(TH[0] + .1, TH[1] - .5, TH[2] + .35);
  // дужка: 8 точек, которые спица поднимает на себя
  const open = [L(nb, tin, .35), L(nb, tin, .7), tin, tb, tf, tl, L(tl, palm, .3), palm];
  // спица прошла под переднюю нить: нить пальца лежит поверх спицы
  const s1 = .75, on1 = open.map(q => q.slice());
  on1[4] = V(tf[0], tf[1], tf[2]); on1[5] = ring(s1 - .1, 20, RR + .02); on1[6] = V(ax(s1)[0] - .1, ax(s1)[1] - .5, ax(s1)[2] + .2);
  // спущено с пальца: бирюзовая обвила ножки новой петли
  const s2 = base - .62, dn = [ring(s2 + .2, -62, .56), ring(s2 - .05, -58, .6), ring(s2 - .16, -90, .72), ring(s2 - .02, -122, .6), ring(s2 + .1, -110, .5), V(-1.9, .1, .75), V(-2.15, -.5, .7), palm];
  let q = open; q = mixP(q, on1, p.a); const loose = dn.map((v, i) => i < 5 ? V(v[0], v[1] - .35, v[2] * 1.4) : v); q = mixP(q, mixP(loose, dn, p.e), p.d);
  B.push(nb, ...q); st.yarn('T', B, 'tail');
  // нить указательного
  const top = V(IX[0], IX[1] + .56, IX[2]), bk = V(IX[0] - .2, IX[1] + .1, IX[2] - .55), str = [L(nb, top, .2), L(nb, top, .4), L(nb, top, .55), L(nb, top, .7), L(nb, top, .85)];
  const s3 = .62, hook = [L(nb, ring(s3, -60, .4), .6), ring(s3 + .06, 0), ring(s3, 90), ring(s3 - .06, 180), L(ring(s3 - .1, 200, .5), top, .4)];
  const fin = [ring(s2 + .13, -50, .42), ring(s2 + .1, 10), ring(s2, 90), ring(s2 - .1, 170), ring(s2 - .13, 230, .42)];
  let h = mixP(str, hook, p.b); h = mixP(h, fin, p.d); R.push(nb, ...h);
  R.push(L(h[4], top, .5), top, bk, V(bk[0], bk[1] - .9, bk[2] + .3), iPalm); st.yarn('I', R, 'work');
  st.needle('R', tip, dir, { color: COLORS.needle2 });
  st.finger('th', V(TH[0], TH[1] + mix(0, .0, th), TH[2]), V(TH[0] - 1.9, TH[1] - 1.7, TH[2] - .3), .4); st.finger('ix', IX, V(IX[0] - 2.1, IX[1] - 1.5, IX[2] + .3), .4);
}

// две вместе лицевой: та же лицевая, но спица входит сразу в две петли
const togK = knitK.map(k => ({ ...k })); [[1, .3, .3], [2, .7, .5], [3, .75, .5], [4, .75, .5], [5, .75, .45], [6, .75, .3], [7, .75, .25], [8, .75, .15], [9, .75, .15]].forEach(([i, gx, a]) => { togK[i].gx = gx; togK[i].a = a; });
for (const i of [1, 2, 3, 4]) { togK[i].sz = -1.1; togK[i].rz = i === 1 ? .6 : .12; togK[i].tip = [0, .5, -1.4, -1.5, -1.5][i]; } togK[4].nx = -.95; for (const k of togK) if (k.lt < 0) k.lt = -1.35;

// правильная и перекрученная петля на спице
function mountScene(st) {
  for (let j = 1; j <= 4; j++) { const P = []; for (let c = 3; c >= -3; c--) P.push(...inFabric(c, -j * HR, 1, 1)); st.yarn('r' + j, P); }
  const P = [], hot = []; for (let c = 3; c >= -3; c--) { if (c === 1) for (let i = 1; i < 10; i++) hot[P.length + i] = 1; P.push(...onNeedle(c, 0, 1, x => V(x, LY, 0), { m: c === 1 ? -1 : 1, a: .2 })); }
  st.yarn('A', P, 'work', RY, hot); st.needle('L', V(4.3, LY, 0), [-1, 0, 0]);
}

// подъём упавшей петли крючком: f = докуда уже поднято
function dropScene(st, t) {
  const rows = 6, cols = 7, f = t; // t 0..6
  for (let j = 0; j < rows; j++) {
    const P = [], hot = [], y = (j - 2) * HR;
    for (let i = 3; i >= -3; i--) {
      let S = inFabric(i, y, 1, 1);
      if (i === 0) {
        const a = V(.5, y, -D), b = V(-.5, y, -D), rung = S.map((_, k) => V(mix(a[0], b[0], k / 10), y + .05, -D)), u = ease(clamp(f - j + .15));
        const mid = S.map(q => V(q[0] * .8, q[1] + .15, q[2] + .35 * Math.sin(Math.min(1, u) * Math.PI)));
        S = j === 0 ? S : u < .5 ? mixP(rung, mid, u * 2) : mixP(mid, S, u * 2 - 1);
        for (let q = 1; q < 10; q++) hot[P.length + q] = 1;
      }
      P.push(...S);
    }
    P.push(V(-3.5, y, 0)); st.yarn('r' + j, P, 'old', RY, hot);
  }
  const P = [], hot = []; for (let c = 3; c >= -3; c--) {
    let S = onNeedle(c, 4 * HR, 1, x => V(x, 4 * HR + LY, 0)); if (!c) { S = mixP(S.map((_, k) => V(.5 - k / 10, 4 * HR + .05, -D)), S, ease(clamp(f - 5 + .1))); for (let q = 1; q < 10; q++) hot[P.length + q] = 1; }
    P.push(...S); }
  P.push(V(-3.5, 4 * HR, 0)); st.yarn('A', P, 'old', RY, hot); st.needle('L', V(4.3, 4 * HR + LY, 0), [-1, 0, 0], {});
  const k = Math.min(5.9, f), j = Math.floor(k), u = k - j, yy = (j - 2) * HR + 1.15 + u * HR; // остриё крючка ходит вперёд-назад
  const z = .15 - .45 * Math.sin(u * Math.PI); st.needle('hook', V(.03, yy, z), [.12, -.75, .62], { r: .13, color: 0x8fd0c6 });
}
const still = (pat, view, o) => ({ dur: 0, view: view || [8, 8, 12.5, 0, .25], run: st => fabric(st, 9, 9, pat, o) });
export const PATS = {
  garter: j => j % 2 ? -1 : 1, stock: () => 1, rev: () => -1, rib1: (j, i) => i % 2 ? -1 : 1, rib2: (j, i) => i % 4 < 2 ? -1 : 1,
  seed: (j, i) => (i + j) % 2 ? 1 : -1, basket: (j, i) => ((i / 3 | 0) + (j / 4 | 0)) % 2 ? 1 : -1,
};
export const SCENES = {
  cast: { dur: 5.5, view: [14, 28, 10.8, -1.2, .3], run: castScene },
  knit: { dur: 4.4, view: [6, 26, 11.2, -.2, 1.15], run: stitchScene(1, knitK) },
  purl: { dur: 4.4, view: [-6, 22, 11.2, -.2, 1.15], run: stitchScene(-1, purlK) },
  bind: { dur: 3.6, view: [6, 24, 11.2, .3, 1.25], run: bindScene },
  tog: { dur: 4.4, view: [6, 26, 11.2, -.4, 1.15], run: stitchScene(1, togK, true) },
  mount: { dur: 0, view: [14, 20, 12, .6, .9], run: mountScene },
  drop: { dur: 6.2, view: [16, 8, 15, 0, 1.5], run: dropScene },
};
const PO = (j, i, T) => T < 0 ? 1 : 0;
for (const k in PATS) SCENES['p_' + k] = still(PATS[k], null, k === 'stock' || k === 'rev' ? {} : k === 'garter' ? { hot: (j) => j % 2 ? .55 : 0, relief: -.05 } : { hot: PO, relief: k[0] === 'r' ? .13 : .04 });
SCENES.p_twist = still(PATS.stock, null, { twist: (j, i) => i % 3 === 1, r: .125, hot: (j, i) => i % 3 === 1 ? 1 : 0 });
