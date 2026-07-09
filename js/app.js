/* ============================================================
   BestTech · interface layer
   Boot loader, custom cursor, glass-card 3D tilt, magnetic
   buttons, scroll reveals, counters, nav — plus the service
   CAROUSEL wiring (dots, arrows, cards, auto-advance, hover
   pause) synced to the 3D field carousel in scene.js.
   ============================================================ */

import { initScene } from './scene.js';
import { fetchTeam } from './supa.js';
import { t, setLang, getLang, onLangChange, applyDOM, fieldMeta, buildSwitcher } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, n) => a + (b - a) * n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Boot the universe with a field-change callback ──────── */
let _lastFieldIndex = 0;
const svc = { num: $('#svcNum'), tag: $('#svcTag'), name: $('#svcName'), desc: $('#svcDesc'), tags: $('#svcTags') };
const universe = initScene($('#webgl'), { onField: applyField });
const carousel = universe.carousel;
try { window.__carousel = carousel; } catch {}
const metas = carousel ? carousel.metas : [];

function applyField(i, meta) {
  if (!meta) return;
  const fm = fieldMeta(i);
  svc.num.textContent = meta.n;
  svc.tag.textContent = fm.tag;
  svc.name.textContent = fm.name;
  svc.desc.textContent = fm.desc;
  svc.tags.innerHTML = fm.tags.map((x) => `<span>${x}</span>`).join('');
  document.documentElement.style.setProperty('--accent', meta.accent);
  const hero = $('.hero'); if (hero) { hero.classList.remove('swap'); void hero.offsetWidth; hero.classList.add('swap'); }
  markActive(i);
}
function markActive(i) {
  _lastFieldIndex = i;
  $$('#carDots .dot').forEach((d, k) => d.classList.toggle('is-active', k === i));
  $$('#svcCards .svc-card').forEach((c, k) => c.classList.toggle('is-active', k === i));
}

/* ── Service icon SVGs (one per domain) ── */
const SVC_ICONS = [
  /* 0 Factory */`<svg viewBox="0 0 46 46" fill="none"><g class="svc-spin" style="transform-origin:19px 23px"><circle cx="19" cy="23" r="9" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="4 2.5"/><circle cx="19" cy="23" r="3.5" fill="var(--accent)" fill-opacity=".4"/></g><g class="svc-spin-r" style="transform-origin:33px 16px"><circle cx="33" cy="16" r="6" stroke="var(--accent)" stroke-width="1.2" stroke-dasharray="3 2"/><circle cx="33" cy="16" r="2" fill="var(--accent)" fill-opacity=".4"/></g></svg>`,
  /* 1 IT Cloud */`<svg viewBox="0 0 46 46" fill="none"><g class="svc-float"><path d="M10 28a8 8 0 0114.6-4.5A6 6 0 0136 28H10z" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".05"/></g><circle cx="17" cy="35" r="1.2" fill="var(--accent)" class="svc-drop" style="--dd:0s"/><circle cx="23" cy="37" r="1.2" fill="var(--accent)" class="svc-drop" style="--dd:.4s"/><circle cx="29" cy="35" r="1.2" fill="var(--accent)" class="svc-drop" style="--dd:.8s"/></svg>`,
  /* 2 Cyber */`<svg viewBox="0 0 46 46" fill="none"><path d="M23 5L7 14v11c0 10 7 17 16 19 9-2 16-9 16-19V14z" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".06"/><path d="M18 23l4 4 7-7" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="0" width="2" height="46" fill="var(--accent)" opacity=".08" rx="1" class="svc-scan"/></svg>`,
  /* 3 Construction */`<svg viewBox="0 0 46 46" fill="none"><rect x="8" y="18" width="13" height="20" rx="1" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".04" class="svc-rise" style="--rd:0s"/><rect x="25" y="10" width="13" height="28" rx="1" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".04" class="svc-rise" style="--rd:.15s"/><g opacity=".5"><line x1="12" y1="24" x2="17" y2="24" stroke="var(--accent)" stroke-width=".8"/><line x1="12" y1="29" x2="17" y2="29" stroke="var(--accent)" stroke-width=".8"/><line x1="12" y1="34" x2="17" y2="34" stroke="var(--accent)" stroke-width=".8"/><line x1="29" y1="16" x2="34" y2="16" stroke="var(--accent)" stroke-width=".8"/><line x1="29" y1="22" x2="34" y2="22" stroke="var(--accent)" stroke-width=".8"/><line x1="29" y1="28" x2="34" y2="28" stroke="var(--accent)" stroke-width=".8"/><line x1="29" y1="34" x2="34" y2="34" stroke="var(--accent)" stroke-width=".8"/></g></svg>`,
  /* 4 ML/AI */`<svg viewBox="0 0 46 46" fill="none"><g opacity=".3"><line x1="10" y1="14" x2="23" y2="9" stroke="var(--accent)"/><line x1="10" y1="14" x2="23" y2="23" stroke="var(--accent)"/><line x1="10" y1="32" x2="23" y2="23" stroke="var(--accent)"/><line x1="10" y1="32" x2="23" y2="37" stroke="var(--accent)"/><line x1="23" y1="9" x2="36" y2="17" stroke="var(--accent)"/><line x1="23" y1="23" x2="36" y2="17" stroke="var(--accent)"/><line x1="23" y1="23" x2="36" y2="30" stroke="var(--accent)"/><line x1="23" y1="37" x2="36" y2="30" stroke="var(--accent)"/></g><circle cx="10" cy="14" r="3.5" fill="var(--accent)" class="svc-node" style="--nd:0s"/><circle cx="10" cy="32" r="3.5" fill="var(--accent)" class="svc-node" style="--nd:.15s"/><circle cx="23" cy="9" r="3" fill="var(--accent)" class="svc-node" style="--nd:.3s"/><circle cx="23" cy="23" r="3" fill="var(--accent)" class="svc-node" style="--nd:.45s"/><circle cx="23" cy="37" r="3" fill="var(--accent)" class="svc-node" style="--nd:.6s"/><circle cx="36" cy="17" r="3.5" fill="var(--accent)" class="svc-node" style="--nd:.75s"/><circle cx="36" cy="30" r="3.5" fill="var(--accent)" class="svc-node" style="--nd:.9s"/></svg>`,
  /* 5 Robotics */`<svg viewBox="0 0 46 46" fill="none"><rect x="16" y="35" width="14" height="5" rx="2" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".08"/><line x1="23" y1="35" x2="23" y2="27" stroke="var(--accent)" stroke-width="1.5"/><line x1="23" y1="27" x2="15" y2="18" stroke="var(--accent)" stroke-width="1.5"/><line x1="15" y1="18" x2="23" y2="9" stroke="var(--accent)" stroke-width="1.5"/><circle cx="23" cy="27" r="2.5" fill="var(--accent)" fill-opacity=".4"/><circle cx="15" cy="18" r="2.5" fill="var(--accent)" fill-opacity=".4"/><circle cx="23" cy="9" r="3" stroke="var(--accent)" stroke-width="1.2" fill="var(--accent)" fill-opacity=".15" class="svc-grip"/></svg>`,
];

/* ── Build service cards + carousel dots from field metadata ── */
(() => {
  const cardWrap = $('#svcCards'), dotWrap = $('#carDots');
  metas.forEach((m, i) => {
    const fm = fieldMeta(i);
    if (cardWrap) {
      const el = document.createElement('article');
      el.className = 'card svc-card'; el.dataset.tilt = ''; el.dataset.cursor = ''; el.dataset.reveal = '';
      el.style.setProperty('--i', i); el.style.setProperty('--accent', m.accent); el.style.setProperty('--d', (i % 3) * 0.08 + 's');
      el.innerHTML = `<div class="card__glow"></div><span class="card__index">/${m.n}</span>
        <div class="svc-ic">${SVC_ICONS[i] || ''}<span class="orb-dot" style="--ox:20%;--oy:25%;--od:0s"></span><span class="orb-dot" style="--ox:75%;--oy:30%;--od:.7s"></span><span class="orb-dot" style="--ox:50%;--oy:70%;--od:1.4s"></span><span class="orb-dot" style="--ox:30%;--oy:65%;--od:2.1s"></span></div><h3 class="svc-card__name">${fm.name}</h3><p class="svc-card__desc">${fm.desc}</p>
        <div class="svc-card__tags">${fm.tags.map((x) => `<span>${x}</span>`).join('')}</div>`;
      el.addEventListener('click', () => { carousel.goTo(i); $('#home').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });
      cardWrap.appendChild(el);
    }
    if (dotWrap) {
      const d = document.createElement('button'); d.className = 'dot'; d.dataset.cursor = ''; d.title = fm.name;
      d.setAttribute('aria-label', fm.name);
      d.addEventListener('click', () => carousel.goTo(i));
      dotWrap.appendChild(d);
    }
  });
  if (carousel) markActive(carousel.index);
})();

/* ── Language switcher ── */
(() => {
  const dock = $('#dock');
  if (dock) {
    const nav = $('.dock__nav', dock);
    if (nav) buildSwitcher(nav);
  }
  // on language change: re-translate DOM, hero, cards
  onLangChange(() => {
    applyDOM();
    // refresh hero field content
    if (carousel) {
      const idx = carousel.index;
      const fm = fieldMeta(idx);
      svc.tag.textContent = fm.tag;
      svc.name.textContent = fm.name;
      svc.desc.textContent = fm.desc;
      svc.tags.innerHTML = fm.tags.map((x) => `<span>${x}</span>`).join('');
    }
    // refresh service cards
    $$('#svcCards .svc-card').forEach((card, i) => {
      const fm = fieldMeta(i);
      const h3 = $('.svc-card__name', card); if (h3) h3.textContent = fm.name;
      const p = $('.svc-card__desc', card); if (p) p.textContent = fm.desc;
      const tags = $('.svc-card__tags', card); if (tags) tags.innerHTML = fm.tags.map((x) => `<span>${x}</span>`).join('');
    });
  });
  // apply on load if not English
  if (getLang() !== 'en') { applyDOM(); }
})();

/* ── Boot loader ─────────────────────────────────────────── */
(() => {
  const loader = $('#loader'), fill = $('#loaderFill'), pct = $('#loaderPct');
  let shown = 0, sceneReady = false; const start = performance.now();
  universe.ready.then(() => (sceneReady = true));
  (function step() {
    const ceil = sceneReady && performance.now() - start > 900 ? 100 : 90;
    shown = Math.min(ceil, shown + Math.max(0.6, (ceil - shown) * 0.08));
    const v = Math.round(shown); fill.style.width = v + '%'; pct.textContent = v + '%';
    if (v >= 100) { loader.classList.add('is-done'); document.body.style.overflow = ''; setTimeout(() => loader.remove(), 900);
      $$('.panel--hero [data-reveal], .hero').forEach((el) => el.classList.add('in')); return; }
    requestAnimationFrame(step);
  })();
  document.body.style.overflow = 'hidden';
})();

/* ── Custom cursor ───────────────────────────────────────── */
(() => {
  if (matchMedia('(pointer: coarse)').matches) return;
  const dot = $('#cursor'), ring = $('#cursorRing'); const pos = { x: innerWidth / 2, y: innerHeight / 2 }, rg = { ...pos };
  addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; dot.style.transform = `translate(${pos.x}px,${pos.y}px)`; }, { passive: true });
  (function loop() { rg.x = lerp(rg.x, pos.x, 0.18); rg.y = lerp(rg.y, pos.y, 0.18); ring.style.transform = `translate(${rg.x}px,${rg.y}px)`; requestAnimationFrame(loop); })();
  const hot = 'a,button,[data-cursor],[data-tilt]';
  addEventListener('pointerover', (e) => { if (e.target.closest(hot)) ring.classList.add('is-hover'); });
  addEventListener('pointerout', (e) => { if (e.target.closest(hot)) ring.classList.remove('is-hover'); });
})();

/* ── Glass-card 3D tilt (reused for service + team cards) ── */
function tiltCard(card) {
  const glow = $('.card__glow', card); let raf = null, rx = 0, ry = 0, gx = 50, gy = 50;
  const apply = () => { raf = null; card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`; if (glow) { glow.style.left = gx + '%'; glow.style.top = gy + '%'; } };
  card.addEventListener('pointermove', (e) => { const r = card.getBoundingClientRect(); const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    ry = (px - 0.5) * 12; rx = (0.5 - py) * 12; gx = px * 100; gy = py * 100; if (!raf) raf = requestAnimationFrame(apply); });
  card.addEventListener('pointerleave', () => { rx = ry = 0; card.style.transform = 'perspective(900px) rotateX(0) rotateY(0)'; });
}
const canTilt = !reduced && !matchMedia('(pointer: coarse)').matches;
(() => { if (canTilt) $$('[data-tilt]').forEach(tiltCard); })();

/* ── Our Team (from Supabase, static fallback) ───────────── */
(async () => {
  const grid = $('#teamGrid'); if (!grid) return;
  const team = await fetchTeam();
  const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  grid.innerHTML = team.map((m, i) => `
    <article class="tcard" data-tilt data-cursor data-reveal style="--i:${i}; --d:${(i % 4) * 0.07}s">
      <div class="card__glow"></div>
      <div class="tcard__head"><span class="tcard__avatar">${esc(initials(m.name))}</span><span class="tcard__exp">${+m.experience_years || 0}<small data-i18n="team.yrs">${t('team.yrs')}</small></span></div>
      <h3>${esc(m.name)}</h3>
      <p class="tcard__role">${esc(m.role)}</p>
      <p class="tcard__skills">${esc(m.expertise)}</p>
    </article>`).join('');
  grid.removeAttribute('aria-busy');
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.12 });
  $$('.tcard', grid).forEach((c) => { io.observe(c); if (canTilt) tiltCard(c); });
})();

/* ── Magnetic buttons ────────────────────────────────────── */
(() => {
  if (reduced || matchMedia('(pointer: coarse)').matches) return;
  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * 0.28}px,${(e.clientY - (r.top + r.height / 2)) * 0.34}px)`; });
    el.addEventListener('pointerleave', () => (el.style.transform = ''));
  });
})();

/* ── Scroll reveals + counters ───────────────────────────── */
(() => {
  const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el, i) => { if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', (i % 4) * 0.08 + 's'); if (!el.closest('.panel--hero')) io.observe(el); });
  const cio = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return; const el = en.target, end = +el.dataset.count, t0 = performance.now(), dur = 1700;
    (function run(t) { const p = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(end * e).toLocaleString(); if (p < 1) requestAnimationFrame(run); })(t0);
    cio.unobserve(el);
  }), { threshold: 0.6 });
  $$('[data-count]').forEach((el) => cio.observe(el));
})();

/* ── Carousel controls + hover pause ─────────────────────── */
(() => {
  if (!carousel) return;
  $('#carPrev')?.addEventListener('click', () => carousel.prev());
  $('#carNext')?.addEventListener('click', () => carousel.next());
  if (!reduced) ['.hero', '.carousel-ui'].forEach((s) => { const el = $(s); if (!el) return;
    el.addEventListener('pointerenter', () => carousel.pause()); el.addEventListener('pointerleave', () => carousel.resume()); });
  addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') carousel.prev(); if (e.key === 'ArrowRight') carousel.next(); });
})();

/* ── Nav / smooth scroll / dock state / scene scroll link ── */
(() => {
  const dock = $('#dock'), sections = $$('.panel[id]'), links = $$('.dock__nav a'); const doc = document.documentElement; let lastY = 0;
  $$('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => { const id = a.getAttribute('href'); if (!id?.startsWith('#')) return; const t = $(id); if (!t) return; e.preventDefault(); t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }));
  function onScroll() {
    const y = scrollY, max = doc.scrollHeight - innerHeight; universe.setScroll(max > 0 ? y / max : 0);
    dock.classList.toggle('is-solid', y > 40); dock.classList.toggle('is-hidden', y > lastY && y > 260); lastY = y;
    let active = sections[0]?.id; sections.forEach((s) => { if (s.getBoundingClientRect().top <= innerHeight * 0.4) active = s.id; });
    links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === '#' + active));
  }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();

/* ── Tech marquee with real logos ─────────────────────────── */
(() => {
  const wrap = $('#techMarquee'); if (!wrap) return;
  const TECHS = [
    { name: 'ROS 2',         logo: 'https://cdn.simpleicons.org/ros/22b573' },
    { name: 'NVIDIA Isaac',  logo: 'https://cdn.simpleicons.org/nvidia/76b900' },
    { name: 'Kubernetes',    logo: 'https://cdn.simpleicons.org/kubernetes/326ce5' },
    { name: 'PyTorch',       logo: 'https://cdn.simpleicons.org/pytorch/ee4c2c' },
    { name: 'Docker',        logo: 'https://cdn.simpleicons.org/docker/2496ed' },
    { name: 'Terraform',     logo: 'https://cdn.simpleicons.org/terraform/844fba' },
    { name: 'Grafana',       logo: 'https://cdn.simpleicons.org/grafana/f46800' },
    { name: 'Python',        logo: 'https://cdn.simpleicons.org/python/3776ab' },
    { name: 'React',         logo: 'https://cdn.simpleicons.org/react/61dafb' },
    { name: 'TensorFlow',    logo: 'https://cdn.simpleicons.org/tensorflow/ff6f00' },
    { name: 'AWS',           logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/amazonwebservices/amazonwebservices-original-wordmark.svg' },
    { name: 'Linux',         logo: 'https://cdn.simpleicons.org/linux/fcc624' },
    { name: 'PostgreSQL',    logo: 'https://cdn.simpleicons.org/postgresql/4169e1' },
    { name: 'GitHub',        logo: 'https://cdn.simpleicons.org/github/f0f0f0' },
    { name: 'Three.js',      logo: 'https://cdn.simpleicons.org/threedotjs/f0f0f0' },
    { name: 'OpenCV',        logo: 'https://cdn.simpleicons.org/opencv/5c3ee8' },
  ];
  function buildStrip() {
    const s = document.createElement('span');
    TECHS.forEach((t, i) => {
      if (i > 0) { const dot = document.createElement('i'); s.appendChild(dot); }
      const item = document.createElement('span');
      item.className = 'tech-item';
      item.innerHTML = `<img src="${t.logo}" alt="${t.name}" width="22" height="22" loading="lazy"><span>${t.name}</span>`;
      s.appendChild(item);
    });
    return s;
  }
  wrap.appendChild(buildStrip());
  wrap.appendChild(buildStrip());
})();

/* ── Live HUD ticks ──────────────────────────────────────── */
(() => {
  const l = $('.hud__tick--l'), r = $('.hud__tick--r'); if (!l || !r || reduced) return;
  const svcNames = ['AUTOMATION', 'CLOUD', 'SECURITY', 'CONSTRUCTION', 'AI/ML', 'ROBOTICS'];
  setInterval(() => {
    l.textContent = 'BESTTECH · ' + svcNames[(carousel ? carousel.index : 0) % svcNames.length];
    r.textContent = 'UPTIME ' + (99.9 + Math.random() * 0.09).toFixed(2) + '%';
  }, 2200);
})();
