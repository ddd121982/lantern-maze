// The maze itself: procedural generation (seeded recursive backtracker, then extra
// loops knocked through), locked doors on the route out, and the things hidden in it.
// A maze is a grid of cells; each cell holds walls to the north, east, south and west,
// and may hold one item (coin, torch or key) or be the exit.

import { makeRandom, shuffle } from './random.js';

export const WALL_NORTH = 1;
export const WALL_EAST = 2;
export const WALL_SOUTH = 4;
export const WALL_WEST = 8;

export const ITEM_NONE = 0;
export const ITEM_COIN = 1;
export const ITEM_TORCH = 2;
export const ITEM_KEY = 3;

/** Directions in (dx, dy, wall on this cell, wall on the neighbour). */
const DIRECTIONS = [
  { dx: 0, dy: -1, wall: WALL_NORTH, opposite: WALL_SOUTH },
  { dx: 1, dy: 0, wall: WALL_EAST, opposite: WALL_WEST },
  { dx: 0, dy: 1, wall: WALL_SOUTH, opposite: WALL_NORTH },
  { dx: -1, dy: 0, wall: WALL_WEST, opposite: WALL_EAST },
];

function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** Carve the maze with a recursive backtracker from (sx, sy). */
function carveMaze(maze, random, sx, sy) {
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [[sx, sy]];
  visited[cellIndex(maze, sx, sy)] = 1;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = shuffle(random, DIRECTIONS.filter((dir) => {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      return inside(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    }));
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[0];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push([nx, ny]);
  }
}

/** Knock `count` extra walls through, so the maze has loops and alternate routes. */
function knockLoops(maze, random, count) {
  let knocked = 0;
  let guard = 0;
  while (knocked < count && guard < count * 40) {
    guard += 1;
    const x = 1 + Math.floor(random() * (maze.cols - 2));
    const y = 1 + Math.floor(random() * (maze.rows - 2));
    const dir = DIRECTIONS[Math.floor(random() * DIRECTIONS.length)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (!inside(maze, nx, ny)) continue;
    const index = cellIndex(maze, x, y);
    if ((maze.walls[index] & dir.wall) === 0) continue;
    // Never open a wall on the maze's outer edge.
    if (nx === 0 || ny === 0 || nx === maze.cols - 1 || ny === maze.rows - 1) continue;
    maze.walls[index] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    knocked += 1;
  }
}

/**
 * Breadth-first distances from (sx, sy), and the parent of each cell on the shortest
 * path. With `passLockedDoors` false, a locked door counts as a wall — the region a
 * player can reach before finding a key.
 */
export function breadthFirst(maze, sx, sy, passLockedDoors = true) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [cellIndex(maze, sx, sy)];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const index = queue[head];
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    for (const dir of DIRECTIONS) {
      if (maze.walls[index] & dir.wall) continue;
      if (!passLockedDoors) {
        const door = doorAt(maze, x, y, dir.wall);
        if (door && door.locked) continue;
      }
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (!inside(maze, nx, ny)) continue;
      const next = cellIndex(maze, nx, ny);
      if (dist[next] !== -1) continue;
      dist[next] = dist[index] + 1;
      parent[next] = index;
      queue.push(next);
    }
  }
  return { dist, parent };
}

/** The shortest walkable path from (sx, sy) to (tx, ty), as a list of [x, y] cells. */
export function findPath(maze, sx, sy, tx, ty, passLockedDoors = true) {
  const { dist, parent } = breadthFirst(maze, sx, sy, passLockedDoors);
  const target = cellIndex(maze, tx, ty);
  if (dist[target] === -1) return [];
  const path = [];
  let at = target;
  while (at !== -1) {
    path.push([at % maze.cols, Math.floor(at / maze.cols)]);
    at = parent[at];
  }
  path.reverse();
  return path;
}

/**
 * The exit cell: far by walkable distance, and far across the board too — among the
 * cells whose walkable distance is at least 80% of the longest, the one farthest in
 * a straight line from the start, so the beacon is never right next to the entrance.
 */
export function farthestCell(maze, sx, sy) {
  const { dist } = breadthFirst(maze, sx, sy);
  let longest = 0;
  for (let index = 0; index < dist.length; index += 1) {
    if (dist[index] > longest) longest = dist[index];
  }
  let best = cellIndex(maze, sx, sy);
  let bestScore = -1;
  for (let index = 0; index < dist.length; index += 1) {
    if (dist[index] < longest * 0.8) continue;
    const x = index % maze.cols;
    const y = Math.floor(index / maze.cols);
    const score = (Math.abs(x - sx) + Math.abs(y - sy)) * 1000 + dist[index];
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }
  return [best % maze.cols, Math.floor(best / maze.cols)];
}

/** The nearest cell holding `item`, reachable without crossing a locked door, or null. */
export function nearestItemCell(maze, sx, sy, item) {
  const { dist } = breadthFirst(maze, sx, sy, false);
  let best = null;
  let bestDist = Infinity;
  for (const [key, held] of maze.items) {
    if (held !== item) continue;
    const [x, y] = key.split(',').map(Number);
    const d = dist[cellIndex(maze, x, y)];
    if (d !== -1 && d < bestDist) {
      bestDist = d;
      best = [x, y];
    }
  }
  return best;
}

/** Cells with exactly one open side — the dead ends, good places to hide things. */
export function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.walls[cellIndex(maze, x, y)];
      let open = 0;
      for (const dir of DIRECTIONS) if (!(walls & dir.wall)) open += 1;
      if (open === 1) ends.push([x, y]);
    }
  }
  return ends;
}

/**
 * Build one level's maze. `spec` is a row of LEVELS; `seed` fixes the whole layout.
 * The exit sits in the cell farthest from the start; locked doors sit on the route
 * out (a key must be found first); coins and torches hide in dead ends and along
 * the way; keys hide off the main route so the player has to look for them.
 */
export function generateMaze(spec, seed) {
  const random = makeRandom(seed);
  const maze = {
    cols: spec.cols,
    rows: spec.rows,
    walls: new Uint8Array(spec.cols * spec.rows).fill(WALL_NORTH | WALL_EAST | WALL_SOUTH | WALL_WEST),
    doors: new Map(),
    items: new Map(),
    start: [0, 0],
    exit: [spec.cols - 1, spec.rows - 1],
  };
  carveMaze(maze, random, 0, 0);
  knockLoops(maze, random, spec.loops);

  maze.exit = farthestCell(maze, 0, 0);
  const route = findPath(maze, 0, 0, maze.exit[0], maze.exit[1]);

  // Locked doors: pick walls along the route out, spaced apart, and mark them.
  // Each door is filed under both of its cells (one shared object), so it blocks
  // from either side until a key opens it. The first door sits a little way along
  // the route, so there is room before it to hide that door's key.
  const placedDoors = [];
  const doorStart = Math.max(3, Math.floor(route.length / 8));
  const doorSpots = route.slice(doorStart, -2).filter((_, i) => i % Math.max(2, Math.floor(route.length / (spec.doors + 1))) === 0);
  for (let d = 0; d < spec.doors && d < doorSpots.length; d += 1) {
    const [x, y] = doorSpots[d];
    const next = route[route.indexOf(doorSpots[d]) + 1];
    if (!next) continue;
    const dir = DIRECTIONS.find((candidate) => candidate.dx === next[0] - x && candidate.dy === next[1] - y);
    if (!dir) continue;
    const door = { x, y, wall: dir.wall, locked: true };
    maze.doors.set(`${x},${y},${dir.wall}`, door);
    maze.doors.set(`${next[0]},${next[1]},${dir.opposite}`, door);
    placedDoors.push(door);
  }

  // Hide things: keys off the route, coins and torches in dead ends first, then anywhere open.
  const ends = shuffle(random, deadEnds(maze).filter(([x, y]) => !(x === 0 && y === 0) && !(x === maze.exit[0] && y === maze.exit[1])));
  const routeSet = new Set(route.map(([x, y]) => `${x},${y}`));
  const offRoute = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!routeSet.has(`${x},${y}`) && !(x === 0 && y === 0)) offRoute.push([x, y]);
    }
  }
  shuffle(random, offRoute);
  const taken = new Set();
  const place = (cell, item) => {
    if (!cell) return false;
    const key = `${cell[0]},${cell[1]}`;
    if (taken.has(key)) return false;
    taken.add(key);
    maze.items.set(key, item);
    return true;
  };
  // Keys must be reachable before any locked door: only cells the start can
  // reach without crossing a locked door qualify. Off-route hiding places first;
  // the route itself before the first door is a fair spot too, so a key is
  // always placed — a door with no key anywhere would seal the maze shut.
  const reachableBeforeDoors = breadthFirst(maze, 0, 0, false).dist;
  const reachableCell = ([x, y]) => reachableBeforeDoors[cellIndex(maze, x, y)] !== -1
    && !(x === 0 && y === 0) && !(x === maze.exit[0] && y === maze.exit[1]);
  const keySpots = [
    ...offRoute.filter(reachableCell),
    ...route.filter(reachableCell),
  ];
  let placedKeys = 0;
  let keyIndex = 0;
  for (let k = 0; k < spec.keys; k += 1) {
    while (keyIndex < keySpots.length && !place(keySpots[keyIndex], ITEM_KEY)) keyIndex += 1;
    if (keyIndex < keySpots.length) {
      placedKeys += 1;
      keyIndex += 1;
    }
  }
  // Never leave more locked doors than keys: drop the farthest doors until every
  // door has a key somewhere before it.
  while (placedDoors.length > placedKeys) {
    const door = placedDoors.pop();
    for (const [mapKey, held] of maze.doors) {
      if (held === door) maze.doors.delete(mapKey);
    }
  }
  let endIndex = 0;
  const nextSpot = () => {
    while (endIndex < ends.length) {
      const cell = ends[endIndex];
      endIndex += 1;
      if (!taken.has(`${cell[0]},${cell[1]}`)) return cell;
    }
    return offRoute[Math.floor(random() * offRoute.length)];
  };
  for (let t = 0; t < spec.torches; t += 1) place(nextSpot(), ITEM_TORCH);
  for (let c = 0; c < spec.coins; c += 1) place(nextSpot(), ITEM_COIN);
  // A couple of coins on the route itself, so the walk out rewards the player.
  let routeCoins = 0;
  for (let i = Math.floor(route.length / 4); i < route.length - 1 && routeCoins < 2; i += Math.max(3, Math.floor(route.length / 4))) {
    if (place(route[i], ITEM_COIN)) routeCoins += 1;
  }
  return maze;
}

/** The door (if any) on the wall `wall` of cell (x, y), or null. */
export function doorAt(maze, x, y, wall) {
  return maze.doors.get(`${x},${y},${wall}`) ?? null;
}

/** The item (if any) in cell (x, y), or ITEM_NONE. */
export function itemAt(maze, x, y) {
  return maze.items.get(`${x},${y}`) ?? ITEM_NONE;
}

/** Remove the item in cell (x, y). */
export function takeItem(maze, x, y) {
  maze.items.delete(`${x},${y}`);
}
