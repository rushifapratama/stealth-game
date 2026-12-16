// world.js — one level being played: the thief, the guards, pebbles, noise,
// pickups, the locked exit, and the detection eye that ties it together.

import {
  TILE, COLS, ROWS, PLAYER_RADIUS, PLAYER_WALK_SPEED, PLAYER_RUN_SPEED,
  PLAYER_SNEAK_SPEED, NOISE_RUN_RADIUS, NOISE_WALK_RADIUS, PEBBLE_MAX_THROW,
  PEBBLE_NOISE_RADIUS, PEBBLES_PER_LEVEL, ALARM_DURATION, clamp, distance,
} from './config.js';
import { LEVELS } from './levels.js';
import { tileAt } from './vision.js';
import { moveBody } from './pathfinding.js';
import { createGuard, updateGuard, guardHearsNoise } from './guards.js';
import { moveVector, wantsRun, wantsSneak, input } from './input.js';
import {
  playFootstep, playPebbleThrow, playPebbleLand, playGemChime,
  playKeyPickup, playDoorOpen,
} from './audio.js';

export function createWorld(levelIndex, random) {
  const level = LEVELS[levelIndex];
  const world = {
    levelIndex,
    level,
    random,
    time: 0,
    timer: 0,
    player: {
      x: 60, y: 60, facing: -Math.PI / 2, radius: PLAYER_RADIUS,
      sneaking: false, running: false, moving: false, walkPhase: 0,
      inShadow: false, inLampLight: false, hidden: false, stepTimer: 0,
    },
    guards: level.guards.map((definition, index) => createGuard(definition, index)),
    gems: [],
    lamps: [],
    key: null,
    hasKey: !level.needsKey,
    exit: null,
    pebblesLeft: PEBBLES_PER_LEVEL,
    pebbles: [],
    noiseRings: [],
    particles: [],
    floaters: [],
    alarmTimer: 0,
    timesSpotted: 0,
    gemsCollected: 0,
    detection: 0,
    caught: false,
    escaped: false,
    message: '',
    messageTimer: 0,
    throwCooldown: 0,
  };
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tile = level.map[row][col];
      const x = col * TILE + TILE / 2;
      const y = row * TILE + TILE / 2;
      if (tile === 'S') { world.player.x = x; world.player.y = y; }
      if (tile === 'X') world.exit = { x, y, col, row };
      if (tile === 'K') world.key = { x, y, taken: false };
      if (tile === 'g') world.gems.push({ x, y, taken: false, phase: random() * Math.PI * 2 });
      if (tile === 'L') world.lamps.push({ x, y });
    }
  }
  return world;
}

export function showMessage(world, text, seconds = 2.6) {
  world.message = text;
  world.messageTimer = seconds;
}

function spawnParticles(world, x, y, count, colour, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const velocity = speed * (0.35 + world.random() * 0.65);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 26,
      life: 0.55 + world.random() * 0.5,
      maxLife: 1,
      colour,
      size: 2 + world.random() * 3,
    });
  }
}

function emitNoise(world, x, y, radius, visible) {
  if (visible) world.noiseRings.push({ x, y, radius: 6, maxRadius: radius, life: 0.55 });
  let heard = false;
  for (const guard of world.guards) {
    if (guardHearsNoise(guard, world.level, x, y, radius)) heard = true;
  }
  return heard;
}

export function throwPebble(world, targetX, targetY) {
  if (world.pebblesLeft <= 0 || world.throwCooldown > 0) return false;
  const player = world.player;
  const dist = distance(player.x, player.y, targetX, targetY);
  const reach = Math.min(dist, PEBBLE_MAX_THROW);
  const angle = Math.atan2(targetY - player.y, targetX - player.x);
  world.pebbles.push({
    fromX: player.x, fromY: player.y,
    toX: player.x + Math.cos(angle) * reach,
    toY: player.y + Math.sin(angle) * reach,
    t: 0,
    duration: 0.32 + reach / 900,
  });
  world.pebblesLeft -= 1;
  world.throwCooldown = 0.45;
  player.facing = angle;
  playPebbleThrow();
  return true;
}

function updatePlayer(world, dt, scriptedMove) {
  const player = world.player;
  const move = scriptedMove || moveVector();
  player.sneaking = scriptedMove ? Boolean(scriptedMove.sneak) : wantsSneak();
  player.running = !player.sneaking && (scriptedMove ? Boolean(scriptedMove.run) : wantsRun());
  player.moving = Math.hypot(move.x, move.y) > 0.01;
  const speed = player.sneaking ? PLAYER_SNEAK_SPEED : player.running ? PLAYER_RUN_SPEED : PLAYER_WALK_SPEED;
  if (player.moving) {
    player.facing = Math.atan2(move.y, move.x);
    moveBody(world.level, player, move.x * speed * dt, move.y * speed * dt, PLAYER_RADIUS);
    player.walkPhase += dt * speed * 0.06;
    player.stepTimer -= dt * (player.running ? 1.8 : 1);
    if (player.stepTimer <= 0) {
      player.stepTimer = player.sneaking ? 0.62 : 0.42;
      if (!player.sneaking) playFootstep(player.running ? 0.5 : 0.22, player.running);
      if (player.running) emitNoise(world, player.x, player.y, NOISE_RUN_RADIUS, true);
      else if (!player.sneaking) emitNoise(world, player.x, player.y, NOISE_WALK_RADIUS, false);
    }
  }
  const tile = tileAt(world.level, player.x, player.y);
  player.inShadow = tile === '~';
  player.inLampLight = world.lamps.some((lamp) => distance(player.x, player.y, lamp.x, lamp.y) < 96);
}

function updatePebbles(world, dt) {
  for (const pebble of world.pebbles) {
    pebble.t += dt / pebble.duration;
    if (pebble.t >= 1 && !pebble.landed) {
      pebble.landed = true;
      playPebbleLand();
      spawnParticles(world, pebble.toX, pebble.toY, 7, '#cfd8ea', 62);
      const heard = emitNoise(world, pebble.toX, pebble.toY, PEBBLE_NOISE_RADIUS, true);
      if (heard) showMessage(world, 'A guard turns toward the sound…', 1.8);
    }
  }
  world.pebbles = world.pebbles.filter((pebble) => pebble.t < 1.15);
}

function updatePickupsAndExit(world) {
  const player = world.player;
  for (const gem of world.gems) {
    if (!gem.taken && distance(player.x, player.y, gem.x, gem.y) < 26) {
      gem.taken = true;
      world.gemsCollected += 1;
      playGemChime();
      spawnParticles(world, gem.x, gem.y, 14, '#5ff2e0', 90);
      world.floaters.push({ x: gem.x, y: gem.y - 18, text: '+ gem', life: 1.1, colour: '#5ff2e0' });
    }
  }
  if (world.key && !world.key.taken && distance(player.x, player.y, world.key.x, world.key.y) < 30) {
    world.key.taken = true;
    world.hasKey = true;
    playKeyPickup();
    spawnParticles(world, world.key.x, world.key.y, 18, '#ffd166', 105);
    showMessage(world, 'Brass key taken — the exit door is open. Go!', 3);
  }
  if (world.exit && distance(player.x, player.y, world.exit.x, world.exit.y) < 30) {
    if (world.hasKey) {
      world.escaped = true;
      playDoorOpen();
    } else if (world.messageTimer <= 0) {
      showMessage(world, 'Locked. You need the brass key first.', 2.2);
    }
  }
}

// Advance the whole level. `scriptedMove` lets staged screenshots and tests
// drive the thief; real play passes null and reads the keyboard instead.
export function updateWorld(world, dt, scriptedMove = null) {
  if (world.caught || world.escaped) return;
  world.time += dt;
  world.timer += dt;
  world.throwCooldown = Math.max(0, world.throwCooldown - dt);
  world.alarmTimer = Math.max(0, world.alarmTimer - dt);
  world.messageTimer = Math.max(0, world.messageTimer - dt);

  updatePlayer(world, dt, scriptedMove);
  updatePebbles(world, dt);

  const hooks = {
    onSpotted() {
      world.timesSpotted += 1;
      world.alarmTimer = ALARM_DURATION;
      showMessage(world, 'Spotted! Break line of sight and hide!', 2.4);
      for (const other of world.guards) {
        other.suspicion = Math.max(other.suspicion, 0.4);
      }
    },
    onCaught() {
      world.caught = true;
    },
  };
  for (const guard of world.guards) {
    updateGuard(guard, world, dt, hooks);
    if (world.caught) break;
  }

  world.detection = world.guards.reduce((max, guard) => Math.max(max, clamp(guard.suspicion, 0, 1)), 0);
  updatePickupsAndExit(world);

  for (const ring of world.noiseRings) {
    ring.radius += (ring.maxRadius - ring.radius) * Math.min(1, dt * 7);
    ring.life -= dt;
  }
  world.noiseRings = world.noiseRings.filter((ring) => ring.life > 0);
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 130 * dt;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((particle) => particle.life > 0);
  for (const floater of world.floaters) {
    floater.y -= 26 * dt;
    floater.life -= dt;
  }
  world.floaters = world.floaters.filter((floater) => floater.life > 0);
}

export function aimPoint() {
  return { x: input.mouseX, y: input.mouseY };
}

export function levelStars(world) {
  let stars = 1;
  if (world.timesSpotted === 0) stars += 1;
  if (world.timer <= world.level.parTime && world.gemsCollected >= Math.ceil(world.gems.length / 2)) stars += 1;
  return stars;
}
