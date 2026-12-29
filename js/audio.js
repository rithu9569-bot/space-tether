export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this._musicPlaying = false;
    this._musicNodes = null;
    this._arpTimer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this._musicPlaying) {
      this.startMusic();
    }
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    return this.sfxEnabled;
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (this.musicEnabled) {
      this.unlock();
      this.startMusic();
    } else {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  startMusic() {
    if (!this.ctx || !this.musicEnabled || this._musicPlaying) return;
    this._musicPlaying = true;

    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.07, now + 1.5);
    master.connect(this.ctx.destination);

    // Warm deep-space drone pad (C2 + G2)
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(65.41, now); // C2
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(98.0, now); // G2

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(320, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(master);

    osc1.start(now);
    osc2.start(now);

    this._musicNodes = { master, osc1, osc2 };

    // Gentle ambient space pulse notes
    const notes = [261.63, 311.13, 392.0, 466.16, 392.0, 311.13];
    let step = 0;
    this._arpTimer = setInterval(() => {
      if (!this.ctx || !this.musicEnabled || this.ctx.state !== "running") return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(notes[step % notes.length], t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.025, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.3);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.35);
      step += 1;
    }, 1400);
  }

  stopMusic() {
    this._musicPlaying = false;
    if (this._arpTimer) {
      clearInterval(this._arpTimer);
      this._arpTimer = null;
    }
    if (this._musicNodes && this.ctx) {
      const { master, osc1, osc2 } = this._musicNodes;
      const t = this.ctx.currentTime;
      try {
        master.gain.setValueAtTime(master.gain.value, t);
        master.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        osc1.stop(t + 0.4);
        osc2.stop(t + 0.4);
      } catch {
        // Ignore already stopped
      }
      this._musicNodes = null;
    }
  }

  playSfx(type) {
    if (!this.sfxEnabled || !this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime;

    if (type === "tether") {
      this._tone(440, 740, 0.14, "sine", 0.11, t);
    } else if (type === "detach") {
      this._tone(520, 260, 0.12, "triangle", 0.09, t);
    } else if (type === "transfer") {
      this._tone(320, 960, 0.22, "sine", 0.12, t);
    } else if (type === "collect") {
      this._tone(587.33, 880, 0.14, "sine", 0.1, t);
    } else if (type === "switch") {
      this._tone(392, 587.33, 0.18, "triangle", 0.12, t);
      this._tone(587.33, 783.99, 0.22, "sine", 0.1, t + 0.08);
    } else if (type === "damage") {
      this._tone(160, 58, 0.22, "sawtooth", 0.14, t);
    } else if (type === "defeat") {
      this._tone(240, 70, 0.28, "square", 0.11, t);
    } else if (type === "victory") {
      this._tone(523.25, 523.25, 0.16, "sine", 0.1, t);
      this._tone(659.25, 659.25, 0.18, "sine", 0.1, t + 0.1);
      this._tone(783.99, 1046.5, 0.35, "sine", 0.12, t + 0.2);
    } else if (type === "loss") {
      this._tone(311.13, 220, 0.25, "triangle", 0.12, t);
      this._tone(220, 130.81, 0.4, "triangle", 0.12, t + 0.2);
    }
  }

  _tone(startFreq, endFreq, duration, waveType, volume, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = waveType;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
