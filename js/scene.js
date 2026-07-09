/* ============================================================
   BestTech · orchestrator
   One WebGL stage that hosts six service "fields", cycled by a
   carousel. Owns renderer, lights, shared floor grid, dust,
   camera (pointer parallax) and bloom. Each field is a
   self-contained { group, update(t,dt) } module.
   ============================================================ */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { floorGrid, makeDust, tickTime } from './factory-core.js';
import { makeCarousel } from './carousel.js';
import { buildField as buildFactory } from './field-factory.js';
import { buildField as buildIT } from './field-it.js';
import { buildField as buildCyber } from './field-cyber.js';
import { buildField as buildConstruction } from './field-construction.js';
import { buildField as buildMLAI } from './field-mlai.js';
import { buildField as buildRobotics } from './field-robotics.js';

export const FIELDS = [
  { key: 'factory', build: buildFactory, meta: { n: '01', name: 'Factory Automation & Digital Twin', tag: 'Industry 4.0', accent: '#38f5b0',
      desc: 'Living digital twins of production lines — robots, AMRs and control systems mirrored, simulated and optimized in real time.',
      tags: ['Digital Twin', 'Robotics', 'OPC-UA / SCADA'] } },
  { key: 'it', build: buildIT, meta: { n: '02', name: 'IT Services & Cloud', tag: 'Infrastructure', accent: '#22e3ff',
      desc: 'Cloud, DevOps and managed infrastructure — resilient, observable and scaled to your load with 99.99% uptime.',
      tags: ['Cloud', 'DevOps', 'Kubernetes'] } },
  { key: 'cyber', build: buildCyber, meta: { n: '03', name: 'Cyber Security', tag: 'Zero-Trust Defense', accent: '#a855ff',
      desc: 'Threat detection, zero-trust architecture and 24/7 SOC monitoring that blocks intrusions before they reach you.',
      tags: ['SOC 24/7', 'Zero-Trust', 'Pen-Testing'] } },
  { key: 'construction', build: buildConstruction, meta: { n: '04', name: 'Digital Twin in Construction', tag: 'BIM & Smart Build', accent: '#4d7bff',
      desc: 'BIM-driven digital twins of buildings and sites — track structure, progress and safety from model to steel.',
      tags: ['BIM', 'IoT Sensors', 'Site Analytics'] } },
  { key: 'mlai', build: buildMLAI, meta: { n: '05', name: 'Machine Learning & AI', tag: 'Applied Intelligence', accent: '#22e3ff',
      desc: 'Custom ML models, computer vision and LLM systems — from data pipeline to production inference at scale.',
      tags: ['ML / MLOps', 'Computer Vision', 'LLMs'] } },
  { key: 'robotics', build: buildRobotics, meta: { n: '06', name: 'Robotics', tag: 'Autonomous Systems', accent: '#38f5b0',
      desc: 'Autonomous robot arms, mobile fleets and drone swarms — engineered, simulated and deployed sim-to-real.',
      tags: ['ROS 2', 'Sim-to-Real', 'Swarms'] } },
];

export function initScene(canvas, opts = {}) {
  const ok = (() => { try { const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch { return false; } })();
  if (!ok) { canvas.style.display = 'none'; return { ready: Promise.resolve(false), carousel: null, setScroll() {}, dispose() {} }; }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = Math.min(innerWidth, innerHeight) < 640;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 200);
  const CAM = { x: 4.5, y: 4.2, z: 12.5 };
  camera.position.set(CAM.x, CAM.y, CAM.z);

  // lighting (fields sit on a shared, fixed stage)
  scene.add(new THREE.HemisphereLight(0x3f537a, 0x0a0e16, 1.05));
  const key = new THREE.DirectionalLight(0xcfe8ff, 1.5); key.position.set(6, 10, 7); scene.add(key);
  scene.add(new THREE.DirectionalLight(0xffffff, 0.5).translateX(-1).translateY(4).translateZ(11));
  const rim = new THREE.PointLight(0xa855ff, 90, 44, 2); rim.position.set(-8, 4, -6); scene.add(rim);
  const fill = new THREE.PointLight(0x22e3ff, 70, 32, 2); fill.position.set(3, 2.6, 6); scene.add(fill);

  scene.add(floorGrid(90));
  scene.add(makeDust(reduced ? 400 : (mobile ? 700 : 1200)));

  const carousel = makeCarousel({ scene, fields: FIELDS, onChange: opts.onField, spin: 0 });

  // Mouse orbit + zoom (drag to rotate any field from any angle; wheel/pinch to zoom)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.3, 0);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 5; controls.maxDistance = 36;
  controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.49;
  controls.rotateSpeed = 0.65; controls.zoomSpeed = 0.85;
  controls.autoRotate = !reduced; controls.autoRotateSpeed = 0.5;

  /* ── Post-processing ── */
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(Math.min(devicePixelRatio, 2)); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), mobile ? 0.5 : 0.62, 0.7, 0.26);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  /* ── Interaction + loop ── */
  const clock = new THREE.Clock();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scroll = 0, scrollTarget = 0, t = 0;
  const onPointer = (e) => { const p = e.touches ? e.touches[0] : e; pointer.tx = (p.clientX / innerWidth) * 2 - 1; pointer.ty = (p.clientY / innerHeight) * 2 - 1; };
  addEventListener('pointermove', onPointer, { passive: true });
  const onResize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth, innerHeight); };
  addEventListener('resize', onResize);

  let raf, first = true, resolveReady; const ready = new Promise((r) => (resolveReady = r));
  const sc = reduced ? 0.3 : 1;

  function tick() {
    raf = requestAnimationFrame(tick);
    const raw = Math.min(clock.getDelta(), 0.05); const dt = raw * sc; t += dt;
    pointer.x += (pointer.tx - pointer.x) * 0.05; pointer.y += (pointer.ty - pointer.y) * 0.05;
    scroll += (scrollTarget - scroll) * 0.06;

    tickTime(t);
    carousel.update(t, dt);

    // user-controlled orbit + zoom (auto-rotates gently when idle); dim as page scrolls into content
    controls.autoRotateSpeed = 0.5 * (1 - scroll);
    controls.update();
    try { window.__camDist = +camera.position.length().toFixed(2); } catch {}
    renderer.toneMappingExposure = 1.0 - scroll * 0.3;

    composer.render();
    if (first) { first = false; resolveReady(true); }
  }
  tick();

  return { ready, carousel, setScroll(p) { scrollTarget = Math.max(0, Math.min(1, p)); },
    dispose() { cancelAnimationFrame(raf); removeEventListener('pointermove', onPointer); removeEventListener('resize', onResize); renderer.dispose(); } };
}
