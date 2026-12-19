import { MonsterSpeciesId, PowerUpType } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private enabled = true;
  private noiseBuffer: AudioBuffer | null = null;
  private lastStepTime = 0;

  // Real-time 120-second (2-minute) WebAudio Lookahead Sequencer (zero main-thread freeze!)
  private bgmComp: DynamicsCompressorNode | null = null;
  private bassBus: BiquadFilterNode | null = null;
  private brassBus: BiquadFilterNode | null = null;
  private leadBus: BiquadFilterNode | null = null;
  private stringBus: BiquadFilterNode | null = null;
  private currentBgmKind: 'none' | 'splash' | 'lobby' | 'battle' | 'victory' = 'none';
  private shortLoopTimer: number | null = null;
  private seqTimer: number | null = null;
  private seqStep = 0;
  private seqNextTime = 0;
  private battleRate = 1;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.78 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.48;
      this.bgmGain.connect(this.masterGain);

      this.bgmComp = this.ctx.createDynamicsCompressor();
      this.bgmComp.threshold.value = -8;
      this.bgmComp.knee.value = 24;
      this.bgmComp.ratio.value = 2.0;
      this.bgmComp.attack.value = 0.01;
      this.bgmComp.release.value = 0.22;
      this.bgmComp.connect(this.bgmGain);

      this.bassBus = this.ctx.createBiquadFilter();
      this.bassBus.type = 'lowpass';
      this.bassBus.frequency.value = 1100;
      this.bassBus.connect(this.bgmComp);

      this.brassBus = this.ctx.createBiquadFilter();
      this.brassBus.type = 'lowpass';
      this.brassBus.frequency.value = 2850;
      this.brassBus.connect(this.bgmComp);

      this.leadBus = this.ctx.createBiquadFilter();
      this.leadBus.type = 'lowpass';
      this.leadBus.frequency.value = 3600;
      this.leadBus.connect(this.bgmComp);

      this.stringBus = this.ctx.createBiquadFilter();
      this.stringBus.type = 'lowpass';
      this.stringBus.frequency.value = 2200;
      this.stringBus.connect(this.bgmComp);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      // 1.5s white noise buffer for explosions, drums, fireworks
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 1.5), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.seqTimer !== null) {
      this.seqNextTime = Math.max(this.seqNextTime, ctx.currentTime + 0.02);
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        enabled ? 0.78 : 0,
        ctx.currentTime,
        0.04
      );
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public stopMusic(): void {
    if (this.shortLoopTimer !== null) {
      window.clearInterval(this.shortLoopTimer);
      this.shortLoopTimer = null;
    }
    if (this.seqTimer !== null) {
      window.clearInterval(this.seqTimer);
      this.seqTimer = null;
    }
    this.currentBgmKind = 'none';
  }

  private scheduleLobbyStep(ctx: AudioContext, step: number, t: number, eighth: number): void {
    if (!this.bgmComp || !this.bassBus || !this.leadBus || !this.stringBus) return;
    const progressions = [
      // Section A: Bright Pop (C - G - Am - F)
      [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ],
      // Section B: Uplifting Chorus (F - G - Em - Am)
      [
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
        [164.81, 196.0, 246.94],
        [220.0, 261.63, 329.63],
      ],
      // Section C: Playful Tropical Bridge (Dm - G - C - A)
      [
        [146.83, 174.61, 220.0],
        [196.0, 246.94, 293.66],
        [261.63, 329.63, 392.0],
        [220.0, 277.18, 329.63],
      ],
      // Section D: Joyful Finale (C - E - Am - G)
      [
        [261.63, 329.63, 392.0],
        [164.81, 207.65, 246.94],
        [220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66],
      ],
    ];
    const leadPatterns = [
      [0, 2, 1, 2, 0, -1, 2, 1, 0, 1, 2, 0, 2, 1, 0, -1],
      [2, 2, 1, 0, 1, 2, 2, -1, 0, 1, 2, 1, 2, 0, 1, -1],
      [0, 1, 2, 0, 2, 1, 0, 2, 1, 2, 0, 1, 2, -1, 1, 0],
      [2, 0, 1, 2, 1, 0, 2, 1, 0, 2, 1, 2, 0, 1, 2, -1],
    ];

    const bar = Math.floor(step / 8);
    const section = Math.floor(bar / 8) % progressions.length;
    const chord = progressions[section][bar % 4];
    const beatStep = step % 8;

    // 1. Kick
    if (beatStep === 0 || beatStep === 4 || (section % 2 === 1 && beatStep === 6)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(128, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.42, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.bgmComp);
      osc.start(t);
      osc.stop(t + 0.17);
    }

    // 2. Snare / Clap
    if ((beatStep === 2 || beatStep === 6) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(f);
      f.connect(g);
      g.connect(this.bgmComp);
      src.start(t);
      src.stop(t + 0.12);
    }

    // 3. Hi-hat
    if ((beatStep % 2 === 1 || section >= 1) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(beatStep % 2 === 1 ? 0.075 : 0.038, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(f);
      f.connect(g);
      g.connect(this.bgmComp);
      src.start(t);
      src.stop(t + 0.055);
    }

    // 4. Bouncy Bassline
    if (beatStep === 0 || beatStep === 3 || beatStep === 4 || beatStep === 6) {
      const bassOsc = ctx.createOscillator();
      const bg = ctx.createGain();
      bassOsc.type = 'triangle';
      const rootFreq = chord[0] * (beatStep === 6 ? 0.75 : 0.5);
      bassOsc.frequency.setValueAtTime(rootFreq, t);
      bg.gain.setValueAtTime(0.24, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + eighth * 0.9);
      bassOsc.connect(bg);
      bg.connect(this.bassBus);
      bassOsc.start(t);
      bassOsc.stop(t + eighth * 0.95);
    }

    // 5. Electric Piano Pad Chords
    if (beatStep === 0) {
      for (const freq of chord) {
        const pad = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(freq, t);
        pg.gain.setValueAtTime(0.001, t);
        pg.gain.linearRampToValueAtTime(0.07, t + 0.06);
        pg.gain.exponentialRampToValueAtTime(0.002, t + eighth * 7.8);
        pad.connect(pg);
        pg.connect(this.stringBus);
        pad.start(t);
        pad.stop(t + eighth * 8);
      }
    }

    // 6. Marimba Pluck Arp
    const arpOsc = ctx.createOscillator();
    const ag = ctx.createGain();
    arpOsc.type = 'sine';
    arpOsc.frequency.setValueAtTime(
      chord[step % chord.length] * (step % 4 === 3 ? 2 : 1),
      t
    );
    ag.gain.setValueAtTime(0.085, t);
    ag.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    arpOsc.connect(ag);
    ag.connect(this.leadBus);
    arpOsc.start(t);
    arpOsc.stop(t + 0.17);

    // 7. Bright Modern Synth Melody
    if (bar >= 2) {
      const pat = leadPatterns[section % leadPatterns.length];
      const notePick = pat[step % pat.length];
      if (notePick >= 0) {
        const leadOsc = ctx.createOscillator();
        const lg = ctx.createGain();
        leadOsc.type = section % 2 === 1 ? 'triangle' : 'sine';
        leadOsc.frequency.setValueAtTime(chord[notePick % chord.length] * 2, t);
        lg.gain.setValueAtTime(0.001, t);
        lg.gain.linearRampToValueAtTime(0.13, t + 0.02);
        lg.gain.exponentialRampToValueAtTime(0.001, t + eighth * 1.4);
        leadOsc.connect(lg);
        lg.connect(this.leadBus);
        leadOsc.start(t);
        leadOsc.stop(t + eighth * 1.45);
      }
    }
  }

  private scheduleBattleStep(
    ctx: AudioContext,
    step: number,
    t: number,
    sixteenth: number
  ): void {
    if (
      !this.bgmComp ||
      !this.bassBus ||
      !this.brassBus ||
      !this.leadBus ||
      !this.stringBus
    ) {
      return;
    }

    const progressions = [
      // Phase 1: Heroic Charge (Am - F - C - G)
      [
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
      ],
      // Phase 2: Epic Battle March (Dm - Bb - C - A)
      [
        [146.83, 174.61, 220.0],
        [233.08, 293.66, 349.23],
        [261.63, 329.63, 392.0],
        [220.0, 277.18, 329.63],
      ],
      // Phase 3: Arena Showdown (Em - C - D - B)
      [
        [164.81, 196.0, 246.94],
        [261.63, 329.63, 392.0],
        [146.83, 185.0, 220.0],
        [246.94, 311.13, 369.99],
      ],
      // Phase 4: Grand Victory Climax (Am - G - F - E)
      [
        [220.0, 261.63, 329.63],
        [196.0, 246.94, 293.66],
        [174.61, 220.0, 261.63],
        [164.81, 207.65, 246.94],
      ],
    ];

    const heroicMotifs = [
      [0, -1, 2, 2, 1, 2, 4, -1, 2, 1, 0, -1, 2, 4, 2, 1],
      [0, 1, 2, -1, 4, -1, 2, 1, 0, 2, 1, 0, 2, 4, 5, -1],
      [2, 2, 4, 2, 1, 0, 2, -1, 0, 2, 4, 5, 4, 2, 1, 2],
      [4, -1, 2, 4, 5, -1, 4, 2, 1, 2, 4, 2, 0, 2, 4, -1],
    ];

    const bar = Math.floor(step / 16);
    const phase = Math.floor(bar / 8) % progressions.length;
    const chord = progressions[phase][bar % 4];
    const bStep = step % 16;

    // 1. Heavy Battle Kick + Double-Kick Drive
    if (bStep === 0 || bStep === 4 || bStep === 8 || bStep === 12 || (phase % 2 === 1 && bStep === 14)) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(185, t);
      kick.frequency.exponentialRampToValueAtTime(40, t + 0.13);
      kg.gain.setValueAtTime(0.62, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      kick.connect(kg);
      kg.connect(this.bgmComp);
      kick.start(t);
      kick.stop(t + 0.16);
    }

    // 2. Orchestral War Timpani & Drum Roll Fill
    if ((bStep === 0 && bar % 2 === 0) || (bar % 4 === 3 && bStep >= 12 && bStep % 2 === 0)) {
      const timp = ctx.createOscillator();
      const tg = ctx.createGain();
      timp.type = 'triangle';
      const tf = chord[0] * 0.5;
      timp.frequency.setValueAtTime(tf * 1.15, t);
      timp.frequency.exponentialRampToValueAtTime(tf, t + 0.2);
      tg.gain.setValueAtTime(0.42, t);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      timp.connect(tg);
      tg.connect(this.bgmComp);
      timp.start(t);
      timp.stop(t + 0.25);
    }

    // 3. Cracking Snare
    if (bStep === 4 || bStep === 12) {
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        src.connect(g);
        g.connect(this.bgmComp);
        src.start(t);
        src.stop(t + 0.12);
      }
      const snap = ctx.createOscillator();
      const sg = ctx.createGain();
      snap.type = 'triangle';
      snap.frequency.setValueAtTime(230, t);
      snap.frequency.exponentialRampToValueAtTime(98, t + 0.08);
      sg.gain.setValueAtTime(0.22, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      snap.connect(sg);
      sg.connect(this.bgmComp);
      snap.start(t);
      snap.stop(t + 0.1);
    }

    // 4. Crisp Battle Hi-hat on 8th beats
    if (bStep % 2 === 0 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = bStep === 0 && bar % 4 === 0 ? 4400 : 6800;
      const g = ctx.createGain();
      const dur = bStep === 0 && bar % 4 === 0 ? 0.24 : 0.045;
      g.gain.setValueAtTime(bStep === 0 && bar % 4 === 0 ? 0.2 : 0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.bgmComp);
      src.start(t);
      src.stop(t + dur + 0.01);
    }

    // 5. Driving Gallop Bass (8th notes for solid low-end clarity)
    if (bStep % 2 === 0) {
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'sawtooth';
      const bassFreq = chord[0] * (bStep % 4 === 2 ? 0.5 : 0.25) * 2;
      bass.frequency.setValueAtTime(bassFreq, t);
      bg.gain.setValueAtTime(0.25, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 1.85);
      bass.connect(bg);
      bg.connect(this.bassBus);
      bass.start(t);
      bass.stop(t + sixteenth * 1.9);
    }

    // 6. Grand Orchestral Strings Pad (full bar sustain)
    if (bStep === 0) {
      for (const freq of chord) {
        const pad = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(freq, t);
        pg.gain.setValueAtTime(0.001, t);
        pg.gain.linearRampToValueAtTime(0.085, t + 0.08);
        pg.gain.exponentialRampToValueAtTime(0.002, t + sixteenth * 15.8);
        pad.connect(pg);
        pg.connect(this.stringBus);
        pad.start(t);
        pad.stop(t + sixteenth * 16);
      }
    }

    // 7. Heroic Brass Power-Fifth Fanfare Stabs
    if (bStep === 0 || bStep === 6 || bStep === 12) {
      for (const freq of [chord[0], chord[0] * 1.5]) {
        const brass = ctx.createOscillator();
        const brg = ctx.createGain();
        brass.type = 'sawtooth';
        brass.frequency.setValueAtTime(freq, t);
        brg.gain.setValueAtTime(0.001, t);
        brg.gain.linearRampToValueAtTime(bStep === 0 ? 0.14 : 0.1, t + 0.015);
        brg.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 3.8);
        brass.connect(brg);
        brg.connect(this.brassBus);
        brass.start(t);
        brass.stop(t + sixteenth * 3.9);
      }
    }

    // 8. Smooth 16th Battle Arpeggio
    const arp = ctx.createOscillator();
    const ag = ctx.createGain();
    arp.type = 'triangle';
    arp.frequency.setValueAtTime(chord[step % 3] * (step % 4 === 3 ? 2 : 1), t);
    ag.gain.setValueAtTime(0.075, t);
    ag.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 0.9);
    arp.connect(ag);
    ag.connect(this.leadBus);
    arp.start(t);
    arp.stop(t + sixteenth * 0.95);

    // 9. Soaring Heroic Battle Lead Melody
    const motif = heroicMotifs[phase % heroicMotifs.length];
    const notePick = motif[bStep];
    if (notePick >= 0) {
      const octMult = notePick >= 3 ? 4 : 2;
      const leadFreq = chord[notePick % chord.length] * octMult;
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = 'sawtooth';
      lead.frequency.setValueAtTime(leadFreq, t);
      lg.gain.setValueAtTime(0.001, t);
      lg.gain.linearRampToValueAtTime(0.14, t + 0.016);
      lg.gain.exponentialRampToValueAtTime(0.001, t + sixteenth * 1.9);
      lead.connect(lg);
      lg.connect(this.leadBus);
      lead.start(t);
      lead.stop(t + sixteenth * 2.0);
    }
  }

  public startLobbyMusic(): void {
    this.stopMusic();
    this.currentBgmKind = 'lobby';
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.38, ctx.currentTime, 0.05);

    const eighth = 0.25; // 120 BPM eighth-note -> 480 steps = 120s (2 minutes)
    const totalSteps = 480;
    this.seqStep = 0;
    this.seqNextTime = ctx.currentTime + 0.05;

    const pump = () => {
      if (this.currentBgmKind !== 'lobby' || !this.ctx) return;
      if (this.ctx.state !== 'running') {
        this.seqNextTime = this.ctx.currentTime + 0.04;
        return;
      }
      if (this.seqNextTime < this.ctx.currentTime - 0.02) {
        this.seqNextTime = this.ctx.currentTime + 0.02;
      }
      const horizon = this.ctx.currentTime + 0.85;
      while (this.seqNextTime < horizon) {
        if (this.enabled) {
          this.scheduleLobbyStep(this.ctx, this.seqStep, this.seqNextTime, eighth);
        }
        this.seqNextTime += eighth;
        this.seqStep = (this.seqStep + 1) % totalSteps;
      }
    };

    pump();
    this.seqTimer = window.setInterval(pump, 100);
  }

  public startMapMusic(bgmIndex: number): void {
    this.stopMusic();
    this.currentBgmKind = 'battle';
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.6, ctx.currentTime, 0.03);

    this.battleRate = 0.99 + (bgmIndex % 5) * 0.012;
    const sixteenth = (60 / 156 / 4) / this.battleRate; // 1248 steps ~ 120s (2 minutes)
    const totalSteps = 1248;
    this.seqStep = 0;
    this.seqNextTime = ctx.currentTime + 0.04;

    const pump = () => {
      if (this.currentBgmKind !== 'battle' || !this.ctx) return;
      if (this.ctx.state !== 'running') {
        this.seqNextTime = this.ctx.currentTime + 0.04;
        return;
      }
      if (this.seqNextTime < this.ctx.currentTime - 0.02) {
        this.seqNextTime = this.ctx.currentTime + 0.02;
      }
      const horizon = this.ctx.currentTime + 0.85;
      while (this.seqNextTime < horizon) {
        if (this.enabled) {
          this.scheduleBattleStep(this.ctx, this.seqStep, this.seqNextTime, sixteenth);
        }
        this.seqNextTime += sixteenth;
        this.seqStep = (this.seqStep + 1) % totalSteps;
      }
    };

    pump();
    this.seqTimer = window.setInterval(pump, 100);
  }

  public startSplashMusic(): void {
    this.stopMusic();
    this.currentBgmKind = 'splash';
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99];
    const bass = [261.63, 261.63, 196.0, 196.0, 220.0, 220.0, 196.0, 246.94];
    let step = 0;

    const tickNote = () => {
      if (!this.enabled) return;
      const m = melody[step % melody.length];
      const b = bass[step % bass.length];
      this.playTone(m, 0.24, 'triangle', 0.35, 'bgm');
      this.playTone(b, 0.26, 'sine', 0.32, 'bgm');
      if (step % 2 === 0) {
        this.playTone(m * 1.5, 0.12, 'sine', 0.12, 'bgm', 0.06);
      }
      step++;
    };

    tickNote();
    this.shortLoopTimer = window.setInterval(tickNote, 260);
  }

  private scheduleVictoryStep(
    ctx: AudioContext,
    step: number,
    t: number,
    eighth: number
  ): void {
    if (
      !this.bgmComp ||
      !this.bassBus ||
      !this.brassBus ||
      !this.leadBus ||
      !this.stringBus
    ) {
      return;
    }

    // Joyful celebratory fanfare intro (first 2 bars = 16 eighth steps)
    if (step < 16) {
      const fanfareNotes: Array<{ f: number; dur: number; brass?: boolean }> = [
        { f: 523.25, dur: 0.9, brass: true }, // C5
        { f: 0, dur: 0 },
        { f: 523.25, dur: 0.9, brass: true }, // C5
        { f: 523.25, dur: 0.9, brass: true }, // C5
        { f: 659.25, dur: 2.2, brass: true }, // E5
        { f: 0, dur: 0 },
        { f: 783.99, dur: 1.8, brass: true }, // G5
        { f: 0, dur: 0 },
        { f: 1046.5, dur: 4.5, brass: true }, // C6 triumphant peak!
        { f: 0, dur: 0 },
        { f: 0, dur: 0 },
        { f: 0, dur: 0 },
        { f: 783.99, dur: 1.5, brass: true }, // G5
        { f: 0, dur: 0 },
        { f: 1046.5, dur: 2.0, brass: true }, // C6
        { f: 0, dur: 0 },
      ];
      const n = fanfareNotes[step];
      if (n && n.f > 0) {
        const dur = eighth * Math.max(0.85, n.dur);
        // Bright brass fanfare voice
        const br = ctx.createOscillator();
        const brg = ctx.createGain();
        br.type = 'sawtooth';
        br.frequency.setValueAtTime(n.f * 0.5, t);
        brg.gain.setValueAtTime(0.001, t);
        brg.gain.linearRampToValueAtTime(0.2, t + 0.02);
        brg.gain.exponentialRampToValueAtTime(0.001, t + dur);
        br.connect(brg);
        brg.connect(this.brassBus);
        br.start(t);
        br.stop(t + dur + 0.02);

        // Sparkling bell octave shimmer
        const bell = ctx.createOscillator();
        const bg = ctx.createGain();
        bell.type = 'triangle';
        bell.frequency.setValueAtTime(n.f, t);
        bg.gain.setValueAtTime(0.001, t);
        bg.gain.linearRampToValueAtTime(0.22, t + 0.015);
        bg.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.08);
        bell.connect(bg);
        bg.connect(this.leadBus);
        bell.start(t);
        bell.stop(t + dur + 0.1);
      }

      // Celebratory timpani & cymbal hit at bar starts
      if (step === 0 || step === 8) {
        const timp = ctx.createOscillator();
        const tg = ctx.createGain();
        timp.type = 'sine';
        timp.frequency.setValueAtTime(step === 8 ? 196 : 130.81, t);
        timp.frequency.exponentialRampToValueAtTime(65.41, t + 0.35);
        tg.gain.setValueAtTime(0.45, t);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        timp.connect(tg);
        tg.connect(this.bgmComp);
        timp.start(t);
        timp.stop(t + 0.4);

        if (this.noiseBuffer) {
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 4800;
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(step === 8 ? 0.22 : 0.14, t);
          cg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
          src.connect(hp);
          hp.connect(cg);
          cg.connect(this.bgmComp);
          src.start(t);
          src.stop(t + 0.58);
        }
      }

      // Snare roll building to C6 peak
      if (step >= 4 && step <= 7 && this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 2100;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.1 + (step - 4) * 0.03, t);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
        src.connect(bp);
        bp.connect(sg);
        sg.connect(this.bgmComp);
        src.start(t);
        src.stop(t + 0.1);
      }
      return;
    }

    // Cheerful celebratory victory loop (bright C Major / G Major / F Major)
    const loopStep = step - 16;
    const progressions = [
      // Section A: Joyful Champion March (C - G - Am - F)
      [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ],
      // Section B: Sunny Celebration (F - G - C - C)
      [
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
        [261.63, 329.63, 392.0],
        [261.63, 329.63, 392.0],
      ],
      // Section C: Happy Parade (C - E7/G# -> Am - F - G)
      [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ],
    ];
    const victoryLeads = [
      [0, 1, 2, 3, 2, 1, 2, -1, 0, 2, 3, 2, 1, 0, 1, -1],
      [2, 2, 3, 2, 1, 2, 3, -1, 3, 2, 1, 2, 0, 1, 2, -1],
      [0, 2, 1, 3, 2, 0, 2, 3, 1, 2, 3, 2, 1, 2, 3, -1],
    ];

    const bar = Math.floor(loopStep / 8);
    const section = Math.floor(bar / 4) % progressions.length;
    const chord = progressions[section][bar % 4];
    const bStep = loopStep % 8;

    // 1. Bouncy Celebratory Kick
    if (bStep === 0 || bStep === 4) {
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, t);
      kick.frequency.exponentialRampToValueAtTime(46, t + 0.13);
      kg.gain.setValueAtTime(0.42, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      kick.connect(kg);
      kg.connect(this.bgmComp);
      kick.start(t);
      kick.stop(t + 0.16);
    }

    // 2. Cheerful Handclap / Snare
    if ((bStep === 2 || bStep === 6) && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1950;
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.18, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      src.connect(bp);
      bp.connect(sg);
      sg.connect(this.bgmComp);
      src.start(t);
      src.stop(t + 0.11);
    }

    // 3. Sparkling Tambourine / Hi-hat
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = bStep % 2 === 1 ? 6600 : 5400;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(bStep % 2 === 1 ? 0.085 : 0.04, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(hp);
      hp.connect(hg);
      hg.connect(this.bgmComp);
      src.start(t);
      src.stop(t + 0.06);
    }

    // 4. Bouncy Happy Bassline
    if (bStep === 0 || bStep === 3 || bStep === 4 || bStep === 6) {
      const bass = ctx.createOscillator();
      const bg = ctx.createGain();
      bass.type = 'triangle';
      const bf = chord[0] * (bStep === 6 ? 0.75 : 0.5);
      bass.frequency.setValueAtTime(bf, t);
      bg.gain.setValueAtTime(0.28, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + eighth * 0.9);
      bass.connect(bg);
      bg.connect(this.bassBus);
      bass.start(t);
      bass.stop(t + eighth * 0.95);
    }

    // 5. Warm Joyful Chord Pad
    if (bStep === 0) {
      for (const freq of chord) {
        const pad = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'triangle';
        pad.frequency.setValueAtTime(freq, t);
        pg.gain.setValueAtTime(0.001, t);
        pg.gain.linearRampToValueAtTime(0.085, t + 0.04);
        pg.gain.exponentialRampToValueAtTime(0.002, t + eighth * 7.8);
        pad.connect(pg);
        pg.connect(this.stringBus);
        pad.start(t);
        pad.stop(t + eighth * 8);
      }
    }

    // 6. Celebratory Brass Accents
    if (bStep === 0 || bStep === 6) {
      for (const freq of [chord[0], chord[2]]) {
        const br = ctx.createOscillator();
        const brg = ctx.createGain();
        br.type = 'sawtooth';
        br.frequency.setValueAtTime(freq, t);
        brg.gain.setValueAtTime(0.001, t);
        brg.gain.linearRampToValueAtTime(0.095, t + 0.015);
        brg.gain.exponentialRampToValueAtTime(0.001, t + eighth * 1.9);
        br.connect(brg);
        brg.connect(this.brassBus);
        br.start(t);
        br.stop(t + eighth * 2);
      }
    }

    // 7. Sparkling Glockenspiel Arpeggio
    const arpNote = chord[loopStep % 3] * (loopStep % 4 === 3 ? 4 : 2);
    const glock = ctx.createOscillator();
    const gg = ctx.createGain();
    glock.type = 'sine';
    glock.frequency.setValueAtTime(arpNote, t);
    gg.gain.setValueAtTime(0.08, t);
    gg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    glock.connect(gg);
    gg.connect(this.leadBus);
    glock.start(t);
    glock.stop(t + 0.22);

    // 8. Bright Cheerful Lead Melody
    const pat = victoryLeads[section % victoryLeads.length];
    const pick = pat[loopStep % pat.length];
    if (pick >= 0) {
      const freq = pick === 3 ? chord[0] * 4 : chord[pick % chord.length] * 2;
      const lead = ctx.createOscillator();
      const lg = ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(freq, t);
      lg.gain.setValueAtTime(0.001, t);
      lg.gain.linearRampToValueAtTime(0.18, t + 0.018);
      lg.gain.exponentialRampToValueAtTime(0.001, t + eighth * 1.55);
      lead.connect(lg);
      lg.connect(this.leadBus);
      lead.start(t);
      lead.stop(t + eighth * 1.6);
    }
  }

  public startVictoryMusic(): void {
    this.stopMusic();
    this.currentBgmKind = 'victory';
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.bgmGain) this.bgmGain.gain.setTargetAtTime(0.58, ctx.currentTime, 0.03);

    const eighth = 60 / 138 / 2; // Upbeat joyful 138 BPM victory march
    const totalSteps = 16 + 96; // 2-bar fanfare intro + 12-bar looping celebration
    this.seqStep = 0;
    this.seqNextTime = ctx.currentTime + 0.03;

    const pump = () => {
      if (this.currentBgmKind !== 'victory' || !this.ctx) return;
      if (this.ctx.state !== 'running') {
        this.seqNextTime = this.ctx.currentTime + 0.04;
        return;
      }
      if (this.seqNextTime < this.ctx.currentTime - 0.02) {
        this.seqNextTime = this.ctx.currentTime + 0.02;
      }
      const horizon = this.ctx.currentTime + 0.85;
      while (this.seqNextTime < horizon) {
        if (this.enabled) {
          this.scheduleVictoryStep(this.ctx, this.seqStep, this.seqNextTime, eighth);
        }
        this.seqNextTime += eighth;
        this.seqStep++;
        if (this.seqStep >= totalSteps) {
          this.seqStep = 16; // Loop back to cheerful chorus seamlessly
        }
      }
    };

    pump();
    this.seqTimer = window.setInterval(pump, 100);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    target: 'bgm' | 'sfx' = 'sfx',
    delay = 0,
    endFreq?: number
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(target === 'bgm' ? this.bgmGain : this.sfxGain);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(
    duration: number,
    cutoffHz: number,
    volume: number,
    target: 'bgm' | 'sfx' = 'sfx',
    filterType: BiquadFilterType = 'lowpass',
    delay = 0
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.bgmGain || !this.sfxGain) return;

    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoffHz, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(80, cutoffHz * 0.2),
      now + duration
    );

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target === 'bgm' ? this.bgmGain : this.sfxGain);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playUiClick(): void {
    this.playTone(680, 0.06, 'sine', 0.22, 'sfx', 0, 920);
  }

  public playBuySuccess(): void {
    this.playTone(587.33, 0.09, 'triangle', 0.3, 'sfx', 0);
    this.playTone(880, 0.14, 'triangle', 0.35, 'sfx', 0.07);
    this.playTone(1174.66, 0.2, 'sine', 0.32, 'sfx', 0.14);
  }

  public playError(): void {
    this.playTone(220, 0.14, 'sawtooth', 0.22, 'sfx', 0, 150);
  }

  public playFootstep(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastStepTime < 190) return;
    this.lastStepTime = nowMs;
    const pitch = 140 + Math.random() * 45;
    this.playTone(pitch, 0.045, 'triangle', 0.09, 'sfx', 0, pitch * 0.65);
    this.playNoiseBurst(0.03, 900, 0.05, 'sfx', 'bandpass');
  }

  public playBombPlace(): void {
    this.playTone(260, 0.11, 'sine', 0.35, 'sfx', 0, 460);
    this.playTone(140, 0.08, 'triangle', 0.25, 'sfx', 0.02, 90);
  }

  public playBombExplode(intensity = 1): void {
    const vol = Math.min(0.85, 0.45 * intensity);
    this.playTone(110, 0.38, 'sawtooth', vol * 0.85, 'sfx', 0, 32);
    this.playTone(75, 0.45, 'sine', vol, 'sfx', 0, 24);
    this.playNoiseBurst(0.45, 1400, vol * 0.9, 'sfx', 'lowpass');
  }

  public playPickup(type: PowerUpType): void {
    if (type === 'armor_shield') {
      this.playTone(523.25, 0.1, 'triangle', 0.35, 'sfx', 0);
      this.playTone(659.25, 0.1, 'triangle', 0.35, 'sfx', 0.07);
      this.playTone(1046.5, 0.24, 'sine', 0.4, 'sfx', 0.14);
    } else if (type === 'medkit') {
      this.playTone(440, 0.12, 'sine', 0.32, 'sfx', 0);
      this.playTone(660, 0.18, 'sine', 0.35, 'sfx', 0.09);
    } else {
      this.playTone(620, 0.08, 'sine', 0.28, 'sfx', 0);
      this.playTone(880, 0.14, 'triangle', 0.3, 'sfx', 0.06);
    }
  }

  public playEggHatch(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.14, 'triangle', 0.3, 'sfx', idx * 0.055);
    });
  }

  public playHelicopterPass(): void {
    for (let i = 0; i < 14; i++) {
      this.playNoiseBurst(0.09, 420, 0.2, 'sfx', 'lowpass', i * 0.14);
      this.playTone(72, 0.07, 'sawtooth', 0.09, 'sfx', i * 0.14, 58);
    }
  }

  public playSkill(species: MonsterSpeciesId): void {
    if (species === 'cat') {
      this.playTone(880, 0.3, 'sine', 0.28, 'sfx', 0, 320);
      this.playTone(1174, 0.3, 'triangle', 0.18, 'sfx', 0.05, 587);
    } else if (species === 'pig') {
      this.playTone(260, 0.22, 'sine', 0.35, 'sfx', 0, 740);
    } else if (species === 'lion') {
      this.playTone(160, 0.25, 'sawtooth', 0.38, 'sfx', 0, 65);
      this.playNoiseBurst(0.2, 800, 0.3, 'sfx', 'lowpass');
    } else if (species === 'dog') {
      this.playTone(300, 0.18, 'square', 0.28, 'sfx', 0, 560);
    } else {
      this.playTone(440, 0.2, 'triangle', 0.3, 'sfx', 0, 880);
    }
  }

  public playDamage(shieldBlocked: boolean): void {
    if (shieldBlocked) {
      this.playTone(980, 0.14, 'square', 0.3, 'sfx', 0, 420);
      this.playTone(1420, 0.2, 'sine', 0.28, 'sfx', 0.04, 880);
    } else {
      this.playTone(210, 0.24, 'sawtooth', 0.38, 'sfx', 0, 75);
      this.playNoiseBurst(0.18, 900, 0.28, 'sfx', 'lowpass');
    }
  }

  public playElimination(): void {
    this.playTone(392, 0.16, 'sawtooth', 0.3, 'sfx', 0, 293.66);
    this.playTone(293.66, 0.28, 'sawtooth', 0.3, 'sfx', 0.14, 130.81);
  }

  public playMonsterCry(species: MonsterSpeciesId): void {
    if (species === 'cat') {
      this.playTone(980, 0.14, 'triangle', 0.24, 'sfx', 0, 620);
    } else if (species === 'lion' || species === 'tiger') {
      this.playTone(150, 0.22, 'sawtooth', 0.24, 'sfx', 0, 75);
    } else {
      this.playTone(460, 0.16, 'sine', 0.22, 'sfx', 0, 240);
    }
  }

  public playFireworkLaunch(): void {
    this.playTone(280, 0.42, 'sine', 0.14, 'sfx', 0, 1180);
    this.playNoiseBurst(0.35, 2200, 0.14, 'sfx', 'bandpass', 0);
  }

  public playFireworkBoom(): void {
    // Deep cannon shell boom + wide crackling glitter burst
    this.playTone(135, 0.36, 'sine', 0.42, 'sfx', 0, 38);
    this.playNoiseBurst(0.45, 2400, 0.48, 'sfx', 'lowpass', 0);
    this.playNoiseBurst(0.55, 4200, 0.28, 'sfx', 'highpass', 0.08);
    this.playNoiseBurst(0.35, 5200, 0.22, 'sfx', 'highpass', 0.22);
  }

  public playFirework(): void {
    this.playFireworkLaunch();
    this.playFireworkBoom();
  }
}

export const soundEngine = new SoundEngine();
