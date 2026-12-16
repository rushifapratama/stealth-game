// config.js — every tuning number and colour for Velvet Shadow in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 40;
export const COLS = 32;
export const ROWS = 18;

export const PLAYER_RADIUS = 13;
export const PLAYER_WALK_SPEED = 168;
export const PLAYER_RUN_SPEED = 262;
export const PLAYER_SNEAK_SPEED = 96;

export const GUARD_RADIUS = 14;
export const GUARD_PATROL_SPEED = 86;
export const GUARD_INVESTIGATE_SPEED = 128;
export const GUARD_CHASE_SPEED = 196;
export const GUARD_SIGHT_RANGE = 238;
export const GUARD_SIGHT_HALF_ANGLE = 0.68; // radians, about 39 degrees
export const GUARD_CATCH_DISTANCE = 27;

export const NOISE_RUN_RADIUS = 158;
export const NOISE_WALK_RADIUS = 56;
export const PEBBLE_MAX_THROW = 330;
export const PEBBLE_NOISE_RADIUS = 205;
export const PEBBLES_PER_LEVEL = 4;

export const SUSPICION_NOTICE = 0.34; // guard stops and stares, shows "?"
export const SUSPICION_SPOTTED = 1.0; // guard shouts "!" and gives chase
export const ALARM_DURATION = 6.0;

export const PALETTE = {
  ink: '#eaf2ff',
  dimInk: '#9db4d8',
  gold: '#ffd166',
  gem: '#5ff2e0',
  exitGreen: '#3dff8e',
  danger: '#ff4757',
  warn: '#ffb03a',
  playerCloak: '#173f4d',
  playerTrim: '#37e0c8',
  guardCoat: '#c73e4e',
  guardCoatDark: '#8e2434',
  guardCap: '#5b1a28',
  skin: '#f2c79b',
};

export const FONT_TITLE = '700 84px Georgia, "Times New Roman", serif';
export const FONT_HEAD = '700 34px Georgia, "Times New Roman", serif';
export const FONT_UI = '600 17px "Segoe UI", system-ui, sans-serif';
export const FONT_SMALL = '600 14px "Segoe UI", system-ui, sans-serif';
export const FONT_TINY = '600 12px "Segoe UI", system-ui, sans-serif';

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function angleLerp(from, to, t) {
  let delta = (to - from) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return from + delta * t;
}

export function angleDifference(a, b) {
  let delta = Math.abs((a - b) % (Math.PI * 2));
  if (delta > Math.PI) delta = Math.PI * 2 - delta;
  return delta;
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return minutes + ':' + String(rest).padStart(2, '0');
}
