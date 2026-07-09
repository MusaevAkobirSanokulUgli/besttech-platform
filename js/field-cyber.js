/* ============================================================
   BestTech · FIELD — Cyber Security
   Metaphor: defended core (icosahedron shield + network nodes +
   radar sweep + threat particles) with two humanoid robots —
   a SOC engineer at a workstation and a hooded cyber attacker
   at a laptop, with red attack packets streaming to the shield.
   Self-contained; orchestrator owns renderer/lights/floor/bloom.
   ============================================================ */

import * as THREE from 'three';
import { COL, MAT, accentMat, glowMaterial, holoLabel, statusRing } from './factory-core.js';
import { loadHumanoid } from './factory-loaders.js';

/* build a glowing THREE.Points cloud from flat position array */
function points(positions, colorFn, size) {
  const n = positions.length / 3;
  const col = new Float32Array(n * 3), scl = new Float32Array(n), phs = new Float32Array(n);
  for (let i = 0; i < n; i++) { const c = colorFn(i); col.set([c.r, c.g, c.b], i * 3); scl[i] = 0.6 + Math.random() * 1.6; phs[i] = Math.random() * 6.28; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  g.setAttribute('aColor',   new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale',   new THREE.BufferAttribute(scl, 1));
  g.setAttribute('aPhase',   new THREE.BufferAttribute(phs, 1));
  return new THREE.Points(g, glowMaterial(size));
}

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

export function buildField() {
  const group   = new THREE.Group();
  const updates = [];
  const mixers  = [];

  const VIOLET = new THREE.Color('#a855ff');
  const THREAT  = new THREE.Color('#ff3b5c');

  /* ── 1. Shield core at (0, 2.4, 0) ── */
  const core = new THREE.Group(); core.position.set(0, 2.4, 0); group.add(core);
  const icoGeo = new THREE.IcosahedronGeometry(1.0, 3);
  core.add(points(icoGeo.attributes.position.array, (i) => (i % 2 === 0 ? COL.violet : COL.cyan), 34));
  const shield = new THREE.Mesh(new THREE.SphereGeometry(1.8, 32, 24),
    new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.08,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  core.add(shield);

  /* ── 2. Network shell: ~100 nodes (mostly green, ~12 red), counter-rotating ── */
  const NS = 100; const nsp = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) {
    const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), r = 1.9;
    nsp.set([r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)], i * 3);
  }
  const netShell = points(nsp, (i) => (i % 8 === 0 ? THREAT : COL.live), 20); core.add(netShell);
  const orbitRing = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.018, 8, 60), accentMat('#a855ff'));
  orbitRing.rotation.x = 0.4; core.add(orbitRing);
  updates.push((t) => {
    core.rotation.y = t * 0.2; netShell.rotation.y = -t * 0.14; orbitRing.rotation.z = t * 0.35;
    shield.material.opacity = 0.06 + Math.sin(t * 1.2) * 0.025;
    core.position.y = 2.4 + Math.sin(t * 0.8) * 0.06;
  });

  /* ── 3. Radar scan sweep (flat sector, parent pivot rotates around Y) ── */
  const scanPivot = new THREE.Group(); scanPivot.position.y = 0.04; group.add(scanPivot);
  const scanMesh  = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24, 0, Math.PI / 5),
    new THREE.MeshBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0.12,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scanMesh.rotation.x = -Math.PI / 2; scanPivot.add(scanMesh);
  updates.push((t) => { scanPivot.rotation.y = t * 0.9; });

  /* ── 4. Generic threat particles (~40, random outer → shield, blocked) ── */
  const NT = 40;
  const resetThreat = (p) => {
    const a = Math.random() * 6.283, el = (Math.random() - 0.5) * 1.0, r = 3.6 + Math.random() * 0.8;
    p.ox = r * Math.cos(el) * Math.cos(a); p.oy = 2.4 + el * 1.4; p.oz = r * Math.cos(el) * Math.sin(a);
    p.t = 0; p.sp = 0.15 + Math.random() * 0.25;
  };
  const threatPs = [];
  for (let i = 0; i < NT; i++) { const p = {}; resetThreat(p); p.t = Math.random(); threatPs.push(p); }
  const tpa = new Float32Array(NT * 3), tpts = points(tpa, () => THREAT, 28);
  const tppos = tpts.geometry.attributes.position.array; group.add(tpts);
  updates.push((t, dt) => {
    for (let i = 0; i < NT; i++) {
      const p = threatPs[i]; p.t += p.sp * (dt || 0.016); if (p.t >= 1) resetThreat(p); const tt = p.t;
      tppos[i*3] = p.ox*(1-tt); tppos[i*3+1] = p.oy+(2.4-p.oy)*tt; tppos[i*3+2] = p.oz*(1-tt);
    }
    tpts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── 5. SOC Engineer — standing, analyzing threats on a tablet ── */
  {
    const wx = -4, wz = 3;
    // two server racks next to the engineer (scene props)
    const rg = new THREE.Group(); rg.position.set(wx - 1.4, 0, wz); group.add(rg);
    const rLeds = [];
    [[0, 0.17], [0, -0.17]].forEach(([rx, rz]) => {
      rg.add(box(0.22, 0.6, 0.18, MAT.panel).translateX(rx).translateY(0.3).translateZ(rz));
      for (let i = 0; i < 4; i++) {
        const led = box(0.03, 0.02, 0.005, accentMat(i % 2 ? '#22e3ff' : '#38f5b0'));
        led.position.set(rx + 0.1, 0.12 + i * 0.12, rz + 0.09); led.userData.p = Math.random() * 6;
        rg.add(led); rLeds.push(led);
      }
    });
    updates.push((t) => rLeds.forEach((l) => (l.material.emissiveIntensity = 1.4 + Math.sin(t * 4 + l.userData.p) * 1.0)));
    // holographic tablet floating at arm height in front of the robot
    const tabFrame = box(0.30, 0.40, 0.018, MAT.dark);
    tabFrame.position.set(wx + 0.3, 1.15, wz - 0.75);
    tabFrame.rotation.set(-0.25, 0.2, 0); group.add(tabFrame);
    const tabMat = new THREE.MeshStandardMaterial({ color: 0x02060a,
      emissive: new THREE.Color('#22e3ff'), emissiveIntensity: 2.0, metalness: 0.5, roughness: 0.4 });
    const tabScr = box(0.26, 0.36, 0.014, tabMat);
    tabScr.position.set(wx + 0.3, 1.15, wz - 0.74);
    tabScr.rotation.set(-0.25, 0.2, 0); group.add(tabScr);
    updates.push((t) => { tabMat.emissiveIntensity = 1.8 + Math.sin(t * 2.5) * 0.4; });
    // robot — Standing (Idle), slightly angled toward tablet
    loadHumanoid({ pos: new THREE.Vector3(wx, 0, wz), rotY: Math.PI, anim: 'Idle', scale: 2.0 })
      .then(({ object, mixer }) => { group.add(object); mixers.push(mixer); });
  }

  /* ── 6. Cyber Attacker — sitting behind laptop, facing it, hacking ── */
  {
    const ax = 4.6;
    // laptop + crate placed in front (low Z)
    const lapZ = -4.8;
    const ak = new THREE.Group(); ak.position.set(ax, 0, lapZ); group.add(ak);
    ak.add(box(0.5, 0.4, 0.38, MAT.dark).translateY(0.2));           // crate
    ak.add(box(0.4, 0.02, 0.28, MAT.panel).translateY(0.41));         // laptop base
    const lapMat = new THREE.MeshStandardMaterial({ color: 0x02060a,
      emissive: new THREE.Color('#ff3b5c'), emissiveIntensity: 2.0, metalness: 0.5, roughness: 0.4 });
    const lapScr = box(0.38, 0.24, 0.014, lapMat);
    lapScr.position.set(0, 0.53, -0.13); lapScr.rotation.x = -0.42; ak.add(lapScr);
    updates.push((t) => { lapMat.emissiveIntensity = 1.6 + Math.sin(t * 2.6) * 0.5; });
    // robot sits behind laptop (higher Z), rotY:π → faces −Z toward laptop
    const rz = lapZ + 0.7;
    group.add(box(0.44, 0.06, 0.44, MAT.dark).translateX(ax).translateY(0.205).translateZ(rz));       // seat
    group.add(box(0.44, 0.5, 0.06, MAT.dark).translateX(ax).translateY(0.44).translateZ(rz + 0.22)); // backrest
    // hood on attacker's head
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      new THREE.MeshStandardMaterial({ color: 0x0a0d13, metalness: 0.2, roughness: 0.9 }));
    hood.position.set(ax, 1.4, rz); group.add(hood);
    // robot — Sitting, facing laptop (−Z), typing = hacking
    loadHumanoid({ pos: new THREE.Vector3(ax, 0, rz), rotY: Math.PI, anim: 'Sitting', y: 0.205, typing: true })
      .then(({ object, mixer }) => { group.add(object); mixers.push(mixer); });
  }

  /* ── 7. Attack packets: attacker laptop → shield core, blocked at r~1.9 ── */
  const atkSrc  = new THREE.Vector3(4.6, 0.5, -4.9);
  const shCtr   = new THREE.Vector3(0, 2.4, 0);
  const atkDist = atkSrc.distanceTo(shCtr);
  const atkStop = 1 - 1.9 / atkDist;   // t at which packet reaches shield perimeter
  const NA = 16; const atkPs = [];
  for (let i = 0; i < NA; i++) atkPs.push({ t: Math.random() * atkStop, sp: 0.18 + Math.random() * 0.28 });
  const apa = new Float32Array(NA * 3), apts = points(apa, () => THREAT, 30);
  const appos = apts.geometry.attributes.position.array; group.add(apts);
  updates.push((t, dt) => {
    for (let i = 0; i < NA; i++) {
      const p = atkPs[i]; p.t += p.sp * (dt || 0.016); if (p.t >= atkStop) { p.t = 0; p.sp = 0.18 + Math.random() * 0.28; }
      const tt = p.t, jx = Math.sin(tt * Math.PI * 3 + i * 2.1) * 0.08;
      appos[i*3]   = atkSrc.x + (shCtr.x - atkSrc.x) * tt + jx;
      appos[i*3+1] = atkSrc.y + (shCtr.y - atkSrc.y) * tt;
      appos[i*3+2] = atkSrc.z + (shCtr.z - atkSrc.z) * tt;
    }
    apts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── 8. HUD labels ── */
  const L = (title, val, hex, x, y, z) => { const s = holoLabel(title, val, hex); s.position.set(x, y, z); group.add(s); };
  L('FIREWALL · ACTIVE', 'ONLINE',     '#38f5b0',  0.0, 5.0,  0.0);
  L('THREATS BLOCKED',  '1.2k',       '#22e3ff', -4.2, 3.0,  0.0);
  L('BREACHES',         '0',          '#38f5b0',  4.2, 3.0,  0.0);
  L('SCANNING…',   'LIVE',       '#a855ff',  0.0, 1.6, -4.0);
  L('SOC ENGINEER', 'MONITORING', '#38f5b0', -4.0, 3.2,  3.0);
  L('INTRUSION',    'BLOCKED',    '#ff3b5c',  4.6, 2.8, -3.4);

  /* ── 9. Status rings ── */
  [[-4.2, 0, '#a855ff'], [4.2, 0, '#a855ff'], [0, 0, '#a855ff'],
   [-4.0, 3.0, '#38f5b0'], [4.6, -3.4, '#ff3b5c']].forEach(([x, z, hex]) => {
    const r = statusRing(hex, 1.0); r.position.set(x, 0.02, z); group.add(r);
    updates.push((t) => (r.material.opacity = 0.4 + Math.sin(t * 2 + r.userData.phase) * 0.3));
  });

  return {
    group,
    update(t, dt) {
      for (const m of mixers) m.update(dt);
      for (const u of updates) u(t, dt);
    },
  };
}
