import { VehicleKind, WeatherType } from './types';
import { WEATHER_PRESETS, isRainWeather } from './weatherSystem';

const HORN_AUDIO_URL = '/assets/aistudio/mixkit-classic-car-horn-1565_0b977c70.wav';
const DEATH_AUDIO_URL = '/assets/aistudio/gta-v-death-sound-effect-102_e95924a8.mp3';

export class DhakaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private crowdGain: GainNode | null = null;
  private mosqueGain: GainNode | null = null;
  private hornBuffer: AudioBuffer | null = null;
  private hornLoading = false;
  private deathBuffer: AudioBuffer | null = null;
  private deathLoading = false;
  private activeDeathHtmlAudio: HTMLAudioElement | null = null;
  private lastAiHornAt = 0;
  private lastSirenAt = 0;
  private lastWhistleAt = 0;
  private lastRadioAt = 0;
  private sirenTimer = 0;
  private muted = false;
  private masterVolume = 0.85;
  private musicVolume = 0.7;
  private started = false;
  private birdTimer = 0;
  private vendorTimer = 2.5;
  private tinDropTimer = 0;
  private propOsc: OscillatorNode | null = null;
  private propSubOsc: OscillatorNode | null = null;
  private propGain: GainNode | null = null;
  private propFilter: BiquadFilterNode | null = null;

  public init(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.56 * this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, len, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.35;
    }

    this.noiseBuf = noiseBuf;

    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1850;
    this.rainFilter.Q.value = 0.6;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    rainSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 380;
    this.windFilter.Q.value = 1.4;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    const crowdSrc = this.ctx.createBufferSource();
    crowdSrc.buffer = noiseBuf;
    crowdSrc.loop = true;
    const crowdFilter = this.ctx.createBiquadFilter();
    crowdFilter.type = 'lowpass';
    crowdFilter.frequency.value = 540;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.04;
    crowdSrc.connect(crowdFilter);
    crowdFilter.connect(this.crowdGain);
    this.crowdGain.connect(this.masterGain);
    crowdSrc.start();

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.value = 146.83;
    osc2.frequency.value = 220.0;
    this.mosqueGain = this.ctx.createGain();
    this.mosqueGain.gain.value = 0;
    osc1.connect(this.mosqueGain);
    osc2.connect(this.mosqueGain);
    this.mosqueGain.connect(this.masterGain);
    osc1.start();
    osc2.start();

    this.started = true;
    void this.loadHornBuffer();
    void this.loadDeathBuffer();
  }

  private async loadHornBuffer(): Promise<void> {
    if (!this.ctx || this.hornBuffer || this.hornLoading) return;
    this.hornLoading = true;
    try {
      const res = await fetch(HORN_AUDIO_URL);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      if (!this.ctx) return;
      this.hornBuffer = await this.ctx.decodeAudioData(arr);
    } catch {
      // Fallback handled on playback
    } finally {
      this.hornLoading = false;
    }
  }

  private async loadDeathBuffer(): Promise<void> {
    if (!this.ctx || this.deathBuffer || this.deathLoading) return;
    this.deathLoading = true;
    try {
      const res = await fetch(DEATH_AUDIO_URL);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      if (!this.ctx) return;
      this.deathBuffer = await this.ctx.decodeAudioData(arr);
    } catch {
      // Fallback handled via HTMLAudioElement
    } finally {
      this.deathLoading = false;
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.56 * this.masterVolume, this.ctx.currentTime, 0.06);
    }
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(0.56 * this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public update(
    dt: number,
    weather: WeatherType,
    ambience: 'bazaar' | 'highway' | 'mosque' | 'park' | 'village' | 'residential',
    isDaylight: boolean,
    rainIntensity?: number,
    windStrength?: number,
  ): void {
    if (!this.started || !this.ctx || !this.rainGain || !this.crowdGain || !this.mosqueGain) return;
    const now = this.ctx.currentTime;
    const preset = WEATHER_PRESETS[weather];
    const raining = isRainWeather(weather);

    const targetRain =
      (rainIntensity !== undefined
        ? Math.max(0, Math.min(0.6, rainIntensity * 0.52))
        : preset.rainAudioLevel) * this.musicVolume;
    this.rainGain.gain.setTargetAtTime(targetRain, now, 0.35);
    if (this.rainFilter) {
      this.rainFilter.frequency.setTargetAtTime(preset.rainFilterHz, now, 0.45);
    }

    if (this.windGain && this.windFilter) {
      const gustMod = 0.85 + Math.sin(now * 0.7) * 0.15 + Math.sin(now * 1.9) * 0.08;
      const baseWind =
        windStrength !== undefined
          ? Math.max(0.008, windStrength * 0.34)
          : preset.windAudioLevel;
      this.windGain.gain.setTargetAtTime(baseWind * gustMod, now, 0.4);
      this.windFilter.frequency.setTargetAtTime(
        preset.windFilterHz * (0.9 + Math.sin(now * 0.55) * 0.14),
        now,
        0.4,
      );
    }

    const crowdLevel =
      raining ? (ambience === 'bazaar' ? 0.06 : 0.02) :
      ambience === 'bazaar' ? 0.14 :
      ambience === 'highway' ? 0.11 :
      ambience === 'residential' ? 0.06 :
      ambience === 'park' ? 0.03 : 0.02;
    this.crowdGain.gain.setTargetAtTime(crowdLevel, now, 0.4);

    const mosqueLevel = ambience === 'mosque' ? 0.045 : 0;
    this.mosqueGain.gain.setTargetAtTime(mosqueLevel, now, 0.4);

    if (raining && (ambience === 'village' || ambience === 'bazaar' || ambience === 'residential')) {
      this.tinDropTimer -= dt;
      if (this.tinDropTimer <= 0) {
        const rateMul = weather === 'storm' ? 0.55 : weather === 'heavy_rain' ? 0.68 : 1.0;
        this.tinDropTimer = (0.08 + Math.random() * 0.16) * rateMul;
        this.playTinDrop();
      }
    }

    if (isDaylight && !raining && weather !== 'fog' && (ambience === 'park' || ambience === 'village' || ambience === 'residential')) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 2.2 + Math.random() * 3.8;
        this.playBirdChirp();
      }
    }

    if (ambience === 'bazaar' && isDaylight && !raining) {
      this.vendorTimer -= dt;
      if (this.vendorTimer <= 0) {
        this.vendorTimer = 7 + Math.random() * 8;
        this.playVendorCall();
      }
    }
  }

  public playThunder(intensity = 0.85, delaySec = 0.25): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuf || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime + Math.max(0.05, delaySec);
    const vol = Math.max(0.18, Math.min(0.68, intensity * 0.56));
    const dur = 2.8 + Math.random() * 1.4;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const low = this.ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.setValueAtTime(240 + intensity * 140, now);
    low.frequency.exponentialRampToValueAtTime(92, now + dur * 0.85);
    low.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.09);
    g.gain.exponentialRampToValueAtTime(vol * 0.42, now + 0.55);
    g.gain.linearRampToValueAtTime(vol * 0.68, now + 0.92);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(low);
    low.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  public playDoorSound(kind: 'open' | 'close', isGlass = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    // Soft latch click
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = isGlass ? 'sine' : 'triangle';
    clickOsc.frequency.setValueAtTime(isGlass ? (kind === 'open' ? 1120 : 880) : kind === 'open' ? 280 : 190, now);
    clickOsc.frequency.exponentialRampToValueAtTime(isGlass ? 660 : 95, now + 0.07);
    clickGain.gain.setValueAtTime(0.001, now);
    clickGain.gain.linearRampToValueAtTime(isGlass ? 0.08 : 0.14, now + 0.01);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.1);

    // Subtle hinge creak or shop bell chime on glass door open
    if (isGlass && kind === 'open') {
      const bell = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(1568, now + 0.06);
      bGain.gain.setValueAtTime(0.001, now + 0.06);
      bGain.gain.linearRampToValueAtTime(0.06, now + 0.08);
      bGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.55);
      bell.connect(bGain);
      bGain.connect(this.masterGain);
      bell.start(now + 0.06);
      bell.stop(now + 0.58);
    } else if (kind === 'open') {
      const creak = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      creak.type = 'sawtooth';
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now + 0.05);
      bp.Q.value = 6.0;
      creak.frequency.setValueAtTime(140, now + 0.05);
      creak.frequency.linearRampToValueAtTime(175, now + 0.24);
      cGain.gain.setValueAtTime(0.0005, now + 0.05);
      cGain.gain.linearRampToValueAtTime(0.022, now + 0.11);
      cGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
      creak.connect(bp);
      bp.connect(cGain);
      cGain.connect(this.masterGain);
      creak.start(now + 0.05);
      creak.stop(now + 0.3);
    }
  }

  private playTinDrop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const freq = 950 + Math.random() * 1400;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.045);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = 2200 + Math.random() * 900;
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.38, start + 0.07);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.045, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  private playVendorCall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.18);
    osc.frequency.linearRampToValueAtTime(255, now + 0.42);
    filter.type = 'bandpass';
    filter.frequency.value = 750;
    filter.Q.value = 2.5;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playRickshawBell(distance: number): void {
    if (!this.ctx || !this.masterGain || this.muted || distance > 38) return;
    const vol = Math.max(0.02, 0.14 * (1 - distance / 38));
    const now = this.ctx.currentTime;
    for (let ring = 0; ring < 2; ring++) {
      const t = now + ring * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2650 + ring * 180, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  public playVehicleHorn(_kind: VehicleKind, distance: number): void {
    if (!this.ctx || !this.masterGain || this.muted || distance > 52) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    // Prevent multiple distant AI vehicles from stacking horns on the exact same frame
    if (distance > 3 && now - this.lastAiHornAt < 0.35) return;
    if (distance > 3) this.lastAiHornAt = now;

    const distFactor = Math.max(0.06, 1 - distance / 52);
    const vol = Math.min(1.0, 0.9 * distFactor);

    if (this.hornBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.hornBuffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      src.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      return;
    }

    void this.loadHornBuffer();
    try {
      const fallback = new Audio(HORN_AUDIO_URL);
      fallback.volume = Math.min(1, vol * 0.48);
      void fallback.play();
    } catch {
      // Ignore autoplay errors
    }
  }

  public playPunchSwing(hit: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Whoosh
    const whoosh = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    whoosh.type = 'triangle';
    whoosh.frequency.setValueAtTime(280, now);
    whoosh.frequency.exponentialRampToValueAtTime(95, now + 0.11);
    wg.gain.setValueAtTime(0.08, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    whoosh.connect(wg);
    wg.connect(this.masterGain);
    whoosh.start(now);
    whoosh.stop(now + 0.13);

    if (hit) {
      const thud = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(145, now + 0.03);
      thud.frequency.exponentialRampToValueAtTime(42, now + 0.16);
      tg.gain.setValueAtTime(0.24, now + 0.03);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      thud.connect(tg);
      tg.connect(this.masterGain);
      thud.start(now + 0.03);
      thud.stop(now + 0.19);
    }
  }

  public playFootstep(isRaining: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isRaining ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isRaining ? 420 : 125, now);
    osc.frequency.exponentialRampToValueAtTime(isRaining ? 190 : 52, now + 0.06);
    g.gain.setValueAtTime(isRaining ? 0.075 : 0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playPurchase(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const t = now + i * 0.08;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playFootballKick(power = 0.7): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 + power * 70, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);
    g.gain.setValueAtTime(0.18 + power * 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playWhistle(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2850, now);
    mod.frequency.setValueAtTime(34, now);
    modGain.gain.setValueAtTime(140, now);
    mod.connect(modGain);
    modGain.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    mod.start(now);
    osc.start(now);
    mod.stop(now + 0.44);
    osc.stop(now + 0.44);
  }

  public playGoalCheer(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.09;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playWaterSplash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playFishBiteCue(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980 + i * 240, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.09);
    }
  }

  public playEngineStart(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.25);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.48);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public playTurnSignalTick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    g.gain.setValueAtTime(0.035, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  public playCrashBump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playCameraShutter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1600, 1250].forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  public playCountdownBeep(go = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(go ? 987.77 : 523.25, now);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.35 : 0.18));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (go ? 0.36 : 0.2));
  }

  public playCheckpointBeep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.12);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playLevelUp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playPhoneRing(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let burst = 0; burst < 2; burst++) {
      const start = now + burst * 0.34;
      const osc = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(1180, start);
      osc2.frequency.setValueAtTime(1480, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.03);
      g.gain.setValueAtTime(0.11, start + 0.19);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(g);
      osc2.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc2.start(start);
      osc.stop(start + 0.26);
      osc2.stop(start + 0.26);
    }
  }

  public playPhoneNotification(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [880, 1318.5];
    notes.forEach((freq, i) => {
      const start = now + i * 0.08;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.11, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playPhoneTap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.032);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playPhoneEndCall(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [520, 390].forEach((freq, i) => {
      const start = now + i * 0.09;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.08, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.085);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  }

  public playMissionChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392.0, 523.25, 659.25].forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playMissionCompleteFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      const t = now + i * 0.11;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playDeathSoundOnce(): void {
    if (this.muted) return;
    if (this.ctx && this.masterGain && this.deathBuffer) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const src = this.ctx.createBufferSource();
      src.buffer = this.deathBuffer;
      const g = this.ctx.createGain();
      g.gain.value = 0.85;
      src.connect(g);
      g.connect(this.masterGain);
      src.start();
      return;
    }
    try {
      if (this.activeDeathHtmlAudio) {
        this.activeDeathHtmlAudio.pause();
        this.activeDeathHtmlAudio.currentTime = 0;
      }
      const audioEl = new Audio(DEATH_AUDIO_URL);
      audioEl.volume = 0.72;
      this.activeDeathHtmlAudio = audioEl;
      void audioEl.play().catch(() => {});
    } catch {
      // Ignore autoplay block
    }
  }

  public playWeaponSwing(kind: 'fists' | 'melee' | 'shock'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (kind === 'shock') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else if (kind === 'melee') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.12);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(200, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.08);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    }
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBlasterShot(isBlast = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isBlast ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isBlast ? 310 : 720, now);
    osc.frequency.exponentialRampToValueAtTime(isBlast ? 55 : 220, now + (isBlast ? 0.22 : 0.11));
    g.gain.setValueAtTime(isBlast ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isBlast ? 0.24 : 0.12));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playExplosionPop(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.32);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playBlockImpact(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.08);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playSirenPulse(): void {
    this.playPoliceSirenBurst('wail', 24);
  }

  private playPoliceSirenBurst(mode: 'wail' | 'yelp', distance: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (distance > 118) return;
    const perfNow = performance.now();
    const minGap = mode === 'yelp' ? 420 : 880;
    if (perfNow - this.lastSirenAt < minGap) return;
    this.lastSirenAt = perfNow;

    // Smooth inverse-distance rolloff so far cruisers whisper and close cruisers feel urgent
    const atten = Math.max(0.08, Math.min(1, 1 - (distance - 8) / 110));
    const gainPeak = (mode === 'yelp' ? 0.082 : 0.072) * atten * atten;
    const now = this.ctx.currentTime;
    const dur = mode === 'yelp' ? 0.44 : 0.92;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(2.6, now);

    if (mode === 'yelp') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.linearRampToValueAtTime(1260, now + dur * 0.48);
      osc.frequency.linearRampToValueAtTime(640, now + dur);
      filter.frequency.setValueAtTime(980, now);
      filter.frequency.linearRampToValueAtTime(1520, now + dur * 0.48);
      filter.frequency.linearRampToValueAtTime(940, now + dur);
    } else {
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.linearRampToValueAtTime(1040, now + dur * 0.52);
      osc.frequency.linearRampToValueAtTime(540, now + dur);
      filter.frequency.setValueAtTime(840, now);
      filter.frequency.linearRampToValueAtTime(1320, now + dur * 0.52);
      filter.frequency.linearRampToValueAtTime(800, now + dur);
    }

    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.045);
    g.gain.setValueAtTime(gainPeak * 0.92, now + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public updatePoliceSiren(
    dt: number,
    wantedStars: number,
    nearestCarDist: number,
    active: boolean,
  ): void {
    if (!active || wantedStars < 2 || nearestCarDist > 118 || this.muted || !this.started) {
      this.sirenTimer = 0.15;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer <= 0) {
      const mode: 'wail' | 'yelp' = wantedStars >= 4 ? 'yelp' : 'wail';
      this.playPoliceSirenBurst(mode, nearestCarDist);
      this.sirenTimer = mode === 'yelp' ? 0.5 : 1.08;
    }
  }

  public playPoliceWhistle(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const perfNow = performance.now();
    if (perfNow - this.lastWhistleAt < 1400) return;
    this.lastWhistleAt = perfNow;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(2680, now);
    osc.frequency.linearRampToValueAtTime(2840, now + 0.06);
    osc.frequency.setValueAtTime(2780, now + 0.28);

    // Subtle pea-whistle trill
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(95, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.025);
    g.gain.setValueAtTime(0.085, now + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.4);
    lfo.stop(now + 0.4);
  }

  public playRadioChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const perfNow = performance.now();
    if (perfNow - this.lastRadioAt < 1200) return;
    this.lastRadioAt = perfNow;
    const now = this.ctx.currentTime;

    [1180, 1520].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.048);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  public playBatonTap(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.09);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playWarningChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playArrestBusted(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 311.13, 261.63].forEach((freq, i) => {
      const t = now + i * 0.16;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playGangRecruit(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playVendorBell(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1318.5, 1760].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playFoodCrunch(bursts = 3): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const now = this.ctx.currentTime;
    for (let i = 0; i < bursts; i++) {
      const t = now + i * 0.19;
      const dur = 0.085;
      const len = Math.max(1, Math.floor(sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let s = 0; s < len; s++) {
        const env = Math.sin((s / len) * Math.PI);
        const snap = s % 17 === 0 ? 1.0 : 0.48;
        data[s] = (Math.random() * 2 - 1) * env * snap;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650 + i * 210, t);
      filter.Q.setValueAtTime(1.4, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + dur + 0.01);
    }
  }

  public playTeaSip(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const sampleRate = this.ctx.sampleRate;
    const now = this.ctx.currentTime;
    const dur = 0.36;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let s = 0; s < len; s++) {
      data[s] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.72);
    filter.frequency.exponentialRampToValueAtTime(1350, now + dur);
    filter.Q.setValueAtTime(3.2, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);

    // Subtle warm ceramic clink after sip
    const osc = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1980, now + 0.32);
    osc.frequency.exponentialRampToValueAtTime(1720, now + 0.44);
    cg.gain.setValueAtTime(0.001, now + 0.32);
    cg.gain.linearRampToValueAtTime(0.055, now + 0.33);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    osc.connect(cg);
    cg.connect(this.masterGain);
    osc.start(now + 0.32);
    osc.stop(now + 0.48);
  }

  public playHealthRestore(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  private activeMoodNodes: Array<{ stop: () => void; gain?: GainNode }> = [];

  public stopCinematicMood(): void {
    if (!this.ctx) {
      this.activeMoodNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    for (const node of this.activeMoodNodes) {
      try {
        if (node.gain) {
          node.gain.gain.cancelScheduledValues(now);
          node.gain.gain.setTargetAtTime(0.0001, now, 0.08);
        }
        node.stop();
      } catch {
        // ignore already-stopped oscillators
      }
    }
    this.activeMoodNodes = [];
  }

  public playCinematicMood(mood: 'mystery' | 'clue' | 'reveal' | 'emotional'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.stopCinematicMood();
    const now = this.ctx.currentTime;
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(0.11, now + 0.65);
    bus.connect(this.masterGain);

    const stopAt = (dur: number) => {
      bus.gain.setValueAtTime(0.11, now + Math.max(0.7, dur - 1.2));
      bus.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    };

    if (mood === 'mystery') {
      // Soft atmospheric minor pad + subtle distant tone
      [146.83, 174.61, 220.0].forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(i === 0 ? 0.42 : 0.24, now);
        osc.connect(g);
        g.connect(bus);
        osc.start(now);
        osc.stop(now + 12.2);
        this.activeMoodNodes.push({ stop: () => osc.stop(now + 0.35), gain: g });
      });
      stopAt(12.0);
    } else if (mood === 'clue') {
      // Crisp discovery chime arpeggio
      [392.0, 493.88, 587.33, 739.99].forEach((freq, i) => {
        const t = now + i * 0.28;
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.45, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
        osc.connect(g);
        g.connect(bus);
        osc.start(t);
        osc.stop(t + 1.9);
      });
      stopAt(4.8);
    } else if (mood === 'reveal') {
      // Warm rising chord from tension into relief
      [196.0, 246.94, 293.66, 392.0].forEach((freq, i) => {
        const t = now + i * 0.22;
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = i < 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.28, t + 1.1);
        osc.connect(g);
        g.connect(bus);
        osc.start(t);
        osc.stop(now + 13.5);
        this.activeMoodNodes.push({ stop: () => osc.stop(now + 0.35), gain: g });
      });
      stopAt(13.2);
    } else {
      // Emotional Bangladeshi-inspired warm melody sequence
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63];
      notes.forEach((freq, i) => {
        const t = now + i * 1.15;
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.38, t + 0.16);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
        osc.connect(g);
        g.connect(bus);
        osc.start(t);
        osc.stop(t + 1.75);
      });
      // Soft bass drone
      const drone = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drone.type = 'triangle';
      drone.frequency.setValueAtTime(130.81, now);
      dg.gain.setValueAtTime(0.28, now);
      drone.connect(dg);
      dg.connect(bus);
      drone.start(now);
      drone.stop(now + 12.6);
      this.activeMoodNodes.push({ stop: () => drone.stop(now + 0.35), gain: dg });
      stopAt(12.4);
    }
  }

  public playToolFix(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [880, 1180, 1520].forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.06);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.068);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.075);
    });
  }

  public playSuspenseSting(intensity: 'low' | 'high' = 'low'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime;
    const peak = intensity === 'high' ? 0.24 : 0.14;
    const dur = intensity === 'high' ? 2.4 : 1.5;
    // Deep sub-drop + eerie dissonant harmonic
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(intensity === 'high' ? 92 : 76, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + dur);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(intensity === 'high' ? 420 : 260, now);
    lp.frequency.exponentialRampToValueAtTime(85, now + dur);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(peak, now + 0.04);
    subG.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    sub.connect(lp);
    lp.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + dur + 0.05);

    const eerie = this.ctx.createOscillator();
    const eG = this.ctx.createGain();
    eerie.type = 'sine';
    eerie.frequency.setValueAtTime(intensity === 'high' ? 587.33 : 440, now + 0.05);
    eerie.frequency.linearRampToValueAtTime(intensity === 'high' ? 554.37 : 415.3, now + dur * 0.85);
    eG.gain.setValueAtTime(0.001, now + 0.05);
    eG.gain.linearRampToValueAtTime(peak * 0.34, now + 0.16);
    eG.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    eerie.connect(eG);
    eG.connect(this.masterGain);
    eerie.start(now + 0.05);
    eerie.stop(now + dur + 0.05);
  }

  public playSignalBeep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.setValueAtTime(880, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Continuously modulates a smooth procedural propeller drone while KAIRO flies a private plane. */
  public updateAircraftEngine(active: boolean, throttle01: number, isTwin: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    if (!active || this.muted) {
      if (this.propGain) {
        this.propGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    if (!this.propOsc || !this.propSubOsc || !this.propGain || !this.propFilter) {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.6;
      gain.gain.value = 0;
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start();
      sub.start();
      this.propOsc = osc;
      this.propSubOsc = sub;
      this.propFilter = filter;
      this.propGain = gain;
    }
    const t = this.ctx.currentTime;
    const baseHz = isTwin ? 72 + throttle01 * 88 : 56 + throttle01 * 76;
    this.propOsc.frequency.setTargetAtTime(baseHz, t, 0.08);
    this.propSubOsc.frequency.setTargetAtTime(baseHz * 0.502, t, 0.08);
    this.propFilter.frequency.setTargetAtTime(220 + throttle01 * 620, t, 0.1);
    this.propGain.gain.setTargetAtTime(0.032 + throttle01 * 0.068, t, 0.1);
  }

  /** Pleasant 3-tone fictional airport terminal PA chime. */
  public playAirportChime(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    const notes = [523.25, 659.25, 783.99];
    const now = this.ctx.currentTime;
    notes.forEach((freq, i) => {
      const t = now + i * 0.22;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  /** Soft distant commercial jet flyby whoosh heard around the airport apron. */
  public playDistantJetPass(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuf || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + 4.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.048, now + 1.8);
    g.gain.exponentialRampToValueAtTime(0.001, now + 5.0);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 5.1);
  }

  public dispose(): void {
    this.stopCinematicMood();
    if (this.propOsc) {
      try { this.propOsc.stop(); } catch { /* ignore */ }
      this.propOsc = null;
    }
    if (this.propSubOsc) {
      try { this.propSubOsc.stop(); } catch { /* ignore */ }
      this.propSubOsc = null;
    }
    this.propGain = null;
    this.propFilter = null;
    if (this.activeDeathHtmlAudio) {
      this.activeDeathHtmlAudio.pause();
      this.activeDeathHtmlAudio = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.hornBuffer = null;
    this.hornLoading = false;
    this.deathBuffer = null;
    this.deathLoading = false;
    this.started = false;
  }
}
