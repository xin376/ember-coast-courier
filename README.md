[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/xin376/ember-coast-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/xin376/ember-coast-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# Ember Coast Courier

An original 3D WebGL golden-hour flight game that runs completely offline in a
desktop browser with zero external libraries, zero network requests, and no build step.
Pilot the **EC-7 Lantern** coastal mailplane from Runway 02 across Lantern Bay's
sandy coast, red steel arch bridge, winding river gorge, glowing harbor town,
striped headland lighthouse, and snow-capped alpine ridge.

## Sorties

1. **Sunset Mail Circuit** — 8 scenic rings linking bay, lighthouse, bridge, river gorge, and alpine ridge.
2. **Lighthouse Storm Express** — strong coastal crosswind gusts and leaner fuel discipline.
3. **Alpine Beacon Precision** — high-altitude ridge passes rewarding climb energy and PAPI glideslope landings.

## Controls

Open `game/index.html` directly in Chrome (or serve `game/` with any static HTTP server).

- **W / S** (or **Shift / Ctrl**, mouse wheel): Throttle up / down
- **Arrow Keys** or **A / D**: Pitch and bank roll
- **Q / E**: Rudder yaw (crosswind crab & centerline alignment)
- **F**: Cycle flaps (`0°` / `15°` / `30°`)
- **G**: Toggle retractable landing gear
- **Space**: Wheel brake / airbrake
- **C**: Cycle cameras (`Chase` / `Cockpit` / `Wingman`)
- **M**: Toggle mouse steering · **I**: Invert pitch
- **P**: Pause · **R**: Restart sortie · **1 / 2 / 3**: Select sortie

## Repository Structure

- `game/index.html`, `game/style.css` — layout, glass UI overlays, and dual WebGL + HUD canvases
- `game/src/config.js` — world, runway, EC-7 envelope, 3 sorties, and deterministic shot presets
- `game/src/math.js` — seeded PRNG, vectors, matrices, projection, and procedural noise
- `game/src/terrain.js` — coastline, estuary river, alpine ridge heightfield, town, bridge, lighthouse, and pine forests
- `game/src/flight.js` — 6-DOF flight physics, fuel burn, flaps/gear drag, crosswinds, and touchdown grading
- `game/src/missions.js` — mail ring progression, bullseye combos, banners, and S/A/B/C debrief scoring
- `game/src/shaders.js` — GLSL ES 1.00 sky dome, golden-hour lit world, shimmering sunset ocean, and FX shaders
- `game/src/geometry.js` — procedural 3D meshes including articulated EC-7 aircraft with lit cockpit panel
- `game/src/renderer.js` — WebGL scene renderer, camera rigs, dynamic PAPI lights, contrails, and sparks
- `game/src/hud.js` — scrolling compass tape, pitch ladder, backlit ADI, fuel/airframe dials, minimap, and cockpit panel
- `game/src/audio.js` — procedural WebAudio radial engine drone, slipstream wind, chimes, and stall horn
- `game/src/input.js`, `game/src/main.js` — controls wiring, game loop, debrief/crash flows, and `?shot=` presets
- `screenshots/` — four real 1280×720 WebGL renders (`1-ring.jpg`, `2-takeoff.jpg`, `3-vista.jpg`, `4-landing.jpg`)
- `main.ts` — Node 22 hand-in program writing `dossier.json` via unchanged `vendor/makefun-game.ts`
- `LICENSE` — MIT
