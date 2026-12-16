// pathfinding.js — breadth-first routes over the tile grid, so guards walk
// around cover instead of through it, on patrol, on a chase, and coming home.

import { TILE, COLS, ROWS } from './config.js';
import { isSolidTile } from './vision.js';

export function findPath(level, fromX, fromY, toX, toY) {
  const startCol = Math.floor(fromX / TILE);
  const startRow = Math.floor(fromY / TILE);
  let goalCol = Math.floor(toX / TILE);
  let goalRow = Math.floor(toY / TILE);
  if (isSolidTile(level, goalCol, goalRow)) {
    const open = nearestOpenTile(level, goalCol, goalRow);
    if (!open) return [];
    goalCol = open.col;
    goalRow = open.row;
  }
  if (startCol === goalCol && startRow === goalRow) {
    return [{ x: toX, y: toY }];
  }
  const key = (c, r) => r * COLS + c;
  const cameFrom = new Map();
  const queue = [{ col: startCol, row: startRow }];
  cameFrom.set(key(startCol, startRow), null);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current.col === goalCol && current.row === goalRow) break;
    for (const [dc, dr] of dirs) {
      const col = current.col + dc;
      const row = current.row + dr;
      if (col < 0 || row < 0 || col >= COLS || row >= ROWS) continue;
      if (isSolidTile(level, col, row)) continue;
      if (cameFrom.has(key(col, row))) continue;
      cameFrom.set(key(col, row), current);
      queue.push({ col, row });
    }
  }
  if (!cameFrom.has(key(goalCol, goalRow))) return [];
  const tiles = [];
  let node = { col: goalCol, row: goalRow };
  while (node) {
    tiles.push(node);
    node = cameFrom.get(key(node.col, node.row));
  }
  tiles.reverse();
  const points = tiles.slice(1).map((t) => ({ x: t.col * TILE + TILE / 2, y: t.row * TILE + TILE / 2 }));
  points.push({ x: toX, y: toY });
  return smoothPath(level, fromX, fromY, points);
}

// Drop waypoints the walker can already see, so routes hug corners naturally.
function smoothPath(level, fromX, fromY, points) {
  const result = [];
  let anchorX = fromX;
  let anchorY = fromY;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[i + 1];
    if (next && clearLine(level, anchorX, anchorY, next.x, next.y)) continue;
    result.push(points[i]);
    anchorX = points[i].x;
    anchorY = points[i].y;
  }
  return result;
}

function clearLine(level, x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const col = Math.floor((x1 + (x2 - x1) * t) / TILE);
    const row = Math.floor((y1 + (y2 - y1) * t) / TILE);
    if (isSolidTile(level, col, row)) return false;
  }
  return true;
}

// Slide a round body through the grid, axis by axis, so walls stop it
// without sticking. Used by the player and every guard.
export function moveBody(level, body, dx, dy, radius) {
  const hits = (x, y) => {
    const corners = [
      [x - radius, y - radius], [x + radius, y - radius],
      [x - radius, y + radius], [x + radius, y + radius],
      [x, y - radius], [x, y + radius], [x - radius, y], [x + radius, y],
    ];
    return corners.some(([cx, cy]) => isSolidTile(level, Math.floor(cx / TILE), Math.floor(cy / TILE)));
  };
  if (!hits(body.x + dx, body.y)) body.x += dx;
  if (!hits(body.x, body.y + dy)) body.y += dy;
}

export function nearestOpenTile(level, col, row) {
  for (let radius = 1; radius <= 4; radius += 1) {
    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        if (!isSolidTile(level, col + dc, row + dr)) return { col: col + dc, row: row + dr };
      }
    }
  }
  return null;
}
