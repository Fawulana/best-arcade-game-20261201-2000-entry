# best-arcade-game-20261201-2000-entry

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Fawulana/best-arcade-game-20261201-2000-entry/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Fawulana/best-arcade-game-20261201-2000-entry/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**VOIDPULSE** — a neon arena survival shooter. Blast the swarm, chain kills into combos up to ×8, grab shield and overcharge pickups, and survive wave after wave. One rule learned in ten seconds, a hundred rounds to master.

- **Fly** — WASD / arrow keys
- **Aim** — mouse, **fire** — hold click
- **Dash** — Shift (brief invulnerability, get out of a bullet ring)
- **Pause** — P, **mute** — M, **restart** — Space

Enemies escalate readably: drifters chase, weavers strafe and shoot, splitters break into minis, and an elite octagon drops a radial bullet ring every fifth wave. Near misses pay a graze bonus; wave clears pay a bonus; every death is readable — the hit flash, the shake, the lost ship.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `?seed=N` fixes the spawn pattern; `?shot=start|play|frenzy|end&seed=N` stages a screenshot scene from the real simulation.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the page
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded RNG (deterministic replays)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sound effects, no assets
- `game/src/world.js` — the simulation: player, enemies, bullets, waves, scoring
- `game/src/render.js` — canvas drawing, HUD and screens
- `game/src/screenshotScenes.js` — autopilot that stages the screenshot scenes
- `game/src/main.js` — boot and the fixed-step loop
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=fawulan&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
