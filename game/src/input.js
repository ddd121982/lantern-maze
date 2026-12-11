// Input: keyboard (arrows / WASD) and mouse (click a tile to walk there).
// Keys repeat through the browser, so a held key keeps stepping; a click queues a
// path the world walks on its own. The canvas is scaled to the window, so mouse
// points are mapped back into the game's logical coordinates first.

import { BOARD, FIELD } from './config.js';
import { cellAtPixel, directionForKey, walkTo } from './world.js';

/** The direction currently held, as [dx, dy, wall], or null. */
export function createInput(canvas, world, onAction) {
  const input = {
    held: null,
    heldCodes: new Set(),
  };

  const updateHeld = () => {
    input.held = null;
    for (const code of input.heldCodes) {
      const dir = directionForKey(code);
      if (dir) {
        input.held = dir;
        break;
      }
    }
  };

  window.addEventListener('keydown', (event) => {
    const dir = directionForKey(event.code);
    if (dir) {
      event.preventDefault();
      input.heldCodes.add(event.code);
      updateHeld();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      onAction('confirm');
    } else if (event.code === 'KeyR') {
      onAction('restart');
    }
  });
  window.addEventListener('keyup', (event) => {
    input.heldCodes.delete(event.code);
    updateHeld();
  });
  window.addEventListener('blur', () => {
    input.heldCodes.clear();
    input.held = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = FIELD.width / rect.width;
    const scaleY = FIELD.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    if (px >= BOARD.x && px < BOARD.x + BOARD.width && py >= BOARD.y && py < BOARD.y + BOARD.height) {
      const cell = cellAtPixel(world, px, py);
      if (cell) walkTo(world, cell[0], cell[1]);
    } else {
      onAction('confirm');
    }
  });

  return input;
}
