/**
 * Zero-dependency Web Audio synthesizer for Toybox Roller.
 * Includes Layered Reactive BGM (4 tier layers), 3D spatial stereo panning,
 * dynamic surface rolling audio, and ambient rain audio.
 */
export type SurfaceAudioKind = 'wood' | 'rug' | 'tile' | 'soap' | 'sand';

export class SoundFX {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  public muted = false;
  public sfxEnabled = true;
  public sfxVolume = 0.85;
  public musicVolume = 0.45;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private activeTier = 1;
  private musicActive = false;

  // Spatial continuous rain noise node
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainActive = false;

  // Surface roll loop state
  private rollAccum = 0;
  private unlocked = false;

  private getDest(ctx: AudioContext): AudioNode {
    if (!this.sfxGain) {
      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.setValueAtTime(this.effectiveSfxGain(), ctx.currentTime);
      this.sfxGain.connect(ctx.destination);
    }
    return this.sfxGain;
  }

  private effectiveSfxGain(): number {
    if (this.muted || !this.sfxEnabled) return 0;
    return Math.max(0, Math.min(1, this.sfxVolume));
  }

  private syncSfxGain(): void {
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.effectiveSfxGain(), this.ctx.currentTime, 0.03);
    }
  }

  private ensure(): AudioContext | null {
    if (this.muted || !this.sfxEnabled || this.sfxVolume <= 0.005 || !this.unlocked) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.ctx) this.getDest(this.ctx);
    return this.ctx;
  }

  /** Safely unlock WebAudio on the first user gesture without throwing. */
  public unlock(): void {
    try {
      this.unlocked = true;
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (this.ctx) this.getDest(this.ctx);
    } catch {
      // Autoplay or restricted environment — ignore cleanly
    }
  }

  /** Crisp rising studio chime played during the KBT intro reveal. */
  public playIntroChime(): void {
    try {
      const ctx = this.ctx;
      if (this.muted || !this.sfxEnabled || !ctx || ctx.state !== 'running') return;
      const dest = this.getDest(ctx);
      const now = ctx.currentTime;
      const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        shimmer.type = 'sine';
        osc.frequency.setValueAtTime(f, t);
        shimmer.frequency.setValueAtTime(f * 2, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.11, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain);
        shimmer.connect(gain);
        gain.connect(dest);
        osc.start(t);
        shimmer.start(t);
        osc.stop(t + 0.58);
        shimmer.stop(t + 0.58);
      });
    } catch {
      // Ignore audio errors cleanly
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.syncSfxGain();
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(m || !this.rainActive ? 0 : 0.04, this.ctx.currentTime, 0.12);
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    this.syncSfxGain();
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.syncSfxGain();
  }

  public setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
  }

  public setMusicTier(tier: number): void {
    this.activeTier = Math.max(1, Math.min(4, tier));
  }

  public startMusic(): void {
    if (this.musicActive) return;
    this.musicActive = true;
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    // 136 BPM eighth-note step scheduler (~220ms)
    this.musicTimer = window.setInterval(() => {
      if (!this.musicActive || this.muted || this.musicVolume <= 0.01) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      this.scheduleMusicStep(ctx, this.musicStep % 16);
      this.musicStep += 1;
    }, 220);
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusicStep(ctx: AudioContext, step: number): void {
    const now = ctx.currentTime;
    const vol = this.musicVolume * 0.085;

    // Layer 1: Playful marimba/pluck melody (always on at Tier 1+)
    const pluckNotes = [523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 0, 523.25, 0, 440, 523.25, 587.33, 0, 783.99, 0];
    const pf = pluckNotes[step];
    if (pf > 0) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pf, now);
      g.gain.setValueAtTime(vol * 0.9, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // Layer 2: Bouncy bassline (unlocks at Tier 2+)
    if (this.activeTier >= 2) {
      const bassNotes = [130.81, 0, 0, 0, 146.83, 0, 164.81, 0, 110, 0, 0, 0, 130.81, 0, 196, 0];
      const bf = bassNotes[step];
      if (bf > 0) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(bf, now);
        g.gain.setValueAtTime(vol * 1.35, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }

    // Layer 3: Cheerful soft shaker/kick percussion (unlocks at Tier 3+)
    if (this.activeTier >= 3) {
      if (step % 4 === 0) {
        const kick = ctx.createOscillator();
        const g = ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(125, now);
        kick.frequency.exponentialRampToValueAtTime(48, now + 0.09);
        g.gain.setValueAtTime(vol * 1.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        kick.connect(g);
        g.connect(ctx.destination);
        kick.start(now);
        kick.stop(now + 0.12);
      } else if (step % 2 === 1) {
        const bufLen = Math.floor(ctx.sampleRate * 0.035);
        const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(5200, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol * 0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        src.connect(hp);
        hp.connect(g);
        g.connect(ctx.destination);
        src.start(now);
      }
    }

    // Layer 4: Bright celebratory chimes (unlocks at Tier 4 MEGA!)
    if (this.activeTier >= 4 && (step === 0 || step === 6 || step === 12)) {
      const chimes = [1046.5, 1318.51, 1567.98];
      const cf = chimes[(step / 6) | 0] ?? 1046.5;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(cf, now);
      g.gain.setValueAtTime(vol * 0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.44);
    }
  }

  public setRainAmbience(active: boolean): void {
    this.rainActive = active;
    if (!active) {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      }
      return;
    }
    const ctx = this.ensure();
    if (!ctx) return;
    if (!this.rainSource) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.08 * w) / 1.08;
        last = data[i];
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(1400, ctx.currentTime);
      lp.Q.setValueAtTime(0.5, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, ctx.currentTime);
      src.connect(lp);
      lp.connect(g);
      g.connect(ctx.destination);
      src.start();
      this.rainSource = src;
      this.rainGain = g;
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, ctx.currentTime, 0.25);
    }
  }

  /** Helper for distance-attenuated stereo-panned 3D audio effects. */
  public playSpatialTone(opts: {
    freqStart: number;
    freqEnd?: number;
    duration?: number;
    type?: OscillatorType;
    volume?: number;
    pan: number; // -1 left .. +1 right
    distFactor: number; // 0 silent .. 1 close
  }): void {
    if (opts.distFactor <= 0.05) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = opts.duration ?? 0.14;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'triangle';
    osc.frequency.setValueAtTime(opts.freqStart, now);
    if (opts.freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + dur);
    }
    const peak = Math.min(0.25, (opts.volume ?? 0.12) * opts.distFactor);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, opts.pan)), now);
      osc.connect(g);
      g.connect(panner);
      panner.connect(this.getDest(ctx));
    } else {
      osc.connect(g);
      g.connect(this.getDest(ctx));
    }
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** Dynamic rolling surface sound texture triggered softly proportional to ball speed. */
  public tickSurfaceRoll(dt: number, speed: number, surface: SurfaceAudioKind): void {
    if (speed < 2.2 || this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.rollAccum += dt * (speed / 5.5);
    const interval = surface === 'soap' ? 0.11 : surface === 'tile' ? 0.15 : 0.18;
    if (this.rollAccum < interval) return;
    this.rollAccum = 0;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const gainVal = Math.min(0.045, speed * 0.003);

    if (surface === 'soap') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(720 + Math.random() * 480, now);
      osc.frequency.exponentialRampToValueAtTime(1400, now + 0.06);
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (surface === 'tile') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420 + Math.random() * 140, now);
      g.gain.setValueAtTime(gainVal * 0.85, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (surface === 'rug' || surface === 'sand') {
      const bufLen = Math.floor(ctx.sampleRate * 0.05);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(surface === 'sand' ? 950 : 480, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal * 1.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.getDest(ctx));
      src.start(now);
    } else {
      // Hollow wood clack
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + Math.random() * 40, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.045);
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now);
      osc.stop(now + 0.06);
    }
  }

  public playPop(pitchMult = 1.0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 * pitchMult * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(740 * pitchMult * jitter, now + 0.085);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playEmotePop(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 780].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, now + i * 0.055 + 0.08);
      g.gain.setValueAtTime(0.12, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.11);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.12);
    });
  }

  public playDominoClack(pitchScale = 1.0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(520 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitchScale, now + 0.04);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playFormEvolve(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      g.gain.setValueAtTime(0.16, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.34);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.36);
    });
  }

  public playBossExplode(): void {
    this.playSmash();
    this.playMegaThump();
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.12 + i * 0.07);
      g.gain.setValueAtTime(0.17, now + 0.12 + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + i * 0.07 + 0.48);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + 0.12 + i * 0.07);
      osc.stop(now + 0.12 + i * 0.07 + 0.5);
    });
  }

  public playShutterSnap(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufLen = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    src.connect(g);
    g.connect(this.getDest(ctx));
    src.start(now);
  }

  public playBoing(pitchMult = 1.0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(440 * pitchMult, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(230 * pitchMult, now + 0.25);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playSoftBounce(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.2);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playSqueak(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.1);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSmash(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    oGain.gain.setValueAtTime(0.24, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(oGain);
    oGain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.27);

    const bufSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.Q.setValueAtTime(0.9, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.getDest(ctx));
    noise.start(now);
  }

  public playTierUp(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      const now = ctx.currentTime + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }

  public playVictory(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      const now = ctx.currentTime + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playClick(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playComboMarimba(combo: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.max(0, Math.min(scale.length - 1, (combo - 1) % scale.length));
    const freq = scale[idx];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.25);
    osc2.stop(now + 0.14);
  }

  public playMagnet(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 440, 660, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      gain.gain.setValueAtTime(0.13, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.2);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.22);
    });
  }

  public playDashChargeTick(pct: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + pct * 360, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playDashRelease(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.34);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playFeverStart(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      gain.gain.setValueAtTime(0.16, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.35);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.38);
    });
  }

  public playMegaThump(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bass = ctx.createOscillator();
    const bg = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(135, now);
    bass.frequency.exponentialRampToValueAtTime(36, now + 0.48);
    bg.gain.setValueAtTime(0.38, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    bass.connect(bg);
    bg.connect(this.getDest(ctx));
    bass.start(now);
    bass.stop(now + 0.56);

    [261.63, 392.0, 523.25, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.04 + i * 0.05);
      gain.gain.setValueAtTime(0.18, now + 0.04 + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55 + i * 0.05);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + 0.04 + i * 0.05);
      osc.stop(now + 0.6 + i * 0.05);
    });
  }

  public playOverflowAlarm(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 740, 520, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.085);
      gain.gain.setValueAtTime(0.14, now + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + i * 0.085);
      osc.stop(now + i * 0.085 + 0.18);
    });
  }

  public playSlideWhoosh(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.35);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playBumpLoseToy(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.2);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playCapsulePop(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      gain.gain.setValueAtTime(0.18, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.32);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.34);
    });
  }

  public playMissionComplete(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.075);
      gain.gain.setValueAtTime(0.16, now + i * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.28);
      osc.connect(gain);
      gain.connect(this.getDest(ctx));
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.3);
    });
  }

  /* ================= PUZZLE MODE SFX ================= */
  public playSwitchClick(active = true): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(active ? 520 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(active ? 860 : 210, now + 0.09);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playGateUnlock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.065);
      g.gain.setValueAtTime(0.18, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.36);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.38);
    });
  }

  public playShrinkPop(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(940, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playKeyPickup(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1567.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.16, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  public playRelicChime(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.17, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.42);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.45);
    });
  }

  public playCannonFire(): void {
    this.playMegaThump();
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.25);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playBarrierShatter(): void {
    this.playSmash();
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [1200, 1680, 920].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 0.5, now + i * 0.03 + 0.14);
      g.gain.setValueAtTime(0.12, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.15);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.03);
      osc.stop(now + i * 0.03 + 0.16);
    });
  }

  public playTimerTick(urgent = false): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(urgent ? 980 : 660, now);
    g.gain.setValueAtTime(urgent ? 0.11 : 0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playTeleportWarp(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.34);
    osc2.frequency.setValueAtTime(560, now);
    osc2.frequency.exponentialRampToValueAtTime(1760, now + 0.22);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    osc2.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.38);
    osc2.stop(now + 0.26);
  }

  public playCheckpointChime(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.055);
      g.gain.setValueAtTime(0.13, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.3);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.32);
    });
  }

  public playWallToggle(toRed: boolean): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = toRed ? 440 : 523.25;
    [base, base * 1.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      osc.frequency.exponentialRampToValueAtTime(f * (toRed ? 0.92 : 1.12), now + i * 0.045 + 0.14);
      g.gain.setValueAtTime(0.16, now + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.2);
    });
  }

  public playChalkDrop(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.055);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playFireflyRelease(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1174.66, 1396.91, 1760].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.05);
      g.gain.setValueAtTime(0.095, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.28);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.05);
      osc.stop(now + i * 0.05 + 0.3);
    });
  }

  public playProximityHum(intensity: number, pitchKind: 'key' | 'portal' | 'switch'): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const vol = Math.max(0.01, Math.min(0.075, intensity * 0.07));
    const now = ctx.currentTime;
    const freq = pitchKind === 'portal' ? 392 : pitchKind === 'key' ? 659.25 : 523.25;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + 0.35);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playHazardRumble(intensity: number, pan = 0): void {
    const vol = Math.max(0.02, Math.min(0.14, intensity * 0.13));
    this.playSpatialTone({
      freqStart: 92,
      freqEnd: 58,
      duration: 0.22,
      type: 'triangle',
      volume: vol,
      pan,
      distFactor: intensity,
    });
  }

  public playShiftWarning(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [310, 465].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      g.gain.setValueAtTime(0.09, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.16);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.18);
    });
  }

  public playShiftRumble(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.65);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.74);
  }

  public playTurntableRotate(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.42);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.46);
  }

  public playMirageShimmer(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [740, 1110, 1480].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + i * 0.04 + 0.18);
      g.gain.setValueAtTime(0.06, now + i * 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.22);
      osc.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.04);
      osc.stop(now + i * 0.04 + 0.24);
    });
  }

  public playGlyphChime(step: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const f = notes[Math.min(notes.length - 1, Math.max(0, step))];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playBeamLock(): void {
    this.playRelicChime();
  }

  public playBlockLock(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.getDest(ctx));
    osc.start(now);
    osc.stop(now + 0.22);
    this.playCheckpointChime();
  }

  public playSentinelAlert(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [620, 440, 290].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      g.gain.setValueAtTime(0.16, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.getDest(ctx));
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.18);
    });
  }

  /** Crisp tactile pop/click for raised floor buttons & interactive pads. */
  public playButtonBounce(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Directional stereo-panned chime guiding the player's ear toward a reacting door/wall. */
  public playDirectionalChime(pan: number, kind: 'unlock' | 'shift' | 'switch'): void {
    const base = kind === 'unlock' ? 880 : kind === 'shift' ? 587.33 : 659.25;
    this.playSpatialTone({
      freqStart: base,
      freqEnd: base * 1.25,
      duration: 0.28,
      type: 'sine',
      volume: 0.14,
      pan,
      distFactor: 1,
    });
  }

  /** Syncs the WebAudio 3D listener position and forward orientation with the player camera. */
  public updateListener(x: number, y: number, z: number, fwdX: number, fwdZ: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const l = ctx.listener;
      const now = ctx.currentTime;
      if (l.positionX) {
        l.positionX.setTargetAtTime(x, now, 0.04);
        l.positionY.setTargetAtTime(y, now, 0.04);
        l.positionZ.setTargetAtTime(z, now, 0.04);
        l.forwardX.setTargetAtTime(fwdX, now, 0.04);
        l.forwardY.setTargetAtTime(0, now, 0.04);
        l.forwardZ.setTargetAtTime(fwdZ, now, 0.04);
        l.upX.setValueAtTime(0, now);
        l.upY.setValueAtTime(1, now);
        l.upZ.setValueAtTime(0, now);
      } else {
        l.setPosition(x, y, z);
        l.setOrientation(fwdX, 0, fwdZ, 0, 1, 0);
      }
    } catch {
      // Ignore listener errors in restricted browser contexts
    }
  }

  /** Plays a synthesized tone routed through a real 3D PannerNode (with graceful fallback). */
  public playSpatial3D(opts: {
    freqStart: number;
    freqEnd?: number;
    duration: number;
    type?: OscillatorType;
    volume: number;
    worldX: number;
    worldY: number;
    worldZ: number;
    maxDist?: number;
  }): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(30, opts.freqStart), now);
    if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), now + opts.duration);
    }
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(opts.volume, now + Math.min(0.03, opts.duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, now + opts.duration);

    if (typeof ctx.createPanner === 'function') {
      const p = ctx.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = 2.8;
      p.maxDistance = opts.maxDist ?? 30;
      p.rolloffFactor = 1.45;
      if (p.positionX) {
        p.positionX.setValueAtTime(opts.worldX, now);
        p.positionY.setValueAtTime(opts.worldY, now);
        p.positionZ.setValueAtTime(opts.worldZ, now);
      } else {
        p.setPosition(opts.worldX, opts.worldY, opts.worldZ);
      }
      osc.connect(g);
      g.connect(p);
      p.connect(dest);
    } else {
      osc.connect(g);
      g.connect(dest);
    }
    osc.start(now);
    osc.stop(now + opts.duration + 0.04);
  }

  public playEchoRecordTick(progress: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 + progress * 440, now);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playEchoReplayStart(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.045);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.11, now + i * 0.045 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.34);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.36);
    });
  }

  public playEchoFade(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.35);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playDecoyBell(worldX: number, worldY: number, worldZ: number): void {
    this.playSpatial3D({ freqStart: 1320, freqEnd: 1290, duration: 0.72, type: 'sine', volume: 0.16, worldX, worldY, worldZ, maxDist: 34 });
    this.playSpatial3D({ freqStart: 2640, freqEnd: 2580, duration: 0.42, type: 'triangle', volume: 0.07, worldX, worldY, worldZ, maxDist: 30 });
  }

  public playWardenFootstep(worldX: number, worldY: number, worldZ: number, alerted: boolean): void {
    this.playSpatial3D({
      freqStart: alerted ? 135 : 92,
      freqEnd: alerted ? 64 : 46,
      duration: alerted ? 0.18 : 0.22,
      type: 'triangle',
      volume: alerted ? 0.19 : 0.12,
      worldX,
      worldY,
      worldZ,
      maxDist: 24,
    });
  }

  public playWardenHeartbeat(intensity: number): void {
    const ctx = this.ensure();
    if (!ctx || intensity < 0.08) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 68 : 54, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.14);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.18 : 0.11) * intensity, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);
      osc.connect(g);
      g.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  }

  public playPortalArchWhoosh(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const dest = this.getDest(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    lp.frequency.exponentialRampToValueAtTime(2200, now + 0.18);
    lp.frequency.exponentialRampToValueAtTime(260, now + 0.44);
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.44);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.47);
  }

  public playWallShiftRumble(worldX: number, worldY: number, worldZ: number): void {
    this.playSpatial3D({
      freqStart: 78,
      freqEnd: 42,
      duration: 0.48,
      type: 'sawtooth',
      volume: 0.11,
      worldX,
      worldY,
      worldZ,
      maxDist: 36,
    });
  }

  public dispose(): void {
    this.stopMusic();
    try {
      this.rainSource?.stop();
    } catch {
      // Ignore
    }
    this.rainSource = null;
    this.rainGain = null;
    this.sfxGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
