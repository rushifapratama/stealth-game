// vision.js — line of sight, raycasts and the shape of a guard's vision cone.
// Cover is real here: every cone ray stops at the first solid tile it meets,
// so crouching behind a crate visibly cuts the cone around you.

import { TILE, COLS, ROWS, GUARD_SIGHT_RANGE, GUARD_SIGHT_HALF_ANGLE, angleDifference } from './config.js';

const SOLID = new Set(['#', 'C', 'H', 'P']);

export function isSolidTile(level, col, row) {
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return true;
  return SOLID.has(level.map[row][col]);
}

export function tileAt(level, x, y) {
  const col = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  if (col < 0 || row < 0 || col >= COLS || row >= ROWS) return '#';
  return level.map[row][col];
}

export function isSolidAt(level, x, y) {
  return isSolidTile(level, Math.floor(x / TILE), Math.floor(y / TILE));
}

// March a ray in small steps until it hits cover; returns the clear distance.
export function raycastDistance(level, x, y, angle, maxDistance) {
  const step = 5;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let travelled = step;
  while (travelled < maxDistance) {
    if (isSolidAt(level, x + dx * travelled, y + dy * travelled)) {
      return travelled - step;
    }
    travelled += step;
  }
  return maxDistance;
}

export function hasLineOfSight(level, x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 1) return true;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  return raycastDistance(level, x1, y1, angle, dist) >= dist - 6;
}

// How strongly a guard at (gx, gy) facing `facing` sees the player right now.
// 0 = unseen, 1 = point blank in the middle of the cone. Stance and light
// scale the result in world.js; this is pure geometry.
export function sightStrength(level, gx, gy, facing, px, py) {
  const dx = px - gx;
  const dy = py - gy;
  const dist = Math.hypot(dx, dy);
  if (dist > GUARD_SIGHT_RANGE) return 0;
  if (dist > 34) {
    const toPlayer = Math.atan2(dy, dx);
    if (angleDifference(toPlayer, facing) > GUARD_SIGHT_HALF_ANGLE) return 0;
  }
  if (!hasLineOfSight(level, gx, gy, px, py)) return 0;
  const closeness = 1 - dist / GUARD_SIGHT_RANGE;
  return 0.25 + closeness * 1.15;
}

// The visible cone as a polygon of ray endpoints, clipped by cover.
export function visionConePolygon(level, gx, gy, facing) {
  const points = [{ x: gx, y: gy }];
  const rays = 26;
  for (let i = 0; i <= rays; i += 1) {
    const angle = facing - GUARD_SIGHT_HALF_ANGLE + (2 * GUARD_SIGHT_HALF_ANGLE * i) / rays;
    const dist = raycastDistance(level, gx, gy, angle, GUARD_SIGHT_RANGE);
    points.push({ x: gx + Math.cos(angle) * dist, y: gy + Math.sin(angle) * dist });
  }
  return points;
}
