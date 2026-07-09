/* ============================================================
   TWINCORE · logistics
   Road graph + Dijkstra pathfinding for the AMR fleet. Each AMR
   plans a route to a random goal, drives the polyline, shows its
   planned route + destination marker, and yields (slows) when
   another AMR is close ahead.
   ============================================================ */

import * as THREE from 'three';

export function buildGraph(nodes, edges) {
  const adj = nodes.map(() => []);
  edges.forEach(([a, b]) => { const w = nodes[a].distanceTo(nodes[b]); adj[a].push([b, w]); adj[b].push([a, w]); });
  return adj;
}

export function dijkstra(adj, s, g) {
  const n = adj.length, dist = Array(n).fill(Infinity), prev = Array(n).fill(-1), vis = Array(n).fill(false);
  dist[s] = 0;
  for (let it = 0; it < n; it++) {
    let u = -1, best = Infinity;
    for (let i = 0; i < n; i++) if (!vis[i] && dist[i] < best) { best = dist[i]; u = i; }
    if (u < 0) break; vis[u] = true; if (u === g) break;
    for (const [v, w] of adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  const path = []; let c = g; while (c >= 0) { path.unshift(c); c = prev[c]; }
  return path[0] === s ? path : [s];
}

export function roadVisual(nodes, edges) {
  const group = new THREE.Group();
  const lp = new Float32Array(edges.length * 6);
  edges.forEach(([a, b], k) => { const A = nodes[a], B = nodes[b]; lp.set([A.x, 0.03, A.z, B.x, 0.03, B.z], k * 6); });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  group.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2b4c82, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })));
  nodes.forEach((nd) => {
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.13, 0.19, 22),
      new THREE.MeshBasicMaterial({ color: 0x22e3ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(nd.x, 0.03, nd.z); group.add(pad);
  });
  return group;
}

export function makeAMR(api, nodes, adj, { startNode = 0, speed = 1.5, vizGroup, color = 0x38f5b0 }) {
  let cur = startNode, route = [cur], seg = 0, tSeg = 0;
  const pos = api.group.position; pos.copy(nodes[cur]); pos.y = 0;

  const routeGeo = new THREE.BufferGeometry();
  const routePos = new Float32Array(48 * 3);
  routeGeo.setAttribute('position', new THREE.BufferAttribute(routePos, 3));
  const routeLine = new THREE.Line(routeGeo, new THREE.LineDashedMaterial({ color, dashSize: 0.16, gapSize: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  routeLine.frustumCulled = false; vizGroup.add(routeLine);
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.26, 22),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  marker.rotation.x = -Math.PI / 2; vizGroup.add(marker);

  function refreshLine() {
    let idx = 0; const put = (x, z) => { routePos.set([x, 0.06, z], idx * 3); idx++; };
    put(pos.x, pos.z);
    for (let i = seg + 1; i < route.length; i++) put(nodes[route[i]].x, nodes[route[i]].z);
    routeGeo.setDrawRange(0, Math.max(idx, 2)); routeGeo.attributes.position.needsUpdate = true; routeLine.computeLineDistances();
    const g = nodes[route[route.length - 1]]; marker.position.set(g.x, 0.05, g.z);
  }
  function replan() {
    let goal; do { goal = Math.floor(Math.random() * nodes.length); } while (goal === cur);
    route = dijkstra(adj, cur, goal); seg = 0; tSeg = 0; refreshLine();
  }
  replan();

  return {
    api, get pos() { return pos; }, speedScale: 1,
    update(t, dt) {
      if (seg >= route.length - 1) { replan(); }
      const A = nodes[route[seg]], B = nodes[route[Math.min(seg + 1, route.length - 1)]];
      const segLen = Math.max(A.distanceTo(B), 0.001);
      tSeg += (speed * this.speedScale * dt) / segLen;
      while (tSeg >= 1 && seg < route.length - 1) { tSeg -= 1; seg++; cur = route[seg]; }
      const P = nodes[route[seg]], Q = nodes[route[Math.min(seg + 1, route.length - 1)]];
      pos.x = P.x + (Q.x - P.x) * tSeg; pos.z = P.z + (Q.z - P.z) * tSeg; pos.y = 0;
      const dx = Q.x - P.x, dz = Q.z - P.z;
      if (dx * dx + dz * dz > 1e-5) api.group.rotation.y = Math.atan2(-dz, dx); // chassis front = +x
      refreshLine();
      api.update(t, dt);
    },
  };
}

/* fleet update: reset speed, yield to nearby AMRs, then advance */
export function updateFleet(fleet, t, dt) {
  for (const a of fleet) a.speedScale = 1;
  for (let i = 0; i < fleet.length; i++)
    for (let j = i + 1; j < fleet.length; j++)
      if (fleet[i].pos.distanceTo(fleet[j].pos) < 0.95) fleet[j].speedScale = 0.12; // higher index yields
  for (const a of fleet) a.update(t, dt);
}
