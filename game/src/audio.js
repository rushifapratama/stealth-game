// audio.js — every sound is synthesized with WebAudio: soft footsteps whose
// volume tells you how close a guard is, a night pad, pebble ticks, stings.

let context = null;
let masterGain = null;
let muted = false;
let padNodes = null;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  masterGain = context.createGain();
  masterGain.gain.value = muted ? 0 : 0.85;
  masterGain.connect(context.destination);
  startNightPad();
  return context;
}

export function setMuted(value) {
  muted = value;
  if (masterGain) masterGain.gain.value = muted ? 0 : 0.85;
}

export function isMuted() {
  return muted;
}

function startNightPad() {
  if (!context || padNodes) return;
  const gain = context.createGain();
  gain.gain.value = 0.035;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  const oscA = context.createOscillator();
  oscA.type = 'sine';
  oscA.frequency.value = 110;
  const oscB = context.createOscillator();
  oscB.type = 'sine';
  oscB.frequency.value = 164.81;
  const oscC = context.createOscillator();
  oscC.type = 'triangle';
  oscC.frequency.value = 220;
  const lfo = context.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = context.createGain();
  lfoGain.gain.value = 0.014;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  oscA.connect(filter);
  oscB.connect(filter);
  oscC.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  oscA.start();
  oscB.start();
  oscC.start();
  lfo.start();
  padNodes = { gain };
}

function tone({ frequency, endFrequency, type = 'sine', duration = 0.2, volume = 0.2, delay = 0 }) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

function noiseBurst({ duration = 0.09, volume = 0.15, filterFrequency = 900, delay = 0 }) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start(start);
}

// volume 0..1 already scaled by distance in world.js
export function playFootstep(volume, heavy) {
  if (volume <= 0.01) return;
  noiseBurst({ duration: heavy ? 0.11 : 0.07, volume: volume * 0.5, filterFrequency: heavy ? 420 : 700 });
}

export function playPebbleThrow() {
  tone({ frequency: 620, endFrequency: 980, type: 'sine', duration: 0.16, volume: 0.05 });
}

export function playPebbleLand() {
  tone({ frequency: 1900, type: 'triangle', duration: 0.09, volume: 0.12 });
  tone({ frequency: 1350, type: 'triangle', duration: 0.12, volume: 0.09, delay: 0.07 });
  noiseBurst({ duration: 0.05, volume: 0.06, filterFrequency: 2400 });
}

export function playSuspicionTick() {
  tone({ frequency: 880, type: 'triangle', duration: 0.08, volume: 0.07 });
}

export function playSpottedSting() {
  tone({ frequency: 196, endFrequency: 392, type: 'sawtooth', duration: 0.34, volume: 0.16 });
  tone({ frequency: 147, endFrequency: 294, type: 'square', duration: 0.34, volume: 0.08 });
  noiseBurst({ duration: 0.2, volume: 0.08, filterFrequency: 1600 });
}

export function playCaught() {
  tone({ frequency: 330, endFrequency: 82, type: 'sawtooth', duration: 0.7, volume: 0.2 });
  tone({ frequency: 165, endFrequency: 55, type: 'triangle', duration: 0.8, volume: 0.16, delay: 0.05 });
}

export function playGemChime() {
  tone({ frequency: 1318, type: 'sine', duration: 0.28, volume: 0.12 });
  tone({ frequency: 1975, type: 'sine', duration: 0.34, volume: 0.08, delay: 0.06 });
}

export function playKeyPickup() {
  tone({ frequency: 1046, type: 'triangle', duration: 0.16, volume: 0.14 });
  tone({ frequency: 1568, type: 'triangle', duration: 0.3, volume: 0.12, delay: 0.09 });
}

export function playDoorOpen() {
  noiseBurst({ duration: 0.4, volume: 0.1, filterFrequency: 500 });
  tone({ frequency: 392, type: 'sine', duration: 0.4, volume: 0.1, delay: 0.08 });
  tone({ frequency: 587, type: 'sine', duration: 0.5, volume: 0.1, delay: 0.2 });
}

export function playLevelComplete() {
  const notes = [523, 659, 784, 1046];
  notes.forEach((frequency, index) => {
    tone({ frequency, type: 'triangle', duration: 0.5, volume: 0.13, delay: index * 0.13 });
  });
}

export function playUiClick() {
  tone({ frequency: 740, type: 'triangle', duration: 0.07, volume: 0.07 });
}
