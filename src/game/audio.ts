/**
 * Zero-dependency Web Audio synthesizer for Toybox Roller.
 * Includes Layered Reactive BGM (4 tier layers), 3D spatial stereo panning,
 * dynamic surface rolling audio, and ambient rain audio.
 */
export type SurfaceAudioKind = 'wood' | 'rug' | 'tile' | 'soap' | 'sand';

export class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;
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

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Safely unlock WebAudio on the first user gesture without throwing. */
  public unlock(): void {
    try {
      this.ensure();
    } catch {
      // Autoplay or restricted environment — ignore cleanly
    }
  }

  /** Crisp rising studio chime played during the KBT intro reveal. */
  public playIntroChime(): void {
    try {
      const ctx = this.ctx;
      if (this.muted || !ctx || ctx.state !== 'running') return;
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
        gain.connect(ctx.destination);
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
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(m || !this.rainActive ? 0 : 0.04, this.ctx.currentTime, 0.12);
    }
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
      panner.connect(ctx.destination);
    } else {
      osc.connect(g);
      g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
    g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
      g.connect(ctx.destination);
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
    g.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    oGain.connect(ctx.destination);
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
    nGain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    bg.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
    gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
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
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.3);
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
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
