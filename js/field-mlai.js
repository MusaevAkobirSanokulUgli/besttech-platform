/* ============================================================
   BestTech · FIELD — ML/AI
   Metaphor: a live neural network doing a forward pass, with a
   professor robot teaching at a whiteboard in front. Five fully-
   connected layers emit signal pulses left→right; a violet
   latent-space cloud drifts through the volume; a humanoid
   professor lectures beside an equation-covered whiteboard.
   Self-contained field returning { group, update(t,dt) }; the
   orchestrator owns renderer, lights, floor, camera and bloom.
   ============================================================ */

import * as THREE from 'three';
import { COL, glowMaterial, holoLabel, statusRing, contactShadow } from './factory-core.js';
import { loadHumanoid } from './factory-loaders.js';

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

export function buildField() {
  const group = new THREE.Group();
  const updates = [];
  const mixers = [];

  /* ── Network topology: 5 layers, fully connected ── */
  const COUNTS  = [4, 6, 6, 5, 3];
  const LAYER_X = [-4, -2, 0, 2, 4];
  const HEX     = ['#22e3ff', '#a855ff', '#a855ff', '#a855ff', '#38f5b0'];

  // World position of every node — nodePos[layer][nodeIndex] → Vector3
  const nodePos = COUNTS.map((n, li) =>
    Array.from({ length: n }, (_, j) =>
      new THREE.Vector3(LAYER_X[li], n > 1 ? 1.2 + (j / (n - 1)) * 2.4 : 2.4, 0)
    )
  );

  /* ── Node spheres (one MeshStandardMaterial per node for per-node twinkle) ── */
  const nodeGeo   = new THREE.SphereGeometry(0.11, 8, 8);
  const nodeAnims = [];
  nodePos.forEach((layer, li) => {
    layer.forEach((pos) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x02060a, emissive: new THREE.Color(HEX[li]),
        emissiveIntensity: 2.0, metalness: 0.5, roughness: 0.4,
      });
      const m = new THREE.Mesh(nodeGeo, mat);
      m.position.copy(pos);
      const phase = Math.random() * 6.28;
      group.add(m); nodeAnims.push({ mat, phase });
    });
  });
  updates.push((t) => nodeAnims.forEach(({ mat, phase }) =>
    (mat.emissiveIntensity = 1.5 + Math.sin(t * 2.5 + phase) * 0.9)
  ));

  /* ── Fully-connected edges between adjacent layers ── */
  const ePts = [];
  for (let li = 0; li < COUNTS.length - 1; li++)
    nodePos[li].forEach(a => nodePos[li + 1].forEach(b =>
      ePts.push(a.x, a.y, a.z, b.x, b.y, b.z)
    ));
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ePts), 3));
  group.add(new THREE.LineSegments(eGeo, new THREE.LineBasicMaterial({
    color: COL.cyan, transparent: true, opacity: 0.09,
    blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  /* ── Signal pulses — forward pass, left → right ── */
  const PULSE_N = 80;
  const pulses = Array.from({ length: PULSE_N }, () => {
    const li = Math.floor(Math.random() * (COUNTS.length - 1));
    return {
      li, ai: Math.floor(Math.random() * COUNTS[li]),
      bi: Math.floor(Math.random() * COUNTS[li + 1]),
      t: Math.random(), sp: 0.28 + Math.random() * 0.48,
    };
  });
  const pRaw = new Float32Array(PULSE_N * 3);
  const pPts = points(pRaw, (i) => (i % 3 === 0 ? COL.live : COL.cyan), 34);
  const pPos = pPts.geometry.attributes.position.array; group.add(pPts);
  updates.push((_t, dt) => {
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i]; p.t += p.sp * dt;
      if (p.t > 1) {
        p.t -= 1;
        if (p.li < COUNTS.length - 2) { p.li++; p.ai = p.bi; p.bi = Math.floor(Math.random() * COUNTS[p.li + 1]); }
        else { p.li = 0; p.ai = Math.floor(Math.random() * COUNTS[0]); p.bi = Math.floor(Math.random() * COUNTS[1]); }
      }
      const a = nodePos[p.li][p.ai], b = nodePos[p.li + 1][p.bi];
      pPos[i*3]   = a.x + (b.x - a.x) * p.t;
      pPos[i*3+1] = a.y + (b.y - a.y) * p.t;
      pPos[i*3+2] = Math.sin(p.t * Math.PI) * 0.14;
    }
    pPts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── Latent-space particle cloud (violet/cyan, slow drift) ── */
  const LATENT = 200;
  const lRaw   = Array.from({ length: LATENT * 3 }, (_, k) =>
    k % 3 === 0 ? (Math.random() - 0.5) * 11 :
    k % 3 === 1 ?  0.6 + Math.random() * 4.2  :
                  (Math.random() - 0.5) * 9
  );
  const lPts = points(lRaw, (i) => (i % 4 === 0 ? COL.violet : COL.cyan), 22);
  const lPos  = lPts.geometry.attributes.position.array;
  const lBase = new Float32Array(lPos); group.add(lPts);
  updates.push((t) => {
    for (let i = 0; i < LATENT; i++) {
      lPos[i*3]   = lBase[i*3]   + Math.sin(t * 0.38 + i * 0.31) * 0.18;
      lPos[i*3+1] = lBase[i*3+1] + Math.sin(t * 0.27 + i * 0.67) * 0.12;
      lPos[i*3+2] = lBase[i*3+2] + Math.cos(t * 0.33 + i * 0.49) * 0.18;
    }
    lPts.geometry.attributes.position.needsUpdate = true;
  });

  /* ── Contact shadow + network HUD labels + ring ── */
  const shadow = contactShadow(10); shadow.position.set(0, 0, 0); group.add(shadow);
  const L = (title, val, hex, x, y, z) => { const s = holoLabel(title, val, hex); s.position.set(x, y, z); group.add(s); };
  L('NEURAL MODEL', 'INFERENCE', '#22e3ff',  0,   4.6, 0);
  L('ACCURACY',     '98.7%',     '#38f5b0', -3.5, 4.0, 0);
  L('EPOCH',        '42 / 50',   '#a855ff',  1.2, 4.0, 0);
  L('LOSS',         '0.012',     '#22e3ff',  4.2, 4.0, 0);
  const ring = statusRing('#22e3ff', 4.8); ring.position.set(0, 0.02, 0); group.add(ring);
  updates.push((t) => (ring.material.opacity = 0.28 + Math.sin(t * 1.5 + ring.userData.phase) * 0.18));

  /* ════════════════════════════════════════════════════════════
     TEACHING SCENE — whiteboard + professor robot
     Placed at larger z (in front of the network, toward viewer)
     ════════════════════════════════════════════════════════════ */

  /* ── Whiteboard group at world (-1.2, 0, 3.6) ── */
  const wbG = new THREE.Group(); wbG.position.set(-1.2, 0, 3.6); group.add(wbG);

  // Board body: 2.4 × 1.5, center at local y=1.9
  const boardMat  = new THREE.MeshStandardMaterial({ color: 0xccd8e4, roughness: 0.85, metalness: 0.0 });
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 0.06), boardMat);
  boardMesh.position.set(0, 1.9, 0); wbG.add(boardMesh);

  // Dark metal frame
  const fMat = new THREE.MeshStandardMaterial({ color: 0x0b0e16, metalness: 0.65, roughness: 0.5 });
  const fbar = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat); m.position.set(x, y, z); wbG.add(m); };
  fbar(2.46, 0.055, 0.09, 0, 2.657, 0.01);   fbar(2.46, 0.055, 0.09, 0, 1.143, 0.01);
  fbar(0.055, 1.56, 0.09, -1.228, 1.9, 0.01); fbar(0.055, 1.56, 0.09, 1.228, 1.9, 0.01);

  // Legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x09090e, metalness: 0.7, roughness: 0.5 });
  const legGeo = new THREE.BoxGeometry(0.055, 1.16, 0.055);
  [-0.95, 0.95].forEach(x => { const l = new THREE.Mesh(legGeo, legMat); l.position.set(x, 0.58, 0); wbG.add(l); });

  // Equation helper — thin emissive box at z=0.037 (just forward of board face)
  const eqM = (w, h, x, y, hex) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008),
      new THREE.MeshStandardMaterial({ color: 0x010408, emissive: new THREE.Color(hex), emissiveIntensity: 2.5 }));
    m.position.set(x, y, 0.037); wbG.add(m);
  };
  // Formula strokes (center-left panel)
  eqM(0.60, 0.028, -0.28, 2.52, '#22e3ff');  eqM(0.28, 0.022,  0.60, 2.52, '#a855ff');
  eqM(0.55, 0.018, -0.44, 2.36, '#22e3ff');  eqM(0.52, 0.010, -0.44, 2.27, '#c8d0da');
  eqM(0.48, 0.018, -0.44, 2.19, '#a855ff');  eqM(0.44, 0.018, -0.50, 2.06, '#22e3ff');

  // Rising-accuracy graph bars (right panel) — [w, h, cx, cy]
  const barDefs = [
    [0.06, 0.18, 0.56, 1.44], [0.06, 0.28, 0.69, 1.49],
    [0.06, 0.42, 0.82, 1.56], [0.06, 0.54, 0.95, 1.62],
    [0.06, 0.70, 1.08, 1.70],
  ];
  barDefs.forEach(([w, h, x, y]) => eqM(w, h, x, y, '#38f5b0'));

  // Graph trend line through bar tops (THREE.Line = continuous polyline)
  const glArr = new Float32Array(barDefs.flatMap(([, h, x, y]) => [x, y + h / 2, 0.040]));
  const glGeo = new THREE.BufferGeometry();
  glGeo.setAttribute('position', new THREE.BufferAttribute(glArr, 3));
  wbG.add(new THREE.Line(glGeo,
    new THREE.LineBasicMaterial({ color: COL.live, transparent: true, opacity: 0.95, depthWrite: false })));

  // Mini neural-net sketch (left panel): 3-input → 2-hidden → 1-output nodes + edges
  [[-1.05, 1.52], [-1.05, 1.72], [-1.05, 1.92],
   [-0.80, 1.62], [-0.80, 1.82], [-0.55, 1.72]].forEach(([x, y]) => eqM(0.04, 0.04, x, y, '#22e3ff'));
  const nnPts = new Float32Array([
    -1.05,1.52,0.040,  -0.80,1.62,0.040,  -1.05,1.52,0.040,  -0.80,1.82,0.040,
    -1.05,1.72,0.040,  -0.80,1.62,0.040,  -1.05,1.72,0.040,  -0.80,1.82,0.040,
    -1.05,1.92,0.040,  -0.80,1.62,0.040,  -1.05,1.92,0.040,  -0.80,1.82,0.040,
    -0.80,1.62,0.040,  -0.55,1.72,0.040,  -0.80,1.82,0.040,  -0.55,1.72,0.040,
  ]);
  const nnGeo = new THREE.BufferGeometry();
  nnGeo.setAttribute('position', new THREE.BufferAttribute(nnPts, 3));
  wbG.add(new THREE.LineSegments(nnGeo,
    new THREE.LineBasicMaterial({ color: COL.violet, transparent: true, opacity: 0.65, depthWrite: false })));

  /* ── Professor robot (async load) ── */
  loadHumanoid({ pos: new THREE.Vector3(0.7, 0, 3.6), rotY: Math.PI * 0.88, anim: 'Wave', y: 0 })
    .then(({ object, mixer }) => { group.add(object); mixers.push(mixer); });

  // Mortarboard cap at head height (world y≈1.86 for a 2-unit-tall robot with feet at y=0)
  const capG = new THREE.Group(); capG.position.set(0.7, 1.86, 3.6); group.add(capG);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x07080d, metalness: 0.4, roughness: 0.7 });
  capG.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), capMat));            // brim
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), capMat); btn.position.y = 0.05; capG.add(btn); // button
  updates.push((t) => { capG.position.y = 1.86 + Math.sin(t * 1.8) * 0.02; });

  // Pointer stick: professor hand (~0.52, 0.85, 3.58) → board (~-0.15, 2.05, 3.57)
  const pA = new THREE.Vector3(0.52, 0.85, 3.58), pB = new THREE.Vector3(-0.15, 2.05, 3.57);
  const pDir = pB.clone().sub(pA), pLen = pDir.length(), pMid = pA.clone().lerp(pB, 0.5);
  const ptrMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.022, pLen),
    new THREE.MeshStandardMaterial({ color: 0x9ca0a8, metalness: 0.8, roughness: 0.3 })
  );
  ptrMesh.position.copy(pMid);
  ptrMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pDir.normalize());
  group.add(ptrMesh);

  // HUD + status ring for the teaching scene
  L('AI LECTURE', 'LIVE', '#22e3ff', -0.2, 4.5, 3.6);
  const profRing = statusRing('#22e3ff', 0.7); profRing.position.set(0.7, 0.02, 3.6); group.add(profRing);
  updates.push((t) => (profRing.material.opacity = 0.40 + Math.sin(t * 2.5 + profRing.userData.phase) * 0.28));

  return {
    group,
    update(t, dt) {
      for (const u of updates) u(t, dt);
      for (const m of mixers) m.update(dt);
    },
  };
}
