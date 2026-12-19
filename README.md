[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/xin376/ember-coast-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/xin376/ember-coast-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# Ember Coast Courier

An original sunset flight game in one static HTML file — no libraries, no
network requests. You are the evening mail pilot for Lantern Bay: take off
from the coastal runway, thread eight glowing mail rings over the coast,
the river, the pine mountains and the lit-up town, then land back on the
runway before the fuel runs dry.

## Play

Open `game/index.html` in a desktop browser.

- **W / S** throttle up / down (or hold the mouse button)
- **Mouse or arrow keys** steer and climb / descend
- **A / D** bank hard · **Space** brake · **P** pause · **R** restart

The HUD shows altitude, speed, heading (compass tape + gauge), fuel,
throttle, an artificial horizon, a minimap and a gold arrow to the next
ring. Rings pay combo points and a splash of fuel; the landing bonus
rewards leftover fuel and a quick circuit. Engine and chime sounds are
synthesised live with WebAudio — no audio files.

## Layout

- `game/index.html` — the whole game (canvas 2D, chase view, projected
  terrain: sea and sand coast, river, hills, snow-capped spine, town with
  lit windows, lighthouse, runway with edge lights)
- `screenshots/` — four real renders: take-off, ring approach, coast
  vista, final landing approach (`?shot=takeoff|ring|vista|landing`)
- `main.ts` — Node 22 hand-in program; copies `game/` + `screenshots/`
  to the output directory and writes `dossier.json` via the vendored
  `vendor/makefun-game.ts` (kit copy, unchanged)
- `LICENSE` — MIT
