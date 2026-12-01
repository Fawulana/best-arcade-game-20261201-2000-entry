// The simulation: one fixed-step update of the whole arena. It owns the player, the enemies, the
// bullets, the pickups, the particles and the wave flow, and nothing else — it never draws, never
// touches the DOM and never reads the clock, so the same seed and the same inputs always give the
// same game. Every frame the loop calls step() once per 1/60 s and reads the events it returns.

import { BULLET, COMBO, ENEMY, FIELD, FX, LIVES, PICKUP, PLAYER, WAVE } from './config.js';
import { pick, range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_SHOT = 1;
export const EVENT_EXPLODE = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_PICKUP = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_DASH = 64;
export const EVENT_GRAZE = 128;

const TWO_PI = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const state = {
    time: 0,
    score: 0,
    wave: 1,
    lives: LIVES,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    multiplier: 1,
    waveState: 'intro', // 'intro' | 'active' | 'clear'
    waveTimer: 0,
    spawned: 0,
    toSpawn: 0,
    spawnTimer: 0,
    shake: 0,
    flash: 0,
    player: null,
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    pickups: [],
    particles: [],
    floaters: [],
    stars: [],
  };

  function resetStars() {
    state.stars = [];
    for (let i = 0; i < 110; i += 1) {
      state.stars.push({
        x: random() * FIELD.width,
        y: random() * FIELD.height,
        size: 0.6 + random() * 1.8,
        phase: random() * TWO_PI,
        speed: 0.4 + random() * 1.2,
      });
    }
  }

  function resetPlayer() {
    state.player = {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 120,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fireCooldown: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnerable: 0,
      shield: false,
      overcharge: 0,
    };
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.wave = 1;
    state.lives = LIVES;
    state.kills = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.waveState = 'intro';
    state.waveTimer = 1.2;
    state.spawned = 0;
    state.toSpawn = 0;
    state.spawnTimer = 0;
    state.shake = 0;
    state.flash = 0;
    state.enemies = [];
    state.playerBullets = [];
    state.enemyBullets = [];
    state.pickups = [];
    state.particles = [];
    state.floaters = [];
    resetStars();
    resetPlayer();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length >= FX.maxParticles) state.particles.shift();
      const angle = random() * TWO_PI;
      const power = speed * (0.3 + random() * 0.7);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * power,
        vy: Math.sin(angle) * power,
        life: 0.35 + random() * 0.45,
        maxLife: 0.8,
        size: 1.5 + random() * 3,
        color,
      });
    }
  }

  function floater(x, y, text, color) {
    if (state.floaters.length >= FX.maxFloaters) state.floaters.shift();
    state.floaters.push({ x, y, text, life: 1.0, color });
  }

  function addScore(base, x, y) {
    const gained = base * state.multiplier;
    state.score += gained;
    floater(x, y, `+${gained}`, state.multiplier > 1 ? '#ffe14d' : '#f2f0ff');
    return gained;
  }

  function raiseCombo() {
    state.combo += 1;
    state.comboTimer = COMBO.window;
    state.multiplier = Math.min(state.combo, COMBO.maxMultiplier);
  }

  function spawnEdgePoint() {
    // A point on the arena edge, at least 260 px from the ship so nothing spawns on top of it.
    for (let tries = 0; tries < 12; tries += 1) {
      const side = Math.floor(random() * 4);
      let x = 0;
      let y = 0;
      if (side === 0) { x = random() * FIELD.width; y = 24; }
      else if (side === 1) { x = random() * FIELD.width; y = FIELD.height - 24; }
      else if (side === 2) { x = 24; y = random() * FIELD.height; }
      else { x = FIELD.width - 24; y = random() * FIELD.height; }
      if (dist2(x, y, state.player.x, state.player.y) > 260 * 260) return { x, y };
    }
    return { x: 40, y: 40 };
  }

  function spawnEnemy(kind) {
    const spec = ENEMY[kind];
    const at = spawnEdgePoint();
    state.enemies.push({
      kind,
      x: at.x,
      y: at.y,
      vx: 0,
      vy: 0,
      hp: spec.hp,
      radius: spec.radius,
      score: spec.score,
      color: spec.color,
      shootTimer: range(random, 1.0, spec.shootInterval ?? 2.4),
      phase: random() * TWO_PI,
      angle: 0,
      spawnAge: 0,
    });
  }

  function beginWave() {
    state.toSpawn = WAVE.baseCount + WAVE.perWave * state.wave;
    state.spawned = 0;
    state.spawnTimer = 0.4;
    state.waveState = 'active';
    if (state.wave % 5 === 0) {
      spawnEnemy('elite');
      state.spawned += 1;
      floater(FIELD.width / 2, 200, 'ELITE INBOUND', '#ff2e63');
    }
  }

  function pickKind() {
    const wave = state.wave;
    const roll = random();
    if (wave >= 4 && roll < 0.2) return 'splitter';
    if (wave >= 2 && roll < 0.45) return 'weaver';
    return 'drifter';
  }

  function killEnemy(index, events) {
    const enemy = state.enemies[index];
    state.enemies.splice(index, 1);
    state.kills += 1;
    raiseCombo();
    addScore(enemy.score, enemy.x, enemy.y);
    burst(enemy.x, enemy.y, enemy.color, enemy.kind === 'elite' ? 42 : 18, 260);
    state.shake = Math.min(14, state.shake + (enemy.kind === 'elite' ? 10 : 3));
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const mini = ENEMY.mini;
        state.enemies.push({
          kind: 'mini',
          x: enemy.x + (i === 0 ? -14 : 14),
          y: enemy.y,
          vx: (i === 0 ? -1 : 1) * 140,
          vy: -60,
          hp: mini.hp,
          radius: mini.radius,
          score: mini.score,
          color: mini.color,
          shootTimer: 0,
          phase: random() * TWO_PI,
          angle: 0,
          spawnAge: 0,
        });
      }
    } else if (random() < PICKUP.dropChance) {
      state.pickups.push({
        kind: pick(random, PICKUP.types),
        x: enemy.x,
        y: enemy.y,
        vx: range(random, -30, 30),
        vy: range(random, -30, 30),
        life: PICKUP.lifetime,
      });
    }
    return events | EVENT_EXPLODE;
  }

  function hurtPlayer(events) {
    const player = state.player;
    if (player.invulnerable > 0 || player.dashTimer > 0) return events;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1.2;
      burst(player.x, player.y, '#7dff9e', 24, 300);
      floater(player.x, player.y - 30, 'SHIELD DOWN', '#7dff9e');
      return events | EVENT_HIT;
    }
    state.lives -= 1;
    state.combo = 0;
    state.multiplier = 1;
    state.comboTimer = 0;
    player.invulnerable = PLAYER.invulnerableAfterHit;
    state.shake = 18;
    state.flash = 0.35;
    burst(player.x, player.y, '#4df3ff', 36, 340);
    if (state.lives <= 0) return events | EVENT_HIT | EVENT_OVER;
    return events | EVENT_HIT;
  }

  function stepPlayer(dt, input, events) {
    const player = state.player;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.fireCooldown > 0) player.fireCooldown -= dt;
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.overcharge > 0) player.overcharge -= dt;

    // Aim follows the mouse; the ship's nose points at the crosshair.
    player.angle = Math.atan2(input.aim.y - player.y, input.aim.x - player.x);

    if (input.dash && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      const dir = input.steer.x !== 0 || input.steer.y !== 0
        ? input.steer
        : { x: Math.cos(player.angle), y: Math.sin(player.angle) };
      player.vx = dir.x * PLAYER.dashSpeed;
      player.vy = dir.y * PLAYER.dashSpeed;
      player.dashTimer = PLAYER.dashTime;
      player.dashCooldown = PLAYER.dashCooldown;
      events |= EVENT_DASH;
    }

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
    } else {
      player.vx += input.steer.x * PLAYER.accel * dt;
      player.vy += input.steer.y * PLAYER.accel * dt;
      const drag = Math.exp(-PLAYER.drag * dt);
      player.vx *= drag;
      player.vy *= drag;
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > PLAYER.maxSpeed) {
        player.vx = (player.vx / speed) * PLAYER.maxSpeed;
        player.vy = (player.vy / speed) * PLAYER.maxSpeed;
      }
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(PLAYER.radius, Math.min(FIELD.width - PLAYER.radius, player.x));
    player.y = Math.max(PLAYER.radius, Math.min(FIELD.height - PLAYER.radius, player.y));

    if (input.firing && player.fireCooldown <= 0) {
      const interval = player.overcharge > 0 ? PLAYER.fireInterval / 2 : PLAYER.fireInterval;
      player.fireCooldown = interval;
      const spread = player.overcharge > 0 ? 0.09 : 0;
      const a = player.angle + (random() - 0.5) * spread;
      state.playerBullets.push({
        x: player.x + Math.cos(a) * (PLAYER.radius + 6),
        y: player.y + Math.sin(a) * (PLAYER.radius + 6),
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        life: 1.1,
      });
      events |= EVENT_SHOT;
    }
    return events;
  }

  function stepEnemies(dt, events) {
    const player = state.player;
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = state.enemies[i];
      enemy.spawnAge += dt;
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      const spec = ENEMY[enemy.kind];
      if (enemy.kind === 'drifter' || enemy.kind === 'splitter' || enemy.kind === 'mini') {
        const speed = spec.speed * (1 + 0.04 * (state.wave - 1));
        enemy.vx += (dx / d) * speed * 2.4 * dt;
        enemy.vy += (dy / d) * speed * 2.4 * dt;
        const es = Math.hypot(enemy.vx, enemy.vy);
        if (es > speed) {
          enemy.vx = (enemy.vx / es) * speed;
          enemy.vy = (enemy.vy / es) * speed;
        }
        enemy.angle = Math.atan2(enemy.vy, enemy.vx);
      } else if (enemy.kind === 'weaver') {
        const speed = spec.speed;
        const wobble = Math.sin(state.time * 2.2 + enemy.phase) * 140;
        enemy.vx = (dx / d) * speed + (-dy / d) * wobble;
        enemy.vy = (dy / d) * speed + (dx / d) * wobble;
        enemy.angle = Math.atan2(dy, dx);
        enemy.shootTimer -= dt;
        if (enemy.shootTimer <= 0 && enemy.spawnAge > 0.8) {
          enemy.shootTimer = spec.shootInterval * range(random, 0.85, 1.2);
          state.enemyBullets.push({
            x: enemy.x,
            y: enemy.y,
            vx: (dx / d) * BULLET.enemySpeed,
            vy: (dy / d) * BULLET.enemySpeed,
            life: 4,
            grazed: false,
          });
        }
      } else if (enemy.kind === 'elite') {
        const speed = spec.speed;
        enemy.vx = (dx / d) * speed;
        enemy.vy = (dy / d) * speed;
        enemy.angle += dt * 0.6;
        enemy.shootTimer -= dt;
        if (enemy.shootTimer <= 0 && enemy.spawnAge > 1) {
          enemy.shootTimer = spec.shootInterval;
          for (let k = 0; k < 10; k += 1) {
            const a = (k / 10) * TWO_PI + enemy.angle;
            state.enemyBullets.push({
              x: enemy.x,
              y: enemy.y,
              vx: Math.cos(a) * BULLET.enemySpeed * 0.8,
              vy: Math.sin(a) * BULLET.enemySpeed * 0.8,
              life: 4,
              grazed: false,
            });
          }
          state.shake = Math.min(14, state.shake + 4);
        }
      }
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      // Soft bounce off the arena walls.
      if (enemy.x < enemy.radius) { enemy.x = enemy.radius; enemy.vx = Math.abs(enemy.vx); }
      if (enemy.x > FIELD.width - enemy.radius) { enemy.x = FIELD.width - enemy.radius; enemy.vx = -Math.abs(enemy.vx); }
      if (enemy.y < enemy.radius) { enemy.y = enemy.radius; enemy.vy = Math.abs(enemy.vy); }
      if (enemy.y > FIELD.height - enemy.radius) { enemy.y = FIELD.height - enemy.radius; enemy.vy = -Math.abs(enemy.vy); }

      // Touching the ship hurts, once the spawn grace has passed.
      if (enemy.spawnAge > 0.5 && dist2(enemy.x, enemy.y, player.x, player.y) < (enemy.radius + PLAYER.radius) * (enemy.radius + PLAYER.radius)) {
        events = hurtPlayer(events);
        // The enemy that rammed the ship is destroyed too, so a death is always readable.
        events = killEnemy(i, events);
        if (events & EVENT_OVER) return events;
      }
    }
    return events;
  }

  function stepBullets(dt, events) {
    for (let i = state.playerBullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.playerBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      let dead = bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20;
      if (!dead) {
        for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
          const enemy = state.enemies[j];
          if (dist2(bullet.x, bullet.y, enemy.x, enemy.y) < (enemy.radius + BULLET.playerRadius) * (enemy.radius + BULLET.playerRadius)) {
            enemy.hp -= 1;
            dead = true;
            burst(bullet.x, bullet.y, '#aefcff', 4, 160);
            if (enemy.hp <= 0) events = killEnemy(j, events);
            break;
          }
        }
      }
      if (dead) state.playerBullets.splice(i, 1);
    }

    const player = state.player;
    for (let i = state.enemyBullets.length - 1; i >= 0; i -= 1) {
      const bullet = state.enemyBullets[i];
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      let dead = bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20;
      if (!dead) {
        const rr = (BULLET.enemyRadius + PLAYER.radius);
        if (dist2(bullet.x, bullet.y, player.x, player.y) < rr * rr) {
          dead = true;
          events = hurtPlayer(events);
          if (events & EVENT_OVER) return events;
        } else if (!bullet.grazed && dist2(bullet.x, bullet.y, player.x, player.y) < 52 * 52) {
          // A near miss pays for the risk: +25 and a graze floater.
          bullet.grazed = true;
          state.score += 25;
          floater(player.x, player.y - 26, 'GRAZE +25', '#ff7ad9');
          events |= EVENT_GRAZE;
        }
      }
      if (dead) state.enemyBullets.splice(i, 1);
    }
    return events;
  }

  function stepPickups(dt) {
    const player = state.player;
    for (let i = state.pickups.length - 1; i >= 0; i -= 1) {
      const pickup = state.pickups[i];
      pickup.life -= dt;
      pickup.x += pickup.vx * dt;
      pickup.y += pickup.vy * dt;
      pickup.vx *= 0.98;
      pickup.vy *= 0.98;
      if (pickup.life <= 0) {
        state.pickups.splice(i, 1);
        continue;
      }
      if (dist2(pickup.x, pickup.y, player.x, player.y) < (PICKUP.radius + PLAYER.radius) * (PICKUP.radius + PLAYER.radius)) {
        if (pickup.kind === 'shield') {
          player.shield = true;
          floater(player.x, player.y - 30, 'SHIELD UP', '#7dff9e');
        } else {
          player.overcharge = 8;
          floater(player.x, player.y - 30, 'OVERCHARGE!', '#ffe14d');
        }
        state.pickups.splice(i, 1);
      }
    }
  }

  function stepFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
    state.shake = Math.max(0, state.shake - FX.shakeDecay * dt);
    state.flash = Math.max(0, state.flash - dt * 1.4);
  }

  function stepWaves(dt, events) {
    if (state.waveState === 'intro') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) beginWave();
      return events;
    }
    if (state.waveState === 'clear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.wave += 1;
        state.waveState = 'intro';
        state.waveTimer = 1.2;
      }
      return events;
    }
    // Active: trickle the wave's enemies in, then wait for the arena to empty.
    if (state.spawned < state.toSpawn) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = WAVE.spawnInterval * range(random, 0.7, 1.3);
        spawnEnemy(pickKind());
        state.spawned += 1;
      }
    } else if (state.enemies.length === 0) {
      const bonus = WAVE.clearBonus * state.wave;
      state.score += bonus;
      floater(FIELD.width / 2, FIELD.height / 2 - 60, `WAVE ${state.wave} CLEAR  +${bonus}`, '#7dff9e');
      state.waveState = 'clear';
      state.waveTimer = 2.0;
      return events | EVENT_WAVE_CLEAR;
    }
    return events;
  }

  /** Advance the arena by `dt` seconds. `input` carries steer/aim/firing/dash for this step. */
  function step(dt, input, attract) {
    state.time += dt;
    if (attract) {
      // Title-screen backdrop: a few drifters wander the arena, nothing can hurt anyone.
      if (state.enemies.length < 6 && random() < dt * 0.8) spawnEnemy('drifter');
      for (const enemy of state.enemies) {
        enemy.x += Math.cos(enemy.phase + state.time * 0.4) * 30 * dt;
        enemy.y += Math.sin(enemy.phase + state.time * 0.3) * 30 * dt;
        enemy.angle += dt * 0.5;
      }
      stepFx(dt);
      return EVENT_NONE;
    }

    let events = EVENT_NONE;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
    events = stepPlayer(dt, input, events);
    events = stepEnemies(dt, events);
    if (events & EVENT_OVER) return events;
    events = stepBullets(dt, events);
    if (events & EVENT_OVER) return events;
    stepPickups(dt);
    events = stepWaves(dt, events);
    stepFx(dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
