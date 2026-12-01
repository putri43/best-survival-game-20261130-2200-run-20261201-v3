# Ashfall Isle — gather by day, hold the light by night

[![bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/putri43/best-survival-game-20261130-2200-run-20261201-v3/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/putri43/best-survival-game-20261130-2200-run-20261201-v3/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete survival game for the [best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200) bounty. You are Kip, castaway on a volcanic island of black basalt and glowing ember cracks. Gather emberwood, stone and berries by day, raise a campfire, a palisade wall and a spear before dark, and hold the light through three nights of ember wolves. Survive to dawn of Day 4.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E (hold) / mouse hold | Gather from a nearby tree, stone or berry bush |
| 1 | Build campfire (4 wood + 2 stone) |
| 2 | Build wall (3 wood) |
| 3 | Craft spear (2 wood + 1 stone) |
| Q | Eat a berry (+30 hunger) |
| Space / click | Swing the spear |
| R | Restart after winning or dying |

Ember wolves hunt only at night. A lit campfire holds them at the rim of its light — they prowl the edge looking for a gap. Walls block them (they chew through, 3 hits per segment). A spear swing hits every wolf in front of you; a wounded wolf breaks off and runs. Hunger drains over time; eat berries or starve. Each dawn heals one heart and the berry bushes fruit again. Win by surviving to dawn of Day 4.

## Run it

```sh
node serve.mjs            # play at http://localhost:8080
```

Screenshots are real renders of the game: `node serve.mjs`, then open
`#shot=1` (dusk cover), `#shot=2` (day gather), `#shot=3` (night defend),
`#shot=4` (dawn survive) — the game stages a real play session (real
gathers, real crafts, real wolf spawns) and freezes one frame.

## Build the submission

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Node 22, standard library only. No dependencies, no network.

## License

MIT — see [LICENSE](LICENSE).
