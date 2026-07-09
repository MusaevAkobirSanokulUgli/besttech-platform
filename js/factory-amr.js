/* ============================================================
   TWINCORE · factory-amr
   Autonomous Mobile Robots: a cargo transporter and an
   AMR-mounted manipulator (gripper on a mobile base), each
   with a spinning LiDAR and a status light bar. Movement is
   driven externally by the logistics/path controller.
   ============================================================ */

import * as THREE from 'three';
import { MAT, accentMat, contactShadow, COL } from './factory-core.js';
import { makeArm } from './factory-machines.js';

const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (rt, rb, h, m, s = 18) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), m);

/* wheeled AMR chassis shared by both variants */
function chassis(hex) {
  const g = new THREE.Group();
  g.add(contactShadow(1.4));
  const L = 1.0, W = 0.66, H = 0.3, y = 0.22;
  const body = box(L, H, W, MAT.body); body.position.y = y; g.add(body);
  const bevel = box(L * 0.9, 0.08, W * 0.9, MAT.dark); bevel.position.y = y + H / 2; g.add(bevel);
  // status light bar around the top edge
  const bar = box(L * 0.94, 0.05, W * 0.94, accentMat(hex)); bar.position.y = y + 0.12; g.add(bar);
  // wheels
  for (const sx of [-1, 1]) { const w = cyl(0.13, 0.13, 0.07, MAT.rubber); w.rotation.x = Math.PI / 2; w.position.set(sx * L * 0.32, 0.13, W / 2 + 0.01); g.add(w);
    const w2 = w.clone(); w2.position.z = -W / 2 - 0.01; g.add(w2); }
  // LiDAR puck + rotating scan
  const lidar = new THREE.Group(); lidar.position.set(L / 2 - 0.12, y + 0.2, 0); g.add(lidar);
  lidar.add(cyl(0.08, 0.09, 0.1, MAT.dark).translateY(0.05));
  lidar.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 6, 20), accentMat('#22e3ff')).translateY(0.08).rotateX(Math.PI / 2));
  const beam = new THREE.Group(); beam.position.y = 0.08; lidar.add(beam);
  const scanPlane = new THREE.Mesh(new THREE.CircleGeometry(0.55, 20, 0, Math.PI / 4),
    new THREE.MeshBasicMaterial({ color: COL.cyan, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  scanPlane.rotation.x = -Math.PI / 2; beam.add(scanPlane);
  return { g, y: y + H / 2, bar, beam };
}

export function makeAMRCargo(hex = '#38f5b0') {
  const { g, y, bar, beam } = chassis(hex);
  // cargo deck + pallet + glowing crates
  const deck = box(0.9, 0.04, 0.6, MAT.dark); deck.position.y = y + 0.02; g.add(deck);
  const pal = new THREE.Group(); pal.position.y = y + 0.3;
  pal.add(box(0.7, 0.5, 0.5, MAT.body));
  pal.add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.52), new THREE.MeshBasicMaterial({ color: COL.cyan, wireframe: true, transparent: true, opacity: 0.55 })));
  g.add(pal);
  return { group: g, setStatus: (c) => bar.material.emissive.set(c),
    update(t) { beam.rotation.y = t * 3.0; bar.material.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6; } };
}

export function makeAMRManipulator(hex = '#a855ff') {
  const { g, y, bar, beam } = chassis(hex);
  g.add(box(0.5, 0.05, 0.5, MAT.dark).translateY(y + 0.02)); // mount plate
  const arm = makeArm('#a855ff', Math.random() * 6);
  arm.group.scale.setScalar(0.44); arm.group.position.y = y + 0.04;
  // drop the arm's own contact shadow (it's on a moving base)
  arm.group.children[0].visible = false;
  g.add(arm.group);
  return { group: g, setStatus: (c) => bar.material.emissive.set(c),
    update(t, dt) { beam.rotation.y = t * 3.0; bar.material.emissiveIntensity = 1.8 + Math.sin(t * 3) * 0.6; arm.update(t); } };
}
