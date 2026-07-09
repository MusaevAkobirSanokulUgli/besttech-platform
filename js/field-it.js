/* ============================================================
   BestTech · FIELD — IT Service
   Metaphor: a live data center / cloud. Server-rack towers with
   blinking I/O stream data to a rotating cloud-network core;
   uptime/latency HUD labels. Self-contained field returning
   { group, update(t,dt) }; the orchestrator owns renderer,
   lights, floor, camera and bloom.
   ============================================================ */

import * as THREE from 'three';
import { COL, MAT, accentMat, glowMaterial, holoLabel, statusRing, contactShadow } from './factory-core.js';
import { loadHumanoid } from './factory-loaders.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

/* build a glowing THREE.Points cloud from arrays */
function points(positions, colorFn, size) {
  const n = positions.length / 3;
  const col = new Float32Array(n * 3), scl = new Float32Array(n), phs = new Float32Array(n);
  for (let i = 0; i < n; i++) { const c = colorFn(i); col.set([c.r, c.g, c.b], i * 3); scl[i] = 0.6 + Math.random() * 1.6; phs[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(scl, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phs, 1));
  return new THREE.Points(g, glowMaterial(size));
}

export function buildField() {
  const group = new THREE.Group();
  const updates = [];
  const mixers = [];

  /* ── Cloud-network core (rotating node sphere + glow core) ── */
  const core = new THREE.Group(); core.position.set(0, 2.4, 0); group.add(core);
  const coreGeo = new THREE.IcosahedronGeometry(1.0, 3);
  const cp = coreGeo.attributes.position.array;
  core.add(points(cp, () => (Math.random() < 0.5 ? COL.cyan : COL.azure), 34));
  // outer network shell
  const S = 90; const sp = new Float32Array(S * 3);
  for (let i = 0; i < S; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = 1.7;
    sp.set([r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)], i * 3); }
  const shell = points(sp, (i) => (i % 5 === 0 ? COL.live : COL.cyan), 26); core.add(shell);
  core.add(new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.02, 8, 60), accentMat('#22e3ff')));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.015, 8, 60), accentMat('#a855ff')); ring2.rotation.x = 1.2; core.add(ring2);
  updates.push((t) => { core.rotation.y = t * 0.25; shell.rotation.y = -t * 0.15; ring2.rotation.z = t * 0.3; core.position.y = 2.4 + Math.sin(t * 0.8) * 0.06; });

  /* ── Server-rack towers ── */
  const towerAt = [];
  const defs = [[-4.5, 1.5], [-3.2, -2.6], [4.5, 1.5], [3.2, -2.6], [-0.2, 4.2], [0.2, -4.4]];
  defs.forEach(([x, z], k) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g); g.add(contactShadow(1.4));
    const H = 1.5 + (k % 2) * 0.4;
    g.add(box(0.7, H, 0.6, MAT.panel).translateY(H / 2));
    const leds = [];
    const rows = Math.floor(H / 0.16);
    for (let i = 0; i < rows; i++) {
      g.add(box(0.6, 0.08, 0.02, MAT.dark).translateY(0.18 + i * 0.16).translateZ(0.31));
      const on = Math.random() < 0.7;
      const l = box(0.04, 0.03, 0.01, accentMat(on ? '#38f5b0' : '#22e3ff')); l.position.set(0.22, 0.18 + i * 0.16, 0.322);
      l.userData = { p: Math.random() * 6, b: on ? 1 : 0.3 }; g.add(l); leds.push(l);
    }
    updates.push((t) => leds.forEach((l) => (l.material.emissiveIntensity = 1.6 + Math.sin(t * 5 + l.userData.p) * l.userData.b)));
    towerAt.push(new THREE.Vector3(x, H, z));
  });

  /* ── Data flow: towers ⇄ cloud core ── */
  const flow = [];
  towerAt.forEach((tp) => { for (let k = 0; k < 6; k++) flow.push({ a: tp.clone(), b: new THREE.Vector3(0, 2.4, 0), t: Math.random(), sp: 0.25 + Math.random() * 0.35, up: Math.random() < 0.5 }); });
  const fp = new Float32Array(flow.length * 3);
  const fpts = points(fp, () => (Math.random() < 0.5 ? COL.live : COL.cyan), 30);
  const fpos = fpts.geometry.attributes.position.array; group.add(fpts);
  // faint links
  const lp = new Float32Array(towerAt.length * 6);
  towerAt.forEach((tp, i) => lp.set([tp.x, tp.y, tp.z, 0, 2.4, 0], i * 6));
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: COL.azure, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })));
  updates.push((t, dt) => {
    for (let i = 0; i < flow.length; i++) { const p = flow[i]; p.t += p.sp * dt; if (p.t > 1) p.t -= 1;
      const a = p.up ? p.a : p.b, b = p.up ? p.b : p.a; const tt = p.t;
      fpos[i*3] = a.x + (b.x - a.x) * tt; fpos[i*3+1] = a.y + (b.y - a.y) * tt + Math.sin(tt * Math.PI) * 0.3; fpos[i*3+2] = a.z + (b.z - a.z) * tt; }
    fpts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── HUD labels + status rings ── */
  const L = (title, val, hex, x, y, z) => { const s = holoLabel(title, val, hex); s.position.set(x, y, z); group.add(s); };
  L('CLOUD CLUSTER', 'ONLINE', '#38f5b0', 0, 5.2, 0);
  L('UPTIME', '99.99%', '#22e3ff', -4.5, 2.6, 1.5);
  L('LATENCY', '12 ms', '#a855ff', 4.5, 2.6, 1.5);
  L('NODES', '128 · OK', '#38f5b0', 0.2, 1.7, -4.4);
  [[-4.5, 1.5], [4.5, 1.5], [0, 0]].forEach(([x, z]) => { const r = statusRing('#38f5b0', 0.9); r.position.set(x, 0.02, z); group.add(r); updates.push((t) => (r.material.opacity = 0.4 + Math.sin(t * 2 + r.userData.phase) * 0.3)); });

  /* ── Workstation: a cloud engineer robot at a desk with a laptop ── */
  {
    const wx = -3.9, wz = 3.7;
    const sh = contactShadow(1.8); sh.position.set(wx, 0.012, wz); group.add(sh);
    const desk = box(1.3, 0.06, 0.6, MAT.panel); desk.position.set(wx, 0.9, wz - 0.55); group.add(desk);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(box(0.06, 0.9, 0.06, MAT.dark).translateX(wx + sx * 0.58).translateY(0.45).translateZ(wz - 0.55 + sz * 0.25));
    const lap = new THREE.Group(); lap.position.set(wx, 0.93, wz - 0.5); group.add(lap);
    lap.add(box(0.36, 0.02, 0.26, MAT.dark));
    const scr = box(0.36, 0.24, 0.015, accentMat('#22e3ff')); scr.position.set(0, 0.13, -0.12); scr.rotation.x = -0.34; lap.add(scr);
    group.add(box(0.44, 0.06, 0.44, MAT.dark).translateX(wx).translateY(0.46).translateZ(wz + 0.35));    // seat
    group.add(box(0.44, 0.5, 0.06, MAT.dark).translateX(wx).translateY(0.74).translateZ(wz + 0.56));      // backrest
    const ring = statusRing('#22e3ff', 0.95); ring.position.set(wx, 0.02, wz + 0.1); group.add(ring);
    updates.push((t) => (ring.material.opacity = 0.4 + Math.sin(t * 2 + ring.userData.phase) * 0.3));
    loadHumanoid({ pos: new THREE.Vector3(wx, 0, wz + 0.34), rotY: Math.PI, anim: 'Sitting', y: 0.46, typing: true })
      .then(({ object, mixer }) => { group.add(object); mixers.push(mixer); });
    const lab = holoLabel('CLOUD ENGINEER', 'ON DUTY', '#22e3ff'); lab.position.set(wx, 2.15, wz); group.add(lab);
  }

  return { group, update(t, dt) { for (const u of updates) u(t, dt); for (const m of mixers) m.update(dt); } };
}
