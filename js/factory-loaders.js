/* ============================================================
   TWINCORE · factory-loaders
   Real downloaded models:
   • Humanoid robots  — RobotExpressive.glb (three.js CDN, MIT)
   • Franka Emika arm — official COLLADA link meshes
     (frankarobotics/franka_description, Apache-2.0) assembled
     with the Panda URDF kinematics. Procedural fallback if the
     network load fails.
   ============================================================ */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';
import { MAT, accentMat } from './factory-core.js';

const HUMANOID_URLS = [
  'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
  'https://threejs.org/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
];
const FR = 'https://cdn.jsdelivr.net/gh/frankarobotics/franka_description@main/meshes/robots/fer/visual/';

/* ── Humanoid (GLB) ─────────────────────────────────────── */
export function loadHumanoid({ pos, rotY = 0, anim = 'Idle', y = 0, scale = 2.0, typing = false, freeze = 0.5 }) {
  const gltfLoader = new GLTFLoader();
  const attempt = (urls) => new Promise((resolve, reject) => {
    const [first, ...rest] = urls;
    gltfLoader.load(first, resolve, undefined, () => (rest.length ? attempt(rest).then(resolve, reject) : reject()));
  });
  return attempt(HUMANOID_URLS).then((gltf) => {
    const m = gltf.scene;
    m.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(m, true).getSize(new THREE.Vector3());
    m.scale.setScalar(scale / size.y);
    m.updateMatrixWorld(true);
    const min = new THREE.Box3().setFromObject(m, true).min;
    m.position.set(pos.x, y - min.y, pos.z); m.rotation.y = rotY;
    m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false;
      if (o.material && o.material.emissive) { o.material.emissive.setHex(0x0e2436); o.material.emissiveIntensity = 0.4; } } });
    const mixer = new THREE.AnimationMixer(m);
    const clip = THREE.AnimationClip.findByName(gltf.animations, anim) || gltf.animations[0];
    let wrapped;
    if (typing && clip) {
      // Freeze the seated pose (body stays still) and drive only the hands/forearms for a typing motion.
      const action = mixer.clipAction(clip); action.play(); action.paused = true; action.time = clip.duration * freeze; mixer.update(0);
      let bones = []; m.traverse((o) => { if (o.isBone && /hand|forearm|lowerarm|wrist/i.test(o.name)) bones.push(o); });
      if (!bones.length) m.traverse((o) => { if (o.isBone && /arm/i.test(o.name) && !/upper|shoulder|clav/i.test(o.name)) bones.push(o); });
      const base = bones.map((b) => b.rotation.x); let tt = 0;
      wrapped = { update(dt) { mixer.update(dt); tt += dt; for (let i = 0; i < bones.length; i++) bones[i].rotation.x = base[i] + Math.sin(tt * 9 + i * 1.4) * 0.13; } };
    } else {
      if (clip) mixer.clipAction(clip).play();
      wrapped = { update(dt) { mixer.update(dt); } };
    }
    try { window.__humanoids = (window.__humanoids || 0) + 1; } catch {}
    return { object: m, mixer: wrapped };
  });
}

/* ── Franka Emika — real COLLADA assembly ───────────────── */
const JOINTS = [
  { xyz: [0, 0, 0.333], rpy: [0, 0, 0] },
  { xyz: [0, 0, 0], rpy: [-Math.PI / 2, 0, 0] },
  { xyz: [0, -0.316, 0], rpy: [Math.PI / 2, 0, 0] },
  { xyz: [0.0825, 0, 0], rpy: [Math.PI / 2, 0, 0] },
  { xyz: [-0.0825, 0.384, 0], rpy: [-Math.PI / 2, 0, 0] },
  { xyz: [0, 0, 0], rpy: [Math.PI / 2, 0, 0] },
  { xyz: [0.088, 0, 0], rpy: [Math.PI / 2, 0, 0] },
];
const HOME = [0, -0.6, 0, -2.2, 0, 1.9, 0.79];

function tintFranka(obj) {
  obj.traverse((o) => { if (o.isMesh && o.material) {
    const mm = Array.isArray(o.material) ? o.material : [o.material];
    mm.forEach((mat) => { if (mat.emissive) { mat.emissive.setHex(0x0c1a26); mat.emissiveIntensity = 0.25; } mat.metalness = 0.2; mat.roughness = 0.5; });
  } });
  return obj;
}

function assembleFranka(parts) {
  const root = new THREE.Group();
  const zup = new THREE.Group(); zup.rotation.x = -Math.PI / 2; root.add(zup); // Z-up → Y-up
  zup.add(tintFranka(parts.links[0]));
  let parent = zup; const joints = [];
  for (let i = 0; i < 7; i++) {
    const o = new THREE.Group();
    o.position.set(...JOINTS[i].xyz);
    o.rotation.set(JOINTS[i].rpy[0], JOINTS[i].rpy[1], JOINTS[i].rpy[2], 'ZYX');
    parent.add(o);
    const rot = new THREE.Group(); rot.rotation.z = HOME[i]; o.add(rot); joints.push(rot);
    rot.add(tintFranka(parts.links[i + 1]));
    parent = rot;
  }
  const flange = new THREE.Group(); flange.position.set(0, 0, 0.107); parent.add(flange);
  const hand = new THREE.Group(); hand.rotation.z = -Math.PI / 4; flange.add(hand);
  if (parts.hand) hand.add(tintFranka(parts.hand));
  if (parts.fingers) parts.fingers.forEach((f, i) => { f.position.set(0, i ? -0.03 : 0.03, 0.058); hand.add(tintFranka(f)); });
  root.scale.setScalar(1.35);
  return { root, joints };
}

function proceduralFranka() {
  const root = new THREE.Group();
  const zup = new THREE.Group(); zup.rotation.x = -Math.PI / 2; root.add(zup);
  const seg = (len) => { const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, len, 6, 12), MAT.white); b.position.z = len / 2 + 0.055; b.rotation.x = Math.PI / 2; g.add(b);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), MAT.dark)); return g; };
  zup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 24), MAT.white).rotateX(Math.PI / 2));
  let parent = zup; const joints = [];
  const chain = [[0, 0, 0.14, 0.22], [0, 0, 0, 0.26], [0, 0, 0.22, 0.22], [0.06, 0, 0, 0.2], [0, 0, 0.2, 0.18], [0.05, 0, 0, 0.14]];
  chain.forEach((c, i) => { const o = new THREE.Group(); o.position.set(c[0], c[1], c[2]);
    const rot = new THREE.Group(); o.add(rot); parent.add(o); joints.push(rot); rot.add(seg(c[3])); parent = rot; });
  const grip = new THREE.Group(); grip.position.z = 0.1; parent.add(grip);
  grip.add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.08), MAT.dark));
  root.scale.setScalar(1.15);
  return { root, joints };
}

export function loadFranka({ pos, rotY = 0 }) {
  const dae = new ColladaLoader();
  // ColladaLoader auto-rotates each Z-UP asset to Y-UP; undo it so meshes stay
  // in their raw URDF link frame, then we do one Z-up→Y-up rotation at the root.
  const load1 = (name) => new Promise((res, rej) => dae.load(FR + name + '.dae',
    (c) => { c.scene.rotation.set(0, 0, 0); c.scene.updateMatrix(); res(c.scene); }, undefined, rej));
  const wire = ({ root, joints }, animated) => {
    root.position.set(pos.x, 0, pos.z); root.rotation.y = rotY;
    root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return { object: root, update(t) { if (!animated) return;
      for (let i = 0; i < joints.length; i++) joints[i].rotation.z = (HOME[i] ?? 0) + Math.sin(t * 0.6 + i * 0.8) * (i === 3 ? 0.35 : 0.22); } };
  };
  const names = ['link0', 'link1', 'link2', 'link3', 'link4', 'link5', 'link6', 'link7', 'hand', 'finger'];
  return Promise.all(names.map(load1)).then((parts) => {
    const fingers = [parts[9], parts[9].clone()];
    try { window.__frankaReal = true; } catch {}
    return wire(assembleFranka({ links: parts.slice(0, 8), hand: parts[8], fingers }), true);
  }).catch(() => { try { window.__frankaReal = false; } catch {} return wire(proceduralFranka(), true); });
}
