// Neon Nova Pinball: all sound is synthesized with WebAudio — no audio files,
// no network. Every call is a no-op until the first user gesture creates the
// context, and when muted.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  /** Call from a user gesture; browsers only allow audio after one. */
  unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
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

  blip(freq, dur, type = 'square', vol = 0.08, slideTo = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  flip() { this.blip(180, 0.06, 'square', 0.05, 320); }
  bumper() { this.blip(520, 0.09, 'sine', 0.12, 180); }
  sling() { this.blip(300, 0.07, 'triangle', 0.1, 140); }
  target() { this.blip(700, 0.08, 'square', 0.09, 900); }
  lane() { this.blip(880, 0.12, 'sine', 0.1, 1320); }
  ramp() {
    this.blip(440, 0.16, 'sine', 0.1, 880);
    setTimeout(() => this.blip(880, 0.16, 'sine', 0.08, 1320), 90);
  }
  spinner() { this.blip(1200, 0.04, 'square', 0.05, 1500); }
  launch() { this.blip(220, 0.25, 'sawtooth', 0.06, 660); }
  drain() {
    this.blip(320, 0.4, 'sawtooth', 0.09, 70);
    setTimeout(() => this.blip(160, 0.3, 'sine', 0.08, 60), 120);
  }
  bonus() { this.blip(660, 0.1, 'sine', 0.08, 990); }
  gameOver() {
    [523, 392, 330, 262].forEach((f, i) => setTimeout(() => this.blip(f, 0.22, 'triangle', 0.09), i * 160));
  }
  multiball() {
    [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.blip(f, 0.14, 'square', 0.08), i * 90));
  }
}
