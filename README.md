# soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/febry10/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/febry10/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Garuda Strikers — a complete, original 2D soccer game: 5-a-side at Stadion Garuda, Garuda FC (purple/gold) vs Komodo United (teal). Passing, pressing, shooting with a rising ball, stamina and sprinting, a goalkeeper that charges shots, a crowd that roars on every goal, and a 90-second match shown as a 90-minute clock that ends in a full-time screen.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — every file the game loads lives under `game/`.

## Controls

- Move: WASD or arrow keys
- Pass: Space (or click a teammate / click-to-pass with the mouse)
- Shoot: X
- Sprint: Shift (drains stamina, regenerates when you ease off)
- Pause: P · Restart: R · Mute: M

## How it is built

- `game/src/main.js` — frame loop and screen state machine
- `game/src/physics.js` — ball and player physics, goal-line and net logic
- `game/src/ai.js` — pressing, marking, runs, shooting, goalkeeping
- `game/src/match.js` — clock, score, kick-offs, goals, full time
- `game/src/render.js` — striped pitch, goals, players, ball trail, crowd, HUD
- `game/src/audio.js` — WebAudio kicks, whistle and crowd (no audio files)
- `game/src/input.js` — keyboard + mouse state
- `game/src/config.js` — pitch, teams and tuning constants
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/` to `/output` and writes `dossier.json`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=xttqesbf&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
