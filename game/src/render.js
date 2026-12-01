// The renderer: everything the player sees, painted on one canvas from the world's state. It
// never mutates the world and never reads the clock — twinkle and shake are functions of the
// world's own time, so the same state always paints the same frame. The HUD is drawn big and
// high-contrast on purpose: score across the top, lives as ship icons top-left, wave top-right.

import { FIELD, FONT, PALETTE, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TWO_PI = Math.PI * 2;

function polygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * TWO_PI;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function neonShape(ctx, x, y, radius, sides, rotation, color, fill) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = fill ?? color;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = 0.25;
  polygon(ctx, x, y, radius * 1.35, sides, rotation);
  ctx.stroke();
  ctx.globalAlpha = 1;
  polygon(ctx, x, y, radius, sides, rotation);
  if (fill) ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, x, y, angle, radius, color, core) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = core;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(radius * 1.25, 0);
  ctx.lineTo(-radius * 0.8, radius * 0.75);
  ctx.lineTo(-radius * 0.35, 0);
  ctx.lineTo(-radius * 0.8, -radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawText(ctx, text, x, y, size, color, align = 'center', weight = 700) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawBackground(ctx, state) {
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Perspective grid floor: faint lines that converge toward the horizon glow.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = 0; y <= FIELD.height; y += 80) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();

  // Arena border, brighter than the grid, so the play space reads at a glance.
  ctx.strokeStyle = PALETTE.gridBright;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, FIELD.width - 12, FIELD.height - 12);

  // Twinkling stars, seeded in the world.
  for (const star of state.stars) {
    const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(state.time * star.speed + star.phase));
    ctx.globalAlpha = twinkle * 0.8;
    ctx.fillStyle = '#cfc8ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawEnemies(ctx, state) {
  for (const enemy of state.enemies) {
    const spawnPop = Math.min(1, enemy.spawnAge * 4);
    const radius = enemy.radius * (0.4 + 0.6 * spawnPop);
    ctx.globalAlpha = spawnPop;
    if (enemy.kind === 'drifter' || enemy.kind === 'mini') {
      neonShape(ctx, enemy.x, enemy.y, radius, 3, enemy.angle, enemy.color);
    } else if (enemy.kind === 'weaver') {
      neonShape(ctx, enemy.x, enemy.y, radius, 4, enemy.angle + Math.PI / 4, enemy.color);
    } else if (enemy.kind === 'splitter') {
      neonShape(ctx, enemy.x, enemy.y, radius, 6, enemy.angle, enemy.color);
    } else if (enemy.kind === 'elite') {
      neonShape(ctx, enemy.x, enemy.y, radius, 8, enemy.angle, enemy.color);
      neonShape(ctx, enemy.x, enemy.y, radius * 0.55, 8, -enemy.angle * 1.6, '#ffffff');
    }
    // Health pips over anything tougher than one hit.
    if (enemy.hp > 1) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < enemy.hp; i += 1) {
        ctx.fillRect(enemy.x - (enemy.hp * 7) / 2 + i * 7, enemy.y - enemy.radius - 12, 5, 3);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function drawBullets(ctx, state) {
  ctx.save();
  ctx.shadowColor = PALETTE.bullet;
  ctx.shadowBlur = 10;
  ctx.fillStyle = PALETTE.bullet;
  for (const bullet of state.playerBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 5, 0, TWO_PI);
    ctx.fill();
  }
  ctx.shadowColor = PALETTE.enemyBullet;
  ctx.fillStyle = PALETTE.enemyBullet;
  for (const bullet of state.enemyBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 6, 0, TWO_PI);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 11, 0, TWO_PI);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPickups(ctx, state) {
  for (const pickup of state.pickups) {
    const blink = pickup.life < 3 ? (Math.sin(state.time * 12) > 0 ? 1 : 0.25) : 1;
    ctx.globalAlpha = blink;
    const color = pickup.kind === 'shield' ? PALETTE.shield : PALETTE.overcharge;
    neonShape(ctx, pickup.x, pickup.y, 13, 6, state.time * 1.5, color);
    drawText(ctx, pickup.kind === 'shield' ? 'S' : 'X', pickup.x, pickup.y, 13, '#070312', 'center', 800);
    ctx.globalAlpha = 1;
  }
}

function drawFx(ctx, state) {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
  for (const floater of state.floaters) {
    ctx.globalAlpha = Math.min(1, floater.life * 1.4);
    drawText(ctx, floater.text, floater.x, floater.y, 18, floater.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
}

function drawLives(ctx, lives) {
  drawText(ctx, 'SHIPS', 28, 30, 13, PALETTE.muted, 'left', 700);
  for (let i = 0; i < lives; i += 1) {
    drawShip(ctx, 44 + i * 34, 56, -Math.PI / 2, 11, PALETTE.player, PALETTE.playerCore);
  }
}

function drawHud(ctx, state, best) {
  // Score, big and centred across the top — the first thing a screenshot must show.
  drawText(ctx, `SCORE ${String(state.score).padStart(6, '0')}`, FIELD.width / 2, 30, 30, PALETTE.text, 'center', 800);
  drawText(ctx, `BEST ${String(Math.max(best, state.score)).padStart(6, '0')}`, FIELD.width / 2, 56, 12, PALETTE.muted, 'center', 600);
  drawLives(ctx, state.lives);
  // Wave, top-right.
  drawText(ctx, `WAVE ${state.wave}`, FIELD.width - 28, 30, 22, PALETTE.text, 'right', 800);
  drawText(ctx, `KILLS ${state.kills}`, FIELD.width - 28, 56, 12, PALETTE.muted, 'right', 600);
  // Combo meter under the score while it lives.
  if (state.multiplier > 1) {
    const width = 220;
    const frac = state.comboTimer / 3;
    ctx.fillStyle = '#241a4d';
    ctx.fillRect(FIELD.width / 2 - width / 2, 74, width, 8);
    ctx.fillStyle = PALETTE.overcharge;
    ctx.fillRect(FIELD.width / 2 - width / 2, 74, width * frac, 8);
    drawText(ctx, `COMBO x${state.multiplier}`, FIELD.width / 2, 96, 16, PALETTE.overcharge, 'center', 800);
  }
  // Dash readiness, bottom-left; shield / overcharge timers, bottom-right.
  const dashReady = state.player.dashCooldown <= 0;
  ctx.globalAlpha = dashReady ? 1 : 0.35;
  drawText(ctx, dashReady ? 'DASH READY  [SHIFT]' : 'DASH …', 28, FIELD.height - 26, 13, PALETTE.muted, 'left', 700);
  ctx.globalAlpha = 1;
  const statuses = [];
  if (state.player.shield) statuses.push('SHIELD');
  if (state.player.overcharge > 0) statuses.push(`OVERCHARGE ${Math.ceil(state.player.overcharge)}s`);
  if (statuses.length > 0) drawText(ctx, statuses.join('  ·  '), FIELD.width - 28, FIELD.height - 26, 13, PALETTE.shield, 'right', 700);
}

function drawCrosshair(ctx, aim) {
  ctx.save();
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 10, 0, TWO_PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 15, aim.y);
  ctx.lineTo(aim.x - 6, aim.y);
  ctx.moveTo(aim.x + 6, aim.y);
  ctx.lineTo(aim.x + 15, aim.y);
  ctx.moveTo(aim.x, aim.y - 15);
  ctx.lineTo(aim.x, aim.y - 6);
  ctx.moveTo(aim.x, aim.y + 6);
  ctx.lineTo(aim.x, aim.y + 15);
  ctx.stroke();
  ctx.restore();
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(7, 3, 18, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawText(ctx, 'VOIDPULSE', FIELD.width / 2, 210, 92, PALETTE.player, 'center', 900);
  drawText(ctx, 'NEON ARENA SURVIVAL', FIELD.width / 2, 272, 24, PALETTE.danger, 'center', 700);
  drawText(ctx, 'Blast the swarm. Chain kills into combos. Survive the waves.', FIELD.width / 2, 330, 20, PALETTE.text, 'center', 600);
  drawText(ctx, 'WASD / ARROWS — fly      MOUSE — aim      HOLD CLICK — fire', FIELD.width / 2, 400, 18, PALETTE.muted, 'center', 600);
  drawText(ctx, 'SHIFT — dash through danger      P — pause      M — mute', FIELD.width / 2, 432, 18, PALETTE.muted, 'center', 600);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS SPACE OR CLICK TO START', FIELD.width / 2, 510, 26, PALETTE.overcharge, 'center', 800);
  ctx.globalAlpha = 1;
  if (best > 0) drawText(ctx, `BEST SCORE ${best}`, FIELD.width / 2, 560, 18, PALETTE.muted, 'center', 700);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(7, 3, 18, 0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawText(ctx, 'PAUSED', FIELD.width / 2, 330, 64, PALETTE.text, 'center', 900);
  drawText(ctx, 'Press P or Space to keep flying', FIELD.width / 2, 400, 20, PALETTE.muted, 'center', 600);
}

function drawGameOver(ctx, state, best) {
  ctx.fillStyle = 'rgba(7, 3, 18, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  drawText(ctx, 'GAME OVER', FIELD.width / 2, 230, 76, PALETTE.danger, 'center', 900);
  drawText(ctx, 'THE SWARM GOT YOU', FIELD.width / 2, 292, 22, PALETTE.muted, 'center', 600);
  drawText(ctx, 'FINAL SCORE', FIELD.width / 2, 370, 18, PALETTE.muted, 'center', 700);
  drawText(ctx, String(state.score), FIELD.width / 2, 430, 64, PALETTE.text, 'center', 900);
  drawText(ctx, `WAVE ${state.wave}   ·   ${state.kills} KILLS   ·   BEST ${Math.max(best, state.score)}`, FIELD.width / 2, 500, 20, PALETTE.text, 'center', 700);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS SPACE TO FLY AGAIN', FIELD.width / 2, 580, 24, PALETTE.overcharge, 'center', 800);
  ctx.globalAlpha = 1;
}

function drawWaveBanner(ctx, state) {
  if (state.waveState === 'intro') {
    drawText(ctx, `WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 40, 64, PALETTE.text, 'center', 900);
    drawText(ctx, state.wave % 5 === 0 ? 'ELITE INBOUND — WATCH THE RING' : 'HOSTILES INBOUND', FIELD.width / 2, FIELD.height / 2 + 16, 20, PALETTE.danger, 'center', 700);
  } else if (state.waveState === 'clear') {
    drawText(ctx, `WAVE ${state.wave} CLEAR`, FIELD.width / 2, FIELD.height / 2 - 40, 56, PALETTE.shield, 'center', 900);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    const width = Math.round(FIELD.width * scale);
    const height = Math.round(FIELD.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    return scale;
  }

  function draw(state, screen, best, aim) {
    const scale = fitCanvas();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Screen shake: a deterministic wobble of the world time, so screenshots stay repeatable.
    const shakeX = state.shake > 0 ? Math.sin(state.time * 127.1) * state.shake * 0.5 : 0;
    const shakeY = state.shake > 0 ? Math.cos(state.time * 149.7) * state.shake * 0.5 : 0;
    ctx.translate(shakeX, shakeY);

    drawBackground(ctx, state);
    drawPickups(ctx, state);
    drawEnemies(ctx, state);
    if (screen !== SCREEN_TITLE) {
      const player = state.player;
      const blink = player.invulnerable > 0 && Math.sin(state.time * 30) > 0;
      if (!blink) {
        drawShip(ctx, player.x, player.y, player.angle, PLAYER.radius, PALETTE.player, PALETTE.playerCore);
        if (player.shield) {
          ctx.save();
          ctx.strokeStyle = PALETTE.shield;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.7 + 0.3 * Math.sin(state.time * 6);
          ctx.beginPath();
          ctx.arc(player.x, player.y, PLAYER.radius + 9, 0, TWO_PI);
          ctx.stroke();
          ctx.restore();
        }
        if (player.dashTimer > 0) {
          ctx.save();
          ctx.globalAlpha = 0.4;
          ctx.strokeStyle = PALETTE.player;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(player.x - player.vx * 0.06, player.y - player.vy * 0.06);
          ctx.lineTo(player.x, player.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    drawBullets(ctx, state);
    drawFx(ctx, state);

    // Red flash on a hit, fading with the world.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 46, 99, ${state.flash * 0.5})`;
      ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
    }

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(ctx, state, best);
      drawWaveBanner(ctx, state);
      if (screen === SCREEN_PLAY && aim) drawCrosshair(ctx, aim);
      if (screen === SCREEN_PAUSED) drawPaused(ctx);
    } else if (screen === SCREEN_TITLE) {
      drawHud(ctx, state, best);
      drawTitle(ctx, state, best);
    } else if (screen === SCREEN_OVER) {
      drawHud(ctx, state, best);
      drawGameOver(ctx, state, best);
    }
  }

  return { draw };
}
