// The screenshot scenes behind ?shot=title|play|exit|win. Each one plays the real
// rules forward from a fresh run, steered by an autopilot that walks the shortest
// route to the exit (the same BFS the click-to-move uses), so every frame is what
// real play looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_LEVEL, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './config.js';
import { ITEM_KEY, doorAt, findPath, nearestItemCell } from './maze.js';
import {
  EVENT_EXIT, EVENT_OVER, EVENT_WIN, nextLevel, playerCell, startRun,
  stepWorld,
} from './world.js';

const SAMPLE = STEP;
/** How many fixed steps the autopilot may take before a scene gives up. */
const MAX_STEPS = 60 * 180;

/** The wall flag between two neighbouring cells. */
function wallBetween(x1, y1, x2, y2) {
  if (x2 > x1) return 2;
  if (x2 < x1) return 8;
  if (y2 > y1) return 4;
  return 1;
}

/** The direction [dx, dy, wall] from (x1, y1) toward its neighbour (x2, y2). */
function directionToward(x1, y1, x2, y2) {
  return [x2 - x1, y2 - y1, wallBetween(x1, y1, x2, y2)];
}

/**
 * An autopilot with a memory: it walks the shortest route to the exit, and when
 * the next step crosses a locked door with no key carried, it detours to the
 * nearest key and stays on that detour until the key is picked up — re-checking
 * the door at every cell would walk it in circles.
 */
function createAutopilot() {
  let detour = null;
  return function nextDirection(world) {
    const [cx, cy] = playerCell(world);
    const [ex, ey] = world.maze.exit;
    if (cx === ex && cy === ey) return null;
    if (world.keys > 0) detour = null;
    if (detour) {
      if (cx === detour[0] && cy === detour[1]) detour = null;
      else {
        const keyPath = findPath(world.maze, cx, cy, detour[0], detour[1], false);
        if (keyPath.length >= 2) return directionToward(cx, cy, keyPath[1][0], keyPath[1][1]);
        detour = null;
      }
    }
    const path = findPath(world.maze, cx, cy, ex, ey);
    if (path.length < 2) return null;
    const [nx, ny] = path[1];
    const door = doorAt(world.maze, cx, cy, wallBetween(cx, cy, nx, ny));
    if (door && door.locked && world.keys === 0) {
      const keyCell = nearestItemCell(world.maze, cx, cy, ITEM_KEY);
      if (keyCell) {
        detour = keyCell;
        const keyPath = findPath(world.maze, cx, cy, keyCell[0], keyCell[1], false);
        if (keyPath.length >= 2) return directionToward(cx, cy, keyPath[1][0], keyPath[1][1]);
        detour = null;
      }
    }
    return directionToward(cx, cy, nx, ny);
  };
}

/** Walk the autopilot forward until `stop` says so; returns the event mask it met. */
function runAutopilot(world, stop) {
  const nextDirection = createAutopilot();
  let events = 0;
  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (world.moving) {
      events |= stepWorld(world, SAMPLE, null);
    } else {
      const dir = nextDirection(world);
      events |= stepWorld(world, SAMPLE, dir);
    }
    if (events & (EVENT_EXIT | EVENT_OVER | EVENT_WIN)) return events;
    if (stop(world)) return events;
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * title: the title screen over a fresh maze. play: mid-maze, partway to the exit,
 * with a coin or two already collected. exit: the player two steps from the beacon.
 * win: the level-complete screen after finishing level 1.
 */
export function stageShot(name, world) {
  startRun(world);
  if (name === 'title') {
    world.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'win') {
    runAutopilot(world, () => false);
    return { screen: world.screen === SCREEN_WIN ? SCREEN_WIN : SCREEN_LEVEL };
  }
  if (name === 'exit') {
    runAutopilot(world, () => {
      const [cx, cy] = playerCell(world);
      const [ex, ey] = world.maze.exit;
      return Math.abs(ex - cx) + Math.abs(ey - cy) <= 2 && !world.moving;
    });
    return { screen: SCREEN_PLAY };
  }
  // play: stop about a third of the way along the route, after collecting something.
  const [sx, sy] = [0, 0];
  const route = findPath(world.maze, sx, sy, world.maze.exit[0], world.maze.exit[1]);
  const stopAfter = Math.max(6, Math.floor(route.length / 3));
  runAutopilot(world, () => world.moves >= stopAfter && !world.moving);
  return { screen: SCREEN_PLAY };
}

export { createAutopilot, nextLevel };
