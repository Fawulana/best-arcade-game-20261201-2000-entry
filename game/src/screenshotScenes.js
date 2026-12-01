// The screenshot scenes behind ?shot=start|play|frenzy|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (hold a firing
// range from the nearest enemy, dodge incoming bullets and anything too close), so the frame is
// what a real game looks like and the same seed always gives the same frame. The end scene uses
// a reckless pilot that never fires and flies into the swarm, so it is caught out and the game
// ends, as a hurried player is.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 26;
const FRENZY_SECONDS = 85;
const END_LIMIT_SECONDS = 600;

/** How far the pilot tries to stay from its target while firing. */
const HOLD_RANGE = 210;
/** How close an enemy bullet or enemy must be before the pilot dodges it. */
const DODGE_BULLET = 130;
const DODGE_ENEMY = 80;

/** Steer the ship: hold range on the nearest enemy, dodge bullets and close enemies. */
function autopilot(state, reckless) {
  const player = state.player;
  let steerX = 0;
  let steerY = 0;
  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    if (d < nearestDist) {
      nearestDist = d;
      nearest = enemy;
    }
  }
  if (nearest !== null) {
    const dx = (nearest.x - player.x) / nearestDist;
    const dy = (nearest.y - player.y) / nearestDist;
    // Reckless: fly straight into the swarm. Careful: hold the firing range.
    const dir = reckless ? 1 : nearestDist > HOLD_RANGE ? 1 : -1;
    steerX += dx * dir;
    steerY += dy * dir;
  }
  if (!reckless) {
    for (const bullet of state.enemyBullets) {
      const d = Math.hypot(bullet.x - player.x, bullet.y - player.y);
      if (d < DODGE_BULLET && d > 0.01) {
        const weight = (DODGE_BULLET - d) / 60;
        steerX += ((player.x - bullet.x) / d) * weight;
        steerY += ((player.y - bullet.y) / d) * weight;
      }
    }
    for (const enemy of state.enemies) {
      const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (d < DODGE_ENEMY && d > 0.01) {
        steerX += ((player.x - enemy.x) / d) * 1.6;
        steerY += ((player.y - enemy.y) / d) * 1.6;
      }
    }
  }
  const length = Math.hypot(steerX, steerY);
  const steer = length > 0.01 ? { x: steerX / length, y: steerY / length } : { x: 0, y: 0 };
  const aim = nearest !== null ? { x: nearest.x, y: nearest.y } : { x: FIELD.width / 2, y: FIELD.height / 2 };
  let dash = false;
  if (!reckless) {
    for (const bullet of state.enemyBullets) {
      if (Math.hypot(bullet.x - player.x, bullet.y - player.y) < 55) {
        dash = true;
        break;
      }
    }
  }
  return { steer, aim, firing: !reckless, dash };
}

/**
 * Set `world` to the named scene (start, play, frenzy or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'frenzy' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { steer: { x: 0, y: 0 }, aim: { x: 640, y: 300 }, firing: false, dash: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'frenzy' ? FRENZY_SECONDS : PLAY_SECONDS;
  const reckless = name === 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, reckless), false);
    if (events & EVENT_OVER) break;
  }
  // A play shot must show the fight, not the lull between waves: keep playing (up to 30 s more)
  // until the arena is busy — at least six hostiles live and the wave still running.
  if (!reckless && world.state.lives > 0) {
    for (let extra = 0; extra < 30 / STEP; extra += 1) {
      if (world.state.waveState === 'active' && world.state.enemies.length >= 6) break;
      const events = world.step(STEP, autopilot(world.state, reckless), false);
      if (events & EVENT_OVER) break;
    }
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
