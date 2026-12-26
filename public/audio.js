// 8-bit NES 2A03-inspired Web Audio Synthesizer for Battle City (Танчики 1990)
// Zero external audio assets required; unlocks cleanly on user/gamepad gesture.

class RetroAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.engineActive = false;
    this.engineMoving = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.engineLfo = null;
    this.engineLfoGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.28;
      this.masterGain.connect(this.ctx.destination);
      this._createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.015);
    }
    if (this.muted) {
      this.stopEngine();
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.5;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // NES-like stepped LFSR-ish crunchy noise
    let hold = 0;
    for (let i = 0; i < length; i++) {
      if (i % 4 === 0) {
        hold = Math.random() * 2 - 1;
      }
      data[i] = hold;
    }
    this.noiseBuffer = buffer;
  }

  _playTone(freq, startTime, duration, type = 'square', volume = 0.22, freqEnd = null) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.005);
    gain.gain.setValueAtTime(volume, startTime + Math.max(0.006, duration - 0.015));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  _playNoise(startTime, duration, filterFreq = 900, filterEnd = 180, volume = 0.35) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterEnd), startTime + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime, Math.random() * 0.4, duration + 0.02);
  }

  // Subtle classic tank engine hum (kept quiet and pleasant)
  updateEngine(isPlaying, anyPlayerMoving) {
    if (!this.ctx || this.muted || !isPlaying) {
      this.stopEngine();
      return;
    }

    if (!this.engineActive) {
      const now = this.ctx.currentTime;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.setValueAtTime(52, now);

      this.engineLfo = this.ctx.createOscillator();
      this.engineLfo.type = 'square';
      this.engineLfo.frequency.setValueAtTime(14, now);

      this.engineLfoGain = this.ctx.createGain();
      this.engineLfoGain.gain.setValueAtTime(8, now);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.setValueAtTime(0.035, now);

      this.engineLfo.connect(this.engineLfoGain);
      this.engineLfoGain.connect(this.engineOsc.frequency);
      this.engineOsc.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc.start(now);
      this.engineLfo.start(now);
      this.engineActive = true;
      this.engineMoving = false;
    }

    if (this.engineMoving !== anyPlayerMoving && this.engineOsc && this.engineLfo && this.engineGain) {
      const now = this.ctx.currentTime;
      this.engineMoving = anyPlayerMoving;
      this.engineOsc.frequency.setTargetAtTime(anyPlayerMoving ? 68 : 48, now, 0.03);
      this.engineLfo.frequency.setTargetAtTime(anyPlayerMoving ? 22 : 12, now, 0.03);
      this.engineGain.gain.setTargetAtTime(anyPlayerMoving ? 0.055 : 0.026, now, 0.04);
    }
  }

  stopEngine() {
    if (!this.engineActive) return;
    try {
      this.engineOsc?.stop();
      this.engineLfo?.stop();
      this.engineOsc?.disconnect();
      this.engineLfo?.disconnect();
      this.engineGain?.disconnect();
    } catch (_) {}
    this.engineOsc = null;
    this.engineLfo = null;
    this.engineLfoGain = null;
    this.engineGain = null;
    this.engineActive = false;
    this.engineMoving = false;
  }

  playShoot(isPlayer = true) {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    if (isPlayer) {
      this._playTone(820, now, 0.09, 'square', 0.22, 190);
      this._playNoise(now, 0.05, 1800, 600, 0.12);
    } else {
      this._playTone(540, now, 0.07, 'square', 0.12, 160);
    }
  }

  playHitBrick() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playNoise(now, 0.08, 1200, 320, 0.22);
    this._playTone(210, now, 0.06, 'square', 0.12, 95);
  }

  playHitSteel() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(1180, now, 0.045, 'square', 0.2, 760);
    this._playTone(1560, now + 0.03, 0.055, 'triangle', 0.18, 920);
  }

  playEnemyExplosion() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playNoise(now, 0.28, 1100, 120, 0.42);
    this._playTone(190, now, 0.22, 'sawtooth', 0.2, 42);
  }

  playBigExplosion() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playNoise(now, 0.62, 950, 70, 0.55);
    this._playTone(140, now, 0.5, 'sawtooth', 0.26, 28);
    this._playTone(95, now + 0.1, 0.45, 'square', 0.2, 24);
  }

  playPowerupSpawn() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._playTone(n, now + idx * 0.055, 0.06, 'square', 0.16);
    });
  }

  playPowerupPickup() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.5];
    notes.forEach((n, idx) => {
      this._playTone(n, now + idx * 0.048, 0.075, 'square', 0.22);
    });
  }

  playExtraLife() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 783.99, 1318.5, 1046.5, 1174.66, 1567.98];
    notes.forEach((n, idx) => {
      this._playTone(n, now + idx * 0.07, 0.09, 'square', 0.24);
    });
  }

  playFriendlyFreeze() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(720, now, 0.06, 'square', 0.18, 420);
    this._playTone(420, now + 0.07, 0.06, 'square', 0.18, 720);
  }

  playMenuMove() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(620, now, 0.04, 'square', 0.14);
  }

  playMenuConfirm() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(587.33, now, 0.06, 'square', 0.18);
    this._playTone(880, now + 0.065, 0.1, 'square', 0.2);
  }

  playPause() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 523.25, 659.25, 523.25];
    notes.forEach((n, i) => {
      this._playTone(n, now + i * 0.065, 0.055, 'square', 0.2);
    });
  }

  playScoreTick() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime;
    this._playTone(960, now, 0.032, 'square', 0.15);
  }

  // Iconic Battle City-inspired 8-bit Stage Start fanfare!
  playStageStart() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime + 0.04;
    const beat = 0.125;

    // Lead melody (square wave)
    const melody = [
      [261.63, 0, 1],    // C4
      [293.66, 1, 1],    // D4
      [311.13, 2, 1],    // Eb4
      [261.63, 3, 1],    // C4
      [293.66, 4, 1],    // D4
      [311.13, 5, 1],    // Eb4
      [392.00, 6, 1],    // G4
      [349.23, 7, 1],    // F4
      [311.13, 8, 1],    // Eb4
      [392.00, 9, 1],    // G4
      [349.23, 10, 1],   // F4
      [311.13, 11, 1],   // Eb4
      [440.00, 12, 1],   // A4
      [466.16, 13, 1],   // Bb4
      [523.25, 14, 2.5], // C5
    ];

    // Bass harmony (triangle wave)
    const bass = [
      [130.81, 0, 3],    // C3
      [155.56, 3, 3],    // Eb3
      [174.61, 6, 3],    // F3
      [196.00, 9, 3],    // G3
      [220.00, 12, 1],   // A3
      [233.08, 13, 1],   // Bb3
      [261.63, 14, 2.5], // C4
    ];

    melody.forEach(([freq, step, len]) => {
      this._playTone(freq, now + step * beat, len * beat * 0.88, 'square', 0.2);
    });
    bass.forEach(([freq, step, len]) => {
      this._playTone(freq, now + step * beat, len * beat * 0.92, 'triangle', 0.26);
    });
  }

  playStageClear() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime + 0.04;
    const notes = [
      [523.25, 0.0, 0.11],
      [659.25, 0.12, 0.11],
      [783.99, 0.24, 0.11],
      [1046.5, 0.36, 0.22],
      [783.99, 0.60, 0.11],
      [1046.5, 0.73, 0.38],
    ];
    notes.forEach(([f, t, d]) => {
      this._playTone(f, now + t, d, 'square', 0.2);
      this._playTone(f / 2, now + t, d, 'triangle', 0.22);
    });
  }

  playGameOver() {
    if (!this.unlock() || this.muted) return;
    const now = this.ctx.currentTime + 0.04;
    const notes = [
      [392.00, 0.00, 0.18], // G4
      [369.99, 0.20, 0.18], // F#4
      [349.23, 0.40, 0.18], // F4
      [329.63, 0.60, 0.24], // E4
      [261.63, 0.88, 0.55], // C4
    ];
    notes.forEach(([f, t, d]) => {
      this._playTone(f, now + t, d, 'square', 0.22);
      this._playTone(f / 2, now + t, d, 'triangle', 0.24);
    });
  }
}

window.RetroAudio = RetroAudio;
