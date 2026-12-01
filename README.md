# Emberwild — Survive the Nights

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/davidfrancis-bit/makefun-survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/davidfrancis-bit/makefun-survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Entry for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).

A complete 2D top-down survival game, built for the make.fun
"Make the best survival game" bounty. No libraries, no network, no assets:
all art is procedural canvas drawing and all sound is synthesized WebAudio.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) and play in desktop Chrome.

- **Move:** WASD or arrow keys. **Chop / fight:** click (aim with the mouse).
- **Eat a berry:** E. **Build:** press 1 (campfire), 2 (log wall) or 3 (torch) —
  or click the buttons in the bottom-right corner — then click the ground.
- **Pause:** P or Esc. **Restart after game over:** Space or click.

## The loop

Days last 110 seconds; the first 58% is daylight. By day, chop trees for wood,
mine rocks for stone and pick berry bushes for food — nodes regrow. Spend wood
and stone on a **campfire** (heals you nearby, lights the night, and wolves
fear it), **log walls** (enemies chew through them instead of reaching you)
and **torches** (light). Hunger drains constantly; at zero, health drains.
Eat berries to stay fed.

When night falls, creatures come: fast **wolves** (kept back by firelight),
tough slow **husks** (they ignore fire), and **spitters** that shoot from a
distance. Each night is bigger than the last. Surviving a night scores +100;
kills and gathering add more. Die, and the game-over screen shows your days
survived, kills and score — your best is kept in the browser.

## Files

- `game/index.html` — the page; `game/src/main.js` — boot and the game loop.
- `game/src/world.js` — the simulation: gathering, building, hunger, enemies,
  day/night, scoring. `game/src/render.js` — all canvas drawing, lighting and
  the HUD. `game/src/config.js` — every tuning number in one place.
- `game/src/input.js` — keyboard + mouse. `game/src/audio.js` — synthesized
  sounds. `game/src/random.js` — seeded RNG. `game/src/shots.js` — the four
  staged screenshot scenes (real play, driven by an autopilot; `?shot=day |
  night | build | siege&seed=N`).

## Screenshots

`1-day.jpg` (cover) — gathering by day beside the campfire.
`2-night.jpg` — night one: wolves at the firelight.
`3-build.jpg` — a finished camp: fire, walls, torches.
`4-siege.jpg` — night three: a pack at the walls.
