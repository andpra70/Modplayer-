import type {
  ChannelSnapshot,
  Envelope,
  ModuleData,
  ModuleInstrument,
  ModuleSample,
  PatternCell,
  TrackerSnapshot,
} from './types';
import { noteToPeriod } from './modParser';

const PAL_CLOCK = 7093789.2;
const SCOPE_LEN = 128;

const VIBRATO_SINE = new Float32Array(64);
for (let i = 0; i < 64; i++) {
  VIBRATO_SINE[i] = Math.sin((i / 64) * Math.PI * 2);
}

interface VoiceState {
  channel: number;
  instrumentIndex: number; // 0-based
  instrument: ModuleInstrument | null;
  sample: ModuleSample | null;
  samplePos: number;
  direction: 1 | -1;
  active: boolean;
  note: number;
  realNote: number; // for XM
  period: number;
  basePeriod: number;
  volume: number; // 0..64
  volFloat: number;
  pan: number; // -1..1 (Amiga default L-R-R-L)
  finetune: number;

  // Effect memories
  effect: number;
  param: number;
  portaSpeed: number;
  portaTarget: number;
  tonePortaSpeed: number;
  vibratoPos: number;
  vibratoSpeed: number;
  vibratoDepth: number;
  tremoloPos: number;
  tremoloSpeed: number;
  tremoloDepth: number;
  volSlideMem: number;
  sampleOffsetMem: number;
  arpeggioOffset: number;
  vibratoDelta: number;

  // XM envelope state
  volEnvTick: number;
  volEnvVal: number; // 0..1
  keyOff: boolean;
  fadeout: number; // 0..65536

  // Pattern loop per channel (E6x)
  loopRow: number;
  loopCount: number;

  // UI/Visual
  muted: boolean;
  vu: number;
  lastDisplayNote: number;
  lastDisplayInst: number;
  scope: Float32Array;
  scopeWrite: number;
}

function evalEnvelope(env: Envelope, tick: number): number {
  if (!env.enabled || env.points.length === 0) return 1;
  const pts = env.points;
  if (tick <= pts[0].tick) return pts[0].value / 64;
  const last = pts[pts.length - 1];
  if (tick >= last.tick) return last.value / 64;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (tick >= a.tick && tick <= b.tick) {
      const span = Math.max(1, b.tick - a.tick);
      const t = (tick - a.tick) / span;
      return (a.value + (b.value - a.value) * t) / 64;
    }
  }
  return last.value / 64;
}

export class AmigaTrackerEngine {
  private ctx: AudioContext | null = null;
  private scriptNode: ScriptProcessorNode | null = null;
  private ledFilterNode: BiquadFilterNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;

  private mod: ModuleData | null = null;
  private voices: VoiceState[] = [];

  private playing = false;
  private paused = false;
  private loopSong = true;

  private position = 0;
  private row = 0;
  private tick = 0;
  private speed = 6;
  private bpm = 125;
  private samplesUntilTick = 0;
  private elapsedSeconds = 0;

  private patternJumpPos = -1;
  private patternBreakRow = -1;
  private nextRowOverride = -1;

  private ledFilter = true; // Classic A500 LED filter ON
  private stereoSeparation = 0.72; // Classic Amiga L-R-R-L separation
  private masterVolume = 0.8;

  private onSongEnd?: () => void;

  public setOnSongEnd(cb?: () => void): void {
    this.onSongEnd = cb;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Classic Amiga Paula LED low-pass filter (~3.3kHz warm analog roll-off)
      this.ledFilterNode = this.ctx.createBiquadFilter();
      this.ledFilterNode.type = 'lowpass';
      this.ledFilterNode.frequency.value = this.ledFilter ? 3600 : 18500;
      this.ledFilterNode.Q.value = 0.7;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;

      // Buffer size 2048 gives crisp latency + zero dropouts across browsers
      this.scriptNode = this.ctx.createScriptProcessor(2048, 0, 2);
      this.scriptNode.onaudioprocess = (event) => this.processAudio(event);

      this.scriptNode.connect(this.ledFilterNode);
      this.ledFilterNode.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public loadModule(mod: ModuleData): void {
    const wasPlaying = this.playing;
    this.mod = mod;
    this.position = 0;
    this.row = 0;
    this.tick = 0;
    this.speed = mod.defaultSpeed;
    this.bpm = mod.defaultBpm;
    this.elapsedSeconds = 0;
    this.samplesUntilTick = 0;
    this.patternJumpPos = -1;
    this.patternBreakRow = -1;
    this.nextRowOverride = -1;

    this.voices = [];
    for (let c = 0; c < mod.numChannels; c++) {
      // Classic Amiga panning: Ch0=L, Ch1=R, Ch2=R, Ch3=L ...
      const isLeft = mod.numChannels === 4 ? c === 0 || c === 3 : c % 2 === 0;
      this.voices.push({
        channel: c,
        instrumentIndex: -1,
        instrument: null,
        sample: null,
        samplePos: 0,
        direction: 1,
        active: false,
        note: 0,
        realNote: 0,
        period: 0,
        basePeriod: 0,
        volume: 0,
        volFloat: 0,
        pan: isLeft ? -1 : 1,
        finetune: 0,
        effect: 0,
        param: 0,
        portaSpeed: 0,
        portaTarget: 0,
        tonePortaSpeed: 0,
        vibratoPos: 0,
        vibratoSpeed: 0,
        vibratoDepth: 0,
        tremoloPos: 0,
        tremoloSpeed: 0,
        tremoloDepth: 0,
        volSlideMem: 0,
        sampleOffsetMem: 0,
        arpeggioOffset: 0,
        vibratoDelta: 0,
        volEnvTick: 0,
        volEnvVal: 1,
        keyOff: false,
        fadeout: 65536,
        loopRow: 0,
        loopCount: 0,
        muted: false,
        vu: 0,
        lastDisplayNote: 0,
        lastDisplayInst: 0,
        scope: new Float32Array(SCOPE_LEN),
        scopeWrite: 0,
      });
    }

    if (wasPlaying) {
      this.playing = true;
      this.paused = false;
    }
  }

  public getModule(): ModuleData | null {
    return this.mod;
  }

  public play(): void {
    if (!this.mod) return;
    this.ensureAudioContext();
    if (this.paused) {
      this.paused = false;
      this.playing = true;
      return;
    }
    this.playing = true;
    this.paused = false;
    this.samplesUntilTick = 0;
  }

  public pause(): void {
    if (!this.playing) return;
    this.paused = !this.paused;
  }

  public stop(): void {
    this.playing = false;
    this.paused = false;
    this.position = 0;
    this.row = 0;
    this.tick = 0;
    this.elapsedSeconds = 0;
    this.samplesUntilTick = 0;
    if (this.mod) {
      this.speed = this.mod.defaultSpeed;
      this.bpm = this.mod.defaultBpm;
    }
    for (const v of this.voices) {
      v.active = false;
      v.vu = 0;
      v.scope.fill(0);
    }
  }

  public seekPosition(newPos: number): void {
    if (!this.mod) return;
    const clamped = Math.max(0, Math.min(this.mod.songLength - 1, newPos));
    this.position = clamped;
    this.row = 0;
    this.tick = 0;
    this.samplesUntilTick = 0;
    this.patternJumpPos = -1;
    this.patternBreakRow = -1;
    for (const v of this.voices) {
      v.loopRow = 0;
      v.loopCount = 0;
    }
  }

  public prevPosition(): void {
    this.seekPosition(this.position - 1);
  }

  public nextPosition(): void {
    this.seekPosition(this.position + 1);
  }

  public setChannelMute(ch: number, muted: boolean): void {
    const v = this.voices[ch];
    if (v) v.muted = muted;
  }

  public toggleChannelMute(ch: number): void {
    const v = this.voices[ch];
    if (v) v.muted = !v.muted;
  }

  public soloChannel(ch: number): void {
    const allOthersMuted = this.voices.every((v, idx) => idx === ch || v.muted);
    if (allOthersMuted) {
      for (const v of this.voices) v.muted = false;
    } else {
      for (let i = 0; i < this.voices.length; i++) {
        this.voices[i].muted = i !== ch;
      }
    }
  }

  public setLedFilter(enabled: boolean): void {
    this.ledFilter = enabled;
    if (this.ledFilterNode && this.ctx) {
      this.ledFilterNode.frequency.setTargetAtTime(enabled ? 3600 : 18500, this.ctx.currentTime, 0.02);
    }
  }

  public setStereoSeparation(value: number): void {
    this.stereoSeparation = Math.max(0, Math.min(1, value));
  }

  public setMasterVolume(value: number): void {
    this.masterVolume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.015);
    }
  }

  public setLoopSong(loop: boolean): void {
    this.loopSong = loop;
  }

  public setBpm(bpm: number): void {
    this.bpm = Math.max(40, Math.min(255, Math.round(bpm)));
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getSnapshot(): TrackerSnapshot {
    const patIdx = this.mod ? this.mod.orderTable[this.position] ?? 0 : 0;
    const pat = this.mod?.patterns[patIdx];
    const channels: ChannelSnapshot[] = this.voices.map((v) => {
      // Linearize ring buffer for oscilloscope
      const linear = new Float32Array(SCOPE_LEN);
      for (let i = 0; i < SCOPE_LEN; i++) {
        linear[i] = v.scope[(v.scopeWrite + i) % SCOPE_LEN];
      }
      return {
        channel: v.channel,
        note: v.lastDisplayNote,
        instrument: v.lastDisplayInst,
        volume: v.volume,
        vu: v.vu,
        muted: v.muted,
        active: v.active,
        pan: v.pan,
        period: v.period,
        effect: v.effect,
        param: v.param,
        scope: linear,
      };
    });

    return {
      playing: this.playing,
      paused: this.paused,
      position: this.position,
      patternIndex: patIdx,
      row: this.row,
      tick: this.tick,
      speed: this.speed,
      bpm: this.bpm,
      songLength: this.mod?.songLength ?? 1,
      patternRows: pat?.rows ?? 64,
      elapsedSeconds: this.elapsedSeconds,
      ledFilter: this.ledFilter,
      stereoSeparation: this.stereoSeparation,
      masterVolume: this.masterVolume,
      channels,
    };
  }

  private getSamplesPerTick(sampleRate: number): number {
    return Math.max(1, (sampleRate * 2.5) / this.bpm);
  }

  private calcSampleIncrement(v: VoiceState, sampleRate: number): number {
    if (!this.mod || v.period <= 0) return 0;

    if (this.mod.format === 'XM') {
      const effectivePeriod = v.period + v.vibratoDelta - v.arpeggioOffset * 64;
      if (this.mod.linearFrequency) {
        const freq = 8363 * Math.pow(2, (4608 - effectivePeriod) / 768);
        return Math.max(0, freq / sampleRate);
      } else {
        const clamped = Math.max(14, effectivePeriod);
        const freq = (8363 * 1712) / clamped;
        return Math.max(0, freq / sampleRate);
      }
    }

    // Authentic Amiga ProTracker PAL frequency calculation
    let period = v.period + v.vibratoDelta;
    if (v.arpeggioOffset !== 0) {
      period = period / Math.pow(2, v.arpeggioOffset / 12);
    }
    period = Math.max(56, Math.min(2048, period));
    const freq = PAL_CLOCK / (period * 2);
    return freq / sampleRate;
  }

  private noteToXmPeriod(realNote: number, finetune: number): number {
    if (!this.mod) return 0;
    if (this.mod.linearFrequency) {
      return 7680 - realNote * 64 - finetune / 2;
    }
    // Amiga freq table approximation for XM
    const base = 6848 * Math.pow(2, -(realNote - 12 + finetune / 128) / 12);
    return Math.max(14, base);
  }

  private processRow(): void {
    const mod = this.mod;
    if (!mod) return;

    const patIdx = mod.orderTable[this.position] ?? 0;
    const pat = mod.patterns[patIdx];
    if (!pat) return;
    const rowCells = pat.cells[this.row];
    if (!rowCells) return;

    for (let c = 0; c < this.voices.length; c++) {
      const v = this.voices[c];
      const cell = rowCells[c];
      if (!cell) continue;

      v.arpeggioOffset = 0;
      v.vibratoDelta = 0;
      this.triggerCell(v, cell);
    }
  }

  private triggerCell(v: VoiceState, cell: PatternCell): void {
    const mod = this.mod!;
    const isTonePorta = cell.effect === 3 || cell.effect === 5;
    const isNoteCut0 = cell.effect === 0x0e && cell.param === 0xc0;

    // Note off (XM ===)
    if (cell.note === 97) {
      v.keyOff = true;
      v.lastDisplayNote = 97;
      if (!v.instrument?.volEnv.enabled) {
        v.volume = 0;
        v.volFloat = 0;
      }
      return;
    }

    // Instrument change
    if (cell.instrument > 0 && cell.instrument <= mod.instruments.length) {
      const instIdx = cell.instrument - 1;
      const inst = mod.instruments[instIdx];
      v.instrumentIndex = instIdx;
      v.instrument = inst;
      v.lastDisplayInst = cell.instrument;

      const noteForMap = cell.note > 0 && cell.note <= 96 ? cell.note - 1 : Math.max(0, v.note - 1);
      const sIdx = inst.sampleMap[noteForMap] ?? 0;
      const smp = inst.samples[sIdx] ?? inst.samples[0] ?? null;

      if (smp) {
        if (!isTonePorta || !v.sample) {
          v.sample = smp;
          v.finetune = smp.finetune;
        }
        v.volume = smp.volume;
        v.volFloat = smp.volume;
        if (mod.format === 'XM') {
          v.pan = (smp.panning - 128) / 128;
        }
      }
    }

    // Note trigger
    if (cell.note > 0 && cell.note <= 96) {
      v.lastDisplayNote = cell.note;
      const smp = v.sample;
      if (mod.format === 'XM' && v.instrument) {
        const mapped = v.instrument.sampleMap[cell.note - 1] ?? 0;
        const targetSmp = v.instrument.samples[mapped] ?? v.instrument.samples[0] ?? smp;
        if (targetSmp && !isTonePorta) {
          v.sample = targetSmp;
          v.finetune = targetSmp.finetune;
        }
      }

      const activeSmp = v.sample;
      let targetPeriod = 0;
      if (mod.format === 'MOD') {
        targetPeriod =
          cell.period && cell.period > 0 && v.finetune === 0
            ? cell.period
            : noteToPeriod(cell.note, v.finetune);
      } else {
        const rel = activeSmp?.relativeNote ?? 0;
        v.realNote = Math.max(0, Math.min(118, cell.note - 1 + rel));
        targetPeriod = this.noteToXmPeriod(v.realNote, v.finetune);
      }

      if (isTonePorta && v.active) {
        v.portaTarget = targetPeriod;
      } else if (activeSmp && activeSmp.length > 0) {
        v.note = cell.note;
        v.period = targetPeriod;
        v.basePeriod = targetPeriod;
        v.portaTarget = targetPeriod;
        v.samplePos = 0;
        v.direction = 1;
        v.active = true;
        v.keyOff = false;
        v.fadeout = 65536;
        v.volEnvTick = 0;
        v.volEnvVal = v.instrument?.volEnv.enabled ? evalEnvelope(v.instrument.volEnv, 0) : 1;
        if (cell.effect === 9) {
          const offsetVal = cell.param || v.sampleOffsetMem;
          v.sampleOffsetMem = offsetVal;
          v.samplePos = Math.min(activeSmp.length - 1, offsetVal * 256);
        }
      }
    }

    // XM Volume Column
    if (cell.volume >= 0) {
      if (cell.volume >= 0x10 && cell.volume <= 0x50) {
        v.volume = cell.volume - 0x10;
        v.volFloat = v.volume;
      } else if (cell.volume >= 0xc0 && cell.volume <= 0xcf) {
        v.pan = ((cell.volume & 0x0f) / 15) * 2 - 1;
      }
    }

    // Row-0 Effects
    v.effect = cell.effect;
    v.param = cell.param;
    const x = (cell.param >> 4) & 0x0f;
    const y = cell.param & 0x0f;

    switch (cell.effect) {
      case 0x03: // Tone portamento
        if (cell.param > 0) v.tonePortaSpeed = cell.param;
        break;
      case 0x04: // Vibrato
        if (x > 0) v.vibratoSpeed = x;
        if (y > 0) v.vibratoDepth = y;
        break;
      case 0x08: // Set panning
        v.pan = (cell.param - 128) / 128;
        break;
      case 0x09: // Sample offset (if no note was triggered above)
        if (cell.note === 0 && v.sample) {
          const off = cell.param || v.sampleOffsetMem;
          v.sampleOffsetMem = off;
          v.samplePos = Math.min(v.sample.length - 1, off * 256);
        }
        break;
      case 0x0a: // Vol slide memory
      case 0x05:
      case 0x06:
        if (cell.param > 0) v.volSlideMem = cell.param;
        break;
      case 0x0b: // Position jump
        this.patternJumpPos = cell.param;
        break;
      case 0x0c: // Set volume
        v.volume = Math.min(64, cell.param);
        v.volFloat = v.volume;
        break;
      case 0x0d: // Pattern break (BCD)
        this.patternBreakRow = x * 10 + y;
        break;
      case 0x0e: // Extended effects
        if (x === 0x0) {
          // E0x: Toggle Amiga LED filter
          this.setLedFilter(y === 0);
        } else if (x === 0x1) {
          // E1x: Fine porta up
          v.period = Math.max(56, v.period - y);
        } else if (x === 0x2) {
          // E2x: Fine porta down
          v.period = Math.min(2048, v.period + y);
        } else if (x === 0x6) {
          // E6x: Pattern loop
          if (y === 0) {
            v.loopRow = this.row;
          } else if (v.loopCount === 0) {
            v.loopCount = y;
            this.nextRowOverride = v.loopRow;
          } else {
            v.loopCount -= 1;
            if (v.loopCount > 0) {
              this.nextRowOverride = v.loopRow;
            }
          }
        } else if (x === 0xa) {
          // EAx: Fine vol slide up
          v.volume = Math.min(64, v.volume + y);
          v.volFloat = v.volume;
        } else if (x === 0xb) {
          // EBx: Fine vol slide down
          v.volume = Math.max(0, v.volume - y);
          v.volFloat = v.volume;
        } else if (isNoteCut0) {
          v.volume = 0;
          v.volFloat = 0;
        }
        break;
      case 0x0f: // Speed / BPM
        if (cell.param > 0) {
          if (cell.param < 32) {
            this.speed = cell.param;
          } else {
            this.bpm = cell.param;
          }
        }
        break;
      default:
        break;
    }
  }

  private processTickEffects(): void {
    const mod = this.mod;
    if (!mod) return;

    for (const v of this.voices) {
      // Advance XM volume envelope
      if (mod.format === 'XM' && v.instrument?.volEnv.enabled) {
        const env = v.instrument.volEnv;
        const holdAtSustain =
          env.sustainEnabled && !v.keyOff && v.volEnvTick >= (env.points[env.sustainPoint]?.tick ?? 99999);
        if (!holdAtSustain) {
          v.volEnvTick++;
          if (env.loopEnabled && env.loopEnd < env.points.length) {
            const loopEndTick = env.points[env.loopEnd].tick;
            const loopStartTick = env.points[env.loopStart]?.tick ?? 0;
            if (v.volEnvTick >= loopEndTick) {
              v.volEnvTick = loopStartTick;
            }
          }
        }
        v.volEnvVal = evalEnvelope(env, v.volEnvTick);
        if (v.keyOff && v.instrument.volFadeout > 0) {
          v.fadeout = Math.max(0, v.fadeout - v.instrument.volFadeout);
        }
      } else {
        v.volEnvVal = 1;
      }

      if (this.tick === 0) continue;

      const x = (v.param >> 4) & 0x0f;
      const y = v.param & 0x0f;
      v.arpeggioOffset = 0;
      v.vibratoDelta = 0;

      switch (v.effect) {
        case 0x00: // Arpeggio
          if (v.param !== 0) {
            const step = this.tick % 3;
            v.arpeggioOffset = step === 1 ? x : step === 2 ? y : 0;
          }
          break;
        case 0x01: // Porta up
          if (v.param > 0) v.portaSpeed = v.param;
          v.period = Math.max(56, v.period - (mod.format === 'XM' ? v.portaSpeed * 4 : v.portaSpeed));
          break;
        case 0x02: // Porta down
          if (v.param > 0) v.portaSpeed = v.param;
          v.period = Math.min(2048, v.period + (mod.format === 'XM' ? v.portaSpeed * 4 : v.portaSpeed));
          break;
        case 0x03: // Tone portamento
          this.applyTonePorta(v);
          break;
        case 0x04: // Vibrato
          this.applyVibrato(v);
          break;
        case 0x05: // Tone porta + vol slide
          this.applyTonePorta(v);
          this.applyVolSlide(v, v.volSlideMem || v.param);
          break;
        case 0x06: // Vibrato + vol slide
          this.applyVibrato(v);
          this.applyVolSlide(v, v.volSlideMem || v.param);
          break;
        case 0x0a: // Vol slide
          this.applyVolSlide(v, v.volSlideMem || v.param);
          break;
        case 0x0e:
          if (x === 0x09 && y > 0 && this.tick % y === 0) {
            // E9x: Retrigger note
            v.samplePos = 0;
            v.direction = 1;
          } else if (x === 0x0c && this.tick === y) {
            // ECx: Note cut
            v.volume = 0;
            v.volFloat = 0;
          }
          break;
        default:
          break;
      }
    }
  }

  private applyTonePorta(v: VoiceState): void {
    const speed = this.mod?.format === 'XM' ? v.tonePortaSpeed * 4 : v.tonePortaSpeed;
    if (v.portaTarget <= 0 || speed <= 0) return;
    if (v.period < v.portaTarget) {
      v.period = Math.min(v.portaTarget, v.period + speed);
    } else if (v.period > v.portaTarget) {
      v.period = Math.max(v.portaTarget, v.period - speed);
    }
  }

  private applyVibrato(v: VoiceState): void {
    const wave = VIBRATO_SINE[v.vibratoPos & 63];
    v.vibratoDelta = wave * v.vibratoDepth * 2;
    v.vibratoPos = (v.vibratoPos + v.vibratoSpeed) & 63;
  }

  private applyVolSlide(v: VoiceState, param: number): void {
    const up = (param >> 4) & 0x0f;
    const down = param & 0x0f;
    if (up > 0) {
      v.volFloat = Math.min(64, v.volFloat + up);
    } else {
      v.volFloat = Math.max(0, v.volFloat - down);
    }
    v.volume = Math.round(v.volFloat);
  }

  private advanceRow(): void {
    const mod = this.mod;
    if (!mod) return;

    if (this.nextRowOverride >= 0) {
      this.row = this.nextRowOverride;
      this.nextRowOverride = -1;
      return;
    }

    if (this.patternJumpPos >= 0) {
      this.position = Math.min(mod.songLength - 1, this.patternJumpPos);
      this.row = this.patternBreakRow >= 0 ? Math.min(63, this.patternBreakRow) : 0;
      this.patternJumpPos = -1;
      this.patternBreakRow = -1;
      return;
    }

    if (this.patternBreakRow >= 0) {
      this.position += 1;
      if (this.position >= mod.songLength) {
        this.handleSongEnd();
        return;
      }
      const nextPat = mod.patterns[mod.orderTable[this.position] ?? 0];
      this.row = Math.min((nextPat?.rows ?? 64) - 1, this.patternBreakRow);
      this.patternBreakRow = -1;
      return;
    }

    const pat = mod.patterns[mod.orderTable[this.position] ?? 0];
    const maxRows = pat?.rows ?? 64;
    this.row += 1;
    if (this.row >= maxRows) {
      this.row = 0;
      this.position += 1;
      if (this.position >= mod.songLength) {
        this.handleSongEnd();
      }
    }
  }

  private handleSongEnd(): void {
    if (!this.mod) return;
    if (this.loopSong) {
      this.position = Math.max(0, Math.min(this.mod.songLength - 1, this.mod.restartPosition));
      this.row = 0;
    } else {
      this.playing = false;
      this.position = 0;
      this.row = 0;
    }
    this.onSongEnd?.();
  }

  private processAudio(event: AudioProcessingEvent): void {
    const outL = event.outputBuffer.getChannelData(0);
    const outR = event.outputBuffer.getChannelData(1);
    const len = outL.length;
    const sr = event.outputBuffer.sampleRate;

    if (!this.playing || this.paused || !this.mod) {
      outL.fill(0);
      outR.fill(0);
      for (const v of this.voices) {
        v.vu *= 0.85;
      }
      return;
    }

    const chGainScale = 1 / Math.max(2.6, Math.sqrt(this.voices.length) * 1.45);
    const chPeak = new Float32Array(this.voices.length);

    for (let i = 0; i < len; i++) {
      if (this.samplesUntilTick <= 0) {
        if (this.tick === 0) {
          this.processRow();
        }
        this.processTickEffects();
        this.tick += 1;
        if (this.tick >= this.speed) {
          this.tick = 0;
          this.advanceRow();
        }
        this.samplesUntilTick += this.getSamplesPerTick(sr);
      }
      this.samplesUntilTick -= 1;

      let mixL = 0;
      let mixR = 0;

      for (let c = 0; c < this.voices.length; c++) {
        const v = this.voices[c];
        let sampleOut = 0;

        if (v.active && v.sample && v.sample.length > 0) {
          const smp = v.sample;
          const idx0 = Math.floor(v.samplePos);
          if (idx0 >= 0 && idx0 < smp.length) {
            const frac = v.samplePos - idx0;
            const s0 = smp.data[idx0];
            const idx1 =
              idx0 + 1 < smp.length
                ? idx0 + 1
                : smp.loopType === 'forward'
                  ? smp.loopStart
                  : idx0;
            const s1 = smp.data[idx1] ?? s0;
            const raw = s0 + (s1 - s0) * frac;
            const gain = (v.volume / 64) * v.volEnvVal * (v.fadeout / 65536);
            sampleOut = raw * gain;
          }

          const inc = this.calcSampleIncrement(v, sr);
          v.samplePos += inc * v.direction;

          // Handle looping
          if (smp.loopType === 'forward' && smp.loopLength > 0) {
            const loopEnd = smp.loopStart + smp.loopLength;
            while (v.samplePos >= loopEnd) {
              v.samplePos -= smp.loopLength;
            }
          } else if (smp.loopType === 'pingpong' && smp.loopLength > 0) {
            const loopEnd = smp.loopStart + smp.loopLength;
            if (v.samplePos >= loopEnd) {
              v.samplePos = loopEnd - (v.samplePos - loopEnd) - 1;
              v.direction = -1;
            } else if (v.samplePos < smp.loopStart && v.direction === -1) {
              v.samplePos = smp.loopStart + (smp.loopStart - v.samplePos);
              v.direction = 1;
            }
          } else if (v.samplePos >= smp.length) {
            v.active = false;
            v.samplePos = 0;
          }
        }

        const absVal = Math.abs(sampleOut);
        if (!v.muted && absVal > chPeak[c]) chPeak[c] = absVal;

        // Downsample oscilloscope write (every 4th sample -> ~34ms window)
        if ((i & 3) === 0) {
          v.scope[v.scopeWrite] = v.muted ? 0 : sampleOut;
          v.scopeWrite = (v.scopeWrite + 1) % SCOPE_LEN;
        }

        if (!v.muted && sampleOut !== 0) {
          const effectivePan = v.pan * this.stereoSeparation; // -1..1
          const gainL = Math.cos(((effectivePan + 1) * Math.PI) / 4);
          const gainR = Math.sin(((effectivePan + 1) * Math.PI) / 4);
          mixL += sampleOut * gainL;
          mixR += sampleOut * gainR;
        }
      }

      // Subtle soft saturation like real Amiga analog output stage
      outL[i] = Math.tanh(mixL * chGainScale * 1.35);
      outR[i] = Math.tanh(mixR * chGainScale * 1.35);
    }

    this.elapsedSeconds += len / sr;

    for (let c = 0; c < this.voices.length; c++) {
      const v = this.voices[c];
      v.vu = Math.max(chPeak[c], v.vu * 0.78);
    }
  }

  public dispose(): void {
    this.stop();
    if (this.scriptNode) {
      this.scriptNode.disconnect();
      this.scriptNode = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
