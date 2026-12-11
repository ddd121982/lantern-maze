// Lantern Maze — boot and the game loop.
// Opens game/index.html in a desktop browser and plays with no network request.
// ?shot=title|play|exit|win stages a deterministic screenshot scene instead of
// waiting for input; anything else starts at the title screen.

import { BEST_KEY, FIELD, SCREEN_LEVEL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, STEP } from './config.js';
import { createInput } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, nextLevel, restartRun, startRun, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

/** The seed is fixed per day, so every visit plays a fresh maze but a screenshot is stable. */
function seedForToday() {
  const now = new Date();
  return (now.getFullYear() * 372 + (now.getMonth() + 1) * 31 + now.getDate()) * 2654435761 >>> 0;
}

const world = createWorld(seedForToday());
try {
  world.best = Number(localStorage.getItem(BEST_KEY) ?? 0) || 0;
} catch {
  world.best = 0;
}

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // A screenshot scene: the autopilot has already played it forward.
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
} else {
  world.screen = SCREEN_TITLE;
}

const input = createInput(canvas, world, (action) => {
  if (action === 'confirm') {
    if (world.screen === SCREEN_TITLE) startRun(world);
    else if (world.screen === SCREEN_LEVEL) nextLevel(world);
    else if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) restartRun(world);
  } else if (action === 'restart') {
    if (world.screen === SCREEN_PLAY) restartRun(world);
  }
});

function resizeCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let last = performance.now();
let accumulator = 0;
let announced = '';

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, STEP, input.held);
      accumulator -= STEP;
    }
  }
  drawWorld(ctx, world, now / 1000);
  if (world.screen === SCREEN_WIN && world.score > 0) {
    try {
      localStorage.setItem(BEST_KEY, String(Math.max(world.best, world.score)));
    } catch {
      // Private mode: the best score just does not persist.
    }
  }
  const line = `Lantern Maze, level ${world.level}, ${world.score} points, ${world.moves} moves, ${world.coins} coins, ${world.keys} keys.`;
  if (line !== announced) {
    announced = line;
    status.textContent = line;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
