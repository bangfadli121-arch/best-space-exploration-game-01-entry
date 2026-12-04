// Tiny synthesized sound effects (WebAudio, no audio files). The context is
// created lazily on the first user gesture; muted by default until then.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  blip(freq, dur = 0.08, type = 'sine', vol = 0.12) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  chime() {
    this.blip(523, 0.14, 'sine', 0.14);
    setTimeout(() => this.blip(784, 0.2, 'sine', 0.14), 90);
    setTimeout(() => this.blip(1047, 0.26, 'sine', 0.1), 190);
  }

  thud() {
    this.blip(90, 0.22, 'sawtooth', 0.16);
    this.blip(55, 0.3, 'triangle', 0.18);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.24, 'triangle', 0.13), i * 120);
    });
  }
}
