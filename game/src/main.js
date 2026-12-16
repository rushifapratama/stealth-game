// main.js — boot, the screen state machine (title, intro, play, pause,
// caught, complete), progress saving, and the fixed-step game loop.

import { VIEW_W, VIEW_H } from './config.js';
import { LEVELS } from './levels.js';
import { createWorld, updateWorld, throwPebble, aimPoint, levelStars, showMessage } from './world.js';
import {
  drawWorld, drawHud, drawTitle, drawIntro, drawComplete, drawCaught, drawPause,
} from './render.js';
import { attachInput, wasPressed, clearPressed } from './input.js';
import { ensureAudio, setMuted, isMuted, playCaught, playLevelComplete, playUiClick } from './audio.js';
import { makeSeededRandom, seedFromQuery } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const seed = seedFromQuery(window.location.search);
const random = makeSeededRandom(seed);

function loadProgress() {
  try {
    const saved = JSON.parse(window.localStorage.getItem('velvet-shadow-progress') || 'null');
    if (saved && Array.isArray(saved.stars) && saved.stars.length === LEVELS.length) return saved;
  } catch (error) {
    // Private mode or a fresh browser: start clean.
  }
  return { stars: [0, 0, 0, 0, 0], unlocked: 1 };
}

function saveProgress() {
  try {
    window.localStorage.setItem('velvet-shadow-progress', JSON.stringify(game.progress));
  } catch (error) {
    // Storage may be unavailable; the night still plays.
  }
}

const game = {
  screen: 'title',
  world: createWorld(0, random),
  progress: loadProgress(),
  stars: 0,
  isFinal: false,
  shotMode: false,
};
game.world.player.hidden = true;

function startLevel(index, skipIntro = false) {
  game.world = createWorld(index, makeSeededRandom(seed + index * 101));
  game.screen = skipIntro ? 'play' : 'intro';
  game.isFinal = false;
}

function finishLevel() {
  game.stars = levelStars(game.world);
  game.isFinal = game.world.levelIndex === LEVELS.length - 1;
  const index = game.world.levelIndex;
  game.progress.stars[index] = Math.max(game.progress.stars[index], game.stars);
  game.progress.unlocked = Math.max(game.progress.unlocked, Math.min(LEVELS.length, index + 2));
  saveProgress();
  playLevelComplete();
  game.screen = 'complete';
}

function handleKeys() {
  const world = game.world;
  if (wasPressed('KeyM')) {
    ensureAudio();
    setMuted(!isMuted());
    showMessage(world, isMuted() ? 'Sound off' : 'Sound on', 1.4);
  }
  if (game.screen === 'title') {
    if (wasPressed('Enter') || wasPressed('Space') || wasPressed('Mouse0')) {
      ensureAudio();
      playUiClick();
      startLevel(0);
    }
    for (let i = 0; i < LEVELS.length; i += 1) {
      if (wasPressed('Digit' + (i + 1)) && i < game.progress.unlocked) {
        ensureAudio();
        startLevel(i);
      }
    }
  } else if (game.screen === 'intro') {
    if (wasPressed('Enter') || wasPressed('Space') || wasPressed('Mouse0')) {
      ensureAudio();
      game.screen = 'play';
    }
  } else if (game.screen === 'play') {
    if (wasPressed('KeyP') || wasPressed('Escape')) game.screen = 'pause';
    else if (wasPressed('KeyR')) startLevel(world.levelIndex, true);
    else if (wasPressed('Mouse0') || wasPressed('Space')) {
      ensureAudio();
      const aim = aimPoint();
      if (!throwPebble(world, aim.x, aim.y) && world.pebblesLeft <= 0) {
        showMessage(world, 'No pebbles left this night.', 1.6);
      }
    } else if (wasPressed('KeyE')) {
      if (world.key && !world.key.taken) showMessage(world, 'The brass key glints — walk over it to take it.', 2);
      else showMessage(world, world.hasKey ? 'The way out is open.' : 'Find the brass key.', 2);
    }
  } else if (game.screen === 'pause') {
    if (wasPressed('KeyP') || wasPressed('Enter')) game.screen = 'play';
    else if (wasPressed('Escape')) {
      game.screen = 'title';
      game.world = createWorld(0, random);
      game.world.player.hidden = true;
    } else if (wasPressed('KeyR')) startLevel(world.levelIndex, true);
  } else if (game.screen === 'caught') {
    if (wasPressed('KeyR') || wasPressed('Enter') || wasPressed('Mouse0')) {
      startLevel(world.levelIndex, true);
    }
  } else if (game.screen === 'complete') {
    if (wasPressed('KeyR')) startLevel(world.levelIndex, true);
    else if (wasPressed('Enter') || wasPressed('Space') || wasPressed('Mouse0')) {
      if (game.isFinal) {
        game.screen = 'title';
        game.world = createWorld(0, random);
        game.world.player.hidden = true;
      } else {
        startLevel(world.levelIndex + 1);
      }
    }
  }
}

function update(dt) {
  handleKeys();
  clearPressed();
  const world = game.world;
  if (game.screen === 'title') {
    // Attract mode: the garden patrols behind the title, thief unseen.
    updateWorld(world, dt, { x: 0, y: 0, sneak: true });
    world.caught = false;
    world.escaped = false;
  } else if (game.screen === 'play') {
    updateWorld(world, dt);
    if (world.caught) {
      playCaught();
      game.screen = 'caught';
    } else if (world.escaped) {
      finishLevel();
    }
  }
}

function draw() {
  const world = game.world;
  if (game.screen === 'title') drawTitle(ctx, world, game.progress);
  else if (game.screen === 'intro') drawIntro(ctx, world);
  else if (game.screen === 'pause') drawPause(ctx, world);
  else if (game.screen === 'caught') drawCaught(ctx, world);
  else if (game.screen === 'complete') drawComplete(ctx, world, game.stars, game.isFinal);
  else {
    drawWorld(ctx, world, aimPoint());
    drawHud(ctx, world);
  }
}

function fitCanvasToWindow() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
}

attachInput(canvas, () => ensureAudio());
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

// Staged screenshot mode: ?shot=cover|chase|pebble|complete renders one
// deterministic scene and raises __shotReady for the capture script.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName && stageShot(shotName, game)) {
  game.shotMode = true;
  draw();
  window.__shotReady = true;
} else {
  let lastTime = performance.now();
  let accumulator = 0;
  const step = 1 / 60;
  function frame(now) {
    accumulator += Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    while (accumulator >= step) {
      update(step);
      accumulator -= step;
    }
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);
}

// A small handle for automated play-tests; harmless in normal play.
window.__game = {
  game,
  startLevel,
  throwPebbleAt(x, y) {
    return throwPebble(game.world, x, y);
  },
};
