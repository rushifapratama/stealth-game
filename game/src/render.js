// render.js — all drawing: the moonlit floor, cover you can read at a glance,
// vision cones clipped by walls, the thief, the guards, HUD and every screen.

import {
  VIEW_W, VIEW_H, TILE, COLS, ROWS, PALETTE, FONT_TITLE, FONT_HEAD, FONT_UI,
  FONT_SMALL, FONT_TINY, clamp, formatTime,
} from './config.js';
import { visionConePolygon } from './vision.js';
import { guardAlertLevel } from './guards.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(8, 14, 30, ${alpha})`;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(143, 216, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function coneColour(suspicion, alpha) {
  // Calm yellow, wary orange, hunting red — readable from across the room.
  const t = clamp(suspicion, 0, 1);
  const r = Math.round(255);
  const g = Math.round(214 - t * 165);
  const b = Math.round(64 - t * 40);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawFloor(ctx, world) {
  const theme = world.level.theme;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      ctx.fillStyle = (col + row) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
    }
  }
  // A worn rug / courtyard inlay so the middle of the room reads as open ground.
  ctx.fillStyle = theme.rug;
  roundedRect(ctx, TILE * 9, TILE * 5, TILE * 14, TILE * 8, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  roundedRect(ctx, TILE * 9 + 14, TILE * 5 + 14, TILE * 14 - 28, TILE * 8 - 28, 12);
  ctx.stroke();
  // Deep-shadow patches: visibly safer ground.
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (world.level.map[row][col] !== '~') continue;
      ctx.fillStyle = 'rgba(4, 8, 26, 0.62)';
      ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
      ctx.fillStyle = 'rgba(120, 160, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(col * TILE + 28, row * TILE + 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLampPools(ctx, world) {
  for (const lamp of world.lamps) {
    const glow = ctx.createRadialGradient(lamp.x, lamp.y, 4, lamp.x, lamp.y, 104);
    glow.addColorStop(0, 'rgba(255, 196, 96, 0.42)');
    glow.addColorStop(0.55, 'rgba(255, 170, 70, 0.16)');
    glow.addColorStop(1, 'rgba(255, 170, 70, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 104, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoverTile(ctx, world, col, row, tile) {
  const theme = world.level.theme;
  const x = col * TILE;
  const y = row * TILE;
  if (tile === '#') {
    ctx.fillStyle = theme.wall;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = theme.wallTop;
    ctx.fillRect(x + 3, y + 3, TILE - 6, 13);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, y + TILE - 6, TILE, 6);
    return;
  }
  // Soft contact shadow so cover sits on the floor.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundedRect(ctx, x + 3, y + 7, TILE - 4, TILE - 4, 8);
  ctx.fill();
  if (theme.coverKind === 'hedge' || tile === 'H') {
    ctx.fillStyle = theme.cover;
    roundedRect(ctx, x + 1, y + 1, TILE - 2, TILE - 2, 13);
    ctx.fill();
    ctx.fillStyle = theme.coverTop;
    const blobs = [[13, 14, 10], [27, 12, 9], [20, 24, 11], [11, 28, 8], [30, 28, 8]];
    for (const [bx, by, br] of blobs) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(190,255,205,0.5)';
    ctx.beginPath();
    ctx.arc(x + 16, y + 13, 2.4, 0, Math.PI * 2);
    ctx.arc(x + 27, y + 23, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.coverKind === 'pillar' || tile === 'P') {
    ctx.fillStyle = theme.cover;
    roundedRect(ctx, x + 5, y + 5, TILE - 10, TILE - 10, 7);
    ctx.fill();
    ctx.fillStyle = theme.coverTop;
    roundedRect(ctx, x + 9, y + 7, TILE - 18, 11, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2 + 3, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#e8edf7';
    ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,80,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (theme.coverKind === 'vent') {
    ctx.fillStyle = theme.cover;
    roundedRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 6);
    ctx.fill();
    ctx.fillStyle = theme.coverTop;
    ctx.fillRect(x + 5, y + 5, TILE - 10, 8);
    ctx.strokeStyle = 'rgba(10,14,26,0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 19 + i * 7);
      ctx.lineTo(x + TILE - 8, y + 19 + i * 7);
      ctx.stroke();
    }
  } else {
    // Wooden crate with a cross brace.
    ctx.fillStyle = theme.cover;
    roundedRect(ctx, x + 2, y + 2, TILE - 4, TILE - 4, 5);
    ctx.fill();
    ctx.fillStyle = theme.coverTop;
    ctx.fillRect(x + 5, y + 5, TILE - 10, 9);
    ctx.strokeStyle = 'rgba(46,26,8,0.75)';
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 5, y + 5, TILE - 10, TILE - 10);
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + TILE - 6, y + TILE - 6);
    ctx.moveTo(x + TILE - 6, y + 6);
    ctx.lineTo(x + 6, y + TILE - 6);
    ctx.stroke();
  }
}

function drawExit(ctx, world) {
  const exit = world.exit;
  if (!exit) return;
  const open = world.hasKey;
  const pulse = 0.5 + Math.sin(world.time * 3.2) * 0.5;
  const glow = ctx.createRadialGradient(exit.x, exit.y, 4, exit.x, exit.y, 86);
  glow.addColorStop(0, open ? `rgba(61,255,142,${0.34 + pulse * 0.16})` : 'rgba(255,71,87,0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, 86, 0, Math.PI * 2);
  ctx.fill();
  // Door frame and door.
  ctx.fillStyle = '#0d2b1c';
  roundedRect(ctx, exit.x - 19, exit.y - 21, 38, 44, 6);
  ctx.fill();
  ctx.fillStyle = open ? '#17b978' : '#5c3540';
  roundedRect(ctx, exit.x - 15, exit.y - 17, 30, 38, 4);
  ctx.fill();
  ctx.fillStyle = open ? '#8fffc4' : '#8a5a66';
  ctx.fillRect(exit.x - 11, exit.y - 13, 22, 12);
  ctx.beginPath();
  ctx.arc(exit.x + 9, exit.y + 4, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  if (!open) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(exit.x, exit.y - 1, 6, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    roundedRect(ctx, exit.x - 7, exit.y - 1, 14, 12, 3);
    ctx.fill();
  }
  // Sign above the door, big enough to read in a thumbnail.
  ctx.fillStyle = open ? '#0a3d24' : '#3d1220';
  roundedRect(ctx, exit.x - 34, exit.y - 52, 68, 24, 7);
  ctx.fill();
  ctx.strokeStyle = open ? PALETTE.exitGreen : PALETTE.danger;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = open ? PALETTE.exitGreen : '#ff8fa0';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(open ? 'EXIT →' : 'LOCKED', exit.x, exit.y - 39);
}

function drawKeyAndGems(ctx, world) {
  if (world.key && !world.key.taken) {
    const { x, y } = world.key;
    const bob = Math.sin(world.time * 3) * 3;
    const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 44);
    glow.addColorStop(0, 'rgba(255,209,102,0.5)');
    glow.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + bob, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x - 9, y + bob, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 2, y + bob);
    ctx.lineTo(x + 17, y + bob);
    ctx.moveTo(x + 11, y + bob);
    ctx.lineTo(x + 11, y + bob + 8);
    ctx.moveTo(x + 17, y + bob);
    ctx.lineTo(x + 17, y + bob + 10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KEY', x, y + bob - 22);
  }
  for (const gem of world.gems) {
    if (gem.taken) continue;
    const bob = Math.sin(world.time * 2.6 + gem.phase) * 2.5;
    ctx.save();
    ctx.translate(gem.x, gem.y + bob);
    ctx.rotate(Math.sin(world.time * 2 + gem.phase) * 0.25);
    ctx.fillStyle = PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 13);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(5, -1);
    ctx.lineTo(-5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const lamp of world.lamps) {
    ctx.fillStyle = '#2c2118';
    ctx.fillRect(lamp.x - 2, lamp.y - 4, 4, 16);
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y - 8, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd98a';
    ctx.fill();
    ctx.strokeStyle = '#8a6420';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawCones(ctx, world) {
  for (const guard of world.guards) {
    const points = visionConePolygon(world.level, guard.x, guard.y, guard.facing);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = coneColour(guard.suspicion, guard.state === 'chase' ? 0.4 : 0.3);
    ctx.fill();
    ctx.strokeStyle = coneColour(guard.suspicion, 0.55);
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawGuard(ctx, guard, time) {
  const alert = guardAlertLevel(guard);
  ctx.save();
  ctx.translate(guard.x, guard.y);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = guard.moving ? Math.sin(guard.walkPhase) * 1.6 : 0;
  ctx.translate(0, bob * 0.4);
  // Boots stepping either side of the facing direction.
  const sideX = Math.cos(guard.facing + Math.PI / 2);
  const sideY = Math.sin(guard.facing + Math.PI / 2);
  const stride = guard.moving ? Math.sin(guard.walkPhase) * 6 : 0;
  ctx.fillStyle = '#23202c';
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(sideX * 8 * sign + Math.cos(guard.facing) * stride * sign,
      sideY * 8 * sign + Math.sin(guard.facing) * stride * sign + 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bright coat so guards pop against any floor.
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.guardCoat;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2a0d16';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.guardCoatDark;
  ctx.fill();
  // Gold buttons and a white belt line.
  ctx.fillStyle = PALETTE.gold;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(Math.cos(guard.facing) * i * 5, Math.sin(guard.facing) * i * 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head, cap brim pointing where he looks, flashlight in hand.
  const headX = Math.cos(guard.facing) * 4;
  const headY = Math.sin(guard.facing) * 4;
  ctx.beginPath();
  ctx.arc(headX, headY, 8, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,30,20,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX, headY, 8, guard.facing - 1.15, guard.facing + 1.15);
  ctx.lineTo(headX, headY);
  ctx.closePath();
  ctx.fillStyle = PALETTE.guardCap;
  ctx.fill();
  const torchX = Math.cos(guard.facing) * 17 + sideX * 8;
  const torchY = Math.sin(guard.facing) * 17 + sideY * 8;
  ctx.beginPath();
  ctx.arc(torchX, torchY, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8';
  ctx.fill();
  ctx.strokeStyle = '#7a5a14';
  ctx.stroke();
  ctx.restore();

  // Suspicion arc + ? / ! bubble.
  if (guard.suspicion > 0.04) {
    ctx.beginPath();
    ctx.arc(guard.x, guard.y - 26, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(guard.suspicion, 0, 1));
    ctx.strokeStyle = coneColour(guard.suspicion, 0.95);
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  if (alert > 0) {
    const bounce = Math.sin(time * 7 + guard.id) * 2;
    ctx.fillStyle = alert === 2 ? PALETTE.danger : PALETTE.warn;
    ctx.beginPath();
    ctx.arc(guard.x + 17, guard.y - 27 + bounce, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(alert === 2 ? '!' : '?', guard.x + 17, guard.y - 26 + bounce);
  }
}

function drawPlayer(ctx, world, aim) {
  const player = world.player;
  if (aim && !world.caught && !world.escaped) {
    ctx.save();
    ctx.strokeStyle = 'rgba(95,242,224,0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 9]);
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.sneaking) {
    ctx.strokeStyle = 'rgba(95,242,224,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 19, 10, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const scale = player.sneaking ? 0.86 : 1;
  ctx.scale(scale, scale);
  const bob = player.moving ? Math.sin(player.walkPhase) * 1.5 : Math.sin(world.time * 2) * 0.7;
  ctx.translate(0, bob * 0.4);
  // Cloak: a teardrop trailing behind the facing direction.
  const backX = -Math.cos(player.facing);
  const backY = -Math.sin(player.facing);
  ctx.beginPath();
  ctx.moveTo(backX * 20, backY * 20 + 4);
  ctx.quadraticCurveTo(backX * 6 - backY * 15, backY * 6 + backX * 15, Math.cos(player.facing) * 9, Math.sin(player.facing) * 9);
  ctx.quadraticCurveTo(backX * 6 + backY * 15, backY * 6 - backX * 15, backX * 20, backY * 20 + 4);
  ctx.closePath();
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.playerTrim;
  ctx.stroke();
  // Hooded head with a pale face in shadow.
  const headX = Math.cos(player.facing) * 5;
  const headY = Math.sin(player.facing) * 5;
  ctx.beginPath();
  ctx.arc(headX, headY, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#0f2e3a';
  ctx.fill();
  ctx.strokeStyle = PALETTE.playerTrim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(headX + Math.cos(player.facing) * 2.5, headY + Math.sin(player.facing) * 2.5, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f6d7b8';
  ctx.fill();
  // A tiny stolen gem glinting at the belt.
  ctx.fillStyle = PALETTE.gem;
  ctx.beginPath();
  ctx.arc(backX * 6, backY * 6 + 7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Stance label so screenshots explain themselves.
  const label = player.hidden ? '' : player.sneaking ? 'SNEAKING' : player.running && player.moving ? 'RUNNING — LOUD' : '';
  if (label) {
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = player.sneaking ? PALETTE.gem : PALETTE.warn;
    ctx.fillText(label, player.x, player.y - 30);
  }
}

function drawPebblesAndEffects(ctx, world) {
  for (const ring of world.noiseRings) {
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 220, 150, ${clamp(ring.life, 0, 0.55)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (const pebble of world.pebbles) {
    const t = clamp(pebble.t, 0, 1);
    const x = pebble.fromX + (pebble.toX - pebble.fromX) * t;
    const y = pebble.fromY + (pebble.toY - pebble.fromY) * t;
    const height = Math.sin(t * Math.PI) * 46;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - height, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8edf7';
    ctx.fill();
    ctx.strokeStyle = '#5a6a8a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,237,247,0.45)';
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(pebble.fromX, pebble.fromY - 8);
    ctx.quadraticCurveTo((pebble.fromX + pebble.toX) / 2, Math.min(pebble.fromY, pebble.toY) - 62, pebble.toX, pebble.toY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const particle of world.particles) {
    ctx.globalAlpha = clamp(particle.life, 0, 1);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const floater of world.floaters) {
    ctx.globalAlpha = clamp(floater.life, 0, 1);
    ctx.fillStyle = floater.colour;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, world, aim) {
  drawFloor(ctx, world);
  drawLampPools(ctx, world);
  drawExit(ctx, world);
  drawKeyAndGems(ctx, world);
  drawCones(ctx, world);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tile = world.level.map[row][col];
      if ('#CHP'.includes(tile)) drawCoverTile(ctx, world, col, row, tile);
    }
  }
  drawPebblesAndEffects(ctx, world);
  for (const guard of world.guards) drawGuard(ctx, guard, world.time);
  drawPlayer(ctx, world, aim);
  // Night vignette, plus a red pulse while the alarm is up.
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vignette.addColorStop(0, 'rgba(2,4,14,0)');
  vignette.addColorStop(1, 'rgba(2,4,14,0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (world.alarmTimer > 0) {
    const pulse = 0.16 + Math.sin(world.time * 6) * 0.08;
    const alarm = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.4, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.92);
    alarm.addColorStop(0, 'rgba(255,40,60,0)');
    alarm.addColorStop(1, `rgba(255,40,60,${pulse})`);
    ctx.fillStyle = alarm;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawDetectionEye(ctx, world) {
  const cx = VIEW_W / 2;
  const cy = 40;
  panel(ctx, cx - 118, 12, 236, 56, 0.72);
  // The eye opens and reddens as the worst guard's suspicion climbs.
  const d = world.detection;
  ctx.save();
  ctx.translate(cx - 74, cy);
  ctx.beginPath();
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(0, -17 - d * 4, 24, 0);
  ctx.quadraticCurveTo(0, 17 + d * 4, -24, 0);
  ctx.closePath();
  ctx.fillStyle = '#eaf2ff';
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.arc(0, 0, 9 + d * 3, 0, Math.PI * 2);
  ctx.fillStyle = d > 0.85 ? PALETTE.danger : d > 0.34 ? PALETTE.warn : '#2e7fb8';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#0a1020';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundedRect(ctx, cx - 38, cy - 8, 128, 16, 8);
  ctx.fill();
  ctx.fillStyle = coneColour(d, 0.95);
  if (d > 0.01) {
    roundedRect(ctx, cx - 38, cy - 8, Math.max(14, 128 * d), 16, 8);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT_TINY;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.alarmTimer > 0 ? 'ALARM!' : d > 0.85 ? 'SEEN!' : d > 0.34 ? 'SUSPICIOUS' : 'UNSEEN', cx - 38, cy + 20);
}

export function drawHud(ctx, world) {
  const level = world.level;
  panel(ctx, 14, 12, 330, 64, 0.72);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '800 21px Georgia, serif';
  ctx.fillText(`Night ${world.levelIndex + 1} · ${level.name}`, 28, 34);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = PALETTE.dimInk;
  const objective = level.needsKey && !world.hasKey
    ? 'Objective: steal the brass KEY, then reach EXIT'
    : 'Objective: reach the green EXIT unseen';
  ctx.fillText(objective, 28, 58);

  drawDetectionEye(ctx, world);

  panel(ctx, VIEW_W - 344, 12, 330, 64, 0.72);
  ctx.font = FONT_UI;
  ctx.fillStyle = PALETTE.gem;
  ctx.fillText(`◆ ${world.gemsCollected}/${world.gems.length} gems`, VIEW_W - 326, 34);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(`● ${world.pebblesLeft} pebbles`, VIEW_W - 196, 34);
  ctx.fillStyle = world.hasKey ? PALETTE.gold : PALETTE.dimInk;
  ctx.fillText(world.level.needsKey ? (world.hasKey ? 'KEY held ✓' : 'KEY not yet') : 'door open ✓', VIEW_W - 326, 58);
  ctx.fillStyle = PALETTE.dimInk;
  ctx.fillText(`◷ ${formatTime(world.timer)}  par ${formatTime(level.parTime)}`, VIEW_W - 196, 58);

  panel(ctx, 14, VIEW_H - 44, 618, 32, 0.55);
  ctx.font = FONT_TINY;
  ctx.fillStyle = PALETTE.dimInk;
  ctx.fillText('WASD move · Shift run (loud) · C sneak · Click / Space throw pebble · P pause · R restart · M mute', 26, VIEW_H - 27);

  if (world.messageTimer > 0 && world.message) {
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    const width = ctx.measureText(world.message).width + 44;
    panel(ctx, VIEW_W / 2 - width / 2, VIEW_H - 92, width, 40, 0.85);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW_W / 2, VIEW_H - 71);
  }
}

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4, 7, 20, ${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawTitle(ctx, world, progress) {
  drawWorld(ctx, world, null);
  dimScreen(ctx, 0.58);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gem;
  ctx.font = '700 21px Georgia, serif';
  ctx.fillText('· A  M O O N L I T  S T E A L T H  T A L E ·', VIEW_W / 2, 92);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT_TITLE;
  ctx.shadowColor = 'rgba(55,224,200,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillText('VELVET SHADOW', VIEW_W / 2, 158);
  ctx.shadowBlur = 0;
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillStyle = PALETTE.dimInk;
  ctx.fillText('Five nights, five locked doors. Be the rumour, never the prisoner.', VIEW_W / 2, 208);

  panel(ctx, VIEW_W / 2 - 430, 248, 860, 238, 0.82);
  ctx.textAlign = 'left';
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('HOW TO VANISH', VIEW_W / 2 - 396, 282);
  ctx.font = FONT_UI;
  ctx.fillStyle = PALETTE.ink;
  const lines = [
    'WASD / arrows — move        Shift — run (fast, but guards hear you)',
    'Hold C — sneak (slow, quiet, harder to spot in shadow)',
    'Mouse aim + click / Space — throw a pebble; guards investigate the tick',
    'Yellow cones are sight. Cover cuts them. “?” means doubt, “!” means run.',
    'Break line of sight and stay hidden: suspicion cools, patrols resume.',
    'Steal the brass key where a door is locked, gather gems, reach EXIT.',
  ];
  lines.forEach((line, index) => ctx.fillText(line, VIEW_W / 2 - 396, 318 + index * 27));

  ctx.textAlign = 'center';
  ctx.font = '800 25px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.fillText('Press ENTER or click to begin Night 1', VIEW_W / 2, 540);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = PALETTE.dimInk;
  const stars = progress.stars.map((s, i) => `Night ${i + 1} ${'★'.repeat(s)}${'☆'.repeat(3 - s)}`).join('    ');
  ctx.fillText(`Keys 1–5 jump to an unlocked night · ${stars}`, VIEW_W / 2, 582);
  ctx.fillText('Headphones recommended — guard footsteps tell you where danger walks.', VIEW_W / 2, 614);
}

export function drawIntro(ctx, world) {
  drawWorld(ctx, world, null);
  drawHud(ctx, world);
  dimScreen(ctx, 0.45);
  panel(ctx, VIEW_W / 2 - 360, 236, 720, 228, 0.9);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gem;
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`NIGHT ${world.levelIndex + 1} OF 5`, VIEW_W / 2, 282);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT_HEAD;
  ctx.fillText(world.level.name, VIEW_W / 2, 326);
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillStyle = PALETTE.dimInk;
  ctx.fillText(world.level.subtitle, VIEW_W / 2, 368);
  ctx.font = FONT_UI;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(`${world.guards.length} guards · ${world.gems.length} gems · ${world.pebblesLeft} pebbles · par ${formatTime(world.level.parTime)}`, VIEW_W / 2, 406);
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press ENTER to slip inside', VIEW_W / 2, 442);
}

function drawStars(ctx, cx, cy, earned, size = 34) {
  for (let i = 0; i < 3; i += 1) {
    const x = cx + (i - 1) * (size * 2.15);
    ctx.save();
    ctx.translate(x, cy);
    ctx.beginPath();
    for (let point = 0; point < 10; point += 1) {
      const radius = point % 2 === 0 ? size : size * 0.45;
      const angle = -Math.PI / 2 + (point * Math.PI) / 5;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = i < earned ? PALETTE.gold : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = i < earned ? '#fff3c4' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawComplete(ctx, world, stars, isFinal) {
  drawWorld(ctx, world, null);
  drawHud(ctx, world);
  dimScreen(ctx, 0.5);
  panel(ctx, VIEW_W / 2 - 350, 168, 700, 392, 0.92);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText(isFinal ? 'THE LAST DOOR CLOSES BEHIND YOU' : 'UNSEEN, UNTOUCHED, GONE', VIEW_W / 2, 216);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT_HEAD;
  ctx.fillText(isFinal ? 'Campaign Complete — Velvet Shadow' : `Night ${world.levelIndex + 1} Complete`, VIEW_W / 2, 262);
  drawStars(ctx, VIEW_W / 2, 336, stars, 36);
  ctx.font = FONT_UI;
  ctx.fillStyle = PALETTE.ink;
  const spottedText = world.timesSpotted === 0 ? 'never spotted — a ghost' : `spotted ${world.timesSpotted}×`;
  ctx.fillText(`Time ${formatTime(world.timer)} (par ${formatTime(world.level.parTime)}) · ◆ ${world.gemsCollected}/${world.gems.length} gems · ${spottedText}`, VIEW_W / 2, 412);
  ctx.fillStyle = PALETTE.dimInk;
  ctx.font = FONT_SMALL;
  ctx.fillText('★ escape   ★ never spotted   ★ fast with half the gems', VIEW_W / 2, 448);
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(isFinal ? 'Press ENTER to return to the title' : 'Press ENTER for the next night · R to replay', VIEW_W / 2, 504);
}

export function drawCaught(ctx, world) {
  drawWorld(ctx, world, null);
  drawHud(ctx, world);
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '700 76px Georgia, serif';
  ctx.shadowColor = 'rgba(255,71,87,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('CAUGHT!', VIEW_W / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'italic 600 21px Georgia, serif';
  ctx.fillText('A hand closes on your cloak. The night, mercifully, rewinds.', VIEW_W / 2, 362);
  ctx.font = '800 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.fillText('Press R or ENTER to try the night again', VIEW_W / 2, 420);
}

export function drawPause(ctx, world) {
  drawWorld(ctx, world, null);
  drawHud(ctx, world);
  dimScreen(ctx, 0.55);
  panel(ctx, VIEW_W / 2 - 300, 220, 600, 280, 0.92);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = FONT_HEAD;
  ctx.fillText('Paused — holding your breath', VIEW_W / 2, 282);
  ctx.font = FONT_UI;
  ctx.fillStyle = PALETTE.dimInk;
  ctx.fillText('WASD move · Shift run · C sneak', VIEW_W / 2, 336);
  ctx.fillText('Click / Space throw pebble · R restart night', VIEW_W / 2, 368);
  ctx.fillText('M mute · Esc back to title', VIEW_W / 2, 400);
  ctx.fillStyle = PALETTE.exitGreen;
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, 456);
}
