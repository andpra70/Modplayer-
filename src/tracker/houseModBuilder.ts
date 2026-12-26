import { noteToPeriod, parseMod } from './modParser';
import type { ModuleData, TrackCatalogEntry } from './types';

// Deterministic PRNG so every track #1..#100 always sounds identical & iconic
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface SynthSample {
  name: string;
  pcm: Int8Array; // 8-bit signed PCM (-128..127)
  volume: number; // 0..64
  loopStart: number;
  loopLength: number; // 0 = no loop
  finetune: number;
}

const SCALE_INTERVALS: Record<TrackCatalogEntry['scale'], number[]> = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  blues: [0, 3, 5, 6, 7, 10],
};

// Amiga PAL C-2 sample rate = 8287.14 Hz, C-3 = 16574.27 Hz
const SR_C2 = 8287.14;
const SR_C3 = 16574.27;

function clamp8(v: number): number {
  return Math.max(-127, Math.min(127, Math.round(v * 127)));
}

function makeNoiseTable(len: number, seed: number): Float32Array {
  const rng = createRng(seed);
  const arr = new Float32Array(len);
  for (let i = 0; i < len; i++) arr[i] = rng() * 2 - 1;
  return arr;
}

// 1-pole + resonance lowpass for squelchy TB-303 acid waveforms
function biquadLowpass(
  input: Float32Array,
  sr: number,
  cutoffFn: (t: number) => number,
  res: number
): Float32Array {
  const out = new Float32Array(input.length);
  let y1 = 0;
  let y2 = 0;
  let x1 = 0;
  let x2 = 0;
  for (let i = 0; i < input.length; i++) {
    const fc = Math.max(90, Math.min(sr * 0.44, cutoffFn(i / sr)));
    const w0 = (2 * Math.PI * fc) / sr;
    const cos = Math.cos(w0);
    const sin = Math.sin(w0);
    const q = 0.7 + res * 5.2;
    const alpha = sin / (2 * q);
    const b0 = (1 - cos) / 2;
    const b1 = 1 - cos;
    const b2 = (1 - cos) / 2;
    const a0 = 1 + alpha;
    const a1 = -2 * cos;
    const a2 = 1 - alpha;
    const x0 = input[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
    out[i] = Math.tanh(y0 * 1.15);
  }
  return out;
}

// Tune tonal samples to C-2 (note 25, period 428) -> base freq = 65.41 Hz (or C-3 = 130.81 Hz)
function synthDrumKick(style: '909' | '808'): Int8Array {
  const sr = SR_C2 * 2; // trigger at C-2 gives ~16574? No, trigger at C-3 for crisp drums
  const len = style === '808' ? 4200 : 2800;
  const pcm = new Int8Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = style === '808' ? Math.exp(-t * 8.2) : Math.exp(-t * 14.5);
    const pitchEnv =
      style === '808'
        ? 49 + 170 * Math.exp(-t * 36)
        : 54 + 260 * Math.exp(-t * 48);
    phase += (2 * Math.PI * pitchEnv) / sr;
    let s = Math.sin(phase) * env;
    if (style === '909' && t < 0.008) {
      s += (1 - t / 0.008) * 0.65 * Math.sin(t * 2 * Math.PI * 1900);
    }
    pcm[i] = clamp8(Math.tanh(s * (style === '909' ? 1.7 : 1.45)));
  }
  return pcm;
}

function synthClap(seed: number): Int8Array {
  const len = 2600;
  const noise = makeNoiseTable(len, seed);
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    const burst =
      t < 0.011
        ? Math.exp(-t * 180)
        : t < 0.022
          ? Math.exp(-(t - 0.011) * 180)
          : t < 0.032
            ? Math.exp(-(t - 0.022) * 160)
            : Math.exp(-(t - 0.032) * 20) * 0.85;
    raw[i] = noise[i] * burst;
  }
  const filtered = biquadLowpass(raw, SR_C3, () => 2600, 0.35);
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) pcm[i] = clamp8(filtered[i] * 1.15);
  return pcm;
}

function synthSnare(seed: number): Int8Array {
  const len = 2200;
  const noise = makeNoiseTable(len, seed);
  const pcm = new Int8Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    const bodyF = 185 + 120 * Math.exp(-t * 60);
    phase += (2 * Math.PI * bodyF) / SR_C3;
    const body = Math.sin(phase) * Math.exp(-t * 28) * 0.7;
    const snap = noise[i] * Math.exp(-t * 24) * 0.8;
    pcm[i] = clamp8(Math.tanh((body + snap) * 1.3));
  }
  return pcm;
}

function synthHat(open: boolean, seed: number): Int8Array {
  const len = open ? 3400 : 780;
  const noise = makeNoiseTable(len, seed);
  const pcm = new Int8Array(len);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    // Crude metallic square shimmer + highpassed noise
    const metal =
      Math.sign(Math.sin(t * 2 * Math.PI * 3100)) * 0.2 +
      Math.sign(Math.sin(t * 2 * Math.PI * 4650)) * 0.2 +
      Math.sign(Math.sin(t * 2 * Math.PI * 6200)) * 0.15;
    const n = noise[i] - prev * 0.82;
    prev = noise[i];
    const env = open ? Math.exp(-t * 11) : Math.exp(-t * 58);
    pcm[i] = clamp8((n * 0.7 + metal * 0.55) * env * 0.92);
  }
  return pcm;
}

function synthCowbell(): Int8Array {
  const len = 1800;
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    const sq1 = Math.sign(Math.sin(2 * Math.PI * 540 * t));
    const sq2 = Math.sign(Math.sin(2 * Math.PI * 800 * t));
    const env = Math.exp(-t * 26);
    pcm[i] = clamp8((sq1 + sq2) * 0.36 * env);
  }
  return pcm;
}

function synthRimshot(): Int8Array {
  const len = 620;
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    const s = Math.sin(2 * Math.PI * 470 * t) * 0.6 + Math.sin(2 * Math.PI * 1650 * t) * 0.5;
    pcm[i] = clamp8(s * Math.exp(-t * 65));
  }
  return pcm;
}

// Single-cycle looped TB-303 waveform or short resonant decay
function synthAcid303(resonant: boolean, resAmount: number): { pcm: Int8Array; loopStart: number; loopLength: number } {
  // Base frequency tuned to C-2 at SR_C2 (8287.14 Hz) -> 128 samples per cycle = 64.74 Hz (C2!)
  const cycle = 128;
  const totalLen = cycle * 16; // 2048 samples resonant sweep + loopable tail
  const raw = new Float32Array(totalLen);
  for (let i = 0; i < totalLen; i++) {
    const pos = (i % cycle) / cycle;
    const saw = pos * 2 - 1;
    const sq = pos < 0.45 ? 0.65 : -0.65;
    raw[i] = resonant ? saw * 0.72 + sq * 0.45 : saw * 0.85 + sq * 0.15;
  }
  const filtered = biquadLowpass(
    raw,
    SR_C2,
    (t) =>
      resonant
        ? 240 + 2600 * Math.exp(-t * 9.5)
        : 180 + 1100 * Math.exp(-t * 14),
    resonant ? 0.55 + resAmount * 0.4 : 0.25 + resAmount * 0.25
  );
  const pcm = new Int8Array(totalLen);
  for (let i = 0; i < totalLen; i++) {
    const env = resonant ? Math.max(0.52, Math.exp(-i / 1700)) : Math.max(0.45, Math.exp(-i / 1200));
    pcm[i] = clamp8(filtered[i] * env * 1.12);
  }
  // Seamless loop tail
  return { pcm, loopStart: totalLen - cycle * 4, loopLength: cycle * 4 };
}

function synthSh101Bass(): { pcm: Int8Array; loopStart: number; loopLength: number } {
  const cycle = 128;
  const len = cycle * 10;
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const p = (i % cycle) / cycle;
    const sub = Math.sin(p * Math.PI * 2) * 0.65;
    const saw = (p * 2 - 1) * 0.55;
    raw[i] = sub + saw;
  }
  const filt = biquadLowpass(raw, SR_C2, (t) => 160 + 950 * Math.exp(-t * 16), 0.35);
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) {
    pcm[i] = clamp8(filt[i] * Math.exp(-i / 2200) * 1.15);
  }
  return { pcm, loopStart: 0, loopLength: 0 };
}

function synthOrganBass(): Int8Array {
  const cycle = 128;
  const len = 1800;
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR_C2;
    const p = (i % cycle) / cycle;
    const s =
      Math.sin(p * Math.PI * 2) * 0.6 +
      Math.sin(p * Math.PI * 4) * 0.35 +
      Math.sin(p * Math.PI * 6) * 0.18 +
      Math.sin(p * Math.PI * 8) * Math.exp(-t * 24) * 0.3;
    pcm[i] = clamp8(Math.tanh(s * 1.2) * Math.exp(-t * 7.5));
  }
  return pcm;
}

// Classic Korg M1 / Italo House Piano minor7 chord stab (root + min3 + 5th + min7)
function synthChordStab(kind: 'piano' | 'juno' | 'strings' | 'orch', isMinor: boolean): Int8Array {
  const len = kind === 'strings' ? 5200 : kind === 'orch' ? 3200 : 3000;
  const sr = SR_C2;
  const baseFreq = sr / 64; // tuned to C-3 (129.48 Hz) so note 25..36 sits brightly
  const ratios = isMinor
    ? [1, Math.pow(2, 3 / 12), Math.pow(2, 7 / 12), Math.pow(2, 10 / 12)]
    : [1, Math.pow(2, 4 / 12), Math.pow(2, 7 / 12), Math.pow(2, 11 / 12)];

  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    let acc = 0;
    for (let v = 0; v < ratios.length; v++) {
      const f = baseFreq * ratios[v];
      if (kind === 'piano') {
        acc +=
          Math.sin(2 * Math.PI * f * t) * 0.45 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.32 * Math.exp(-t * 7) +
          Math.sin(2 * Math.PI * f * 3 * t) * 0.18 * Math.exp(-t * 14) +
          Math.sin(2 * Math.PI * f * 4 * t) * 0.12 * Math.exp(-t * 20);
      } else if (kind === 'juno') {
        const p1 = (f * t) % 1;
        const p2 = (f * 1.006 * t) % 1;
        acc += ((p1 * 2 - 1) + (p2 * 2 - 1)) * 0.25;
      } else if (kind === 'strings') {
        const p1 = (f * t) % 1;
        const p2 = (f * 0.994 * t) % 1;
        const p3 = (f * 2.005 * t) % 1;
        acc += ((p1 * 2 - 1) + (p2 * 2 - 1) + (p3 * 2 - 1) * 0.45) * 0.2;
      } else {
        // Orch hit: bold brassy saw + noise punch
        const p = (f * t) % 1;
        const p2 = (f * 2 * t) % 1;
        acc += ((p * 2 - 1) * 0.3 + (p2 * 2 - 1) * 0.22);
      }
    }
    const env =
      kind === 'strings'
        ? Math.min(1, t * 18) * Math.exp(-t * 1.9)
        : kind === 'piano'
          ? Math.exp(-t * 6.8)
          : kind === 'orch'
            ? Math.exp(-t * 8.2)
            : Math.exp(-t * 7.8);
    raw[i] = acc * env * 0.72;
  }

  const filt = biquadLowpass(
    raw,
    sr,
    (t) =>
      kind === 'piano'
        ? 3400 * Math.exp(-t * 3) + 600
        : kind === 'juno'
          ? 2400 * Math.exp(-t * 7) + 380
          : kind === 'strings'
            ? 2200
            : 2900 * Math.exp(-t * 5) + 450,
    kind === 'juno' ? 0.4 : 0.2
  );
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) pcm[i] = clamp8(filt[i] * 1.15);
  return pcm;
}

function synthVoxStab(seed: number): Int8Array {
  const len = 2400;
  const rng = createRng(seed);
  const sr = SR_C2;
  const f0 = sr / 64;
  const raw = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const pulse = Math.sin(2 * Math.PI * f0 * t) + Math.sin(2 * Math.PI * f0 * 2 * t) * 0.7 + Math.sin(2 * Math.PI * f0 * 5 * t) * 0.55;
    const breath = (rng() * 2 - 1) * 0.08;
    raw[i] = (pulse * 0.45 + breath) * Math.exp(-t * 7.2);
  }
  const filt = biquadLowpass(raw, sr, (t) => 1150 + 600 * Math.sin(t * 24), 0.65);
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) pcm[i] = clamp8(filt[i] * 1.15);
  return pcm;
}

function synthFmLead(): Int8Array {
  const len = 2200;
  const sr = SR_C2;
  const f0 = sr / 64;
  const pcm = new Int8Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const mod = Math.sin(2 * Math.PI * f0 * 2 * t) * 2.2 * Math.exp(-t * 8);
    const car = Math.sin(2 * Math.PI * f0 * t + mod);
    pcm[i] = clamp8(car * Math.exp(-t * 5.2) * 0.9);
  }
  return pcm;
}

function synthAcidZap(): Int8Array {
  const len = 1100;
  const pcm = new Int8Array(len);
  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / SR_C3;
    const f = 140 + 2200 * Math.exp(-t * 36);
    phase += (2 * Math.PI * f) / SR_C3;
    pcm[i] = clamp8(Math.sin(phase) * Math.exp(-t * 28));
  }
  return pcm;
}

function buildSampleBank(track: TrackCatalogEntry): SynthSample[] {
  const isMinor = track.scale !== 'major';
  const acidLo = synthAcid303(false, track.acidResonance);
  const acidHi = synthAcid303(true, track.acidResonance);
  const sh101 = synthSh101Bass();

  return [
    { name: 'TR-909 KICK', pcm: synthDrumKick('909'), volume: 64, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'TR-808 KICK', pcm: synthDrumKick('808'), volume: 64, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: '909 HANDCLAP', pcm: synthClap(track.seed + 1), volume: 54, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: '909 SNARE', pcm: synthSnare(track.seed + 2), volume: 52, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'CLOSED HIHAT', pcm: synthHat(false, track.seed + 3), volume: 40, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'OPEN HIHAT', pcm: synthHat(true, track.seed + 4), volume: 44, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'TB-303 ACID LO', pcm: acidLo.pcm, volume: 56, loopStart: acidLo.loopStart, loopLength: acidLo.loopLength, finetune: 0 },
    { name: 'TB-303 ACID HI', pcm: acidHi.pcm, volume: 54, loopStart: acidHi.loopStart, loopLength: acidHi.loopLength, finetune: 0 },
    { name: 'SH-101 BASS', pcm: sh101.pcm, volume: 58, loopStart: sh101.loopStart, loopLength: sh101.loopLength, finetune: 0 },
    { name: 'M1 ORGAN BASS', pcm: synthOrganBass(), volume: 58, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'ITALO PIANO', pcm: synthChordStab('piano', isMinor), volume: 46, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'JUNO CHORD', pcm: synthChordStab('juno', isMinor), volume: 42, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'STRING PAD', pcm: synthChordStab('strings', isMinor), volume: 36, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'ORCH HIT 88', pcm: synthChordStab('orch', isMinor), volume: 50, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'VOX STAB 88', pcm: synthVoxStab(track.seed + 5), volume: 48, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'FM HOUSE LEAD', pcm: synthFmLead(), volume: 44, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: '808 COWBELL', pcm: synthCowbell(), volume: 42, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'WOOD RIMSHOT', pcm: synthRimshot(), volume: 40, loopStart: 0, loopLength: 0, finetune: 0 },
    { name: 'ACID ZAP', pcm: synthAcidZap(), volume: 38, loopStart: 0, loopLength: 0, finetune: 0 },
  ];
}

// Helper for writing a single 4-byte ProTracker pattern cell
type Cell = { note: number; inst: number; effect: number; param: number };
const EMPTY: Cell = { note: 0, inst: 0, effect: 0, param: 0 };

function pickScaleNote(root: number, scale: number[], degree: number, octaveShift = 0): number {
  const len = scale.length;
  const idx = ((degree % len) + len) % len;
  const oct = Math.floor(degree / len) + octaveShift;
  const n = root + scale[idx] + oct * 12;
  return Math.max(13, Math.min(48, n));
}

function buildPattern(
  track: TrackCatalogEntry,
  kind: 'intro' | 'grooveA' | 'grooveB' | 'hook' | 'break' | 'peak' | 'outro',
  setTempo: boolean
): Cell[][] {
  const rng = createRng(track.seed + kind.charCodeAt(0) * 97);
  const scale = SCALE_INTERVALS[track.scale];
  const isAcid = track.subgenre === 'Acid House';
  const isItalo = track.subgenre === 'Italo House';
  const isDeep = track.subgenre === 'Deep House' || track.subgenre === 'Garage House';
  const isHip = track.subgenre === 'Hip House';
  const isNewBeat = track.subgenre === 'New Beat';
  const isDetroit = track.subgenre === 'Detroit Techno';

  const kickInst = isDeep || isNewBeat ? 2 : 1; // 808 or 909 kick
  const bassInst = isAcid
    ? 7
    : isItalo
      ? 10
      : isDeep
        ? 9
        : isNewBeat
          ? 7
          : 9;
  const chordInst = isItalo
    ? 11
    : isDetroit
      ? 13
      : isHip
        ? 14
        : 12;

  const rows: Cell[][] = Array.from({ length: 64 }, () => [
    { ...EMPTY },
    { ...EMPTY },
    { ...EMPTY },
    { ...EMPTY },
  ]);

  // Pre-build a catchy 16-step musical bass riff deterministically per track
  const bassRiff: Array<{ deg: number; accent: boolean; slide: boolean; high: boolean }> = [];
  for (let s = 0; s < 16; s++) {
    const isStrong = s % 4 === 0;
    const hitProb = isAcid ? 0.68 : isItalo ? 0.56 : isNewBeat ? 0.5 : 0.6;
    if (isStrong || rng() < hitProb) {
      const degChoices = isAcid ? [0, 0, 0, 4, 7, 1, 3, -1] : [0, 0, 4, 2, 5, 3, 6];
      const deg = degChoices[Math.floor(rng() * degChoices.length)];
      bassRiff.push({
        deg,
        accent: rng() < (isAcid ? 0.42 : 0.25),
        slide: isAcid && rng() < 0.34,
        high: rng() < (isAcid ? 0.38 : 0.12),
      });
    } else {
      bassRiff.push({ deg: -99, accent: false, slide: false, high: false });
    }
  }

  // Chord progression (4 chords across 64 rows)
  const chordProg = [0, 0, 5, 4];
  const chordSteps = isItalo
    ? [0, 6, 12, 16, 22, 26, 32, 38, 44, 48, 54, 58]
    : isHip
      ? [0, 8, 16, 24, 32, 38, 44, 56]
      : [0, 12, 16, 28, 32, 44, 48, 60];

  for (let r = 0; r < 64; r++) {
    const step16 = r % 16;
    const bar = Math.floor(r / 16);

    // Channel 0: Kick + snare/clap groove (classic 4-on-the-floor house!)
    const hasKick = kind !== 'break' && (r % 4 === 0 || (isHip && step16 === 10 && rng() < 0.5) || (kind === 'peak' && r === 62));
    if (hasKick) {
      rows[r][0] = {
        note: 37, // C-3 exact SR_C3 pitch for crisp 909/808 punch
        inst: kickInst,
        effect: kind === 'outro' ? 0x0c : 0,
        param: kind === 'outro' ? Math.max(12, 62 - r) : 0,
      };
    } else if (kind !== 'intro' && (step16 === 4 || step16 === 12)) {
      rows[r][0] = {
        note: 37,
        inst: isHip && bar % 2 === 1 ? 4 : 3, // Clap or Snare
        effect: 0x0c,
        param: kind === 'break' ? 36 : 56,
      };
    }

    // Channel 1: Hi-hats, cowbell, rimshot & percussion
    if (step16 % 4 === 2 && kind !== 'outro') {
      // Classic pumping off-beat open hat
      rows[r][1] = {
        note: 37,
        inst: 6,
        effect: 0x0c,
        param: kind === 'intro' ? 28 : kind === 'peak' ? 48 : 40,
      };
    } else if (kind !== 'intro' && step16 % 2 === 1) {
      rows[r][1] = {
        note: isDetroit && rng() < 0.2 ? 37 : 38,
        inst: isDetroit && rng() < 0.2 ? 17 : 5, // closed hat or cowbell
        effect: 0x0c,
        param: 24 + Math.floor(rng() * 14),
      };
    } else if (kind === 'peak' && step16 === 14 && (track.drumStyle % 2 === 0)) {
      rows[r][1] = { note: 37, inst: 18, effect: 0x0c, param: 36 };
    } else if (isAcid && step16 === 7 && kind !== 'intro') {
      rows[r][1] = { note: 39, inst: 19, effect: 0x0c, param: 32 };
    }

    // Channel 2: Bassline / TB-303 Acid Squelch
    if (kind !== 'intro' && kind !== 'outro') {
      const ev = bassRiff[step16];
      if (ev.deg !== -99) {
        const useHighAcid = isAcid && (ev.high || kind === 'peak' || (kind === 'hook' && bar >= 2));
        const bInst = useHighAcid ? 8 : bassInst;
        const n = pickScaleNote(track.keyRoot, scale, ev.deg + (ev.high ? 7 : 0), isAcid ? 0 : 0);
        rows[r][2] = {
          note: n,
          inst: bInst,
          effect: ev.slide ? 0x03 : 0x0c,
          param: ev.slide ? 0x20 : ev.accent ? 62 : 44,
        };
      }
    } else if (kind === 'intro' && r >= 32 && step16 % 4 === 0) {
      rows[r][2] = {
        note: pickScaleNote(track.keyRoot, scale, 0),
        inst: bassInst,
        effect: 0x0c,
        param: 18 + (r - 32),
      };
    }

    // Channel 3: Chords / Piano / Strings / Vox Stabs / FM Lead
    const chordDeg = chordProg[bar];
    const chordNote = pickScaleNote(track.keyRoot, scale, chordDeg, 1);

    if (kind === 'hook' || kind === 'peak' || kind === 'grooveB' || kind === 'break') {
      if (chordSteps.includes(r)) {
        const useVox = kind === 'peak' && bar % 2 === 1 && r % 16 === 12;
        const useLead = (isDetroit || isItalo) && kind === 'peak' && r % 8 === 4;
        rows[r][3] = {
          note: useLead ? pickScaleNote(track.keyRoot, scale, chordDeg + (r % 3), 2) : chordNote,
          inst: useVox ? 15 : useLead ? 16 : chordInst,
          effect: isItalo && r % 16 === 0 ? 0x00 : 0x0c,
          param: isItalo && r % 16 === 0 ? 0x37 : kind === 'break' ? 38 : 48,
        };
      } else if (kind === 'peak' && isHip && r % 16 === 6) {
        rows[r][3] = {
          note: pickScaleNote(track.keyRoot, scale, chordDeg + 4, 1),
          inst: 14,
          effect: 0x09,
          param: 0x02,
        };
      }
    } else if (kind === 'grooveA' && r % 16 === 0) {
      rows[r][3] = {
        note: chordNote,
        inst: isDetroit ? 13 : 12,
        effect: 0x0c,
        param: 34,
      };
    }
  }

  // Stamp Speed (06) and track BPM on row 0 of Intro pattern
  if (setTempo) {
    rows[0][1] = {
      ...rows[0][1],
      effect: 0x0f,
      param: Math.max(96, Math.min(148, track.bpm)),
    };
    rows[0][2] = {
      ...rows[0][2],
      effect: 0x0f,
      param: 0x06,
    };
  }

  return rows;
}

function writeAscii(target: Uint8Array, offset: number, text: string, len: number): void {
  for (let i = 0; i < len; i++) {
    target[offset + i] = i < text.length ? text.charCodeAt(i) & 0x7f : 0;
  }
}

export function buildHouseModBuffer(track: TrackCatalogEntry): ArrayBuffer {
  const samples = buildSampleBank(track);
  const numSamples = 31;

  // Build 7 distinct patterns
  const patterns: Cell[][][] = [
    buildPattern(track, 'intro', true),   // 0
    buildPattern(track, 'grooveA', false), // 1
    buildPattern(track, 'grooveB', false), // 2
    buildPattern(track, 'hook', false),    // 3
    buildPattern(track, 'break', false),   // 4
    buildPattern(track, 'peak', false),    // 5
    buildPattern(track, 'outro', false),   // 6
  ];

  // Full song arrangement (intro -> groove -> hook -> break -> peak -> outro)
  const order = [0, 1, 2, 3, 2, 4, 5, 5, 3, 1, 6];
  const songLength = order.length;

  const sampleByteTotal = samples.reduce((sum, s) => sum + s.pcm.length, 0);
  const patternByteTotal = patterns.length * 64 * 4 * 4;
  const headerSize = 20 + 31 * 30 + 2 + 128 + 4; // 1084 bytes
  const totalBytes = headerSize + patternByteTotal + sampleByteTotal;

  const buffer = new ArrayBuffer(totalBytes);
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  // Song title (20 bytes)
  writeAscii(bytes, 0, track.title, 20);

  // 31 sample headers
  let off = 20;
  for (let i = 0; i < numSamples; i++) {
    const smp = samples[i];
    if (smp) {
      writeAscii(bytes, off, smp.name, 22);
      view.setUint16(off + 22, Math.floor(smp.pcm.length / 2), false);
      bytes[off + 24] = smp.finetune & 0x0f;
      bytes[off + 25] = Math.min(64, smp.volume);
      const hasLoop = smp.loopLength > 2;
      view.setUint16(off + 26, hasLoop ? Math.floor(smp.loopStart / 2) : 0, false);
      view.setUint16(off + 28, hasLoop ? Math.floor(smp.loopLength / 2) : 1, false);
    } else {
      view.setUint16(off + 28, 1, false);
    }
    off += 30;
  }

  bytes[off] = songLength;
  bytes[off + 1] = 127; // standard ProTracker restart byte
  off += 2;

  for (let i = 0; i < 128; i++) {
    bytes[off + i] = order[i] ?? 0;
  }
  off += 128;

  // Signature M.K.
  writeAscii(bytes, off, 'M.K.', 4);
  off += 4;

  // Patterns
  for (const pat of patterns) {
    for (let r = 0; r < 64; r++) {
      for (let c = 0; c < 4; c++) {
        const cell = pat[r][c];
        const period = cell.note > 0 ? noteToPeriod(cell.note, 0) : 0;
        const inst = cell.inst & 0xff;
        bytes[off] = (inst & 0xf0) | ((period >> 8) & 0x0f);
        bytes[off + 1] = period & 0xff;
        bytes[off + 2] = ((inst & 0x0f) << 4) | (cell.effect & 0x0f);
        bytes[off + 3] = cell.param & 0xff;
        off += 4;
      }
    }
  }

  // Raw 8-bit signed sample PCM data
  for (const smp of samples) {
    for (let i = 0; i < smp.pcm.length; i++) {
      bytes[off + i] = smp.pcm[i] & 0xff;
    }
    off += smp.pcm.length;
  }

  return buffer;
}

export function buildHouseMod(track: TrackCatalogEntry): ModuleData {
  const buffer = buildHouseModBuffer(track);
  const fileName = track.fileName || `${track.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.mod`;
  const mod = parseMod(buffer, fileName);
  mod.defaultBpm = track.bpm;
  return mod;
}
