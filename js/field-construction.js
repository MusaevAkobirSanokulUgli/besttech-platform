/* ============================================================
   BestTech · FIELD — Construction Digital Twin
   Metaphor: a rising building BIM digital twin. A multi-floor
   tower constructs slab by slab; a tower crane rotates its jib;
   a BIM scan line sweeps the structure; a worker robot patrols
   the site; procedural cargo trucks loop around the perimeter.
   Self-contained field returning { group, update(t, dt) };
   the orchestrator owns renderer, lights, floor, camera and bloom.
   ============================================================ */

import * as THREE from 'three';
import { loadHumanoid } from './factory-loaders.js';
import { COL, MAT, accentMat, glowMaterial, holoLabel, statusRing, contactShadow } from './factory-core.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

/* build a glowing THREE.Points cloud from arrays */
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

/* ── Truck loop path (rectangle around site) ── */
const LOOP = [
  new THREE.Vector3(-4.5, 0, -3.5), new THREE.Vector3( 4.5, 0, -3.5),
  new THREE.Vector3( 4.5, 0,  3.5), new THREE.Vector3(-4.5, 0,  3.5),
];
const LOOP_SEGS = LOOP.map((p, i) => { const b = LOOP[(i + 1) % LOOP.length]; return { a: p, b, len: p.distanceTo(b) }; });
const LOOP_TOTAL = LOOP_SEGS.reduce((s, seg) => s + seg.len, 0);
const _tp = new THREE.Vector3(), _td = new THREE.Vector3();
function truckPosDir(frac) {
  let rem = (((frac % 1) + 1) % 1) * LOOP_TOTAL;
  for (const seg of LOOP_SEGS) {
    if (rem <= seg.len) { _tp.lerpVectors(seg.a, seg.b, rem / seg.len); _td.subVectors(seg.b, seg.a).normalize(); return; }
    rem -= seg.len;
  }
  _tp.copy(LOOP[0]); _td.set(1, 0, 0);
}

/* ── Procedural cargo truck builder ── */
function makeTruck(group) {
  const g = new THREE.Group();
  // cab at +Z (faces travel direction when rotation.y = atan2(dx,dz))
  g.add(box(0.80, 0.85, 0.95, MAT.body).translateY(0.22 + 0.425).translateZ(0.68));
  // headlight stripe on cab front face
  g.add(box(0.76, 0.10, 0.02, accentMat('#4d7bff')).translateY(0.22 + 0.22).translateZ(1.16));
  // cargo bed at -Z
  const BH = 0.68, BL = 1.50;
  g.add(box(0.88, BH, BL, MAT.dark).translateY(0.22 + BH / 2).translateZ(-0.52));
  // amber accent stripe on cargo bed top rail
  g.add(box(0.90, 0.06, BL, accentMat('#ffb020')).translateY(0.22 + BH - 0.03).translateZ(-0.52));
  // 4 wheels — front pair at +Z, rear pair at -Z
  const wheels = [];
  const wGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12);
  [[-0.47, 0.82], [0.47, 0.82], [-0.47, -0.90], [0.47, -0.90]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wGeo, MAT.rubber); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.22, wz); g.add(w); wheels.push(w);
  });
  group.add(g);
  return { g, wheels };
}

export function buildField() {
  const group = new THREE.Group();
  const updates = [];
  const mixers = [];   // AnimationMixer instances from loadHumanoid

  /* label helper — defined early so worker section can use it */
  const L = (title, val, hex, x, y, z) => { const s = holoLabel(title, val, hex); s.position.set(x, y, z); group.add(s); };

  /* ── Multi-floor tower (BIM building) ── */
  const FLOORS = 20, FH = 0.28, FOOT = 2.4, FULL_H = FLOORS * FH; // 5.6
  const tower = new THREE.Group(); group.add(tower);
  tower.add(contactShadow(3.4));

  // 4 corner columns — full height
  const co = FOOT / 2 - 0.09;
  [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sz]) => {
    const c = box(0.12, FULL_H, 0.12, MAT.body); c.position.set(sx * co, FULL_H / 2, sz * co); tower.add(c);
  });

  // Floor slabs + cyan wireframe overlays
  const floors = [], wires = [];
  for (let i = 0; i < FLOORS; i++) {
    const y = i * FH + 0.025;
    const slab = box(FOOT, 0.05, FOOT, MAT.panel); slab.position.set(0, y, 0); tower.add(slab); floors.push(slab);
    const wGeo = new THREE.BoxGeometry(FOOT + 0.06, 0.07, FOOT + 0.06);
    const wMat = new THREE.MeshBasicMaterial({ color: COL.cyan, wireframe: true, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false });
    const wf = new THREE.Mesh(wGeo, wMat); wf.position.set(0, y + 0.02, 0); tower.add(wf); wires.push(wf);
  }

  // Construction: floors build up and reset every 10 s
  updates.push((t) => {
    const cnt = Math.floor(((t % 10) / 10) * (FLOORS + 3));
    for (let i = 0; i < FLOORS; i++) { floors[i].visible = i < cnt; wires[i].visible = i < cnt; }
  });

  /* ── Tower crane ── */
  const crane = new THREE.Group(); crane.position.set(3.2, 0, 0); group.add(crane);
  crane.add(contactShadow(2.0));
  const MH = 5.4;
  crane.add(box(0.17, MH, 0.17, MAT.body).translateY(MH / 2));
  const mStripe = box(0.07, 0.70, 0.07, accentMat('#4d7bff')); mStripe.position.set(0, 4.4, 0); crane.add(mStripe);
  const jib = new THREE.Group(); jib.position.set(0, MH, 0); crane.add(jib);
  const JL = 2.6;
  jib.add(box(JL, 0.10, 0.12, MAT.body).translateX(JL / 2));
  jib.add(box(0.40, 0.22, 0.22, MAT.dark).translateX(-0.58));
  const jAcc = box(JL * 0.72, 0.04, 0.04, accentMat('#4d7bff')); jAcc.position.set(JL * 0.36, 0.07, 0); jib.add(jAcc);
  const hkLine  = box(0.03, 1.12, 0.03, MAT.joint); hkLine.position.set(JL - 0.24, -0.56, 0); jib.add(hkLine);
  const hkBlock = box(0.18, 0.12, 0.18, MAT.body);  hkBlock.position.set(JL - 0.24, -1.18, 0); jib.add(hkBlock);
  updates.push((t) => {
    jib.rotation.y = t * 0.38;
    accentMat('#4d7bff').emissiveIntensity = 2.0 + Math.sin(t * 1.7) * 0.85;
    const sw = Math.sin(t * 0.85) * 0.10;
    hkLine.position.x = JL - 0.24 + sw; hkBlock.position.x = JL - 0.24 + sw;
  });

  /* ── Scaffolding cage (LineSegments) ── */
  const sv = [], hw = FOOT / 2 + 0.20;
  for (let lv = 0; lv <= 5; lv++) {
    const y = lv * FULL_H / 5;
    sv.push(-hw, y, -hw,  hw, y, -hw,  hw, y, -hw,  hw, y,  hw,
             hw, y,  hw, -hw, y,  hw, -hw, y,  hw, -hw, y, -hw);
  }
  [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]].forEach(([sx, sz]) => sv.push(sx, 0, sz, sx, FULL_H, sz));
  const scafG = new THREE.BufferGeometry();
  scafG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sv), 3));
  group.add(new THREE.LineSegments(scafG, new THREE.LineBasicMaterial({ color: COL.azure, transparent: true, opacity: 0.17, blending: THREE.AdditiveBlending, depthWrite: false })));

  /* ── BIM scan line (sweeps vertically) ── */
  const scanMat = accentMat('#1af0ff');
  const scan = new THREE.Mesh(new THREE.BoxGeometry(FOOT + 0.55, 0.016, FOOT + 0.55), scanMat);
  group.add(scan);
  updates.push((t) => {
    scan.position.y = ((t * 0.55) % 1) * (FULL_H + 0.5);
    scanMat.emissiveIntensity = 2.6 + Math.sin(t * 5) * 0.9;
  });

  /* ── Ambient construction dust ── */
  const N = 64, rawPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) rawPos.set([(Math.random() - 0.5) * 7.5, Math.random() * 5.5, (Math.random() - 0.5) * 5.5], i * 3);
  const dust = points(rawPos, (i) => (i % 3 === 0 ? COL.azure : i % 3 === 1 ? COL.cyan : COL.warn), 20);
  group.add(dust);
  const dArr = dust.geometry.attributes.position.array;
  updates.push((t, dt) => {
    for (let i = 0; i < N; i++) { dArr[i * 3 + 1] += dt * 0.28 + 0.0015; if (dArr[i * 3 + 1] > 5.6) dArr[i * 3 + 1] = 0; }
    dust.geometry.attributes.position.needsUpdate = true;
  });

  /* ── Construction worker robot ── */
  const WX = -1.6, WZ = 2.6;
  loadHumanoid({ pos: new THREE.Vector3(WX, 0, WZ), rotY: Math.atan2(0 - WX, 0 - WZ), anim: 'Idle', y: 0 })
    .then(({ object, mixer }) => { group.add(object); mixers.push(mixer); });

  // Hard hat — yellow half-sphere at head height
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: new THREE.Color('#ffb020'), emissiveIntensity: 0.9, metalness: 0.25, roughness: 0.55 })
  );
  hat.position.set(WX, 1.82, WZ); group.add(hat);

  // Safety vest — open amber cylinder band at torso height
  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.28, 16, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: new THREE.Color('#ffb020'), emissiveIntensity: 1.3, metalness: 0.2, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.88 })
  );
  vest.position.set(WX, 1.15, WZ); group.add(vest);

  // Worker label + status ring
  L('SITE CREW', 'ON SITE', '#ffb020', WX, 3.1, WZ);
  const wRing = statusRing('#ffb020', 0.65); wRing.position.set(WX, 0.02, WZ); group.add(wRing);
  updates.push((t) => (wRing.material.opacity = 0.35 + Math.sin(t * 2.2 + wRing.userData.phase) * 0.3));

  /* ── Cargo trucks (2, looping the site perimeter) ── */
  const trucks = [], truckWheels = [];
  for (let k = 0; k < 2; k++) { const { g, wheels } = makeTruck(group); trucks.push(g); truckWheels.push(wheels); }
  updates.push((t) => {
    trucks.forEach((tr, k) => {
      truckPosDir(t * 0.075 + k * 0.5);           // stagger 50 % of loop apart
      tr.position.set(_tp.x, 0, _tp.z);
      tr.rotation.y = Math.atan2(_td.x, _td.z);   // cab leads (+Z local)
      truckWheels[k].forEach((w) => { w.rotation.x = t * 2.8; });
    });
  });

  /* ── HUD labels ── */
  L('BIM DIGITAL TWIN', 'ONLINE',  '#22e3ff',  0,   6.4,  0);
  L('FLOOR',            '12 / 20', '#4d7bff', -3.7,  3.7,  0);
  L('STRUCTURE',        'OK',      '#38f5b0',  3.9,  3.1,  0);
  L('SCAN',             '87%',     '#ffb020',  0,    1.6, -3.8);

  /* ── Status rings (building + crane) ── */
  [[0, 0, '#4d7bff', 1.15], [3.2, 0, '#22e3ff', 0.95]].forEach(([x, z, hex, r]) => {
    const ring = statusRing(hex, r); ring.position.set(x, 0.02, z); group.add(ring);
    updates.push((t) => (ring.material.opacity = 0.4 + Math.sin(t * 1.9 + ring.userData.phase) * 0.3));
  });

  return {
    group,
    update(t, dt) {
      for (const u of updates) u(t, dt);
      for (const m of mixers) m.update(dt);
    },
  };
}
