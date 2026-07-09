/* ============================================================
   TWINCORE · factory-core
   Shared palette, materials, glow shaders, floor grid, holo
   labels, status rings, contact shadows and ambient dust.
   Time-driven shader uniforms register here and are ticked
   centrally via tickTime(t).
   ============================================================ */

import * as THREE from 'three';

export const COL = {
  cyan:  new THREE.Color('#22e3ff'), azure: new THREE.Color('#4d7bff'),
  live:  new THREE.Color('#38f5b0'), violet:new THREE.Color('#a855ff'),
  warn:  new THREE.Color('#ffb020'), white: new THREE.Color('#eaf1ff'),
};

/* shared PBR-ish materials */
export const MAT = {
  body:  new THREE.MeshStandardMaterial({ color: 0x3a465a, metalness: 0.88, roughness: 0.38 }),
  dark:  new THREE.MeshStandardMaterial({ color: 0x141922, metalness: 0.8, roughness: 0.5 }),
  joint: new THREE.MeshStandardMaterial({ color: 0x0a0d13, metalness: 0.7, roughness: 0.55 }),
  white: new THREE.MeshStandardMaterial({ color: 0xdfe6ef, metalness: 0.3, roughness: 0.45 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x1b2230, metalness: 0.6, roughness: 0.5 }),
  rubber:new THREE.MeshStandardMaterial({ color: 0x07090d, metalness: 0.2, roughness: 0.9 }),
};

const _accent = {};
export const accentMat = (hex) => (_accent[hex] ||= new THREE.MeshStandardMaterial({
  color: 0x02060a, emissive: new THREE.Color(hex), emissiveIntensity: 2.3, metalness: 0.5, roughness: 0.4 }));

export const emissiveMat = (hex, i = 2.0) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), transparent: true, opacity: Math.min(1, i * 0.5) });

/* ── central time registry for shader uniforms ──────────── */
const timed = [];
export const registerTimed = (m) => { timed.push(m); return m; };
export const tickTime = (t) => { for (const m of timed) m.uniforms.uTime.value = t; };

/* ── glow point sprites (telemetry, dust, lidar) ────────── */
export function glowMaterial(size) {
  return registerTimed(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uSize: { value: size } },
    vertexShader: `uniform float uTime,uSize; attribute vec3 aColor; attribute float aScale,aPhase;
      varying vec3 vC; varying float vT;
      void main(){ vC=aColor; vT=0.5+0.5*sin(uTime*2.2+aPhase);
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        gl_PointSize=uSize*aScale*(1.0/-mv.z)*(0.55+vT*0.8); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC; varying float vT;
      void main(){ float d=length(gl_PointCoord-0.5); if(d>0.5) discard;
        gl_FragColor=vec4(vC*(0.7+vT*0.6), smoothstep(0.5,0.0,d)); }`,
  }));
}

/* ── emissive floor grid with radar scan ────────────────── */
export function floorGrid(size = 90) {
  const g = new THREE.PlaneGeometry(size, size); g.rotateX(-Math.PI / 2);
  const m = registerTimed(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, extensions: { derivatives: true },
    uniforms: { uTime: { value: 0 }, uColor: { value: COL.cyan.clone() }, uColor2: { value: COL.azure.clone() } },
    vertexShader: `varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vPos; uniform float uTime; uniform vec3 uColor,uColor2;
      float grid(vec2 p,float s){ vec2 g=abs(fract(p/s-0.5)-0.5)/fwidth(p/s); return 1.0-min(min(g.x,g.y),1.0); }
      void main(){ vec2 p=vPos.xz; float minor=grid(p,1.0)*0.28; float major=grid(p,5.0)*0.8;
        float d=length(p); float fade=1.0-smoothstep(9.0,40.0,d);
        float scan=smoothstep(0.88,1.0,sin(d*0.28-uTime*1.0)*0.5+0.5)*0.45;
        float i=(minor+major+scan)*fade; vec3 c=mix(uColor2,uColor,major+scan);
        gl_FragColor=vec4(c*i, i*0.9); }`,
  }));
  return new THREE.Mesh(g, m);
}

/* ── holographic status label (canvas sprite) ───────────── */
export function holoLabel(title, value, hex) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 150;
  const x = c.getContext('2d');
  const rr = (a, b, w, h, r) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r);
    else { x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); } };
  rr(6, 6, 500, 138, 18); x.fillStyle = 'rgba(6,10,18,0.78)'; x.fill();
  x.strokeStyle = hex; x.lineWidth = 3; x.stroke();
  x.fillStyle = hex; x.beginPath(); x.arc(40, 52, 9, 0, 7); x.fill();
  x.fillStyle = '#e8f1ff'; x.font = '600 34px "Segoe UI", sans-serif'; x.fillText(title, 62, 62);
  x.fillStyle = hex; x.font = '700 42px "Segoe UI", sans-serif'; x.fillText(value, 30, 116);
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
  spr.scale.set(1.5, 0.44, 1); spr.renderOrder = 10; return spr;
}

export function statusRing(hex, r = 0.62) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 56),
    new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.userData.phase = Math.random() * 6; return m;
}

const _shadowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
export function contactShadow(r) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r),
    new THREE.MeshBasicMaterial({ map: _shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; return m;
}

/* ── ambient facility dust ──────────────────────────────── */
export function makeDust(count) {
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), scl = new Float32Array(count), phs = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * 44, Math.random() * 13, (Math.random() - 0.5) * 44], i * 3);
    const c = Math.random() < 0.7 ? COL.azure : COL.violet; col.set([c.r, c.g, c.b], i * 3);
    scl[i] = 0.4 + Math.random(); phs[i] = Math.random() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(scl, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(phs, 1));
  return new THREE.Points(g, glowMaterial(30));
}
