/* ============================================================
   BestTech · FIELD — Robotics
   Metaphor: autonomous robotics cell. Three 6-axis arms perform
   pick-and-place, a wheeled mobile robot circles the floor, and
   an 8-drone swarm orbits above in tight formation. Returns
   { group, update(t,dt) }; orchestrator owns renderer/lights.
   ============================================================ */

import * as THREE from 'three';
import { COL, MAT, accentMat, glowMaterial, holoLabel, statusRing, contactShadow } from './factory-core.js';
import { makeArm } from './factory-machines.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, s = 20) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);

/* ── Glow particle cloud (same contract as field-it.js) ── */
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

export function buildField() {
  const group = new THREE.Group();
  const updates = [];

  /* ── Three 6-axis robot arms (hero + 2 flanking) ─────── */
  const ARM_DEFS = [
    { hex: '#38f5b0', phase: 0.0, x:  0, z:  0,    ringR: 1.00 },
    { hex: '#22e3ff', phase: 1.2, x: -3, z: -1.5,  ringR: 0.85 },
    { hex: '#a855ff', phase: 2.5, x:  3, z: -1.5,  ringR: 0.85 },
  ];
  for (const { hex, phase, x, z, ringR } of ARM_DEFS) {
    const arm  = makeArm(hex, phase); arm.group.position.set(x, 0, z); group.add(arm.group);
    const base = cyl(0.44, 0.52, 0.1, MAT.dark, 24); base.position.set(x, 0.05, z); group.add(base);
    const ring = statusRing(hex, ringR); ring.position.set(x, 0.02, z); group.add(ring);
    updates.push((t) => { arm.update(t); ring.material.opacity = 0.4 + Math.sin(t * 2 + ring.userData.phase) * 0.3; });
  }

  /* ── Animated pick-and-place workpieces ── */
  const PICK_COLS = ['#38f5b0', '#22e3ff', '#a855ff'];
  const PICK_PLACE = [
    { pick: [0.85, 0.09, 0.85],   place: [-0.85, 0.09, 0.85],  liftY: 0.7 },
    { pick: [-2.15, 0.09, -0.80], place: [-3.85, 0.09, -0.80], liftY: 0.65 },
    { pick: [3.90, 0.09, -0.65],  place: [2.10, 0.09, -0.65],  liftY: 0.65 },
  ];
  PICK_PLACE.forEach(({ pick, place, liftY }, i) => {
    // static pick & place zone markers
    const pm = box(0.22, 0.02, 0.22, accentMat(PICK_COLS[i])); pm.position.set(pick[0], 0.01, pick[2]); group.add(pm);
    const dm = box(0.22, 0.02, 0.22, accentMat(PICK_COLS[i])); dm.position.set(place[0], 0.01, place[2]); group.add(dm);
    // animated cube (inner solid + outer glow wireframe)
    const wp = box(0.18, 0.18, 0.18, MAT.body); group.add(wp);
    const gw = box(0.20, 0.20, 0.20, accentMat(PICK_COLS[i])); group.add(gw);
    // cycle: 0→0.15 rise, 0.15→0.5 travel, 0.5→0.65 descend, 0.65→0.8 pause, 0.8→1 rise+return shortcut
    const CYCLE = 8.0; // seconds per full pick→place→return
    updates.push((t) => {
      const phase = ((t * (1.0 / CYCLE)) + i * 0.33) % 1;
      let x, y, z;
      if (phase < 0.1) {                    // rise from pick
        const p = phase / 0.1;
        x = pick[0]; z = pick[2]; y = pick[1] + p * liftY;
      } else if (phase < 0.35) {            // travel pick → place (airborne)
        const p = (phase - 0.1) / 0.25;
        x = pick[0] + (place[0] - pick[0]) * p;
        z = pick[2] + (place[2] - pick[2]) * p;
        y = pick[1] + liftY + Math.sin(p * Math.PI) * 0.15;
      } else if (phase < 0.45) {            // descend at place
        const p = (phase - 0.35) / 0.1;
        x = place[0]; z = place[2]; y = place[1] + liftY * (1 - p);
      } else if (phase < 0.55) {            // pause at place
        x = place[0]; z = place[2]; y = place[1];
      } else if (phase < 0.65) {            // rise from place
        const p = (phase - 0.55) / 0.1;
        x = place[0]; z = place[2]; y = place[1] + p * liftY;
      } else if (phase < 0.9) {             // travel place → pick (airborne)
        const p = (phase - 0.65) / 0.25;
        x = place[0] + (pick[0] - place[0]) * p;
        z = place[2] + (pick[2] - place[2]) * p;
        y = place[1] + liftY + Math.sin(p * Math.PI) * 0.15;
      } else {                              // descend at pick + pause
        const p = Math.min((phase - 0.9) / 0.07, 1);
        x = pick[0]; z = pick[2]; y = pick[1] + liftY * (1 - p);
      }
      wp.position.set(x, y, z);
      gw.position.set(x, y, z);
      gw.material.emissiveIntensity = 0.8 + Math.sin(t * 2.5 + i * 1.1) * 0.6;
      // pulse zone markers
      pm.material.emissiveIntensity = 0.4 + Math.sin(t * 2 + i) * 0.3;
      dm.material.emissiveIntensity = 0.4 + Math.sin(t * 2 + i + 1.5) * 0.3;
    });
  });

  /* ── Pick-and-place particle streams (workpiece ⇄ arm tip) ── */
  const STREAMS = [
    { a: new THREE.Vector3(0.85, 0.09, 0.85),   b: new THREE.Vector3(0,  1.2, 0)    },
    { a: new THREE.Vector3(-2.15, 0.09, -0.80), b: new THREE.Vector3(-3, 1.2, -1.5) },
    { a: new THREE.Vector3(3.90, 0.09, -0.65),  b: new THREE.Vector3(3,  1.2, -1.5) },
  ];
  const ST_N   = STREAMS.length * 5;
  const stPos  = new Float32Array(ST_N * 3);
  const stPts  = points(stPos, (i) => (i % 2 === 0 ? COL.live : COL.cyan), 28);
  const stArr  = stPts.geometry.attributes.position.array;
  group.add(stPts);
  const stT = Array.from({ length: ST_N }, (_, i) => ({ t: (i % 5) / 5, sp: 0.28 + Math.random() * 0.22, si: Math.floor(i / 5) }));
  updates.push((t, dt) => {
    for (let i = 0; i < stT.length; i++) {
      const s = STREAMS[stT[i].si]; stT[i].t += stT[i].sp * (dt || 0.016); if (stT[i].t > 1) stT[i].t -= 1;
      const tt = stT[i].t;
      stArr[i*3]   = s.a.x + (s.b.x - s.a.x) * tt;
      stArr[i*3+1] = s.a.y + (s.b.y - s.a.y) * tt + Math.sin(tt * Math.PI) * 0.35;
      stArr[i*3+2] = s.a.z + (s.b.z - s.a.z) * tt;
    }
    stPts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── Mission command beacon (rear center) ── */
  const beacon = new THREE.Group(); beacon.position.set(0, 0, -3.5); group.add(beacon);
  beacon.add(cyl(0.06, 0.10, 1.2, MAT.dark, 12).translateY(0.6));
  beacon.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 8, 32), accentMat('#38f5b0')).translateY(0.5));
  const bTop  = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), accentMat('#38f5b0')); bTop.position.y = 1.3; beacon.add(bTop);
  const bRing = statusRing('#38f5b0', 0.6); bRing.position.set(0, 0.02, -3.5); group.add(bRing);
  updates.push((t) => {
    bTop.material.emissiveIntensity = 1.5 + Math.sin(t * 3.5) * 1.0;
    bRing.material.opacity = 0.3 + Math.sin(t * 2 + bRing.userData.phase) * 0.3;
  });

  /* ── Coordination link lines: arm bases + beacon ── */
  const lp = new Float32Array([0,0.3,0, -3,0.3,-1.5,  0,0.3,0, 3,0.3,-1.5,  -3,0.3,-1.5, 3,0.3,-1.5,  0,0.3,0, 0,0.3,-3.5]);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })));

  /* ── Mobile robot: box chassis, 4 wheels, status bar, antenna ── */
  const robot = new THREE.Group(); group.add(robot); robot.add(contactShadow(1.1));
  const chassis = box(0.9, 0.22, 0.6, MAT.body); chassis.position.y = 0.22; robot.add(chassis);
  const sbar    = box(0.72, 0.06, 0.04, accentMat('#38f5b0')); sbar.position.set(0, 0.38, 0.32); robot.add(sbar);
  const antPost = cyl(0.018, 0.018, 0.22, MAT.dark, 8); antPost.position.set(0.3, 0.44, 0.1); robot.add(antPost);
  const antGlow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), accentMat('#38f5b0'));
  antGlow.position.set(0.3, 0.56, 0.1); robot.add(antGlow);
  const wheels  = [[-0.38, 0.12, 0.29], [0.38, 0.12, 0.29], [-0.38, 0.12, -0.29], [0.38, 0.12, -0.29]].map(
    ([wx, wy, wz]) => { const w = cyl(0.12, 0.12, 0.1, MAT.rubber, 14); w.rotation.z = Math.PI / 2; w.position.set(wx, wy, wz); robot.add(w); return w; }
  );
  // Faint circular path indicator
  const pathRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.018, 6, 80), accentMat('#38f5b0'));
  pathRing.rotation.x = Math.PI / 2; pathRing.position.y = 0.01; group.add(pathRing);
  updates.push((t) => {
    const a = t * 0.4;
    robot.position.set(Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2);
    robot.rotation.y = -(a + Math.PI / 2);
    wheels.forEach((w) => (w.rotation.x = t * 3));
    sbar.material.emissiveIntensity     = 1.5 + Math.sin(t * 4)   * 0.8;
    antGlow.material.emissiveIntensity  = 1.8 + Math.sin(t * 6)   * 1.0;
    pathRing.material.emissiveIntensity = 0.3 + Math.sin(t * 1.5) * 0.15;
  });

  /* ── Drone swarm: 8 quadrotors orbiting above the cell ── */
  const N_DRONES = 8;
  const drones = Array.from({ length: N_DRONES }, (_, i) => {
    const d = new THREE.Group();
    d.add(box(0.22, 0.06, 0.22, MAT.dark));        // central body
    d.add(box(0.40, 0.03, 0.07, MAT.body));         // cross-arm H
    d.add(box(0.07, 0.03, 0.40, MAT.body));         // cross-arm V
    const glow = box(0.18, 0.025, 0.18, accentMat('#a855ff')); glow.position.y = 0.04; d.add(glow);
    const rotors = [[-0.17, 0.05, -0.17], [0.17, 0.05, -0.17], [-0.17, 0.05, 0.17], [0.17, 0.05, 0.17]].map(([rx, ry, rz]) => {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 18), accentMat('#22e3ff'));
      r.rotation.x = Math.PI / 2; r.position.set(rx, ry, rz); d.add(r); return r;
    });
    d.userData = { i, rotors, glow };
    group.add(d);
    return d;
  });
  // Faint swarm orbit ring
  const swarmRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.014, 6, 80), accentMat('#a855ff'));
  swarmRing.rotation.x = Math.PI / 2; swarmRing.position.y = 3.5; group.add(swarmRing);
  updates.push((t) => {
    drones.forEach((d) => {
      const { i, rotors, glow } = d.userData;
      const a = t * 0.35 + (i / N_DRONES) * Math.PI * 2;
      d.position.set(Math.cos(a) * 2.5, 3.5 + Math.sin(t * 1.3 + i * 0.8) * 0.15, Math.sin(a) * 2.5);
      d.rotation.y = a + Math.PI;
      rotors.forEach((r, ri) => (r.rotation.z = t * 10 * (ri % 2 === 0 ? 1 : -1)));
      glow.material.emissiveIntensity = 1.2 + Math.sin(t * 3 + i * 0.7) * 0.6;
    });
    swarmRing.material.emissiveIntensity = 0.4 + Math.sin(t * 1.1) * 0.2;
  });

  /* ── Safety-zone corner posts ── */
  [[-4.5, 4.0], [4.5, 4.0], [-4.5, -4.0], [4.5, -4.0]].forEach(([sx, sz]) => {
    const post = cyl(0.04, 0.04, 0.9, accentMat('#ffb020'), 8); post.position.set(sx, 0.45, sz); group.add(post);
    const cap  = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 4), accentMat('#ffb020')); cap.position.set(sx, 0.92, sz); group.add(cap);
  });

  /* ── Ambient glow particles scattered through the cell ── */
  const NP = 70; const pp = new Float32Array(NP * 3);
  for (let k = 0; k < NP; k++) { pp[k*3] = (Math.random()-0.5)*11; pp[k*3+1] = Math.random()*4.5; pp[k*3+2] = (Math.random()-0.5)*9; }
  group.add(points(pp, (i) => (i % 3 === 0 ? COL.live : i % 3 === 1 ? COL.cyan : COL.violet), 22));

  /* ── HUD labels ── */
  const L = (title, val, hex, x, y, z) => { const s = holoLabel(title, val, hex); s.position.set(x, y, z); group.add(s); };
  L('AUTONOMOUS FLEET', 'ACTIVE',   '#38f5b0',  0,    4.6,  0   );
  L('6-DOF ARMS',       '×3',       '#22e3ff', -3.5,  2.8, -1.5 );
  L('SWARM',            '×8 SYNC',  '#a855ff',  0,    3.2,  2.8 );
  L('STATUS · OK',      'NOMINAL',  '#38f5b0',  3.8,  2.2,  1.8 );

  return { group, update(t, dt) { for (const u of updates) u(t, dt); } };
}
