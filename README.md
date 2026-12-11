# Lantern Maze 🏮

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/ddd121982/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/ddd121982/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A top-down maze game you play by lantern-light. Every level is a new procedurally
generated maze — bigger, darker, more locked doors. Find the glowing green exit.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No build step, no network requests, no libraries.

- **Arrows / WASD** — step through the maze
- **Click a tile** — the lantern-bearer walks there by itself
- **Enter** — start / continue · **R** — restart the run

## The rules

- You carry a lantern: only a small pool of light around you is visible. The dark
  hides the maze — a dead end is something you feel coming.
- **Torches** widen your light. **Coins** add score and restore stamina. **Keys**
  open locked doors (🔒) on the route out.
- **Bumping a wall costs 2 seconds and 8 stamina.** Lose all stamina and the
  lantern gutters out — back to the entrance, one life fewer.
- The **exit glows green** and shines a beacon through the dark. Reach it to
  finish the level; a time bonus rewards a fast run.
- The **minimap fills in as you explore** — visited cells light up, and the exit
  appears on it once you have spotted it.
- Five levels, each a bigger maze. Finish all five to win.

## Layout

- `game/` — the playable game (plain static files, `index.html` + `src/*.js`)
  - `src/config.js` — tuning numbers, palette, level table
  - `src/random.js` — seeded random source
  - `src/maze.js` — maze generation, doors, items, pathfinding
  - `src/world.js` — run state, movement, collecting, penalties, levels
  - `src/input.js` — keyboard and mouse
  - `src/render.js` — maze, lantern darkness, beacon, HUD, minimap, screens
  - `src/shots.js` — deterministic screenshot scenes (`?shot=title|play|exit|win`)
  - `src/main.js` — boot and game loop
- `screenshots/` — screenshots of the game itself, taken in a browser
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

`?shot=` stages a scene: `title` (title screen), `play` (mid-maze with the
lantern glow and a partly filled minimap), `exit` (two steps from the glowing
exit), `win` (level complete).

## License

MIT — see `LICENSE`.
