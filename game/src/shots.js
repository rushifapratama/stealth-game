// shots.js — deterministic staged scenes for screenshots. Each scene puts the
// real simulation into a telling moment (a patrol about to pass, a chase, a
// pebble mid-flight, the rating card) and steps it with fixed timesteps, so
// the pictures are honest renders of the game itself, never mock-ups.

import { createWorld, updateWorld, throwPebble, showMessage } from './world.js';
import { makeSeededRandom } from './random.js';
import { input } from './input.js';

function placeGuard(guard, x, y, facing, state = 'patrol', suspicion = 0) {
  guard.x = x;
  guard.y = y;
  guard.facing = facing;
  guard.state = state;
  guard.suspicion = suspicion;
  guard.path = [];
  guard.scanBase = facing;
  return guard;
}

function stepWorld(world, seconds, move) {
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i += 1) updateWorld(world, dt, move);
}

// Cover: the gallery mid-infiltration — four cones, pillar cover, the brass
// key glowing north, the green EXIT east, the thief sneaking between patrols.
function stageCover(game) {
  const world = createWorld(2, makeSeededRandom(7));
  world.player.x = 600;
  world.player.y = 478;
  world.player.sneaking = true;
  world.player.facing = -0.5;
  world.hasKey = true;
  world.key.taken = true;
  input.mouseX = 760;
  input.mouseY = 392;
  placeGuard(world.guards[0], 620, 208, 0.95, 'patrol', 0.1);
  placeGuard(world.guards[1], 300, 392, 0.15, 'patrol', 0);
  placeGuard(world.guards[2], 940, 196, Math.PI, 'patrol', 0.22);
  placeGuard(world.guards[3], 820, 548, Math.PI, 'patrol', 0);
  world.timer = 37;
  world.gemsCollected = 1;
  world.gems[2].taken = true;
  showMessage(world, 'Key stolen. Sneak between the cones to the EXIT.', 99);
  game.world = world;
  game.screen = 'play';
  stepWorld(world, 0.35, { x: 0.55, y: -0.35, sneak: true });
}

// The near miss: one guard has shouted and is chasing through the warehouse,
// another turns with a "?", the alarm is up and the thief is running loud.
function stageChase(game) {
  const world = createWorld(1, makeSeededRandom(11));
  world.player.x = 770;
  world.player.y = 382;
  world.player.running = true;
  world.player.facing = 0.1;
  input.mouseX = 980;
  input.mouseY = 360;
  const chaser = placeGuard(world.guards[0], 572, 382, 0.05, 'chase', 1);
  chaser.lastSeenX = world.player.x;
  chaser.lastSeenY = world.player.y;
  placeGuard(world.guards[1], 1010, 205, 2.5, 'stare', 0.62);
  placeGuard(world.guards[2], 330, 548, 0, 'patrol', 0.18);
  world.alarmTimer = 5;
  world.timesSpotted = 1;
  world.timer = 48;
  world.gemsCollected = 1;
  showMessage(world, 'Spotted! Break line of sight and hide!', 99);
  game.world = world;
  game.screen = 'play';
  stepWorld(world, 0.42, { x: 0.98, y: 0.12, run: true });
}

// The pebble trick in the vault corridor: a stone arcs toward a guard who is
// already turning to investigate, while the key waits in its little vault.
function stagePebble(game) {
  const world = createWorld(3, makeSeededRandom(13));
  world.player.x = 430;
  world.player.y = 468;
  world.player.sneaking = true;
  world.player.facing = -0.9;
  placeGuard(world.guards[0], 640, 252, 2.25, 'investigate', 0.5);
  placeGuard(world.guards[1], 1060, 300, Math.PI / 2, 'patrol', 0);
  placeGuard(world.guards[2], 250, 600, 0.2, 'patrol', 0.1);
  placeGuard(world.guards[3], 1075, 462, Math.PI, 'patrol', 0);
  world.timer = 64;
  world.gemsCollected = 1;
  input.mouseX = 700;
  input.mouseY = 300;
  game.world = world;
  game.screen = 'play';
  throwPebble(world, 700, 300);
  stepWorld(world, 0.22, { x: 0, y: 0, sneak: true });
  showMessage(world, 'A pebble ticks on stone — the guard goes to look.', 99);
}

// The rating card over the finished garden: three stars, gems, ghost run.
function stageComplete(game) {
  const world = createWorld(0, makeSeededRandom(17));
  world.player.x = world.exit.x - 8;
  world.player.y = world.exit.y + 26;
  world.player.facing = -Math.PI / 2;
  placeGuard(world.guards[0], 420, 300, 0.4, 'patrol', 0);
  placeGuard(world.guards[1], 820, 190, Math.PI, 'patrol', 0);
  world.timer = 42;
  world.gemsCollected = 3;
  world.gems.forEach((gem, index) => { gem.taken = index < 3; });
  world.hasKey = true;
  game.world = world;
  game.screen = 'complete';
  game.stars = 3;
  game.isFinal = false;
  stepWorld(world, 0.2, { x: 0, y: 0 });
  world.player.sneaking = false;
  world.escaped = false;
}

export function stageShot(name, game) {
  if (name === 'cover') stageCover(game);
  else if (name === 'chase') stageChase(game);
  else if (name === 'pebble') stagePebble(game);
  else if (name === 'complete') stageComplete(game);
  else return false;
  return true;
}
