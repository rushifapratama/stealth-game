// guards.js — the patrol brain. A guard walks a learnable route, pauses to
// look around, stops with a "?" when something feels wrong, shouts "!" and
// chases when sure, searches the last place it saw you, then gives up and
// returns to its route. Breaking line of sight always gives you a way back.

import {
  TILE, GUARD_RADIUS, GUARD_PATROL_SPEED, GUARD_INVESTIGATE_SPEED,
  GUARD_CHASE_SPEED, GUARD_CATCH_DISTANCE, SUSPICION_NOTICE, SUSPICION_SPOTTED,
  angleLerp, clamp, distance,
} from './config.js';
import { sightStrength, hasLineOfSight } from './vision.js';
import { findPath, moveBody } from './pathfinding.js';
import { playFootstep, playSuspicionTick, playSpottedSting } from './audio.js';

export function createGuard(definition, index) {
  const [col, row] = definition.route[0];
  return {
    id: index,
    x: col * TILE + TILE / 2,
    y: row * TILE + TILE / 2,
    facing: index % 2 === 0 ? 0 : Math.PI,
    route: definition.route.map(([c, r]) => ({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 })),
    speedScale: definition.speed || 1,
    state: 'patrol', // patrol | pause | stare | investigate | search | chase | return
    suspicion: 0,
    waypointIndex: 1 % definition.route.length,
    path: [],
    pauseTimer: 0,
    scanBase: 0,
    scanTimer: 0,
    lastSeenX: 0,
    lastSeenY: 0,
    lostTimer: 0,
    targetX: 0,
    targetY: 0,
    repathTimer: 0,
    stepTimer: Math.random() * 0.4,
    walkPhase: Math.random() * Math.PI * 2,
    moving: false,
    heardCooldown: 0,
  };
}

function setPathTo(guard, level, x, y) {
  guard.path = findPath(level, guard.x, guard.y, x, y);
  guard.targetX = x;
  guard.targetY = y;
}

// Walk the current path; returns true when the end is reached.
function followPath(guard, level, dt, speed) {
  guard.moving = false;
  while (guard.path.length > 0) {
    const next = guard.path[0];
    const dist = distance(guard.x, guard.y, next.x, next.y);
    if (dist < 7) {
      guard.path.shift();
      continue;
    }
    const desired = Math.atan2(next.y - guard.y, next.x - guard.x);
    guard.facing = angleLerp(guard.facing, desired, Math.min(1, dt * 7));
    const step = Math.min(dist, speed * guard.speedScale * dt);
    moveBody(level, guard, Math.cos(desired) * step, Math.sin(desired) * step, GUARD_RADIUS);
    guard.moving = true;
    guard.walkPhase += dt * speed * 0.055;
    return false;
  }
  return true;
}

function lookAround(guard, dt, sweep) {
  guard.scanTimer += dt;
  guard.facing = guard.scanBase + Math.sin(guard.scanTimer * 1.15) * sweep;
  guard.moving = false;
}

// A noise (running feet, a pebble) pulls a guard to look. Returns true if heard.
export function guardHearsNoise(guard, level, x, y, radius) {
  if (guard.state === 'chase') return false;
  if (distance(guard.x, guard.y, x, y) > radius) return false;
  guard.suspicion = Math.max(guard.suspicion, 0.45);
  guard.state = 'investigate';
  guard.scanTimer = 0;
  setPathTo(guard, level, x, y);
  return true;
}

export function updateGuard(guard, world, dt, hooks) {
  const { level, player } = world;
  const distToPlayer = distance(guard.x, guard.y, player.x, player.y);
  const sight = player.hidden ? 0 : sightStrength(level, guard.x, guard.y, guard.facing, player.x, player.y);
  const stanceScale = player.sneaking ? 0.42 : player.running ? 1.35 : 1;
  const lightScale = player.inLampLight ? 1.45 : player.inShadow ? 0.45 : 1;
  const alarmScale = world.alarmTimer > 0 ? 1.5 : 1;

  if (sight > 0) {
    const before = guard.suspicion;
    guard.suspicion = clamp(guard.suspicion + sight * stanceScale * lightScale * alarmScale * dt * 1.05, 0, 1.25);
    guard.lastSeenX = player.x;
    guard.lastSeenY = player.y;
    guard.lostTimer = 0;
    if (before < SUSPICION_NOTICE && guard.suspicion >= SUSPICION_NOTICE && guard.state !== 'chase') {
      playSuspicionTick();
    }
    if (guard.suspicion >= SUSPICION_SPOTTED && guard.state !== 'chase') {
      guard.state = 'chase';
      guard.repathTimer = 0;
      hooks.onSpotted(guard);
      playSpottedSting();
    }
  } else {
    const decay = guard.state === 'chase' ? 0.1 : 0.16;
    guard.suspicion = clamp(guard.suspicion - decay * dt, 0, 1.25);
    guard.lostTimer += dt;
  }

  // Touching distance with a clear view is a capture, whatever the meter says.
  if (distToPlayer < GUARD_CATCH_DISTANCE && hasLineOfSight(level, guard.x, guard.y, player.x, player.y)) {
    hooks.onCaught(guard);
    return;
  }

  switch (guard.state) {
    case 'patrol': {
      if (guard.suspicion >= SUSPICION_NOTICE && sight > 0) {
        guard.state = 'stare';
        break;
      }
      if (guard.path.length === 0) {
        const waypoint = guard.route[guard.waypointIndex];
        setPathTo(guard, level, waypoint.x, waypoint.y);
      }
      if (followPath(guard, level, dt, GUARD_PATROL_SPEED)) {
        guard.waypointIndex = (guard.waypointIndex + 1) % guard.route.length;
        guard.state = 'pause';
        guard.pauseTimer = 1.4 + (guard.id % 3) * 0.5;
        guard.scanBase = guard.facing;
        guard.scanTimer = 0;
      }
      break;
    }
    case 'pause': {
      lookAround(guard, dt, 0.85);
      guard.pauseTimer -= dt;
      if (guard.suspicion >= SUSPICION_NOTICE && sight > 0) guard.state = 'stare';
      else if (guard.pauseTimer <= 0) guard.state = 'patrol';
      break;
    }
    case 'stare': {
      // Suspicious: frozen, turning toward you. Duck away and it cools down.
      const toPlayer = Math.atan2(player.y - guard.y, player.x - guard.x);
      guard.facing = angleLerp(guard.facing, toPlayer, Math.min(1, dt * 4.5));
      guard.moving = false;
      if (guard.suspicion < SUSPICION_NOTICE * 0.55) {
        guard.state = 'return';
        guard.path = [];
      }
      break;
    }
    case 'investigate': {
      if (guard.suspicion >= SUSPICION_SPOTTED) break; // chase takes over above
      if (followPath(guard, level, dt, GUARD_INVESTIGATE_SPEED)) {
        guard.state = 'search';
        guard.pauseTimer = 2.2;
        guard.scanBase = guard.facing;
        guard.scanTimer = 0;
      }
      break;
    }
    case 'search': {
      lookAround(guard, dt, 1.15);
      guard.pauseTimer -= dt;
      if (guard.pauseTimer <= 0 && sight === 0) {
        guard.suspicion = Math.min(guard.suspicion, 0.2);
        guard.state = 'return';
        guard.path = [];
      }
      break;
    }
    case 'chase': {
      guard.repathTimer -= dt;
      if (sight > 0 && guard.repathTimer <= 0) {
        setPathTo(guard, level, player.x, player.y);
        guard.repathTimer = 0.35;
      }
      const arrived = followPath(guard, level, dt, GUARD_CHASE_SPEED);
      if (sight === 0 && (arrived || guard.lostTimer > 3.2)) {
        // Lost you: search the last place you were seen, then cool down.
        guard.state = 'search';
        guard.pauseTimer = 2.6;
        guard.scanBase = guard.facing;
        guard.scanTimer = 0;
        guard.suspicion = 0.55;
        setPathTo(guard, level, guard.lastSeenX, guard.lastSeenY);
        if (distance(guard.x, guard.y, guard.lastSeenX, guard.lastSeenY) > 30) {
          guard.state = 'investigate';
        }
      }
      break;
    }
    case 'return': {
      if (guard.path.length === 0) {
        let best = guard.route[0];
        let bestDist = Infinity;
        guard.route.forEach((waypoint, index) => {
          const d = distance(guard.x, guard.y, waypoint.x, waypoint.y);
          if (d < bestDist) {
            bestDist = d;
            best = waypoint;
            guard.waypointIndex = index;
          }
        });
        setPathTo(guard, level, best.x, best.y);
      }
      if (followPath(guard, level, dt, GUARD_INVESTIGATE_SPEED)) {
        guard.waypointIndex = (guard.waypointIndex + 1) % guard.route.length;
        guard.state = 'patrol';
        guard.path = [];
      }
      break;
    }
    default:
      guard.state = 'patrol';
  }

  // Footsteps: louder the closer the guard is, so ears work like a radar.
  if (guard.moving) {
    guard.stepTimer -= dt * (guard.state === 'chase' ? 1.7 : 1);
    if (guard.stepTimer <= 0) {
      guard.stepTimer = 0.46;
      const volume = clamp(1 - distToPlayer / 520, 0, 1);
      playFootstep(volume * volume * 0.8, true);
    }
  }
}

export function guardAlertLevel(guard) {
  if (guard.state === 'chase') return 2;
  if (guard.suspicion >= SUSPICION_NOTICE || guard.state === 'investigate' || guard.state === 'search') return 1;
  return 0;
}
