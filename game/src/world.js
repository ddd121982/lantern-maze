// The run's state: which level, where the lantern-bearer stands, what they carry,
// and what the clock says. Movement is grid-based with a smooth slide: the player
// aims at the next cell and glides there, so a step always lands on a cell centre.
// A wall bump costs stamina and adds seconds — a wrong turn is never free.

import {
  BOARD, LANTERN, LEVELS, LIVES, PLAYER, SCORING, SCREEN_LEVEL, SCREEN_OVER,
  SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, STAMINA, STEP,
} from './config.js';
import {
  ITEM_COIN, ITEM_KEY, ITEM_NONE, ITEM_TORCH, WALL_EAST, WALL_NORTH, WALL_SOUTH, WALL_WEST,
  doorAt, findPath, generateMaze, itemAt, takeItem,
} from './maze.js';

export const EVENT_NONE = 0;
export const EVENT_BUMP = 1;
export const EVENT_COLLECT = 2;
export const EVENT_DOOR = 4;
export const EVENT_EXIT = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

const DIRECTION_BY_KEY = {
  ArrowUp: [0, -1, WALL_NORTH],
  ArrowDown: [0, 1, WALL_SOUTH],
  ArrowLeft: [-1, 0, WALL_WEST],
  ArrowRight: [1, 0, WALL_EAST],
  KeyW: [0, -1, WALL_NORTH],
  KeyS: [0, 1, WALL_SOUTH],
  KeyA: [-1, 0, WALL_WEST],
  KeyD: [1, 0, WALL_EAST],
};

/** The direction a key code asks for, or null. */
export function directionForKey(code) {
  return DIRECTION_BY_KEY[code] ?? null;
}

/** A fresh run: level 1, three lives, an empty score, the lantern at its dimmest. */
export function createWorld(seed) {
  const world = {
    seed,
    screen: SCREEN_TITLE,
    level: 1,
    maze: null,
    cell: 0,
    // Pixel position of the lantern-bearer (board space), and the cell it is sliding to.
    px: 0,
    py: 0,
    targetX: 0,
    targetY: 0,
    moving: false,
    // Click-to-move: the cells still to walk, in order.
    pathQueue: [],
    keys: 0,
    coins: 0,
    torches: 0,
    score: 0,
    moves: 0,
    lives: LIVES,
    stamina: STAMINA.max,
    timeSeconds: 0,
    levelTimeSeconds: 0,
    penaltyFlash: 0,
    bumpFlash: 0,
    exitDiscovered: false,
    visited: new Set(),
    levelBonus: 0,
    best: 0,
    message: '',
    messageTime: 0,
  };
  loadLevel(world, 1);
  return world;
}

/** The pixel centre of a cell, in board space. */
export function cellCentre(world, x, y) {
  return [BOARD.x + (x + 0.5) * world.cell, BOARD.y + (y + 0.5) * world.cell];
}

/** Start `level` (1-based): a fresh maze, the player back at the entrance. */
export function loadLevel(world, level) {
  const spec = LEVELS[level - 1];
  world.level = level;
  world.maze = generateMaze(spec, world.seed + level * 7919);
  world.cell = Math.min(BOARD.width / world.maze.cols, BOARD.height / world.maze.rows);
  world.targetX = 0;
  world.targetY = 0;
  const [px, py] = cellCentre(world, 0, 0);
  world.px = px;
  world.py = py;
  world.moving = false;
  world.pathQueue = [];
  world.levelTimeSeconds = 0;
  world.penaltyFlash = 0;
  world.bumpFlash = 0;
  world.exitDiscovered = false;
  world.visited = new Set(['0,0']);
  world.levelBonus = 0;
  markSeen(world, 0, 0);
}

/** Mark a cell and its neighbours as seen, for the minimap. */
function markSeen(world, x, y) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < world.maze.cols && ny < world.maze.rows) {
        world.visited.add(`${nx},${ny}`);
      }
    }
  }
}

/** How far the lantern reaches right now, in cells. */
export function lightRadiusCells(world) {
  return Math.min(
    LANTERN.maxRadiusCells,
    LANTERN.baseRadiusCells + world.torches * LANTERN.torchBonusCells,
  );
}

/** The cell the player stands in, from the pixel position. */
export function playerCell(world) {
  const x = Math.round((world.px - BOARD.x) / world.cell - 0.5);
  const y = Math.round((world.py - BOARD.y) / world.cell - 0.5);
  return [Math.max(0, Math.min(world.maze.cols - 1, x)), Math.max(0, Math.min(world.maze.rows - 1, y))];
}

/** Queue a click-to-move walk to (tx, ty), or null when no route exists. Without a key
 * the walk routes around locked doors instead of bumping into one. */
export function walkTo(world, tx, ty) {
  const [cx, cy] = playerCell(world);
  if (cx === tx && cy === ty) return;
  const path = findPath(world.maze, cx, cy, tx, ty, world.keys > 0);
  if (path.length < 2) return;
  world.pathQueue = path.slice(1);
}

/** Try one step from (x, y) in direction [dx, dy, wall]: returns 'open', 'door' or 'wall'. */
function tryStep(world, x, y, dx, dy, wall) {
  const nx = x + dx;
  const ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= world.maze.cols || ny >= world.maze.rows) return 'wall';
  const door = doorAt(world.maze, x, y, wall);
  if (door && door.locked) {
    if (world.keys > 0) return 'door';
    return 'locked';
  }
  if (world.maze.walls[y * world.maze.cols + x] & wall) return 'wall';
  return 'open';
}

/** What is in the cell the player just entered: collect it, and say what happened. */
function collectHere(world, x, y) {
  const item = itemAt(world.maze, x, y);
  if (item === ITEM_NONE) return EVENT_NONE;
  takeItem(world.maze, x, y);
  if (item === ITEM_COIN) {
    world.coins += 1;
    world.score += SCORING.coinPoints;
    world.stamina = Math.min(STAMINA.max, world.stamina + STAMINA.coinRestore);
    showMessage(world, `+${SCORING.coinPoints}  coin`);
  } else if (item === ITEM_TORCH) {
    world.torches += 1;
    world.score += SCORING.torchPoints;
    world.stamina = Math.min(STAMINA.max, world.stamina + STAMINA.torchRestore);
    showMessage(world, 'Torch! The lantern burns wider');
  } else if (item === ITEM_KEY) {
    world.keys += 1;
    world.score += SCORING.keyPoints;
    showMessage(world, 'Key found — a locked door can open');
  }
  return EVENT_COLLECT;
}

function showMessage(world, text) {
  world.message = text;
  world.messageTime = 2.2;
}

/** Lose a life and return to the entrance, or end the run when lives run out. */
function loseLife(world) {
  world.lives -= 1;
  world.stamina = STAMINA.max;
  world.pathQueue = [];
  world.moving = false;
  const [px, py] = cellCentre(world, 0, 0);
  world.px = px;
  world.py = py;
  world.targetX = 0;
  world.targetY = 0;
  if (world.lives <= 0) {
    world.screen = SCREEN_OVER;
    return EVENT_OVER;
  }
  showMessage(world, 'The lantern gutters out… back to the entrance');
  return EVENT_NONE;
}

/** A wall bump: stamina drains and seconds are added to the clock. */
function bumpWall(world) {
  world.stamina -= STAMINA.bumpCost;
  world.timeSeconds += STAMINA.bumpTimePenaltySeconds;
  world.levelTimeSeconds += STAMINA.bumpTimePenaltySeconds;
  world.penaltyFlash = 1;
  world.bumpFlash = 0.35;
  showMessage(world, `Ouch — a wall. +${STAMINA.bumpTimePenaltySeconds}s`);
  if (world.stamina <= 0) return loseLife(world);
  return EVENT_BUMP;
}

/** Finish the level: time bonus, then the next maze or the win screen. */
function finishLevel(world) {
  const par = SCORING.parSecondsPerLevel;
  const bonus = Math.max(0, Math.round((par - world.levelTimeSeconds) * SCORING.timeBonusPerSecond));
  world.levelBonus = bonus;
  world.score += SCORING.exitPoints + bonus;
  if (world.level >= LEVELS.length) {
    world.screen = SCREEN_WIN;
    if (world.score > world.best) world.best = world.score;
    return EVENT_WIN;
  }
  world.screen = SCREEN_LEVEL;
  return EVENT_EXIT;
}

/**
 * One fixed step. `held` is a direction [dx, dy, wall] from a held key, or null; the
 * click path walks itself. Returns an event mask (EVENT_*).
 */
export function stepWorld(world, dt, held) {
  if (world.screen !== SCREEN_PLAY) return EVENT_NONE;
  world.timeSeconds += dt;
  world.levelTimeSeconds += dt;
  if (world.messageTime > 0) world.messageTime -= dt;
  if (world.penaltyFlash > 0) world.penaltyFlash = Math.max(0, world.penaltyFlash - dt * 1.4);
  if (world.bumpFlash > 0) world.bumpFlash = Math.max(0, world.bumpFlash - dt * 2);

  // Glide toward the target cell.
  if (world.moving) {
    const [tx, ty] = cellCentre(world, world.targetX, world.targetY);
    const speed = PLAYER.cellsPerSecond * world.cell;
    const dx = tx - world.px;
    const dy = ty - world.py;
    const distance = Math.hypot(dx, dy);
    const step = speed * dt;
    if (distance <= step) {
      world.px = tx;
      world.py = ty;
      world.moving = false;
      const event = arriveAtCell(world, world.targetX, world.targetY);
      if (event !== EVENT_NONE) return event;
    } else {
      world.px += (dx / distance) * step;
      world.py += (dy / distance) * step;
    }
    return EVENT_NONE;
  }

  // Pick the next step: a held key first, then the click path.
  let dir = held;
  if (!dir && world.pathQueue.length > 0) {
    const [cx, cy] = playerCell(world);
    const [nx, ny] = world.pathQueue[0];
    dir = [nx - cx, ny - cy, wallBetween(cx, cy, nx, ny)];
    if (dir[0] === 0 && dir[1] === 0) {
      world.pathQueue.shift();
      return EVENT_NONE;
    }
  }
  if (!dir) return EVENT_NONE;

  const [cx, cy] = playerCell(world);
  const [dx, dy, wall] = dir;
  const outcome = tryStep(world, cx, cy, dx, dy, wall);
  if (outcome === 'wall') return bumpWall(world);
  if (outcome === 'locked') {
    const event = bumpWall(world);
    showMessage(world, 'Locked — find a key first');
    world.pathQueue = [];
    return event;
  }
  if (outcome === 'door') {
    const door = doorAt(world.maze, cx, cy, wall);
    door.locked = false;
    world.keys -= 1;
    world.score += 0;
    showMessage(world, 'The locked door swings open');
    world.pathQueue = [];
    return EVENT_DOOR;
  }
  world.targetX = cx + dx;
  world.targetY = cy + dy;
  world.moving = true;
  world.moves += 1;
  if (world.pathQueue.length > 0) world.pathQueue.shift();
  return EVENT_NONE;
}

/** The wall flag between two neighbouring cells. */
function wallBetween(x1, y1, x2, y2) {
  if (x2 > x1) return WALL_EAST;
  if (x2 < x1) return WALL_WEST;
  if (y2 > y1) return WALL_SOUTH;
  return WALL_NORTH;
}

/** The player has arrived in cell (x, y): collect, spot the exit, or finish. */
function arriveAtCell(world, x, y) {
  markSeen(world, x, y);
  const [ex, ey] = world.maze.exit;
  if (Math.abs(ex - x) + Math.abs(ey - y) <= Math.ceil(lightRadiusCells(world))) {
    world.exitDiscovered = true;
  }
  let event = collectHere(world, x, y);
  if (x === ex && y === ey) {
    const done = finishLevel(world);
    return event | done;
  }
  return event;
}

/** Start the run from the title screen. */
export function startRun(world) {
  world.screen = SCREEN_PLAY;
  world.timeSeconds = 0;
  world.score = 0;
  world.moves = 0;
  world.coins = 0;
  world.keys = 0;
  world.torches = 0;
  world.lives = LIVES;
  world.stamina = STAMINA.max;
  loadLevel(world, 1);
}

/** Continue to the next level from the level-complete screen. */
export function nextLevel(world) {
  loadLevel(world, world.level + 1);
  world.screen = SCREEN_PLAY;
}

/** Restart the whole run from the game-over or win screen. */
export function restartRun(world) {
  startRun(world);
}

/** The maze's cell under a board pixel, or null when the point is off the board. */
export function cellAtPixel(world, px, py) {
  const x = Math.floor((px - BOARD.x) / world.cell);
  const y = Math.floor((py - BOARD.y) / world.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return [x, y];
}

export { STEP };
