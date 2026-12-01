// VOIDPULSE — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical arena; the renderer scales it to the window, so no
// rule below depends on the screen size. All speeds are in logical pixels per second.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  accel: 2600,
  maxSpeed: 340,
  drag: 4.2,
  fireInterval: 0.16,
  bulletSpeed: 720,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.1,
  invulnerableAfterHit: 2.0,
};

export const LIVES = 3;

/** Seconds a kill keeps the combo alive; each kill inside the window raises the multiplier. */
export const COMBO = { window: 3.0, maxMultiplier: 8 };

export const ENEMY = {
  // Drifter: a triangle that steers straight at the ship.
  drifter: { radius: 18, speed: 110, hp: 1, score: 100, color: '#ff5d73' },
  // Weaver: a diamond that strafes in a sine wave and fires aimed shots.
  weaver: { radius: 16, speed: 90, hp: 2, score: 150, color: '#c77dff', shootInterval: 2.4 },
  // Splitter: a hexagon that breaks into two minis when destroyed.
  splitter: { radius: 24, speed: 70, hp: 3, score: 200, color: '#ffb703' },
  mini: { radius: 11, speed: 190, hp: 1, score: 50, color: '#ffb703' },
  // Elite: a big octagon that appears on every 5th wave and fires radial bursts.
  elite: { radius: 42, speed: 55, hp: 14, score: 1000, color: '#ff2e63', shootInterval: 1.8 },
};

export const BULLET = {
  playerRadius: 5,
  enemyRadius: 6,
  enemySpeed: 260,
};

/** A wave spawns this many enemies, plus three more per wave, trickled in over time. */
export const WAVE = { baseCount: 8, perWave: 3, spawnInterval: 0.55, clearBonus: 250 };

export const PICKUP = {
  dropChance: 0.14,
  radius: 13,
  lifetime: 9,
  types: ['shield', 'overcharge'],
};

/** Particle and floating-text budgets; the pools are allocated once, at boot. */
export const FX = { maxParticles: 320, maxFloaters: 24, shakeDecay: 26 };

export const PALETTE = {
  backdrop: '#070312',
  grid: '#1b1040',
  gridBright: '#2a1a66',
  player: '#4df3ff',
  playerCore: '#eafcff',
  bullet: '#aefcff',
  enemyBullet: '#ff7ad9',
  shield: '#7dff9e',
  overcharge: '#ffe14d',
  text: '#f2f0ff',
  muted: '#9d94c9',
  danger: '#ff2e63',
  panel: '#120a2e',
};

export const FONT = '"Orbitron", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'voidpulse.best';
