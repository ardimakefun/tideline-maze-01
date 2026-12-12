// audio.js — one job: small synthesized garden sounds. No audio files:
// every note is a WebAudio oscillator, started on the first key press or
// click so the browser's autoplay rules are respected. M toggles mute.

let ctx = null;
let muted = false;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, start, dur, type = 'sine', gain = 0.16, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(env).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playStep() { tone(180 + Math.random() * 40, 0, 0.07, 'triangle', 0.035); }
export function playKeyPickup() {
  tone(880, 0, 0.16, 'sine', 0.16);
  tone(1174, 0.09, 0.2, 'sine', 0.16);
  tone(1568, 0.18, 0.3, 'sine', 0.14);
}
export function playFold() {
  // A paper-and-hedge whoosh: pitch sweeps down then settles with a thump.
  tone(620, 0, 0.42, 'sawtooth', 0.05, 140);
  tone(310, 0.05, 0.4, 'triangle', 0.1, 96);
  tone(82, 0.34, 0.22, 'sine', 0.22, 55);
}
export function playCaught() {
  tone(392, 0, 0.18, 'square', 0.08);
  tone(311, 0.14, 0.22, 'square', 0.08);
  tone(233, 0.3, 0.34, 'square', 0.08);
}
export function playGateOpen() {
  tone(523, 0, 0.2, 'triangle', 0.14);
  tone(659, 0.12, 0.2, 'triangle', 0.14);
  tone(784, 0.24, 0.36, 'triangle', 0.16);
}
export function playLevelClear() {
  [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.3, 'triangle', 0.15));
}
export function playFoxAlert() { tone(1244, 0, 0.09, 'square', 0.045); }
