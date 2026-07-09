/* ============================================================
   TWINCORE · factory-machines
   Procedural industrial equipment: 6-axis arm + gripper,
   conveyor, PLC cabinet, Main Control Computer (live screens),
   storage rack. Each builder returns { group, update(t,dt) }.
   ============================================================ */

import * as THREE from 'three';
import { MAT, accentMat, contactShadow, COL } from './factory-core.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, s = 20) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);

/* ── 6-axis robot arm + gripper ─────────────────────────── */
function link(len, hex) {
  const g = new THREE.Group();
  const b = box(0.16, len, 0.16, MAT.body); b.position.y = len / 2; g.add(b);
  const strip = box(0.04, len * 0.72, 0.012, accentMat(hex)); strip.position.set(0, len / 2, 0.082); g.add(strip);
  return g;
}
function finger() {
  const g = new THREE.Group();
  g.add(box(0.035, 0.12, 0.09, MAT.dark).translateY(0.06));
  const tip = box(0.035, 0.03, 0.09, accentMat('#22e3ff')); tip.position.y = 0.12; g.add(tip);
  return g;
}
export function makeArm(hex, phase = 0) {
  const g = new THREE.Group(); g.add(contactShadow(1.5));
  g.add(cyl(0.34, 0.42, 0.18, MAT.dark, 28).translateY(0.09));
  const bring = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.02, 8, 40), accentMat(hex));
  bring.rotation.x = Math.PI / 2; bring.position.y = 0.18; g.add(bring);
  const j1 = new THREE.Group(); j1.position.y = 0.18; g.add(j1);
  j1.add(cyl(0.2, 0.26, 0.3, MAT.body).translateY(0.15));
  const j2 = new THREE.Group(); j2.position.y = 0.3; j1.add(j2);
  j2.add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 16), MAT.joint)); j2.add(link(0.62, hex));
  const j3 = new THREE.Group(); j3.position.y = 0.62; j2.add(j3);
  j3.add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), MAT.joint)); j3.add(link(0.5, hex));
  const j4 = new THREE.Group(); j4.position.y = 0.5; j3.add(j4);
  j4.add(cyl(0.1, 0.1, 0.14, MAT.body, 16).translateY(0.07));
  const grip = new THREE.Group(); grip.position.y = 0.14; j4.add(grip);
  grip.add(box(0.2, 0.07, 0.15, MAT.dark));
  const f1 = finger(); f1.position.set(0.07, 0.035, 0); grip.add(f1);
  const f2 = finger(); f2.position.set(-0.07, 0.035, 0); grip.add(f2);
  return { group: g, update(t) {
    j1.rotation.y = Math.sin(t * 0.5 + phase) * 0.7;
    j2.rotation.x = -0.45 + Math.sin(t * 0.85 + phase) * 0.4;
    j3.rotation.x = 0.95 + Math.sin(t * 0.85 + phase + 0.7) * 0.55;
    j4.rotation.x = Math.sin(t * 1.1 + phase) * 0.35;
    const o = (Math.sin(t * 0.85 + phase + 1.4) * 0.5 + 0.5) * 0.42; f1.rotation.z = -o; f2.rotation.z = o;
  } };
}

/* ── Conveyor with flowing parts ────────────────────────── */
export function makeConveyor(len) {
  const g = new THREE.Group(); const w = 0.95, h = 0.5; g.add(contactShadow(Math.max(len, 2)));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.09, h, 0.09, MAT.dark).translateX(sx * (len / 2 - 0.4)).translateY(h / 2).translateZ(sz * (w / 2 - 0.06)));
  for (const sz of [-1, 1]) {
    g.add(box(len, 0.1, 0.07, MAT.body).translateY(h).translateZ(sz * w / 2));
    g.add(box(len * 0.98, 0.02, 0.02, accentMat('#22e3ff')).translateY(h + 0.055).translateZ(sz * w / 2));
  }
  g.add(box(len, 0.05, w - 0.16, new THREE.MeshStandardMaterial({ color: 0x0a0e15, metalness: 0.3, roughness: 0.85 })).translateY(h));
  const dashes = [], parts = [];
  for (let i = 0; i < 14; i++) { const d = box(0.05, 0.006, w - 0.24, accentMat('#38f5b0')); d.position.set(-len / 2 + (i / 14) * len, h + 0.03, 0); g.add(d); dashes.push(d); }
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Group(); p.add(box(0.22, 0.22, 0.22, MAT.body));
    p.add(new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.235, 0.235), new THREE.MeshBasicMaterial({ color: i % 2 ? COL.cyan : COL.live, wireframe: true, transparent: true, opacity: 0.6 })));
    p.position.set(-len / 2 + (i / 6) * len, h + 0.16, 0); g.add(p); parts.push(p);
  }
  return { group: g, update(t, dt) {
    const sp = dt * 1.2;
    dashes.forEach((d) => { d.position.x += sp; if (d.position.x > len / 2) d.position.x -= len; });
    parts.forEach((p) => { p.position.x += sp; p.rotation.y += dt * 0.5; if (p.position.x > len / 2) p.position.x -= len; });
  } };
}

/* ── PLC control cabinet ────────────────────────────────── */
export function makePLC() {
  const g = new THREE.Group(); g.add(contactShadow(1.2));
  const H = 1.1, W = 0.7, D = 0.4;
  g.add(box(W, H, D, MAT.panel).translateY(H / 2));
  g.add(box(W * 0.86, H * 0.5, 0.02, MAT.dark).translateY(H * 0.62).translateZ(D / 2 + 0.001)); // DIN window
  const leds = [];
  for (let i = 0; i < 8; i++) {
    const on = Math.random() < 0.6;
    const l = box(0.03, 0.03, 0.01, accentMat(on ? '#38f5b0' : '#ffb020'));
    l.position.set(-W * 0.3 + (i % 4) * 0.12, H * 0.7 - Math.floor(i / 4) * 0.12, D / 2 + 0.012);
    l.userData = { p: Math.random() * 6, base: on ? 1 : 0.2 }; g.add(l); leds.push(l);
  }
  g.add(box(W * 0.5, 0.05, 0.02, accentMat('#22e3ff')).translateY(H * 0.28).translateZ(D / 2 + 0.011));
  return { group: g, update(t) { leds.forEach((l) => (l.material.emissiveIntensity = 1.5 + Math.sin(t * 4 + l.userData.p) * l.userData.base)); } };
}

/* ── Main Control Computer (server rack + live screens) ─── */
function screenTexture(kind) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#06101c'; x.fillRect(0, 0, 256, 160);
  x.strokeStyle = 'rgba(56,245,176,.25)'; x.lineWidth = 1;
  for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 20); x.lineTo(256, i * 20); x.stroke(); }
  if (kind === 0) { // gauge
    x.strokeStyle = '#38f5b0'; x.lineWidth = 10; x.beginPath(); x.arc(128, 96, 46, Math.PI * 0.8, Math.PI * 0.8 + Math.PI * 1.1); x.stroke();
    x.fillStyle = '#eaf1ff'; x.font = '700 34px Segoe UI'; x.textAlign = 'center'; x.fillText('87.4', 128, 96); x.font = '12px Segoe UI'; x.fillStyle = '#5f7fa0'; x.fillText('OEE %', 128, 118);
  } else if (kind === 1) { // line chart
    x.strokeStyle = '#22e3ff'; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < 256; i += 8) { const y = 110 - (Math.sin(i * 0.05) * 24 + Math.random() * 14); i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke();
    x.fillStyle = '#5f7fa0'; x.font = '11px Segoe UI'; x.fillText('THROUGHPUT', 8, 18);
  } else { // minimap
    x.fillStyle = '#5f7fa0'; x.font = '11px Segoe UI'; x.fillText('FACILITY MAP', 8, 18);
    for (let i = 0; i < 10; i++) { x.fillStyle = ['#38f5b0', '#22e3ff', '#ffb020'][i % 3]; x.fillRect(30 + (i * 21) % 200, 40 + ((i * 37) % 90), 6, 6); }
    x.strokeStyle = 'rgba(77,123,255,.5)'; x.strokeRect(24, 34, 208, 104);
  }
  const tex = new THREE.CanvasTexture(c); return tex;
}
export function makeControlComputer() {
  const g = new THREE.Group(); g.add(contactShadow(2.6));
  // server rack
  const rack = box(0.9, 1.7, 0.7, MAT.panel); rack.position.y = 0.85; g.add(rack);
  for (let i = 0; i < 9; i++) g.add(box(0.8, 0.03, 0.02, accentMat(i % 3 ? '#22e3ff' : '#38f5b0')).translateY(0.35 + i * 0.14).translateZ(0.36));
  for (let i = 0; i < 9; i++) g.add(box(0.7, 0.08, 0.02, MAT.dark).translateY(0.4 + i * 0.14).translateZ(0.361));
  // holo screen wall (floating, tilted)
  const wall = new THREE.Group(); wall.position.set(0, 2.1, 0); g.add(wall);
  const defs = [[-1.15, 0], [0, 1], [1.15, 2]];
  defs.forEach(([dx, kind]) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.66),
      new THREE.MeshBasicMaterial({ map: screenTexture(kind), transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
    s.position.set(dx, 0, 0); s.rotation.y = -dx * 0.16; wall.add(s);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(1.11, 0.72), new THREE.MeshBasicMaterial({ color: 0x0a1420, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
    frame.position.set(dx, 0, -0.005); frame.rotation.y = -dx * 0.16; wall.add(frame);
  });
  const scan = box(3.6, 0.02, 0.01, accentMat('#38f5b0')); scan.position.set(0, 2.1, 0.02); g.add(scan);
  return { group: g, update(t) { scan.position.y = 1.78 + ((t * 0.25) % 1) * 0.62; } };
}

/* ── Storage rack with pallets ──────────────────────────── */
export function makeRack() {
  const g = new THREE.Group(); g.add(contactShadow(2.4));
  const W = 2.0, H = 2.0, D = 0.9;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.08, H, 0.08, MAT.dark).translateX(sx * W / 2).translateY(H / 2).translateZ(sz * D / 2));
  for (let lv = 0; lv < 3; lv++) {
    const y = 0.5 + lv * 0.72;
    for (const sz of [-1, 1]) g.add(box(W, 0.05, 0.06, MAT.body).translateY(y).translateZ(sz * D / 2));
    for (let i = 0; i < 2; i++) if (Math.random() < 0.75) {
      const pal = new THREE.Group();
      pal.add(box(0.7, 0.5, 0.6, MAT.body));
      pal.add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.62), new THREE.MeshBasicMaterial({ color: [COL.cyan, COL.live, COL.violet][((lv + i) % 3)], wireframe: true, transparent: true, opacity: 0.5 })));
      pal.position.set(-W / 4 + i * (W / 2), y + 0.3, 0); g.add(pal);
    }
  }
  return { group: g, update() {} };
}
