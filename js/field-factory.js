/* ============================================================
   BestTech · FIELD — Factory Automation & Digital Twin
   The flagship field: production line (6-axis arms + conveyor +
   real Franka), AMR fleet with Dijkstra pathfinding on roads,
   Main Control Computer + PLCs, storage racks, humanoid
   operators, telemetry + holo labels. Self-contained field
   returning { group, update(t,dt) } (orchestrator owns the
   renderer, lights, floor, camera and bloom).
   ============================================================ */

import * as THREE from 'three';
import { COL, MAT, glowMaterial, holoLabel, statusRing } from './factory-core.js';
import { makeArm, makeConveyor, makePLC, makeControlComputer, makeRack } from './factory-machines.js';
import { makeAMRCargo, makeAMRManipulator } from './factory-amr.js';
import { loadHumanoid, loadFranka } from './factory-loaders.js';
import { buildGraph, roadVisual, makeAMR, updateFleet } from './logistics.js';

export function buildField() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = Math.min(innerWidth, innerHeight) < 640;
  const group = new THREE.Group();
  const updatables = [], mixers = [], followLabels = [], anchors = [];

  const label = (title, value, hex, x, y, z, follow) => {
    const l = holoLabel(title, value, hex); l.position.set(x, y, z); group.add(l);
    if (follow) followLabels.push({ spr: l, target: follow, y });
  };
  const ring = (hex, x, z, r) => { const s = statusRing(hex, r); s.position.set(x, 0.02, z); group.add(s);
    updatables.push({ update(t) { s.material.opacity = 0.45 + Math.sin(t * 2 + s.userData.phase) * 0.3; } }); };

  /* production line */
  const conveyor = makeConveyor(8); group.add(conveyor.group); updatables.push(conveyor);
  label('CONVEYOR L4', '214 u/h', '#38f5b0', 0, 1.85, 0);
  const armDefs = [['#38f5b0', -3, 1.6, -0.4, ['CELL A1 · PICK', 'OEE 98.2%']],
                   ['#22e3ff', 0.2, -1.9, Math.PI + 0.2, ['WELD B2', 'OEE 94.7%']],
                   ['#ffb020', 3, 1.6, -0.5, ['ASSY C3', '● ATTENTION']]];
  armDefs.forEach(([hex, x, z, ry, lab], i) => {
    const a = makeArm(hex, i * 1.6); a.group.position.set(x, 0, z); a.group.rotation.y = ry;
    group.add(a.group); updatables.push(a); ring(hex, x, z); label(lab[0], lab[1], hex, x, 2.05, z);
    anchors.push(new THREE.Vector3(x, 0.5, z));
  });
  anchors.push(new THREE.Vector3(-3.9, 0.5, 0), new THREE.Vector3(3.9, 0.5, 0));

  const fx = -1.7, fz = -2.5;
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.12, 24), MAT.dark).translateX(fx).translateY(0.06).translateZ(fz));
  ring('#22e3ff', fx, fz); anchors.push(new THREE.Vector3(fx, 0.5, fz));
  loadFranka({ pos: new THREE.Vector3(fx, 0, fz), rotY: 0.7 }).then(({ object, update }) => { group.add(object); updatables.push({ update }); });
  label('FRANKA FER · ASSEMBLY', 'CYCLE 4.2s', '#22e3ff', fx, 2.2, fz);

  /* control zone */
  const cc = makeControlComputer(); cc.group.position.set(0, 0, -6.2); group.add(cc.group); updatables.push(cc);
  ring('#38f5b0', 0, -6.2, 1.1); label('MAIN CONTROL', 'ONLINE', '#38f5b0', 0, 3.5, -6.2);
  anchors.push(new THREE.Vector3(0, 0.6, -6.2)); const ccIndex = anchors.length - 1;

  [[-6.2, -2.6], [-6.2, -1.3], [-6.2, 0]].forEach(([x, z]) => { const p = makePLC(); p.group.position.set(x, 0, z); p.group.rotation.y = Math.PI / 2; group.add(p.group); updatables.push(p); anchors.push(new THREE.Vector3(x, 0.5, z)); });
  label('PLC BANK', '24 I/O · OK', '#22e3ff', -6.2, 1.6, -1.3);

  /* storage */
  [[6.6, -2.6, 0], [-6.6, 2.6, Math.PI]].forEach(([x, z, ry], i) => {
    const r = makeRack(); r.group.position.set(x, 0, z); r.group.rotation.y = ry; group.add(r.group); updatables.push(r);
    ring('#4d7bff', x, z, 1.1); anchors.push(new THREE.Vector3(x, 0.5, z));
    label('STORAGE ' + (i + 1), i ? '72% full' : '86% full', '#4d7bff', x, 2.5, z);
  });

  /* humanoid operators (real GLB, async) */
  loadHumanoid({ pos: new THREE.Vector3(4.9, 0, 2.7), rotY: -2.4, anim: 'Wave' }).then(({ object, mixer }) => {
    group.add(object); mixers.push(mixer); ring('#38f5b0', 4.9, 2.7); label('OPERATOR K2', 'ACTIVE', '#22e3ff', 4.9, 2.4, 2.7, object); });
  loadHumanoid({ pos: new THREE.Vector3(-4.6, 0, -0.8), rotY: 1.2, anim: 'Idle' }).then(({ object, mixer }) => {
    group.add(object); mixers.push(mixer); ring('#38f5b0', -4.6, -0.8); label('OPERATOR K3', 'INSPECT', '#22e3ff', -4.6, 2.4, -0.8, object); });

  /* telemetry links */
  {
    const edges = [], seen = new Set();
    anchors.forEach((n, i) => {
      const near = anchors.map((m, j) => ({ j, d: n.distanceTo(m) })).filter((o) => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 2).map((o) => o.j);
      near.push(ccIndex);
      near.forEach((j) => { if (j === i) return; const k = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(k)) { seen.add(k); edges.push([i, j]); } });
    });
    const lp = new Float32Array(edges.length * 6);
    edges.forEach(([i, j], k) => { const a = anchors[i], b = anchors[j]; lp.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6); });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: COL.azure, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })));
    const PER = reduced ? 2 : 5, flow = [];
    edges.forEach(([i, j]) => { for (let k = 0; k < PER; k++) flow.push({ a: anchors[i], b: anchors[j], t: Math.random(), sp: 0.2 + Math.random() * 0.3 }); });
    const fp = new Float32Array(flow.length * 3), fc = new Float32Array(flow.length * 3), fs = new Float32Array(flow.length), fph = new Float32Array(flow.length);
    flow.forEach((p, i) => { const c = Math.random() < 0.5 ? COL.live : COL.cyan; fc.set([c.r, c.g, c.b], i * 3); fs[i] = 1.5 + Math.random() * 1.3; fph[i] = Math.random() * 6.28; });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('aColor', new THREE.BufferAttribute(fc, 3));
    fg.setAttribute('aScale', new THREE.BufferAttribute(fs, 1)); fg.setAttribute('aPhase', new THREE.BufferAttribute(fph, 1));
    group.add(new THREE.Points(fg, glowMaterial(mobile ? 24 : 32)));
    updatables.push({ update(t, dt) {
      for (let i = 0; i < flow.length; i++) { const p = flow[i]; p.t += p.sp * dt; if (p.t > 1) p.t -= 1;
        fp[i*3] = p.a.x + (p.b.x - p.a.x) * p.t; fp[i*3+1] = p.a.y + (p.b.y - p.a.y) * p.t + Math.sin(p.t * Math.PI) * 0.15; fp[i*3+2] = p.a.z + (p.b.z - p.a.z) * p.t; }
      fg.attributes.position.needsUpdate = true; } });
  }

  /* roads + AMR fleet */
  const nodes = [
    new THREE.Vector3(4.5, 0, 0), new THREE.Vector3(6.2, 0, -2.2), new THREE.Vector3(2.5, 0, -4.4),
    new THREE.Vector3(-2.6, 0, -4.2), new THREE.Vector3(-6.0, 0, 2.2), new THREE.Vector3(-3.4, 0, 3.6),
    new THREE.Vector3(1.0, 0, 4.0), new THREE.Vector3(4.6, 0, 3.2),
  ];
  const roadEdges = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,0],[3,6],[2,7],[0,6]];
  const adj = buildGraph(nodes, roadEdges); group.add(roadVisual(nodes, roadEdges));
  const fleet = [];
  const amrDefs = [
    [makeAMRCargo('#38f5b0'), 0, 1.6, 0x38f5b0, ['AMR-01', 'CARGO']],
    [makeAMRCargo('#22e3ff'), 4, 1.5, 0x22e3ff, ['AMR-02', 'CARGO']],
    [makeAMRManipulator('#a855ff'), 6, 1.4, 0xa855ff, ['AMR-03', 'MANIP']],
  ];
  if (!mobile && !reduced) amrDefs.push([makeAMRCargo('#4d7bff'), 2, 1.5, 0x4d7bff, ['AMR-04', 'CARGO']]);
  amrDefs.forEach(([api, start, speed, color, lab]) => {
    api.group.userData.base = color; group.add(api.group);
    fleet.push(makeAMR(api, nodes, adj, { startNode: start, speed, vizGroup: group, color }));
    label(lab[0], lab[1], '#' + color.toString(16).padStart(6, '0'), 0, 0.95, 0, api.group);
  });

  return { group, update(t, dt) {
    for (const u of updatables) u.update(t, dt);
    updateFleet(fleet, t, dt);
    for (const a of fleet) a.api.setStatus?.(a.speedScale < 1 ? COL.warn : (a.api.group.userData.base || 0x38f5b0));
    for (const m of mixers) m.update(dt);
    for (const o of followLabels) o.spr.position.set(o.target.position.x, o.y, o.target.position.z);
  } };
}
