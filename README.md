# SONAR DEPTH — blind-trench fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/testheroku000012-hub/sonar-depth-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/testheroku000012-hub/sonar-depth-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

An entry for the make.fun bounty [best-fishing-game-20261213-1200](https://make.fun/bounty/best-fishing-game-20261213-1200).

## The game

The trench below your boat is 240 metres of blind water. **You never see a fish
swimming.** Lower a glowing lure on the winch, fire a sonar ping, and read the
echoes: every ring that crosses a fish paints its silhouette, species name,
value and exact depth — then the echo fades and the dark takes it back. Strike
while an echo still burns near the lure, then reel against tension surges:
hold through a surge and the line snaps.

Four depth bands hide eight original species, and depth is the wager — the
deeper you fish, the rarer and pricier the catch, and the harder it fights:

| Band | Depth | Species |
| --- | --- | --- |
| Sun Shelf | 0–60 m | Sun Sprat ($18), Glass Minnow ($26) |
| Kelp Shade | 60–120 m | Kelp Pike ($45), Amber Perch ($60) |
| Echo Reef | 120–180 m | Reef Lanternfish ($110), Silver Eel ($140) |
| Midnight Trench | 180–240 m | Abyss Angler ($240), Trench Crownfish ($380) |

Land **$700 of fish before the 150 seconds of daylight run out**. Every catch
fills the sonar logbook and pays coins you can spend mid-day on three upgrades:
**Echo Memory** (echoes fade slower), **Turbo Winch** (faster winch, wider
ping) and **Strong Line** (survives harder surges). The ping's pitch falls as
the lure sinks, so depth is audible as well as readable.

## How to play

- **A / D** or **← / →** — steer the lure (mouse move steers too)
- **W / S** or **↑ / ↓** — winch the lure up / down
- **SPACE** or **click** — sonar ping (echoes paint fish, then fade)
- **F** — strike a burning echo next to the lure
- **Hold R** or **hold mouse** — reel in; **let go during a SURGE** or the line snaps
- **1 · 2 · 3** — buy Echo Memory / Turbo Winch / Strong Line
- **P** pause · **M** mute · **H** help · **N** new day

## Run it

The game is plain static files with no dependencies and no network requests.
Serve the `game/` folder with any static server and open it:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

Deterministic screenshot states: `?shot=cover&seed=7`, `?shot=ping&seed=7`,
`?shot=catch&seed=7`, `?shot=shop&seed=7` (see `shots.json`).

Hand-in build (Node 22, copies `game/` + `screenshots/` and writes
`dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Logic tests:

```sh
node tests/logic.test.js
```

## Layout

- `main.ts` — entry hand-in (copies the game, writes `dossier.json`)
- `game/index.html` — page shell, 1280×800 responsive canvas
- `game/src/config.js` — bands, species table, upgrades, tuning, seeded RNG
- `game/src/sonar-logic.js` — pure rules (echo reveal/fade, strike, tension, shop)
- `game/src/render.js` — all canvas drawing
- `game/src/audio.js` — synthesized WebAudio (ping pitch follows depth)
- `game/src/input.js` — keyboard + mouse/touch
- `game/src/main.js` — game loop, actions, deterministic shot states
- `tests/logic.test.js` — unit tests for the pure rules
- `screenshots/` — the four entry screenshots

## License

MIT — see [LICENSE](LICENSE).
