// Drawing: the maze board, the lantern's pool of light and the dark beyond it,
// the exit's beacon shining through the dark, the HUD and the minimap that fills
// in as the player explores, and the title, level-complete, game-over and win screens.

import {
  BOARD, FIELD, FONT, LEVELS, PALETTE, PANEL, SCORING, SCREEN_LEVEL,
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, STAMINA,
} from './config.js';
import {
  ITEM_COIN, ITEM_KEY, ITEM_TORCH, WALL_EAST, WALL_NORTH, WALL_SOUTH,
  WALL_WEST, doorAt, itemAt,
} from './maze.js';
import { cellCentre, lightRadiusCells, playerCell } from './world.js';

const DIRS = [
  { dx: 0, dy: -1, wall: WALL_NORTH },
  { dx: 1, dy: 0, wall: WALL_EAST },
  { dx: 0, dy: 1, wall: WALL_SOUTH },
  { dx: -1, dy: 0, wall: WALL_WEST },
];

/** Format seconds as M:SS. */
export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw the whole frame for `world` at `now` (seconds since boot). */
export function drawWorld(ctx, world, now) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawHeader(ctx, world);
  drawBoardFrame(ctx);
  drawMaze(ctx, world, now);
  drawDarkness(ctx, world, now);
  drawExitBeacon(ctx, world, now);
  drawPlayer(ctx, world, now);
  drawPanel(ctx, world, now);
  if (world.messageTime > 0) {
    ctx.font = `700 15px ${FONT}`;
    const width = ctx.measureText(world.message).width + 28;
    const cx = BOARD.x + BOARD.width / 2;
    const my = BOARD.y + BOARD.height - 34;
    ctx.fillStyle = 'rgba(10, 13, 20, 0.85)';
    roundRect(ctx, cx - width / 2, my - 19, width, 30, 15);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.message, cx, my - 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  if (world.screen === SCREEN_TITLE) drawTitleScreen(ctx, world, now);
  if (world.screen === SCREEN_LEVEL) drawLevelScreen(ctx, world);
  if (world.screen === SCREEN_OVER) drawOverScreen(ctx, world);
  if (world.screen === SCREEN_WIN) drawWinScreen(ctx, world);
  if (world.bumpFlash > 0) {
    ctx.fillStyle = `rgba(229, 83, 75, ${0.10 * world.bumpFlash / 0.35})`;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
  }
}

/** The top bar: title, level, timer, moves, score. */
function drawHeader(ctx, world) {
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('🏮 Lantern Maze', 24, 46);
  ctx.font = `400 15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Find the glowing exit — walls cost time.', 300, 42);

  const right = (label, value, x) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(label, x, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(value, x, 54);
  };
  right('LEVEL', `${world.level} / ${LEVELS.length}`, 700);
  right('TIME', formatTime(world.timeSeconds), 830);
  right('MOVES', String(world.moves), 950);
  right('SCORE', String(world.score), 1080);
  if (world.penaltyFlash > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = `rgba(229, 83, 75, ${world.penaltyFlash})`;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('+2s wall penalty', 1256, 54);
  }
}

function drawBoardFrame(ctx) {
  ctx.fillStyle = PALETTE.board;
  roundRect(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.width + 12, BOARD.height + 12, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** The maze floors, walls, doors, items and the exit's floor glow. */
function drawMaze(ctx, world, now) {
  const { maze, cell } = world;
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const px = BOARD.x + x * cell;
      const py = BOARD.y + y * cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
      ctx.fillRect(px, py, cell, cell);
      const item = itemAt(maze, x, y);
      const cx = px + cell / 2;
      const cy = py + cell / 2;
      if (x === maze.exit[0] && y === maze.exit[1]) {
        const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * (0.9 + 0.25 * pulse));
        glow.addColorStop(0, 'rgba(125, 255, 176, 0.55)');
        glow.addColorStop(1, 'rgba(125, 255, 176, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(px - cell, py - cell, cell * 3, cell * 3);
        ctx.fillStyle = PALETTE.exitCore;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.exit;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * (0.32 + 0.05 * pulse), 0, Math.PI * 2);
        ctx.stroke();
      } else if (item === ITEM_COIN) {
        ctx.fillStyle = PALETTE.coin;
        ctx.beginPath();
        ctx.arc(cx, cy + Math.sin(now * 3 + x) * 1.5, cell * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a6d1f';
        ctx.font = `700 ${Math.round(cell * 0.2)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('¢', cx, cy + Math.sin(now * 3 + x) * 1.5 + 0.5);
      } else if (item === ITEM_TORCH) {
        drawTorch(ctx, cx, cy, cell, now, x);
      } else if (item === ITEM_KEY) {
        ctx.strokeStyle = PALETTE.key;
        ctx.lineWidth = Math.max(2, cell * 0.07);
        ctx.beginPath();
        ctx.arc(cx - cell * 0.06, cy, cell * 0.13, 0, Math.PI * 2);
        ctx.moveTo(cx + cell * 0.06, cy);
        ctx.lineTo(cx + cell * 0.22, cy);
        ctx.moveTo(cx + cell * 0.16, cy);
        ctx.lineTo(cx + cell * 0.16, cy + cell * 0.09);
        ctx.moveTo(cx + cell * 0.22, cy);
        ctx.lineTo(cx + cell * 0.22, cy + cell * 0.09);
        ctx.stroke();
      }
    }
  }
  // Walls, drawn as thick strokes on the cell edges.
  ctx.lineCap = 'square';
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.walls[y * maze.cols + x];
      const px = BOARD.x + x * cell;
      const py = BOARD.y + y * cell;
      const wallLine = (x1, y1, x2, y2, width, colour) => {
        ctx.strokeStyle = colour;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      if (walls & WALL_NORTH) wallLine(px, py, px + cell, py, cell * 0.16, PALETTE.wall);
      if (walls & WALL_WEST) wallLine(px, py, px, py + cell, cell * 0.16, PALETTE.wall);
      if (x === maze.cols - 1 && (walls & WALL_EAST)) wallLine(px + cell, py, px + cell, py + cell, cell * 0.16, PALETTE.wall);
      if (y === maze.rows - 1 && (walls & WALL_SOUTH)) wallLine(px, py + cell, px + cell, py + cell, cell * 0.16, PALETTE.wall);
      // A locked door reads as a violet gate across the wall's gap.
      for (const dir of DIRS) {
        const door = doorAt(maze, x, y, dir.wall);
        if (!door || !door.locked) continue;
        const mx = px + cell / 2 + (dir.dx * cell) / 2;
        const my = py + cell / 2 + (dir.dy * cell) / 2;
        const horizontal = dir.dy !== 0;
        ctx.fillStyle = PALETTE.doorFrame;
        if (horizontal) ctx.fillRect(mx - cell * 0.3, my - cell * 0.1, cell * 0.6, cell * 0.2);
        else ctx.fillRect(mx - cell * 0.1, my - cell * 0.3, cell * 0.2, cell * 0.6);
        ctx.fillStyle = PALETTE.door;
        ctx.font = `700 ${Math.round(cell * 0.3)}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒', mx, my + 1);
      }
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function drawTorch(ctx, cx, cy, cell, now, seed) {
  const flicker = 0.7 + 0.3 * Math.sin(now * 7 + seed * 1.7);
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, cell * 0.55 * flicker);
  glow.addColorStop(0, 'rgba(255, 154, 61, 0.75)');
  glow.addColorStop(1, 'rgba(255, 154, 61, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cell * 0.6, cy - cell * 0.6, cell * 1.2, cell * 1.2);
  ctx.fillStyle = '#7a4a1f';
  ctx.fillRect(cx - cell * 0.05, cy, cell * 0.1, cell * 0.22);
  ctx.fillStyle = PALETTE.torch;
  ctx.beginPath();
  ctx.ellipse(cx, cy - cell * 0.1, cell * 0.1, cell * (0.16 + 0.04 * flicker), 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The dark: everything beyond the lantern's pool is hidden. The exit's beacon is
 * drawn after this, so it shines through.
 */
function drawDarkness(ctx, world, now) {
  const radius = lightRadiusCells(world) * world.cell;
  const flicker = 1 + 0.03 * Math.sin(now * 9) + 0.02 * Math.sin(now * 23);
  const off = document.createElement('canvas');
  off.width = BOARD.width;
  off.height = BOARD.height;
  const octx = off.getContext('2d');
  octx.fillStyle = PALETTE.darkness;
  octx.fillRect(0, 0, BOARD.width, BOARD.height);
  octx.globalCompositeOperation = 'destination-out';
  const cx = world.px - BOARD.x;
  const cy = world.py - BOARD.y;
  const hole = octx.createRadialGradient(cx, cy, radius * 0.25, cx, cy, radius * flicker);
  hole.addColorStop(0, 'rgba(0, 0, 0, 1)');
  hole.addColorStop(0.75, 'rgba(0, 0, 0, 0.85)');
  hole.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = hole;
  octx.beginPath();
  octx.arc(cx, cy, radius * flicker, 0, Math.PI * 2);
  octx.fill();
  ctx.drawImage(off, BOARD.x, BOARD.y);
}

/** A column of green light over the exit, visible through the dark — the way out, marked. */
function drawExitBeacon(ctx, world, now) {
  const [ex, ey] = world.maze.exit;
  const [cx, cy] = cellCentre(world, ex, ey);
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
  const top = BOARD.y + 4;
  const gradient = ctx.createLinearGradient(0, top, 0, cy);
  gradient.addColorStop(0, 'rgba(125, 255, 176, 0)');
  gradient.addColorStop(1, `rgba(125, 255, 176, ${0.28 + 0.14 * pulse})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - world.cell * 0.28, top, world.cell * 0.56, cy - top);
  ctx.fillStyle = `rgba(216, 255, 233, ${0.75 + 0.25 * pulse})`;
  ctx.beginPath();
  ctx.arc(cx, cy, world.cell * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(125, 255, 176, ${0.6 + 0.4 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, world.cell * (0.36 + 0.06 * pulse), 0, Math.PI * 2);
  ctx.stroke();
}

/** The lantern-bearer: a warm figure with a swinging lantern glow. */
function drawPlayer(ctx, world, now) {
  const radius = world.cell * 0.30;
  const glow = ctx.createRadialGradient(world.px, world.py, 2, world.px, world.py, radius * 3.2);
  glow.addColorStop(0, 'rgba(255, 217, 122, 0.5)');
  glow.addColorStop(1, 'rgba(255, 217, 122, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(world.px, world.py, radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const bob = world.moving ? Math.sin(now * 14) * radius * 0.08 : 0;
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(world.px, world.py + bob, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.playerRing;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(world.px, world.py + bob, radius, 0, Math.PI * 2);
  ctx.stroke();
  // The lantern swings at the player's side.
  const swing = Math.sin(now * 5) * 2;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(world.px + radius * 0.95, world.py + bob + swing, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1c08';
  ctx.beginPath();
  ctx.arc(world.px + radius * 0.95, world.py + bob + swing, radius * 0.34, 0, Math.PI * 2);
  ctx.globalAlpha = 0.25;
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** The side panel: stamina, carried things, and the minimap that fills in. */
function drawPanel(ctx, world, now) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  let y = PANEL.y + 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Your lantern', PANEL.x + 18, y);
  y += 26;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Light reaches ${lightRadiusCells(world).toFixed(1)} cells`, PANEL.x + 18, y);
  y += 24;
  // Stamina bar.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText('STAMINA', PANEL.x + 18, y);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.max(0, Math.round(world.stamina))}`, PANEL.x + PANEL.width - 18, y);
  ctx.textAlign = 'left';
  y += 8;
  ctx.fillStyle = '#232a3d';
  roundRect(ctx, PANEL.x + 18, y, PANEL.width - 36, 12, 6);
  ctx.fill();
  ctx.fillStyle = world.stamina > 30 ? PALETTE.exit : PALETTE.danger;
  roundRect(ctx, PANEL.x + 18, y, (PANEL.width - 36) * Math.max(0, world.stamina / STAMINA.max), 12, 6);
  ctx.fill();
  ctx.textAlign = 'left';
  y += 34;
  const row = (icon, label, value) => {
    ctx.font = `400 16px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${icon}  ${label}`, PANEL.x + 18, y);
    ctx.textAlign = 'right';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(String(value), PANEL.x + PANEL.width - 18, y);
    ctx.textAlign = 'left';
    y += 30;
  };
  row('🪙', 'Coins', world.coins);
  row('🔑', 'Keys', world.keys);
  row('🔥', 'Torches', world.torches);
  row('❤️', 'Lives', world.lives);
  y += 6;
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(PANEL.x + 18, y, PANEL.width - 36, 1);
  y += 30;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('Map — fills as you explore', PANEL.x + 18, y);
  y += 14;
  drawMinimap(ctx, world, PANEL.x + 18, y, PANEL.width - 36);
  const mapSize = PANEL.width - 36;
  y += mapSize + 22;
  ctx.font = `400 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const tips = [
    'Arrows / WASD — step through the maze',
    'Click a tile — walk there by itself',
    'Walls cost 2s and stamina. Keys open 🔒 doors.',
    'Follow the green beacon to the exit.',
  ];
  for (const tip of tips) {
    ctx.fillText(tip, PANEL.x + 18, y);
    y += 20;
  }
  void now;
}

/** The minimap: visited cells lit, the rest dark; player and (once found) exit marked. */
function drawMinimap(ctx, world, x, y, size) {
  const { maze } = world;
  const cell = size / Math.max(maze.cols, maze.rows);
  const offsetX = x + (size - cell * maze.cols) / 2;
  const offsetY = y + (size - cell * maze.rows) / 2;
  ctx.fillStyle = '#0b0e16';
  ctx.fillRect(x, y, size, size);
  for (let my = 0; my < maze.rows; my += 1) {
    for (let mx = 0; mx < maze.cols; mx += 1) {
      const px = offsetX + mx * cell;
      const py = offsetY + my * cell;
      if (!world.visited.has(`${mx},${my}`)) continue;
      ctx.fillStyle = PALETTE.minimapSeen;
      ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
    }
  }
  // Walls between visited cells, faintly.
  ctx.strokeStyle = 'rgba(120, 135, 170, 0.5)';
  ctx.lineWidth = 1;
  for (let my = 0; my < maze.rows; my += 1) {
    for (let mx = 0; mx < maze.cols; mx += 1) {
      if (!world.visited.has(`${mx},${my}`)) continue;
      const walls = maze.walls[my * maze.cols + mx];
      const px = offsetX + mx * cell;
      const py = offsetY + my * cell;
      if (walls & WALL_NORTH) line(ctx, px, py, px + cell, py);
      if (walls & WALL_WEST) line(ctx, px, py, px, py + cell);
      if (mx === maze.cols - 1 && (walls & WALL_EAST)) line(ctx, px + cell, py, px + cell, py + cell);
      if (my === maze.rows - 1 && (walls & WALL_SOUTH)) line(ctx, px, py + cell, px + cell, py + cell);
    }
  }
  if (world.exitDiscovered) {
    const [ex, ey] = maze.exit;
    ctx.fillStyle = PALETTE.minimapExit;
    ctx.beginPath();
    ctx.arc(offsetX + (ex + 0.5) * cell, offsetY + (ey + 0.5) * cell, Math.max(3, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }
  const [px, py] = playerCell(world);
  ctx.fillStyle = PALETTE.minimapPlayer;
  ctx.beginPath();
  ctx.arc(offsetX + (px + 0.5) * cell, offsetY + (py + 0.5) * cell, Math.max(3.5, cell * 0.36), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(offsetX + (px + 0.5) * cell, offsetY + (py + 0.5) * cell, Math.max(3.5, cell * 0.36), 0, Math.PI * 2);
  ctx.stroke();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** A dim veil over the board behind the overlay screens. */
function veil(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 16, 0.72)';
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
}

function overlayTitle(ctx, text, y) {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 44px ${FONT}`;
  ctx.fillText(text, BOARD.x + BOARD.width / 2, y);
}

function overlayLine(ctx, text, y, size = 18, colour = PALETTE.muted) {
  ctx.textAlign = 'center';
  ctx.fillStyle = colour;
  ctx.font = `400 ${size}px ${FONT}`;
  ctx.fillText(text, BOARD.x + BOARD.width / 2, y);
}

function drawTitleScreen(ctx, world, now) {
  veil(ctx);
  const cx = BOARD.x + BOARD.width / 2;
  const bob = Math.sin(now * 2) * 4;
  ctx.font = '64px serif';
  ctx.textAlign = 'center';
  ctx.fillText('🏮', cx, 250 + bob);
  overlayTitle(ctx, 'LANTERN MAZE', 330);
  overlayLine(ctx, 'A maze you can only see by lantern-light. Find the green beacon.', 372, 19, PALETTE.text);
  overlayLine(ctx, 'Every level is a new maze — bigger, darker, more locked doors.', 402);
  overlayLine(ctx, 'Coins add score · torches widen your light · keys open locked doors', 430);
  overlayLine(ctx, 'Bumping a wall costs 2 seconds and stamina. Mind the dead ends.', 458);
  const pulse = 0.6 + 0.4 * Math.sin(now * 3);
  ctx.fillStyle = `rgba(255, 217, 122, ${pulse})`;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('Press Enter or click to begin', cx, 540);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `400 15px ${FONT}`;
  ctx.fillText('Arrows / WASD to step · click a tile to walk there · R to restart', cx, 580);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(`Best score: ${world.best}`, cx, 620);
  }
  ctx.textAlign = 'left';
}

function drawLevelScreen(ctx, world) {
  veil(ctx);
  overlayTitle(ctx, `Level ${world.level} complete!`, 300);
  overlayLine(ctx, `Exit reached in ${formatTime(world.levelTimeSeconds)} · ${world.moves} moves so far`, 350, 19, PALETTE.text);
  overlayLine(ctx, `Time bonus +${world.levelBonus} · exit +${SCORING.exitPoints}`, 382);
  overlayLine(ctx, `Score: ${world.score}`, 414, 20, PALETTE.exit);
  ctx.fillStyle = PALETTE.player;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Press Enter for the next maze', BOARD.x + BOARD.width / 2, 500);
  ctx.textAlign = 'left';
}

function drawOverScreen(ctx, world) {
  veil(ctx);
  overlayTitle(ctx, 'The lantern went out…', 300);
  overlayLine(ctx, `You reached level ${world.level} · score ${world.score}`, 350, 19, PALETTE.text);
  overlayLine(ctx, 'The maze keeps its secrets — for now.', 382);
  ctx.fillStyle = PALETTE.player;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Press Enter to try again', BOARD.x + BOARD.width / 2, 480);
  ctx.textAlign = 'left';
}

function drawWinScreen(ctx, world) {
  veil(ctx);
  ctx.font = '64px serif';
  ctx.textAlign = 'center';
  ctx.fillText('🌅', BOARD.x + BOARD.width / 2, 250);
  overlayTitle(ctx, 'You found every exit!', 330);
  overlayLine(ctx, 'Five mazes, five beacons — the lantern never went out.', 372, 19, PALETTE.text);
  overlayLine(ctx, `Final score ${world.score} · ${formatTime(world.timeSeconds)} · ${world.moves} moves · ${world.coins} coins`, 404, 18, PALETTE.exit);
  ctx.fillStyle = PALETTE.player;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('Press Enter to play again', BOARD.x + BOARD.width / 2, 490);
  ctx.textAlign = 'left';
}
