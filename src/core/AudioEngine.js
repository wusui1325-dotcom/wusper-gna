export class AudioEngine {
  constructor(settingsManager) {
    this.settings = settingsManager;
    this.ctx = null;
    this.masterGain = null;
    this.motorOsc = null;
    this.motorSub = null;
    this.motorGain = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this._applyVolume();

    // Procedural EV electric motor whine (Tesla-style harmonic hum)
    this.motorGain = this.ctx.createGain();
    this.motorGain.gain.value = 0.0;
    this.motorGain.connect(this.masterGain);

    this.motorOsc = this.ctx.createOscillator();
    this.motorOsc.type = 'sine';
    this.motorOsc.frequency.value = 110;

    this.motorSub = this.ctx.createOscillator();
    this.motorSub.type = 'triangle';
    this.motorSub.frequency.value = 55;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;

    this.motorOsc.connect(filter);
    this.motorSub.connect(filter);
    filter.connect(this.motorGain);

    this.motorOsc.start();
    this.motorSub.start();
    this.initialized = true;
  }

  _applyVolume() {
    if (!this.masterGain || !this.ctx) return;
    const master = this.settings.get('masterVolume') ?? 0.7;
    const sfx = this.settings.get('sfxVolume') ?? 0.8;
    this.masterGain.gain.setTargetAtTime(master * sfx, this.ctx.currentTime, 0.05);
  }

  syncSettings() {
    this._applyVolume();
  }

  playUiClick(pitch = 620) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.07);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playStartChime() {
    if (!this.initialized || !this.ctx) return;
    const notes = [330, 440, 659.25];
    notes.forEach((freq, idx) => {
      const now = this.ctx.currentTime + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  updateMotor(speedKmh, isPlaying, isBoosting) {
    if (!this.initialized || !this.ctx || !this.motorGain) return;
    const now = this.ctx.currentTime;
    if (!isPlaying) {
      this.motorGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const norm = Math.min(Math.abs(speedKmh) / 220, 1);
    const targetFreq = 95 + norm * 420 + (isBoosting ? 90 : 0);
    const targetGain = 0.012 + norm * 0.09 + (isBoosting ? 0.03 : 0);
    this.motorOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    this.motorSub.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.06);
    this.motorGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }
}
