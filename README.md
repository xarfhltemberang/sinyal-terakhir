[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/xarfhltemberang/sinyal-terakhir/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/xarfhltemberang/sinyal-terakhir/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# Sinyal Terakhir — The Last Signal

A complete, original point-and-click game that plays offline in a desktop
browser from its own static files. Storm night. The transmitter is dead and
the town is cut off. Fix the radio, send the signal.

## How to play

- Click the drawer key on the desk, unlock the drawer, take the screwdriver.
- Go to the warehouse, open the wall panel with the screwdriver, take the
  battery and the cable, read the torn note: emergency frequency 121.5 MHz.
- Back at the radio bench, fit the battery, connect the cable, power the
  radio, set the dial to 121.5 MHz, and send the signal.
- Click an inventory item, then click where it goes. Wrong order is refused
  with a clear message, never with silence. Sari, the operator beside you,
  remembers what you did and answers differently as the night goes on.
- The battery drains while the radio is on. When it dies, a fresh one is back
  in the drawer, the drawer locks itself again, and the dial keeps its number.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

Build the entry dossier (needs the screenshots in `screenshots/` first):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged from the real game with `?shot=start|play|end&seed=1`.

## Entry

Competition: best-point-and-click-game-20261206-2000 (make.fun).
License: MIT.
