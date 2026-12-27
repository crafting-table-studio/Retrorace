import { SimEvent } from './types';

/** Lightweight procedural Web Audio retro arcade sound engine. */
export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(muted ? 0 : 0.035, this.ctx.currentTime, 0.05);
    }
  }

  public unlock(fromUserGesture = true): void {
    if (!fromUserGesture) return;
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.unlocked = true;

      // Velocity-reactive retro engine synth
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      const gain = this.ctx.createGain();
      gain.gain.value = 0;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 62;

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 31;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc1.start();
      osc2.start();

      this.engineOsc = osc1;
      this.engineSub = osc2;
      this.engineFilter = filter;
      this.engineGain = gain;
    } catch {
      // Ignore audio errors on restricted platforms
    }
  }

  public updateEngine(speedRatio: number, isBoosting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineSub || !this.engineFilter || !this.engineGain) return;
    const now = this.ctx.currentTime;
    const targetGain = active && !this.muted ? (isBoosting ? 0.065 : 0.035) : 0;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.06);

    const baseFreq = 52 + speedRatio * 96 + (isBoosting ? 28 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(220 + speedRatio * 480 + (isBoosting ? 260 : 0), now, 0.06);
  }

  public playClick(): void {
    if (this.muted || !this.ctx) return;
    this.tone(540, 720, 0.06, 'square', 0.045);
  }

  public handleEvent(evt: SimEvent): void {
    if (this.muted || !this.ctx) return;
    switch (evt.type) {
      case 'bump':
        this.playBump(evt.intensity);
        break;
      case 'near_miss':
        this.playNearMiss(evt.combo ?? 1);
        break;
      case 'boost_pad':
        this.playBoost();
        break;
      case 'oil_slip':
        this.tone(320, 140, 0.22, 'sawtooth', 0.06);
        break;
      case 'biome_change':
      case 'milestone':
        this.playFanfare();
        break;
    }
  }

  private playBump(intensity: number): void {
    if (!this.ctx) return;
    const vol = Math.min(0.18, 0.09 + intensity * 0.08);
    // Low thud
    this.tone(150, 42, 0.16, 'triangle', vol);
    // Short filtered noise crunch
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 680;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.value = vol * 0.7;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }

  private playNearMiss(combo: number): void {
    const pitchLift = Math.min(1.6, 1 + (combo - 1) * 0.08);
    this.tone(520 * pitchLift, 780 * pitchLift, 0.09, 'square', 0.045, 0);
    this.tone(660 * pitchLift, 1040 * pitchLift, 0.12, 'triangle', 0.055, 0.055);
  }

  private playBoost(): void {
    this.tone(240, 920, 0.28, 'sawtooth', 0.055, 0);
    this.tone(360, 1280, 0.24, 'square', 0.035, 0.04);
  }

  private playFanfare(): void {
    this.tone(523.25, 523.25, 0.09, 'square', 0.04, 0);
    this.tone(659.25, 659.25, 0.09, 'square', 0.04, 0.09);
    this.tone(783.99, 1046.5, 0.18, 'triangle', 0.055, 0.18);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSub?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup issues
    }
    this.ctx = null;
  }
}
