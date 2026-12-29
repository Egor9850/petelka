// Гриф в объёме: гитара стоит лицом к тебе, 6-я (толстая) струна слева, порожек сверху. Пальцы приходят справа.
import * as THREE from './vendor/three.module.min.js';
import { Stage } from './knit3d.js';
const L = 21, NUT = 2.7, FR = n => NUT - L * (1 - 2 ** (-n / 12)); // y лада n
const SX = i => -1.15 + i * .46, FC = [0xe8436b, 0xf0b52e, 0x3fb6a8, 0x7fa6e0];
const ease = t => t * t * (3 - 2 * t), v3 = (x, y, z) => new THREE.Vector3(x, y, z);
export class Neck {
  constructor(el) {
    const st = this.st = new Stage(el), s = st.scene; this.t = 1; this.vib = [0, 0, 0, 0, 0, 0]; this.now = 0;
    const std = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; s.add(o); return o; };
    add(new THREE.BoxGeometry(2.85, 16, .22), std(0x4a2d1f, .75), 0, NUT - 8, -.11);
    const back = add(new THREE.CylinderGeometry(1.42, 1.42, 16, 32, 1, false, Math.PI / 2, Math.PI), std(0xb98450), 0, NUT - 8, -.22); back.scale.z = .5;
    add(new THREE.BoxGeometry(3.2, 3, .3), std(0x7a4a2c), 0, NUT + 1.6, -.3);
    add(new THREE.BoxGeometry(2.85, .16, .34), std(0xf3ead6, .4), 0, NUT, .05);
    for (let n = 1; n <= 9; n++) { const f = add(new THREE.CapsuleGeometry(.045, 2.75, 4, 10), std(0xd9dde2, .25, .7), 0, FR(n), .015); f.rotation.z = Math.PI / 2; }
    for (const n of [3, 5, 7]) { const d = add(new THREE.CylinderGeometry(.11, .11, .02, 24), std(0xe9e2d0), 0, (FR(n) + FR(n - 1)) / 2, .002); d.rotation.x = Math.PI / 2; }
    this.str = OPENR.map((r, i) => add(new THREE.CylinderGeometry(r, r, 1, 10), std(i < 3 ? 0xc79a5a : 0xe6e8ea, .3, .6), 0, 0, 0));
    this.fing = FC.map((c, k) => {
      const g = { tip: add(new THREE.SphereGeometry(.17, 20, 16), std(0xe9b393), 0, 0, 0), a: add(new THREE.CylinderGeometry(.17, .185, 1, 18), std(0xe9b393), 0, 0, 0), j: add(new THREE.SphereGeometry(.185, 18, 14), std(0xe9b393), 0, 0, 0), b: add(new THREE.CylinderGeometry(.185, .22, 1, 18), std(0xe9b393), 0, 0, 0) };
      const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d'); x.fillStyle = '#' + c.toString(16).padStart(6, '0'); x.beginPath(); x.arc(48, 48, 46, 0, 7); x.fill(); x.fillStyle = k === 1 ? '#1c2a3e' : '#fff'; x.font = '800 64px system-ui,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k + 1, 48, 52);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; g.n = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); g.n.scale.set(.36, .36, 1); g.n.renderOrder = 5; s.add(g.n); return g;
    });
    this.off = v3(0, 0, 0); this.cur = this.pose({ f: [0, 0, 0, 0, 0, 0], p: [0, 0, 0, 0, 0, 0] }); this.from = this.to = this.cur; this.c = null; st.look([18, 10, 11, .45, .9]); this.draw(0);
  }
  pose(c) { // куда встаёт каждый палец
    const P = [], ys = []; for (let k = 1; k <= 4; k++) { const i = c.p.indexOf(k); if (i < 0) { P.push(null); continue; } const f = c.f[i], after = c.p.filter((q, z) => q > k && c.f[z] === f && Math.abs(z - i) < 3).length, y = FR(f) + .27 + after * .2; P.push({ x: SX(i), y, z: .17, on: 1, i, f }); ys.push([k, y]); }
    for (let k = 0; k < 4; k++) if (!P[k]) { const near = ys.length ? ys.reduce((a, b) => Math.abs(b[0] - k - 1) < Math.abs(a[0] - k - 1) ? b : a) : [1, 1.9]; P[k] = { x: 1.4, y: near[1] - (k + 1 - near[0]) * .62, z: 1.15, on: 0 }; } // поднят и ждёт
    return P;
  }
  chord(c, fast) { this.c = c; this.from = this.cur.map(p => ({ ...p })); this.to = this.pose(c); this.t = fast ? 1 : 0; if (fast) this.cur = this.to; }
  ring(i, a = 1) { this.vib[i] = a; }
  look() { this.st.look([18, 10, 11, .45, .9]); }
  link(m, a, b) { m.position.copy(a).lerp(b, .5); m.scale.y = a.distanceTo(b); m.quaternion.setFromUnitVectors(v3(0, 1, 0), b.clone().sub(a).normalize()); }
  draw(dt) {
    this.now += dt; if (this.t < 1) { this.t = Math.min(1, this.t + dt / .9); const u = ease(this.t); this.cur = this.to.map((q, k) => { const p = this.from[k], h = Math.sin(u * Math.PI) * (p.x === q.x && p.y === q.y ? 0 : .7); return { ...q, x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u + h }; }); }
    this.cur.forEach((p, k) => {
      const g = this.fing[k], tip = v3(p.x, p.y, p.z + .08), j = v3(p.x + .42, p.y - .1, p.z + .95), kn = v3(2.35, p.y * .72 - .15 - k * .1, .15); if (!p.on) { j.set(1.95, p.y - .1, 1.45); }
      g.tip.position.copy(tip); g.j.position.copy(j); this.link(g.a, tip, j); this.link(g.b, j, kn); g.n.position.set(p.x + .04, p.y, p.z + .3); g.n.visible = !!p.on;
    });
    for (let i = 0; i < 6; i++) { // открытая часть струны и дрожание
      this.vib[i] *= Math.exp(-dt * 2.2); const f = this.c ? this.c.f[i] : 0, a = this.vib[i], x = SX(i) + Math.sin(this.now * 70 + i) * .05 * a, m = this.str[i]; m.position.set(x, NUT - 6.5, f > 0 ? .1 : .13); m.scale.y = 17; m.material.emissive.setHex(a > .05 ? 0xd98a14 : 0); m.material.emissiveIntensity = a; m.material.transparent = true; m.material.opacity = f < 0 && this.c ? .3 : 1;
    }
    this.st.draw();
  }
  dispose() { this.st.dispose(); }
}
const OPENR = [.05, .043, .036, .028, .024, .02];
