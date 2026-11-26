# Merapi Dawn Rescue

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/kuzan-creator/merapi-dawn-rescue/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/kuzan-creator/merapi-dawn-rescue/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A dawn rescue flight over an Indonesian archipelago, built for the
[make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057).

## The game

You fly **CENDRA-7**, a small red-and-white STOL rescue plane, at dawn over
a volcanic archipelago — a smoking volcano, stepped rice terraces, a harbour
town, coral islets and the open sea. Twelve hikers are stranded on three
island strips. Each leg: thread the two golden approach rings, then land on
the short strip to pick them up. Landings are scored on gentleness, speed and
alignment; fuel drains with throttle and is refilled on every pickup. Three
good landings and every hiker is home by sunrise.

## What is original

- The setting and mission: a dawn **rescue + precision-landing** flight
  (rings, then a judged landing, then a pickup), not a courier run.
- All art is drawn in code: a procedural heightfield archipelago with a
  volcano crater, terrace steps, a harbour town, four grass strips with
  edge lights and windsocks, drifting clouds and a low dawn sun.
- All sound is synthesised in code with WebAudio: engine drone, wind,
  ring chimes, touchdown thud, crash and a win arpeggio.
- No libraries, no network requests, no external assets — plain static
  files under `game/`.

## Controls

| Key | Action |
| --- | --- |
| W / S or ↑ / ↓ | Pitch |
| A / D or ← / → | Bank |
| Q / E | Rudder |
| SHIFT / CTRL | Throttle up / down |
| F | Flaps (slower stall, more drag) |
| Mouse | Hold and drag to steer, wheel for throttle |
| P | Pause |
| R | Restart |
| M | Mute |

## Screenshots

`1-start.jpg` title over Pantai Strip, `2-play.jpg` mid-flight on the
rings, `3-land.jpg` final approach to Terrace Strip, `4-end.jpg` mission
complete on Coral Strip. Each is a real render of the game's own code,
staged by `game/src/shots.js` through `?shot=` (`shots.json`).

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page, canvas only
- `game/src/config.js` — tuning numbers, legs, strips, scoring
- `game/src/terrain.js` — the archipelago heightfield, town, clouds
- `game/src/physics.js` — the STOL flight model and landings
- `game/src/render.js` — the chase-view 3D renderer and the plane
- `game/src/hud.js` — HUD, lit instrument panel, title/pause/end screens
- `game/src/audio.js` — synthesised WebAudio sound
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes with autopilot
- `game/src/main.js` — screens, mission logic, main loop
