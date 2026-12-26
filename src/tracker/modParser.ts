import type {
  Envelope,
  ModuleData,
  ModuleInstrument,
  ModulePattern,
  ModuleSample,
  PatternCell,
} from './types';

// Standard ProTracker Period table (finetune 0, C-1 to B-3, 36 notes -> indices 13..48)
export const PROTRACKER_PERIODS: number[] = [
  // C-1..B-1
  856, 808, 762, 720, 678, 640, 604, 570, 538, 508, 480, 453,
  // C-2..B-2
  428, 404, 381, 360, 339, 320, 302, 285, 269, 254, 240, 226,
  // C-3..B-3
  214, 202, 190, 180, 170, 160, 151, 143, 135, 127, 120, 113,
];

// Extended octave 0 and 4 periods for wider matching
const EXTENDED_PERIODS: Array<{ period: number; note: number }> = [
  // C-0..B-0 (note 1..12)
  ...[1712, 1616, 1524, 1440, 1356, 1280, 1208, 1140, 1076, 1016, 960, 906].map((p, i) => ({
    period: p,
    note: i + 1,
  })),
  // C-1..B-3 (note 13..48)
  ...PROTRACKER_PERIODS.map((p, i) => ({
    period: p,
    note: i + 13,
  })),
  // C-4..B-4 (note 49..60)
  ...[107, 101, 95, 90, 85, 80, 75, 71, 67, 63, 60, 56].map((p, i) => ({
    period: p,
    note: i + 49,
  })),
];

export const NOTE_NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];

export function formatNote(note: number): string {
  if (note === 0) return '---';
  if (note === 97) return '===';
  if (note < 1 || note > 96) return '???';
  const n = note - 1;
  const name = NOTE_NAMES[n % 12];
  const octave = Math.floor(n / 12);
  return `${name}${octave}`;
}

export function formatHex(val: number, digits = 2): string {
  return (val & ((1 << (digits * 4)) - 1)).toString(16).toUpperCase().padStart(digits, '0');
}

export function formatEffect(effect: number, param: number): string {
  if (effect === 0 && param === 0) return '000';
  const cmd = effect < 10 ? String(effect) : String.fromCharCode(55 + effect);
  return `${cmd}${formatHex(param, 2)}`;
}

export function periodToNote(period: number): number {
  if (period <= 0) return 0;
  let best = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < EXTENDED_PERIODS.length; i++) {
    const diff = Math.abs(EXTENDED_PERIODS[i].period - period);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = EXTENDED_PERIODS[i].note;
    }
  }
  return best;
}

export function noteToPeriod(note: number, finetune = 0): number {
  if (note <= 0) return 0;
  // Base period for C-1 (note 13) = 856
  const semitoneFromC1 = note - 13;
  const basePeriod = 856 * Math.pow(2, -semitoneFromC1 / 12);
  // Finetune shifts by 1/8 semitone per step (-8..7)
  return Math.round(basePeriod * Math.pow(2, -finetune / 96));
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    const c = bytes[offset + i] ?? 0;
    if (c === 0) break;
    out += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
  }
  return out.trimEnd();
}

function emptyEnvelope(): Envelope {
  return {
    points: [],
    sustainPoint: 0,
    loopStart: 0,
    loopEnd: 0,
    enabled: false,
    sustainEnabled: false,
    loopEnabled: false,
  };
}

function detectModSignature(bytes: Uint8Array): {
  numChannels: number;
  numSamples: number;
  signature: string;
} {
  if (bytes.length < 1084) {
    return { numChannels: 4, numSamples: 15, signature: 'STK' };
  }
  const sig = String.fromCharCode(bytes[1080], bytes[1081], bytes[1082], bytes[1083]);
  switch (sig) {
    case 'M.K.':
    case 'M!K!':
    case 'FLT4':
    case '4CHN':
    case 'N.T.':
      return { numChannels: 4, numSamples: 31, signature: sig };
    case '6CHN':
      return { numChannels: 6, numSamples: 31, signature: sig };
    case '8CHN':
    case 'FLT8':
    case 'OCTA':
    case 'CD81':
      return { numChannels: 8, numSamples: 31, signature: sig };
    default: {
      // Check xCHN / xxCH patterns
      const m1 = sig.match(/^([2-9])CHN$/);
      if (m1) {
        return { numChannels: Number(m1[1]), numSamples: 31, signature: sig };
      }
      const m2 = sig.match(/^([1-3][0-9])CH$/);
      if (m2) {
        return { numChannels: Number(m2[1]), numSamples: 31, signature: sig };
      }
      // Fallback: 15-sample SoundTracker module
      return { numChannels: 4, numSamples: 15, signature: 'ST15' };
    }
  }
}

export function parseMod(buffer: ArrayBuffer, fileName = 'module.mod'): ModuleData {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  if (bytes.length < 600) {
    throw new Error('File .MOD troppo piccolo o non valido.');
  }

  const { numChannels, numSamples, signature } = detectModSignature(bytes);
  const title = readAscii(bytes, 0, 20) || fileName.replace(/\.(mod|xm)$/i, '');

  const samplesMeta: Array<{
    name: string;
    length: number;
    finetune: number;
    volume: number;
    loopStart: number;
    loopLength: number;
  }> = [];

  let offset = 20;
  for (let i = 0; i < numSamples; i++) {
    const name = readAscii(bytes, offset, 22);
    const lengthWords = view.getUint16(offset + 22, false);
    let finetune = bytes[offset + 24] & 0x0f;
    if (finetune >= 8) finetune -= 16; // signed -8..7
    const volume = Math.min(64, bytes[offset + 25]);
    const loopStartWords = view.getUint16(offset + 26, false);
    const loopLengthWords = view.getUint16(offset + 28, false);

    samplesMeta.push({
      name,
      length: lengthWords * 2,
      finetune,
      volume,
      loopStart: loopStartWords * 2,
      loopLength: loopLengthWords * 2,
    });
    offset += 30;
  }

  const songLength = Math.max(1, Math.min(128, bytes[offset] || 1));
  const restartByte = bytes[offset + 1] ?? 127;
  const restartPosition = restartByte < songLength ? restartByte : 0;
  offset += 2;

  const orderTable: number[] = [];
  let maxPattern = 0;
  for (let i = 0; i < 128; i++) {
    const pat = bytes[offset + i] ?? 0;
    orderTable.push(pat);
    if (i < songLength && pat > maxPattern) maxPattern = pat;
  }
  offset += 128;

  if (numSamples === 31) {
    offset += 4; // skip M.K. signature
  }

  const numPatterns = maxPattern + 1;
  const patternByteSize = 64 * numChannels * 4;
  const patterns: ModulePattern[] = [];

  for (let p = 0; p < numPatterns; p++) {
    const cells: PatternCell[][] = [];
    for (let r = 0; r < 64; r++) {
      const rowCells: PatternCell[] = [];
      for (let c = 0; c < numChannels; c++) {
        if (offset + 4 > bytes.length) {
          rowCells.push({ note: 0, instrument: 0, volume: -1, effect: 0, param: 0, period: 0 });
          continue;
        }
        const b0 = bytes[offset];
        const b1 = bytes[offset + 1];
        const b2 = bytes[offset + 2];
        const b3 = bytes[offset + 3];
        offset += 4;

        const instrument = (b0 & 0xf0) | ((b2 >> 4) & 0x0f);
        const period = ((b0 & 0x0f) << 8) | b1;
        const effect = b2 & 0x0f;
        const param = b3;
        const note = period > 0 ? periodToNote(period) : 0;

        rowCells.push({
          note,
          instrument,
          volume: -1,
          effect,
          param,
          period,
        });
      }
      cells.push(rowCells);
    }
    patterns.push({ rows: 64, cells });
  }

  // Fallback check if file was smaller than expected pattern data
  const sampleDataStart = Math.min(offset, bytes.length);
  const samples: ModuleSample[] = [];
  const instruments: ModuleInstrument[] = [];

  let sOff = sampleDataStart;
  for (let i = 0; i < numSamples; i++) {
    const meta = samplesMeta[i];
    const len = Math.max(0, meta.length);
    const data = new Float32Array(len);
    for (let s = 0; s < len && sOff + s < bytes.length; s++) {
      const raw = bytes[sOff + s];
      const signed = raw > 127 ? raw - 256 : raw;
      data[s] = signed / 128;
    }
    sOff += len;

    const hasLoop = meta.loopLength > 2 && meta.loopStart < len;
    const clampedLoopLength = hasLoop ? Math.min(meta.loopLength, len - meta.loopStart) : 0;

    const sample: ModuleSample = {
      index: i + 1,
      name: meta.name,
      length: len,
      finetune: meta.finetune,
      relativeNote: 0,
      volume: meta.volume,
      panning: 128,
      loopStart: hasLoop ? meta.loopStart : 0,
      loopLength: clampedLoopLength,
      loopType: hasLoop ? 'forward' : 'none',
      data,
    };

    samples.push(sample);
    instruments.push({
      name: meta.name,
      samples: [sample],
      sampleMap: new Array(96).fill(0),
      volEnv: emptyEnvelope(),
      panEnv: emptyEnvelope(),
      volFadeout: 0,
      vibratoType: 0,
      vibratoSweep: 0,
      vibratoDepth: 0,
      vibratoRate: 0,
    });
  }

  // Sanity: keep pattern count even if unused
  void patternByteSize;

  return {
    format: 'MOD',
    signature,
    title,
    numChannels,
    songLength,
    restartPosition,
    orderTable: orderTable.slice(0, songLength),
    patterns,
    instruments,
    samples,
    defaultSpeed: 6,
    defaultBpm: 125,
    linearFrequency: false,
    sourceByteLength: bytes.length,
    fileName,
    rawBuffer: buffer,
  };
}
