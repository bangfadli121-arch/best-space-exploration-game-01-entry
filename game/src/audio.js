// audio.js — one job: tiny procedural WebAudio bleeps. No audio files, no
// network. Everything is guarded: in headless browsers AudioContext may not
// exist, and sound must never break the game.
let ac = null;
let muted = false;

function ensure() {
  if (ac || muted) return ac;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { muted = true; return null; }
    ac = new AC();
  } catch (_) {
    muted = true;
    return null;
  }
  return ac;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
  const c = ensure();
  if (!c) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  } catch (_) { /* sound is optional */ }
}

export const sfx = {
  unlock() { ensure(); },
  scanStart() { tone(880, 0.12, 'sine', 0.05); },
  scanTick() { tone(1200, 0.05, 'sine', 0.03); },
  chart() { tone(523, 0.14, 'sine', 0.09); setTimeout(() => tone(784, 0.22, 'sine', 0.09), 120); },
  mine() { tone(220, 0.1, 'square', 0.04); },
  warp() { tone(180, 0.7, 'sawtooth', 0.05, 900); },
  arrive() { tone(660, 0.15, 'sine', 0.07); setTimeout(() => tone(990, 0.2, 'sine', 0.06), 130); },
  cache() { tone(740, 0.1, 'triangle', 0.07); setTimeout(() => tone(1108, 0.16, 'triangle', 0.07), 90); },
  hit() { tone(140, 0.25, 'square', 0.1, 60); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.09), i * 140));
  },
  over() { tone(220, 0.8, 'sawtooth', 0.08, 55); },
};
