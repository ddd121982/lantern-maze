// Lantern Maze — every tuning number and colour in one place.
// The play area is a fixed 1280x800 logical canvas; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The maze board's rectangle inside the canvas; the side panel holds the HUD and minimap. */
export const BOARD = { x: 24, y: 84, width: 872, height: 692 };
export const PANEL = { x: 920, y: 84, width: 336, height: 692 };

/** How many cells a step moves the lantern-bearer, and how fast the slide between cells is. */
export const PLAYER = {
  /** Cells per second while a direction (or a click path) is held. */
  cellsPerSecond: 7,
  /** Pixels the lantern-bearer is drawn across, relative to a cell. */
  radiusRatio: 0.30,
};

export const LIVES = 3;

/** Stamina: bumping a wall costs stamina and adds seconds; coins restore a little. */
export const STAMINA = {
  max: 100,
  bumpCost: 8,
  bumpTimePenaltySeconds: 2,
  coinRestore: 6,
  torchRestore: 20,
};

/** Light: the lantern's radius in cells, and how much each torch widens it. */
export const LANTERN = {
  baseRadiusCells: 3.2,
  torchBonusCells: 0.7,
  maxRadiusCells: 6.0,
};

/** One row per level: maze size in cells, and how many of each thing the maze hides. */
export const LEVELS = [
  { cols: 11, rows: 9,  coins: 6, torches: 2, keys: 1, doors: 1, loops: 3 },
  { cols: 13, rows: 11, coins: 8, torches: 2, keys: 1, doors: 1, loops: 5 },
  { cols: 15, rows: 11, coins: 10, torches: 3, keys: 2, doors: 2, loops: 7 },
  { cols: 17, rows: 13, coins: 12, torches: 3, keys: 2, doors: 2, loops: 9 },
  { cols: 19, rows: 13, coins: 14, torches: 3, keys: 2, doors: 3, loops: 12 },
];

/** Points for reaching the exit, plus a time bonus per second left under par. */
export const SCORING = {
  exitPoints: 100,
  coinPoints: 10,
  torchPoints: 15,
  keyPoints: 5,
  parSecondsPerLevel: 75,
  timeBonusPerSecond: 2,
};

export const PALETTE = {
  backdrop: '#0d0f14',
  board: '#141824',
  floor: '#1d2334',
  floorAlt: '#1a1f2e',
  wall: '#3a4a6b',
  wallTop: '#4d5f86',
  wallEdge: '#232c44',
  player: '#ffd97a',
  playerRing: '#fff3c4',
  exit: '#7dffb0',
  exitCore: '#d8ffe9',
  coin: '#f2c94c',
  torch: '#ff9a3d',
  key: '#8fd0ff',
  door: '#b07dff',
  doorFrame: '#6b4fa8',
  text: '#eef1f5',
  muted: '#8b93a3',
  dim: '#5a6274',
  danger: '#e5534b',
  panel: '#171c29',
  panelEdge: '#2a3040',
  minimapWall: '#39415a',
  minimapFloor: '#232a3d',
  minimapSeen: '#4a5878',
  minimapPlayer: '#ffd97a',
  minimapExit: '#7dffb0',
  darkness: 'rgba(4, 6, 12, 0.96)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-maze.best';

/** Screen names, shared by world, render and shots. */
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_LEVEL = 'level';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';
