// STARLIGHT DRIFT — synthesized sound, no audio files.
// Everything is a WebAudio oscillator, created only after the player's first
// gesture (browsers block audio before that). M toggles mute.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) this.stopThrustHum();
  }

  tone(freq, seconds, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  blip() {
    this.tone(880, 0.09, 'sine', 0.12);
  }

  scanTick() {
    this.tone(1320, 0.05, 'square', 0.05);
  }

  // A little rising arpeggio when a world is charted.
  discovery() {
    this.tone(523.25, 0.16, 'sine', 0.16);
    this.tone(659.25, 0.16, 'sine', 0.16, 0.09);
    this.tone(783.99, 0.28, 'sine', 0.18, 0.18);
  }

  thud() {
    this.tone(90, 0.22, 'sawtooth', 0.22);
    this.tone(55, 0.3, 'sine', 0.2, 0.02);
  }

  dock() {
    this.tone(392, 0.12, 'sine', 0.12);
    this.tone(587.33, 0.2, 'sine', 0.12, 0.1);
  }

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.18, i * 0.13));
  }

  startThrustHum() {
    if (!this.ctx || this.muted || this.thrustNodes) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(58, this.ctx.currentTime);
    g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.045, this.ctx.currentTime + 0.12);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start();
    this.thrustNodes = { osc, g };
  }

  stopThrustHum() {
    if (!this.thrustNodes) return;
    const { osc, g } = this.thrustNodes;
    this.thrustNodes = null;
    try {
      g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.08);
      osc.stop(this.ctx.currentTime + 0.12);
    } catch {
      // Oscillator already stopped; nothing to do.
    }
  }
}
