class SeismoAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordingDest: MediaStreamAudioDestinationNode | null = null;
  private mediaElementSources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
  private muted = false;
  private lastPingMs = 0;
  private eewAudioEl: HTMLAudioElement | null = null;
  private tsunamiAudioEl: HTMLAudioElement | null = null;
  private ambientNodes: {
    noiseSource: AudioBufferSourceNode | null;
    rumbleGain: GainNode | null;
    creakTimer: number | null;
    chaosTimer: number | null;
  } = { noiseSource: null, rumbleGain: null, creakTimer: null, chaosTimer: null };

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 1;
    }
    if (this.muted) {
      this.stopAllBroadcastAudio();
    }
    return this.muted;
  }

  public stopAllBroadcastAudio(): void {
    this.stopAuthenticEEW();
    this.stopTsunamiAlarm();
    this.stopQuakeAmbience();
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);
        try {
          this.recordingDest = this.ctx.createMediaStreamDestination();
          this.masterGain.connect(this.recordingDest);
        } catch {
          this.recordingDest = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 1;
    }
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(ctx.destination);
      if (this.recordingDest) {
        this.masterGain.connect(this.recordingDest);
      }
    }
    return this.masterGain;
  }

  private connectMediaElement(el: HTMLAudioElement): void {
    try {
      this.unlock();
      if (!this.ctx) return;
      let source = this.mediaElementSources.get(el);
      if (!source) {
        source = this.ctx.createMediaElementSource(el);
        this.mediaElementSources.set(el, source);
      }
      source.connect(this.getOutputNode(this.ctx));
    } catch {
      // Fallback: browser plays element directly to speakers
    }
  }

  /**
   * Returns a live MediaStream carrying all SeismoLab alarm MP3s and tremor effects
   * without triggering any screen-share or microphone prompt.
   */
  public getRecordingStream(): MediaStream | null {
    this.unlock();
    return this.recordingDest ? this.recordingDest.stream : null;
  }

  private ready(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /**
   * Authentic Japanese NHK EEW broadcast warning MP3.
   */
  public playAuthenticEEW(onEnded?: () => void): void {
    if (this.muted || typeof window === 'undefined') return;
    this.stopAuthenticEEW();
    try {
      const el = new Audio('/assets/aistudio/Japanese_Earthquake_Warning_b01be8b6.mp3');
      el.volume = 0.85;
      if (onEnded) el.addEventListener('ended', onEnded, { once: true });
      this.connectMediaElement(el);
      this.eewAudioEl = el;
      el.play().catch(() => this.playEEWAlert('emergency'));
    } catch {
      this.playEEWAlert('emergency');
    }
  }

  public stopAuthenticEEW(): void {
    if (this.eewAudioEl) {
      try {
        this.eewAudioEl.pause();
        this.eewAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.eewAudioEl = null;
    }
  }

  /**
   * Trimmed authentic "Tsunami Alarm Television" audio extracted from user's uploaded MP4.
   */
  public playTsunamiAlarm(loop = false): void {
    if (this.muted || typeof window === 'undefined') return;
    this.stopTsunamiAlarm();
    try {
      const el = new Audio('/assets/aistudio/tsunami_alarm_tv.mp3');
      el.volume = 0.9;
      el.loop = loop;
      this.connectMediaElement(el);
      this.tsunamiAudioEl = el;
      el.play().catch(() => this.playTsunamiFallbackSynth());
    } catch {
      this.playTsunamiFallbackSynth();
    }
  }

  public stopTsunamiAlarm(): void {
    if (this.tsunamiAudioEl) {
      try {
        this.tsunamiAudioEl.pause();
        this.tsunamiAudioEl.currentTime = 0;
      } catch {
        // ignore
      }
      this.tsunamiAudioEl = null;
    }
  }

  private playTsunamiFallbackSynth(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.14;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.08, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.getOutputNode(ctx));
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  /**
   * Eerie building/camera earthquake soundscape: low deep earth groan, rattling resonance,
   * and periodic structural creaks/groans scaled by magnitude strength (0..1).
   */
  public startQuakeAmbience(strengthNorm: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.stopQuakeAmbience();

    const s = Math.max(0.15, Math.min(1.0, strengthNorm));
    const sampleRate = ctx.sampleRate;
    const bufferSize = sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 3.2;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(75 + s * 120, ctx.currentTime);

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.setValueAtTime(0.001, ctx.currentTime);
    rumbleGain.gain.linearRampToValueAtTime(0.08 + s * 0.22, ctx.currentTime + 0.25);

    noise.connect(filter);
    filter.connect(rumbleGain);
    rumbleGain.connect(this.getOutputNode(ctx));
    noise.start();

    // Periodic eerie structural creaks / rattling glass clicks / deep groan tones
    const creakTimer = window.setInterval(() => {
      const c = this.ready();
      if (!c) return;
      const now = c.currentTime;

      // Low structural groan sweep
      const groan = c.createOscillator();
      const groanGain = c.createGain();
      groan.type = 'sawtooth';
      const baseF = 44 + Math.random() * 38;
      groan.frequency.setValueAtTime(baseF, now);
      groan.frequency.exponentialRampToValueAtTime(baseF * (0.72 + Math.random() * 0.65), now + 0.28);

      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(160 + s * 280, now);
      bp.Q.setValueAtTime(5, now);

      groanGain.gain.setValueAtTime(0.001, now);
      groanGain.gain.linearRampToValueAtTime(0.025 + s * 0.055, now + 0.05);
      groanGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

      groan.connect(bp);
      bp.connect(groanGain);
      groanGain.connect(this.getOutputNode(c));
      groan.start(now);
      groan.stop(now + 0.35);

      // Sharp light rattle click (like trembling light fixture / camera housing)
      if (Math.random() < 0.72) {
        const rattle = c.createOscillator();
        const rGain = c.createGain();
        rattle.type = 'square';
        rattle.frequency.setValueAtTime(240 + Math.random() * 680, now + 0.06);
        rGain.gain.setValueAtTime(0.001, now + 0.06);
        rGain.gain.linearRampToValueAtTime(0.012 + s * 0.022, now + 0.075);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        rattle.connect(rGain);
        rGain.connect(this.getOutputNode(c));
        rattle.start(now + 0.06);
        rattle.stop(now + 0.16);
      }
    }, 340);

    // Layered realistic street chaos for strong earthquakes (car alarms, sirens, barking dogs)
    const chaosTimer = window.setInterval(() => {
      if (s < 0.4) return;
      const c = this.ready();
      if (!c) return;
      const now = c.currentTime;
      const chaosScale = Math.max(0.2, Math.min(1, (s - 0.35) / 0.65));

      // 1. Car alarm pulsing horn (distant bandpass-filtered dual tone)
      if (Math.random() < 0.34 + chaosScale * 0.28) {
        const pulses = 2 + Math.floor(Math.random() * 2);
        for (let p = 0; p < pulses; p++) {
          const t = now + p * 0.34;
          const o1 = c.createOscillator();
          const o2 = c.createOscillator();
          const bp = c.createBiquadFilter();
          const g = c.createGain();
          o1.type = 'sawtooth';
          o2.type = 'square';
          o1.frequency.setValueAtTime(420, t);
          o2.frequency.setValueAtTime(530, t);
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(920, t);
          bp.Q.setValueAtTime(1.6, t);
          g.gain.setValueAtTime(0.001, t);
          g.gain.linearRampToValueAtTime(0.024 * chaosScale, t + 0.015);
          g.gain.setValueAtTime(0.02 * chaosScale, t + 0.16);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.21);
          o1.connect(bp);
          o2.connect(bp);
          bp.connect(g);
          g.connect(this.getOutputNode(c));
          o1.start(t);
          o2.start(t);
          o1.stop(t + 0.22);
          o2.stop(t + 0.22);
        }
      }

      // 2. Distant emergency siren (smooth Japanese hi-lo / sweeping wail)
      if (Math.random() < 0.18 + chaosScale * 0.2) {
        const siren = c.createOscillator();
        const lp = c.createBiquadFilter();
        const g = c.createGain();
        siren.type = 'triangle';
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1450, now);
        siren.frequency.setValueAtTime(660, now);
        siren.frequency.linearRampToValueAtTime(940, now + 0.48);
        siren.frequency.linearRampToValueAtTime(660, now + 0.96);
        siren.frequency.linearRampToValueAtTime(940, now + 1.44);
        siren.frequency.linearRampToValueAtTime(650, now + 1.9);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.026 * chaosScale, now + 0.22);
        g.gain.setValueAtTime(0.022 * chaosScale, now + 1.45);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.95);
        siren.connect(lp);
        lp.connect(g);
        g.connect(this.getOutputNode(c));
        siren.start(now);
        siren.stop(now + 1.98);
      }

      // 3. Barking dogs (short rhythmic pitch-drop vocal bursts)
      if (Math.random() < 0.28 + chaosScale * 0.24) {
        const barks = 2 + Math.floor(Math.random() * 2);
        for (let b = 0; b < barks; b++) {
          const bt = now + b * (0.24 + Math.random() * 0.12);
          const bark = c.createOscillator();
          const bp = c.createBiquadFilter();
          const g = c.createGain();
          const basePitch = 360 + Math.random() * 140;
          bark.type = 'sawtooth';
          bark.frequency.setValueAtTime(basePitch * 1.15, bt);
          bark.frequency.exponentialRampToValueAtTime(basePitch * 0.62, bt + 0.13);
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(760 + Math.random() * 240, bt);
          bp.Q.setValueAtTime(2.6, bt);
          g.gain.setValueAtTime(0.001, bt);
          g.gain.linearRampToValueAtTime(0.028 * chaosScale, bt + 0.018);
          g.gain.exponentialRampToValueAtTime(0.001, bt + 0.15);
          bark.connect(bp);
          bp.connect(g);
          g.connect(this.getOutputNode(c));
          bark.start(bt);
          bark.stop(bt + 0.17);
        }
      }
    }, 980);

    this.ambientNodes = {
      noiseSource: noise,
      rumbleGain,
      creakTimer,
      chaosTimer,
    };
  }

  public stopQuakeAmbience(): void {
    const { noiseSource, rumbleGain, creakTimer, chaosTimer } = this.ambientNodes;
    if (creakTimer !== null) {
      window.clearInterval(creakTimer);
    }
    if (chaosTimer !== null) {
      window.clearInterval(chaosTimer);
    }
    if (rumbleGain && this.ctx) {
      try {
        rumbleGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      } catch {
        // ignore
      }
    }
    if (noiseSource) {
      try {
        noiseSource.stop(this.ctx ? this.ctx.currentTime + 0.35 : 0);
      } catch {
        // ignore
      }
    }
    this.ambientNodes = { noiseSource: null, rumbleGain: null, creakTimer: null, chaosTimer: null };
  }

  /**
   * Subtle sharp initial P-wave rattle thump on camera onset.
   */
  public playPWaveRattle(strengthNorm = 0.4): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06 + strengthNorm * 0.08, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playRupture(magnitude: number): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const strength = Math.max(0.25, Math.min(1, (magnitude - 2.5) / 6.5));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 - strength * 35, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.55);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18 * strength + 0.05, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playStationPing(intensityNorm = 0.5): void {
    const ctx = this.ready();
    if (!ctx) return;

    const nowMs = performance.now();
    if (nowMs - this.lastPingMs < 75) return;
    this.lastPingMs = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 680 + intensityNorm * 420;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.12, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playEEWAlert(level: 'advisory' | 'warning' | 'emergency'): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;

    if (level === 'advisory') {
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.14;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.08, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(this.getOutputNode(ctx));
        osc.start(start);
        osc.stop(start + 0.3);
      });
      return;
    }

    const repeats = level === 'emergency' ? 3 : 2;
    const f1 = level === 'emergency' ? 660 : 587;
    const f2 = level === 'emergency' ? 880 : 784;

    for (let r = 0; r < repeats; r++) {
      const start = now + r * 0.42;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level === 'emergency' ? 'sawtooth' : 'triangle';

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, start);

      osc.frequency.setValueAtTime(f1, start);
      osc.frequency.setValueAtTime(f2, start + 0.15);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(level === 'emergency' ? 0.09 : 0.07, start + 0.02);
      gain.gain.setValueAtTime(level === 'emergency' ? 0.085 : 0.065, start + 0.29);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(start);
      osc.stop(start + 0.4);
    }
  }

  public playSWaveRumble(mmi: number): void {
    const ctx = this.ready();
    if (!ctx) return;

    const now = ctx.currentTime;
    const intensity = Math.max(0.2, Math.min(1, (mmi - 1.5) / 7.5));
    const duration = 0.75 + intensity * 1.1;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 3.0;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(105 + intensity * 95, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutputNode(ctx));
    noise.start(now);
    noise.stop(now + duration + 0.05);
  }
}

export const seismoAudio = new SeismoAudio();
