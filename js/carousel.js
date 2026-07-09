/* ============================================================
   BestTech · field carousel
   Holds every service field, shows one at a time, and slides
   between them (outgoing exits one way, incoming enters the
   other) on a timer or on demand. Fires onChange at the start of
   each transition so the DOM content can crossfade in sync.
   Only the active (and transitioning) field is updated per frame.
   ============================================================ */

import * as THREE from 'three';

export function makeCarousel({ scene, fields, onChange, auto = 7200, transSec = 1.15, slide = 17, spin = 0.045 }) {
  const built = fields.map((f) => {
    let r; try { r = f.build(); } catch (e) { console.warn('[carousel] field build failed:', f.key, e); r = { group: new THREE.Group(), update() {} }; }
    r.group.visible = false; scene.add(r.group);
    return { key: f.key, meta: f.meta, group: r.group, update: r.update };
  });

  let active = 0, incoming = -1, tr = 0, dir = 1, elapsed = 0, paused = false;
  built[active].group.visible = true;
  onChange && onChange(active, built[active].meta);

  function go(to, d) {
    to = ((to % built.length) + built.length) % built.length;
    if (to === active || incoming >= 0) return;
    dir = d || (to > active ? 1 : -1);
    incoming = to; tr = 0; elapsed = 0;
    built[incoming].group.visible = true;
    built[incoming].group.position.x = dir * slide;
    onChange && onChange(incoming, built[incoming].meta);
  }

  return {
    metas: built.map((b) => b.meta),
    get index() { return incoming >= 0 ? incoming : active; },
    count: built.length,
    next() { go(active + 1, 1); },
    prev() { go(active - 1, -1); },
    goTo(i) { go(i); },
    pause() { paused = true; },
    resume() { paused = false; },
    update(t, dt) {
      if (!paused && incoming < 0) { elapsed += dt * 1000; if (elapsed >= auto) go(active + 1, 1); }
      if (incoming >= 0) {
        tr = Math.min(1, tr + dt / transSec);
        const e = tr < 0.5 ? 2 * tr * tr : 1 - Math.pow(-2 * tr + 2, 2) / 2; // easeInOutQuad
        built[active].group.position.x = -dir * slide * e;
        built[incoming].group.position.x = dir * slide * (1 - e);
        if (tr >= 1) { built[active].group.visible = false; built[active].group.position.x = 0; active = incoming; incoming = -1; }
      }
      built[active].group.rotation.y = t * spin;
      built[active].update(t, dt);
      if (incoming >= 0) { built[incoming].group.rotation.y = t * spin; built[incoming].update(t, dt); }
    },
  };
}
