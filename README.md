# tideline-maze-01

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ardimakefun/tideline-maze-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ardimakefun/tideline-maze-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

FOLDWARD — the maze that folds. Eight hedge-garden dioramas (spring hedge, autumn orchard, snow pine, desert cactus, night firefly, rose court, bamboo hollow, ember court) where pulling a fold lever mirrors a whole quadrant of the maze left-to-right, moving its openings and rewriting your route. Fetch the gold key, mind the patrolling fox sentries — a catch costs a heart — then open the EXIT fountain. Gardens grow, foxes multiply and a second fold lever joins from garden three on. The parchment garden chart in the side rail inks gold as you walk, hovering previews your dotted route and clicking walks it; every run is timed and step-counted, with star ratings per garden and a total for all eight. Keyboard and mouse, fully offline, no assets.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand in / grade locally (Node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD/arrows walk, Shift dash, Space at a lever folds the garden, mouse hover previews the dotted route, click walks there, P pause, R restart, M mute, 1–8 select garden.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0vh6bwht&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
