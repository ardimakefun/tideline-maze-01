// audio.js — every sound is synthesized with WebAudio oscillators; the
// game ships no audio files and makes no network requests. Water, gates,
// shards and the beacon each get a small recognizable voice.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === "suspended") ctx.resume();
  return !!ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() { return muted; }

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const frames = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  step(wet) { noiseBurst(0.07, wet ? 0.12 : 0.045, wet ? 900 : 2400); },
  splash() { noiseBurst(0.28, 0.16, 700); },
  gate() { tone(92, 0.32, "square", 0.10, 58); noiseBurst(0.2, 0.08, 500); },
  shard(n) { tone(660 + n * 110, 0.22, "sine", 0.14); tone(990 + n * 110, 0.3, "sine", 0.08); },
  ink() { tone(420, 0.18, "triangle", 0.12, 760); },
  lantern() { tone(523, 0.25, "sine", 0.10); tone(784, 0.35, "sine", 0.10); },
  washed() { noiseBurst(0.7, 0.2, 600); tone(300, 0.6, "sine", 0.10, 120); },
  beaconOpen() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.13), i * 110)); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.55, "triangle", 0.14), i * 130)); },
  denied() { tone(180, 0.18, "square", 0.07, 140); },
};
