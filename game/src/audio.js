// Procedural Web Audio: no audio files. A low engine hum whose pitch follows speed,
// plus sonar pings for scans, a buzzing laser, a warp sweep and discovery chimes.
// AudioContext is created only after the first user gesture (unlockAudio).
export function createAudio() {
  let ctx = null, master = null, hum = null, humGain = null, humOsc = null;
  let muted = false;

  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      humOsc = ctx.createOscillator(); humOsc.type = 'sawtooth'; humOsc.frequency.value = 42;
      const humFilter = ctx.createBiquadFilter(); humFilter.type = 'lowpass'; humFilter.frequency.value = 220;
      humGain = ctx.createGain(); humGain.gain.value = 0.0;
      humOsc.connect(humFilter); humFilter.connect(humGain); humGain.connect(master);
      humOsc.start();
      hum = true;
    } catch { ctx = null; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }

  return {
    unlock,
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },
    isMuted() { return muted; },
    setEngine(speed01, boosting) {
      if (!ctx || !humGain) return;
      const t = ctx.currentTime;
      humGain.gain.setTargetAtTime(muted ? 0 : 0.03 + speed01 * 0.06 + (boosting ? 0.05 : 0), t, 0.1);
      humOsc.frequency.setTargetAtTime(42 + speed01 * 55 + (boosting ? 28 : 0), t, 0.1);
    },
    sonar(p01) { tone(880 - p01 * 320, 0.35, 'sine', 0.16); tone(1320, 0.2, 'sine', 0.08); },
    laser() { tone(190, 0.14, 'square', 0.07, 90); },
    hit() { tone(140, 0.18, 'sawtooth', 0.22, 60); },
    chime() { tone(523, 0.25, 'sine', 0.2); setTimeout(() => tone(784, 0.4, 'sine', 0.2), 90); setTimeout(() => tone(1046, 0.5, 'sine', 0.14), 190); },
    warp() { tone(180, 0.7, 'sine', 0.22, 1400); tone(90, 0.7, 'triangle', 0.12, 700); },
    dock() { tone(392, 0.2, 'sine', 0.18); setTimeout(() => tone(523, 0.2, 'sine', 0.18), 120); setTimeout(() => tone(659, 0.35, 'sine', 0.18), 240); },
    fail() { tone(220, 0.6, 'sawtooth', 0.18, 55); },
    click() { tone(660, 0.06, 'sine', 0.12); },
  };
}
