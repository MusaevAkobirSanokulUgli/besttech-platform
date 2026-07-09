# BestTech — Engineering the Digital Future

A cinematic multi-service technology company site. The hero is a **3D service
carousel**: six engineering domains, each with its own **content-aware animated
3D world**, cycled automatically (or via dots / arrows / keyboard) with the
service name, description and tags crossfading in sync.

![stack](https://img.shields.io/badge/Three.js-r160-22e3ff) ![fields](https://img.shields.io/badge/3D%20fields-6-38f5b0) ![deps](https://img.shields.io/badge/build-none-4d7bff)

## The six service fields (each a distinct 3D metaphor)

| # | Service | 3D world |
|---|---------|----------|
| 01 | **Factory Automation & Digital Twin** | Factory floor — 6-axis arms, conveyor, **real Franka Emika** arm, humanoid operators, AMR fleet with **Dijkstra pathfinding**, control computer, PLCs, racks |
| 02 | **IT Services & Cloud** | Data center — rotating cloud-network core, server-rack towers with live I/O, data-flow telemetry, uptime/latency HUD |
| 03 | **Cyber Security** | Zero-trust defense — shield sphere over a node core, radar scan sweep, incoming **threat particles blocked**, firewall/breach HUD |
| 04 | **Digital Twin in Construction** | BIM twin — a building that **rises floor-by-floor**, a rotating tower crane, scaffolding cage, vertical BIM scan line |
| 05 | **Machine Learning & AI** | Neural network — 5 layers of nodes, fully-connected edges, **signal pulses** on a forward pass, latent cloud, accuracy/epoch/loss HUD |
| 06 | **Robotics** | Autonomous cell — three 6-axis arms, a **drone swarm** in formation, a mobile robot circling, safety zone |

## Robot characters & interaction

Each field is populated with animated humanoid robots (`RobotExpressive`, MIT) in role:
- **IT** — a cloud engineer robot **seated at a desk** working on a glowing laptop.
- **Cyber** — a SOC engineer robot **at a workstation** checking servers, and a **hooded attacker** robot at a laptop firing red packets that the shield blocks.
- **Construction** — a worker robot in a **hard hat + safety vest** by the rising building, with cargo **trucks driving** a loop around the site.
- **ML/AI** — a **professor robot** (mortarboard + pointer) **explaining at a whiteboard** of equations.
- **Factory** — humanoid operators + the real Franka arm + AMR fleet (as before).

**Mouse controls (OrbitControls):** drag to rotate any field from any angle, scroll / pinch to
zoom in and out. The scene also auto-rotates gently when idle; dots, ‹ › arrows and ←/→ keys
switch services.

## Architecture

One WebGL stage, one bloom pipeline, a shared floor + lights. Each field is a
self-contained `{ group, update(t,dt) }` module; a carousel shows one at a time
and **slides** between them, firing an onChange so the DOM content stays in sync.

```
js/
├── scene.js              # orchestrator: renderer, lights, floor, camera, bloom, loop
├── carousel.js           # field carousel — auto-advance, slide transitions, onChange
├── field-factory.js      # 01 · factory (real Franka + humanoids + AMRs + Dijkstra)
├── field-it.js           # 02 · cloud / data center
├── field-cyber.js        # 03 · cyber security
├── field-construction.js # 04 · construction BIM twin
├── field-mlai.js         # 05 · neural network
├── field-robotics.js     # 06 · robotics cell
├── factory-core.js       # shared palette, materials, glow shaders, floor, labels, rings
├── factory-machines.js   # arm, conveyor, PLC, control computer, rack
├── factory-amr.js        # AMR cargo + manipulator
├── factory-loaders.js    # real humanoid (GLB) + real Franka (COLLADA + URDF)
├── logistics.js          # road graph + Dijkstra pathfinding
└── app.js                # loader, cursor, tilt, reveals, nav, carousel UI + content sync
```

Built with the **`immersive-3d-web`** skill; the five non-factory fields were
drafted by parallel agents against a shared field contract, then integrated and
headlessly verified (0 GLSL/JS errors, per-field screenshots).

## Run

Double-click **`Run-Server.bat`**, or:

```bash
python -m http.server 5174     # → http://localhost:5174/
```

## Credits
- Humanoid — `RobotExpressive.glb`, three.js (MIT) · Franka Emika — `frankarobotics/franka_description` (Apache-2.0)
- Three.js r160 · custom GLSL · `EffectComposer` + `UnrealBloomPass`
