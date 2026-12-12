# tideline-maze-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ardimakefun/tideline-maze-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ardimakefun/tideline-maze-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

TIDELINE — the drowning maze. Six tidal mazes where the rising sea floods the low corridors first: gather beacon shards from the dead ends, turn sluice wheels to swap opposed gates A/B, chart the fogged map with your lantern, and reach the lit EXIT before the peak. Timed, step-counted, keyboard and mouse, fully offline.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand in / grade locally (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD/arrows walk, Shift dash, mouse click charts a dry route and follows it, Space turns a sluice wheel, R restart, P pause, M mute, 1–6 select tide.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0vh6bwht&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
