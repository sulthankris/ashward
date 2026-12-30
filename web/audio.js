// Ashward Audio Engine — Punchy Sekiro/Dead Cells Combat SFX + Procedural Adaptive Music
// Zero external dependencies; pure WebAudio layered synthesis with compressor + dark-hall reverb.

export class AshwardAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.reverb = null;
    this.noiseBuf = null;
    this.pinkBuf = null;
    this.muted = false;
    this.musicMuted = false;
    this.volume = 0.78;
    this.sfxVol = 0.95;
    this.musicVol = 0.34;
    this.currentTrack = -1;
    this.currentPhase = 1;
    this.musicTimer = null;
    this.stepIdx = 0;
    this.nextNoteTime = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      // Master compressor for punchy, loud-yet-clean hits
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.002;
      comp.release.value = 0.14;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVol;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicMuted ? 0 : this.musicVol;

      // Synthetic dark stone cathedral reverb impulse
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._makeImpulse(1.35, 3.2);
      const revGain = this.ctx.createGain();
      revGain.gain.value = 0.22;

      this.sfxBus.connect(comp);
      this.sfxBus.connect(this.reverb);
      this.musicBus.connect(comp);
      this.musicBus.connect(this.reverb);
      this.reverb.connect(revGain);
      revGain.connect(comp);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      this.noiseBuf = this._makeNoise(1.2, false);
      this.pinkBuf = this._makeNoise(1.2, true);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMasterVol(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setSfxVol(v) {
    this.sfxVol = Math.max(0, Math.min(1, v));
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVol, this.ctx.currentTime, 0.02);
    }
  }

  setMusicVol(v) {
    this.musicVol = Math.max(0, Math.min(1, v));
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVol, this.ctx.currentTime, 0.03);
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setMusicMuted(m) {
    this.musicMuted = m;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(m ? 0 : this.musicVol, this.ctx.currentTime, 0.04);
    }
  }

  playUiClick(confirm = false) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    this._steelRing(t, confirm ? 840 : 590, confirm ? 0.14 : 0.08, confirm ? 0.18 : 0.1, 0.75);
  }

  playCalibrationChime() {
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    this._steelRing(t, 880, 0.25, 0.35, 1.1);
  }

  // Briefly duck music (-6 dB) on major parries/breaks/ripostes so combat steel slices cleanly through the mix
  duckMusic(duration = 0.24) {
    if (!this.musicBus || !this.ctx || this.musicMuted) return;
    const t = this.ctx.currentTime;
    const base = this.musicVol;
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setValueAtTime(Math.max(0.001, this.musicBus.gain.value), t);
    this.musicBus.gain.linearRampToValueAtTime(base * 0.45, t + 0.015);
    this.musicBus.gain.exponentialRampToValueAtTime(Math.max(0.001, base), t + duration);
  }

  _makeNoise(secs, pink) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * secs);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (!pink) {
        d[i] = w;
      } else {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
        b6 = w * 0.115926;
      }
    }
    return buf;
  }

  _makeImpulse(secs, decay) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * secs);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        d[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buf;
  }

  _makeShaper(amount) {
    const ws = this.ctx.createWaveShaper();
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    ws.curve = curve;
    return ws;
  }

  _getDest(pan = 0) {
    if (Math.abs(pan) > 0.04 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
      p.connect(this.sfxBus);
      return p;
    }
    return this.sfxBus;
  }

  _noiseBurst(t, dur, filterType, fStart, fEnd, q, gainPeak, pink = false, dest = this.sfxBus) {
    const src = this.ctx.createBufferSource();
    src.buffer = pink ? this.pinkBuf : this.noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) filt.frequency.exponentialRampToValueAtTime(Math.max(30, fEnd), t + dur);
    filt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.4);
    src.stop(t + dur + 0.02);
  }

  _subDrop(t, fStart, fEnd, dur, gainPeak, crunch = false, dest = this.sfxBus) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, fEnd), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainPeak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (crunch) {
      const ws = this._makeShaper(45);
      osc.connect(ws);
      ws.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Metallic forged-steel resonance using inharmonic modal ratios (Sekiro clang/shing!)
  _steelRing(t, baseFreq, dur, gainPeak, brightness = 1.0, dest = this.sfxBus) {
    const ratios = [1.0, 2.756, 5.404, 8.93];
    const weights = [0.55, 0.36 * brightness, 0.24 * brightness, 0.14 * brightness];
    for (let i = 0; i < ratios.length; i++) {
      const f = baseFreq * ratios[i];
      if (f > 14000) continue;
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 1.015, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.03);
      const g = this.ctx.createGain();
      const d = dur / (1 + i * 0.45);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainPeak * weights[i], t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + d + 0.02);
    }
  }

  // Play all active SFX bits emitted by Blood simulation this tick (with spatial stereo panning!)
  playMask(mask, parryPitch = 1, comboStep = 0, panX = 0) {
    if (!mask || this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;
    const dest = this._getDest(panX);

    // Duck music briefly on major parry/break/shatter/detonate/riposte/ultimate moments!
    if (mask & (4 | 8 | 16 | 131072 | 524288 | 2097152)) {
      this.duckMusic((mask & (16 | 524288 | 2097152)) ? 0.42 : 0.22);
    }

    // 1: SLASH — crisp blade air-slice with subtle anti-fatigue pitch variance
    if (mask & 1) {
      const pitchShift = (1 + (comboStep % 4) * 0.11) * jitter;
      this._noiseBurst(t, 0.095, 'bandpass', 2400 * pitchShift, 620 * pitchShift, 2.2, 0.34, true, dest);
      this._noiseBurst(t, 0.06, 'highpass', 3800 * pitchShift, 1800, 1.2, 0.16, false, dest);
    }
    // 2: HIT — Dead Cells crunchy meaty slash impact
    if (mask & 2) {
      this._subDrop(t, 165 * jitter, 46, 0.11, 0.48, true, dest);
      this._noiseBurst(t, 0.07, 'bandpass', 1900 * jitter, 420, 1.5, 0.42, false, dest);
      this._steelRing(t, 520 * jitter, 0.11, 0.14, 0.7, dest);
    }
    // 4: PERFECT PARRY — iconic Sekiro SHING! climbs in pitch with streak
    if (mask & 4) {
      const semi = Math.min(10, Math.max(1, parryPitch)) - 1;
      const mult = Math.pow(2, semi / 12);
      this._subDrop(t, 130, 36, 0.14, 0.55, true, dest);
      this._steelRing(t, 760 * mult, 0.42, 0.52, 1.25, dest);
      this._steelRing(t + 0.006, 1140 * mult, 0.34, 0.32, 1.1, dest);
      this._noiseBurst(t, 0.055, 'bandpass', 5200 * mult, 2600, 3.8, 0.46, false, dest);
    }
    // 16384: LATE DEFLECT — heavier, duller iron clank (distinct from Perfect!)
    if (mask & 16384) {
      this._subDrop(t, 110, 42, 0.12, 0.42, true, dest);
      this._steelRing(t, 340, 0.22, 0.36, 0.5, dest);
      this._noiseBurst(t, 0.06, 'bandpass', 1200, 500, 2.4, 0.32, true, dest);
    }
    // 32768: HEAVY HIT (Flash Counter / Charged Cleave / Finisher)
    if (mask & 32768) {
      this._subDrop(t, 140, 30, 0.22, 0.68, true, dest);
      this._noiseBurst(t, 0.12, 'bandpass', 2400, 320, 1.3, 0.55, false, dest);
      this._steelRing(t, 640, 0.28, 0.36, 1.0, dest);
    }
    // 2097152: INTERNAL WOUND DETONATION — fiery crystalline talisman cash-in!
    if (mask & 2097152) {
      this._subDrop(t, 155, 24, 0.38, 0.78, true, dest);
      this._steelRing(t, 1040, 0.46, 0.44, 1.3, dest);
      this._steelRing(t + 0.035, 1560, 0.38, 0.34, 1.25, dest);
      this._noiseBurst(t, 0.18, 'bandpass', 3600, 420, 1.4, 0.54, false, dest);
      this._chord(t + 0.015, [293.66, 440, 587.33], 0.45, 0.16, 'triangle', dest);
    }
    // 65536: POGO BOUNCE — snappy metallic spring ping!
    if (mask & 65536) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.exponentialRampToValueAtTime(980, t + 0.085);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.13);
      this._steelRing(t, 880, 0.16, 0.24, 0.9, dest);
    }
    // 131072: ARMOR SHATTER — heavy iron/stone crack + deep boom
    if (mask & 131072) {
      this._subDrop(t, 120, 26, 0.34, 0.72, true, dest);
      this._noiseBurst(t, 0.18, 'bandpass', 1600, 220, 1.0, 0.55, false, dest);
      this._steelRing(t, 440, 0.48, 0.46, 1.1, dest);
      this._steelRing(t + 0.04, 880, 0.36, 0.32, 1.2, dest);
    }
    // 8: POSTURE BREAK — thunderous shatter + resonant bell
    if (mask & 8) {
      this._subDrop(t, 115, 24, 0.42, 0.76, true, dest);
      this._steelRing(t, 510, 0.65, 0.54, 1.3, dest);
      this._steelRing(t + 0.03, 765, 0.55, 0.42, 1.2, dest);
      this._noiseBurst(t, 0.2, 'highpass', 2200, 700, 1.1, 0.48, false, dest);
    }
    // 16: RUNIC RIPOSTE — dramatic cleave + dark cathedral chord
    if (mask & 16) {
      this._subDrop(t, 135, 22, 0.52, 0.82, true, dest);
      this._noiseBurst(t, 0.18, 'bandpass', 3400, 380, 1.4, 0.62, false, dest);
      this._steelRing(t, 660, 0.65, 0.56, 1.3, dest);
      this._chord(t + 0.02, [146.83, 220.0, 293.66, 440.0], 0.65, 0.24, 'sawtooth', dest);
    }
    // 524288: ULTIMATE (ASTRAL JUDGEMENT)
    if (mask & 524288) {
      this._subDrop(t, 180, 26, 0.55, 0.8, true, dest);
      this._chord(t, [146.83, 220.0, 349.23, 587.33], 0.85, 0.28, 'sawtooth', dest);
      this._steelRing(t + 0.04, 920, 0.65, 0.48, 1.35, dest);
    }
    // 32: CRIMSON PERILOUS WARNING — unmistakable horn + sharp danger ping!
    if (mask & 32) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(118, t + 0.26);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(920, t);
      filt.frequency.exponentialRampToValueAtTime(240, t + 0.26);
      filt.Q.value = 3.5;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.42, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(filt);
      filt.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.3);
      this._steelRing(t, 1520, 0.18, 0.24, 1.0, dest);
    }
    // 64: HURT
    if (mask & 64) {
      this._subDrop(t, 120, 36, 0.2, 0.62, true, dest);
      this._noiseBurst(t, 0.14, 'lowpass', 900, 180, 1.2, 0.5, true, dest);
    }
    // 8192: GUARD CRUSH
    if (mask & 8192) {
      this._subDrop(t, 92, 24, 0.3, 0.68, true, dest);
      this._steelRing(t, 220, 0.35, 0.44, 0.6, dest);
    }
    // 128: DASH — tight air whoosh
    if (mask & 128) {
      this._noiseBurst(t, 0.11, 'bandpass', 950, 2600, 1.8, 0.3, true, dest);
    }
    // 256: CAST ARCANE CRESCENT
    if (mask & 256) {
      this._noiseBurst(t, 0.16, 'bandpass', 1800, 4200, 3.0, 0.26, true, dest);
      this._chord(t, [440, 659.25, 880], 0.22, 0.16, 'triangle', dest);
    }
    // 512: REFLECT — crystalline arcane chime!
    if (mask & 512) {
      this._chord(t, [587.33, 880, 1174.66], 0.36, 0.22, 'sine', dest);
    }
    // 262144: AEGIS WARD
    if (mask & 262144) {
      this._chord(t, [293.66, 440, 587.33, 739.99], 0.4, 0.18, 'triangle', dest);
    }
    // 1048576: BLINK STRIKE
    if (mask & 1048576) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.13);
      this._noiseBurst(t, 0.1, 'bandpass', 3200, 900, 2.5, 0.24, true, dest);
    }
    // 1024: PHASE 2 TRANSITION
    if (mask & 1024) {
      this._subDrop(t, 110, 24, 0.6, 0.72, true, dest);
      this._chord(t, [110, 164.81, 220, 261.63], 0.85, 0.24, 'sawtooth', dest);
    }
    // 2048: JUMP
    if (mask & 2048) {
      this._noiseBurst(t, 0.065, 'bandpass', 520, 1450, 1.4, 0.18, true, dest);
    }
    // 4096: BOSS DIE
    if (mask & 4096) {
      this._subDrop(t, 130, 20, 0.85, 0.82, true, dest);
      this._steelRing(t, 380, 1.1, 0.5, 1.1, dest);
      this._chord(t + 0.05, [146.83, 220, 293.66, 369.99, 587.33], 1.2, 0.26, 'sawtooth', dest);
    }
    // 4194304: WINDUP TELL — MELEE STEEL DRAW (sharp blade draw glint!)
    if (mask & 4194304) {
      this._steelRing(t, 1320 * jitter, 0.16, 0.22, 1.1, dest);
      this._noiseBurst(t, 0.09, 'highpass', 3200, 5600, 2.2, 0.14, false, dest);
    }
    // 8388608: WINDUP TELL — ARCANE ORB GATHER (rising ethereal shimmer!)
    if (mask & 8388608) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(370, t);
      osc.frequency.exponentialRampToValueAtTime(740, t + 0.26);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 0.3);
      this._chord(t + 0.02, [554.37, 830.61], 0.26, 0.09, 'triangle', dest);
    }
    // 16777216: WINDUP TELL — GROUND SHOCKWAVE SLAM (deep earth hoist rumble!)
    if (mask & 16777216) {
      this._subDrop(t, 92, 48, 0.28, 0.44, true, dest);
      this._noiseBurst(t, 0.22, 'lowpass', 320, 120, 1.5, 0.32, true, dest);
    }
  }

  _chord(t, freqs, dur, gainEach, type, dest = this.sfxBus) {
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(2200, t);
    filt.frequency.exponentialRampToValueAtTime(480, t + dur);
    filt.connect(dest);
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainEach, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.03);
    }
  }

  // ---- PROCEDURAL ADAPTIVE MUSIC SCHEDULER ----
  setTrack(bossIndex, phase = 1) {
    this.currentPhase = phase;
    if (this.currentTrack === bossIndex && this.musicTimer) return;
    this.currentTrack = bossIndex;
    this.stepIdx = 0;
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (!this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    this.musicTimer = setInterval(() => this._scheduleMusic(), 45);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.currentTrack = -1;
  }

  _midiToHz(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _playMusicVoice(t, midi, dur, type, gainPeak, cutoff = 1400) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(this._midiToHz(midi), t);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(160, cutoff * 0.32), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.musicBus);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  // Warm atmospheric string/choir pad swells so arenas feel full & orchestral
  _playMusicPad(t, midis, dur, gainEach, cutoff = 680) {
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(cutoff, t);
    filt.connect(this.musicBus);
    for (const m of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this._midiToHz(m), t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gainEach, t + Math.min(0.28, dur * 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      g.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.06);
    }
  }

  _playMusicDrum(t, kind) {
    if (kind === 'kick') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(g);
      g.connect(this.musicBus);
      osc.start(t);
      osc.stop(t + 0.18);
    } else if (kind === 'hat' || kind === 'snare') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = kind === 'hat' ? 'highpass' : 'bandpass';
      f.frequency.value = kind === 'hat' ? 6800 : 1850;
      const g = this.ctx.createGain();
      const dur = kind === 'hat' ? 0.045 : 0.11;
      g.gain.setValueAtTime(kind === 'hat' ? 0.12 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.musicBus);
      src.start(t, Math.random() * 0.4);
      src.stop(t + dur + 0.02);
    }
  }

  _scheduleMusic() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicMuted) return;
    const lookahead = 0.16;
    const tr = this.currentTrack;
    const p2 = this.currentPhase >= 2;

    const bpm = tr === -2 ? 66 : tr === 4 ? 86 : tr === 0 ? (p2 ? 142 : 130) : tr === 1 ? (p2 ? 128 : 116) : tr === 2 ? (p2 ? 114 : 104) : (p2 ? 152 : 138);
    const stepDur = 60 / bpm / 2;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const t = this.nextNoteTime;
      const s = this.stepIdx;

      if (tr === -2) {
        // TITLE SCREEN: Sparse haunting Eclipse Cathedral ambient bells + warm drone pad
        const bells = [74, 0, 0, 69, 0, 0, 65, 0, 69, 0, 0, 62, 0, 0, 0, 0];
        if (bells[s % 16]) this._playMusicVoice(t, bells[s % 16], 1.8, 'sine', 0.12, 1600);
        if (s % 16 === 0) this._playMusicPad(t, [38, 50, 57, 62], stepDur * 15, 0.08, 480);
        if (s % 16 === 8) this._playMusicPad(t, [34, 46, 53, 57], stepDur * 7.5, 0.07, 460);
      } else if (tr === 4) {
        // DOJO: Calm Japanese Yo/Hirajoshi pentatonic koto + soft atmospheric drone
        const koto = [62, 0, 64, 67, 0, 69, 67, 0, 74, 0, 69, 67, 64, 0, 62, 0];
        const note = koto[s % 16];
        if (note) this._playMusicVoice(t, note, 0.55, 'triangle', 0.22, 1800);
        if (s % 16 === 0) this._playMusicPad(t, [38, 50, 57], 2.6, 0.11, 520);
        if (s % 16 === 8) this._playMusicPad(t, [45, 52, 57], 2.2, 0.09, 520);
      } else if (tr === 0) {
        // VEYR: Cinder Forge — driving D Dorian bass + taiko drums + brass stabs + warm pad
        const bass = [38, 38, 45, 38, 41, 38, 43, 41, 38, 38, 45, 48, 43, 41, 40, 38];
        const lead = [62, 0, 65, 69, 0, 67, 65, 62, 64, 0, 69, 72, 69, 0, 67, 65];
        this._playMusicVoice(t, bass[s % 16], stepDur * 0.9, 'sawtooth', 0.24, p2 ? 950 : 680);
        if (s % 16 === 0) this._playMusicPad(t, [50, 57, 62], stepDur * 7.8, 0.08, p2 ? 920 : 640);
        if (s % 16 === 8) this._playMusicPad(t, [48, 55, 60], stepDur * 7.8, 0.08, p2 ? 920 : 640);
        if (s % 4 === 0 || (p2 && s % 4 === 3)) this._playMusicDrum(t, 'kick');
        if (s % 4 === 2) this._playMusicDrum(t, 'snare');
        if (p2) this._playMusicDrum(t, 'hat');
        if (lead[s % 16] && (p2 || s % 2 === 0)) {
          this._playMusicVoice(t, lead[s % 16], stepDur * 1.4, 'square', 0.12, 1600);
        }
      } else if (tr === 1) {
        // SERAPHINA: Astral 6/8 Waltz — shimmering harp arpeggios + lush mystic string pad
        const arp = [57, 64, 69, 72, 69, 64, 55, 62, 67, 71, 67, 62, 53, 60, 65, 69, 65, 60, 52, 59, 64, 68, 64, 59];
        const bass = [45, 0, 0, 0, 0, 0, 43, 0, 0, 0, 0, 0, 41, 0, 0, 0, 0, 0, 40, 0, 0, 0, 0, 0];
        this._playMusicVoice(t, arp[s % 24], stepDur * 1.8, 'triangle', 0.2, 2400);
        if (bass[s % 24]) {
          this._playMusicVoice(t, bass[s % 24], stepDur * 5.2, 'sawtooth', 0.2, 560);
          this._playMusicPad(t, [bass[s % 24] + 12, bass[s % 24] + 19], stepDur * 5.8, 0.08, 760);
        }
        if (s % 6 === 0) this._playMusicDrum(t, 'kick');
        if (p2 && (s % 6 === 3 || s % 6 === 5)) this._playMusicDrum(t, 'hat');
        if (p2 && s % 6 === 0) this._playMusicVoice(t, arp[s % 24] + 12, stepDur * 2.2, 'sine', 0.14, 2800);
      } else if (tr === 2) {
        // KALDOR: Iron Juggernaut — heavy slow march + low brass + ominous storm pad
        const bass = [36, 0, 36, 39, 36, 0, 43, 42, 36, 0, 36, 39, 41, 39, 36, 34];
        const brass = [48, 0, 0, 0, 51, 0, 0, 0, 55, 0, 54, 0, 51, 0, 48, 0];
        if (bass[s % 16]) this._playMusicVoice(t, bass[s % 16], stepDur * 1.2, 'sawtooth', 0.28, 520);
        if (brass[s % 16]) this._playMusicVoice(t, brass[s % 16], stepDur * 2.4, 'sawtooth', 0.16, 980);
        if (s % 16 === 0) this._playMusicPad(t, [48, 51, 55], stepDur * 14, 0.09, 540);
        if (s % 4 === 0) this._playMusicDrum(t, 'kick');
        if (s % 8 === 4) this._playMusicDrum(t, 'snare');
        if (p2 && s % 4 === 2) this._playMusicDrum(t, 'kick');
      } else {
        // MALAKOR: Eclipse Sovereign — high-intensity harmonic minor gothic climax + choir pad!
        const bass = [40, 40, 47, 40, 48, 47, 45, 43, 40, 40, 47, 51, 52, 47, 45, 43];
        const lead = [64, 67, 71, 76, 75, 71, 67, 64, 67, 71, 76, 79, 75, 71, 69, 67];
        this._playMusicVoice(t, bass[s % 16], stepDur * 0.85, 'sawtooth', 0.26, p2 ? 1200 : 820);
        if (s % 16 === 0) this._playMusicPad(t, [52, 55, 59, 64], stepDur * 7.8, 0.09, p2 ? 1050 : 720);
        if (s % 16 === 8) this._playMusicPad(t, [47, 54, 59, 63], stepDur * 7.8, 0.09, p2 ? 1050 : 720);
        if (s % 2 === 0 || p2) this._playMusicVoice(t, lead[s % 16], stepDur * 1.1, 'square', p2 ? 0.15 : 0.11, 2100);
        if (s % 4 === 0 || s % 4 === 3) this._playMusicDrum(t, 'kick');
        if (s % 4 === 2) this._playMusicDrum(t, 'snare');
        this._playMusicDrum(t, 'hat');
        if (p2 && s % 8 === 0) this._playMusicVoice(t, 52, stepDur * 7.2, 'sawtooth', 0.16, 1100);
      }

      this.stepIdx++;
      this.nextNoteTime += stepDur;
    }
  }
}
