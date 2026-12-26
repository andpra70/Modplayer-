import type {
  Envelope,
  EnvelopePoint,
  LoopType,
  ModuleData,
  ModuleInstrument,
  ModulePattern,
  ModuleSample,
  PatternCell,
} from './types';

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

export function parseXm(buffer: ArrayBuffer, fileName = 'module.xm'): ModuleData {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);

  if (bytes.length < 80) {
    throw new Error('File .XM troppo piccolo o corrotto.');
  }

  const magic = readAscii(bytes, 0, 17);
  if (!magic.startsWith('Extended Module')) {
    throw new Error('Intestazione .XM non valida (atteso "Extended Module:").');
  }

  const title = readAscii(bytes, 17, 20) || fileName.replace(/\.xm$/i, '');
  const versionMajor = bytes[59];
  const versionMinor = bytes[58];
  const signature = `XM ${versionMajor}.${versionMinor}`;

  const headerSize = view.getUint32(60, true);
  const songLength = Math.max(1, Math.min(256, view.getUint16(64, true)));
  const restartPosition = Math.min(songLength - 1, view.getUint16(66, true));
  const numChannels = Math.max(1, Math.min(32, view.getUint16(68, true)));
  const numPatterns = view.getUint16(70, true);
  const numInstruments = view.getUint16(72, true);
  const flags = view.getUint16(74, true);
  const linearFrequency = (flags & 1) === 1;
  const defaultSpeed = Math.max(1, view.getUint16(76, true) || 6);
  const defaultBpm = Math.max(32, Math.min(255, view.getUint16(78, true) || 125));

  const orderTable: number[] = [];
  for (let i = 0; i < songLength; i++) {
    orderTable.push(bytes[80 + i] ?? 0);
  }

  let offset = 60 + headerSize;

  // Parse Patterns
  const patterns: ModulePattern[] = [];
  for (let p = 0; p < numPatterns; p++) {
    if (offset + 9 > bytes.length) {
      patterns.push(createEmptyPattern(64, numChannels));
      continue;
    }
    const patHeaderLen = view.getUint32(offset, true);
    const numRows = Math.max(1, Math.min(256, view.getUint16(offset + 5, true) || 64));
    const packedSize = view.getUint16(offset + 7, true);
    offset += patHeaderLen;

    const cells: PatternCell[][] = [];
    if (packedSize === 0) {
      patterns.push(createEmptyPattern(numRows, numChannels));
      continue;
    }

    const patEnd = Math.min(bytes.length, offset + packedSize);
    let pOff = offset;

    for (let r = 0; r < numRows; r++) {
      const rowCells: PatternCell[] = [];
      for (let c = 0; c < numChannels; c++) {
        if (pOff >= patEnd) {
          rowCells.push({ note: 0, instrument: 0, volume: -1, effect: 0, param: 0 });
          continue;
        }
        const lead = bytes[pOff++];
        let note = 0;
        let instrument = 0;
        let volume = -1;
        let effect = 0;
        let param = 0;

        if (lead & 0x80) {
          if (lead & 0x01 && pOff < patEnd) note = bytes[pOff++];
          if (lead & 0x02 && pOff < patEnd) instrument = bytes[pOff++];
          if (lead & 0x04 && pOff < patEnd) volume = bytes[pOff++];
          if (lead & 0x08 && pOff < patEnd) effect = bytes[pOff++];
          if (lead & 0x10 && pOff < patEnd) param = bytes[pOff++];
        } else {
          note = lead;
          if (pOff < patEnd) instrument = bytes[pOff++];
          if (pOff < patEnd) volume = bytes[pOff++];
          if (pOff < patEnd) effect = bytes[pOff++];
          if (pOff < patEnd) param = bytes[pOff++];
        }

        rowCells.push({ note, instrument, volume, effect, param });
      }
      cells.push(rowCells);
    }

    patterns.push({ rows: numRows, cells });
    offset += packedSize;
  }

  // Parse Instruments
  const instruments: ModuleInstrument[] = [];
  const flatSamples: ModuleSample[] = [];

  for (let i = 0; i < numInstruments; i++) {
    if (offset + 29 > bytes.length) break;
    const instSize = view.getUint32(offset, true);
    const instName = readAscii(bytes, offset + 4, 22);
    const numSamples = view.getUint16(offset + 27, true);

    if (numSamples === 0) {
      instruments.push({
        name: instName,
        samples: [],
        sampleMap: new Array(96).fill(0),
        volEnv: emptyEnvelope(),
        panEnv: emptyEnvelope(),
        volFadeout: 0,
        vibratoType: 0,
        vibratoSweep: 0,
        vibratoDepth: 0,
        vibratoRate: 0,
      });
      offset += Math.max(instSize, 29);
      continue;
    }

    const sampleHeaderSize = offset + 33 <= bytes.length ? view.getUint32(offset + 29, true) : 40;
    const sampleMap: number[] = [];
    for (let n = 0; n < 96; n++) {
      sampleMap.push(bytes[offset + 33 + n] ?? 0);
    }

    // Volume & Panning envelopes (12 points each, 2 bytes x + 2 bytes y = 48 bytes)
    const volPoints: EnvelopePoint[] = [];
    const panPoints: EnvelopePoint[] = [];
    for (let pt = 0; pt < 12; pt++) {
      volPoints.push({
        tick: view.getUint16(offset + 129 + pt * 4, true),
        value: Math.min(64, view.getUint16(offset + 131 + pt * 4, true)),
      });
      panPoints.push({
        tick: view.getUint16(offset + 177 + pt * 4, true),
        value: Math.min(64, view.getUint16(offset + 179 + pt * 4, true)),
      });
    }

    const numVolPts = Math.min(12, bytes[offset + 225] ?? 0);
    const numPanPts = Math.min(12, bytes[offset + 226] ?? 0);
    const volSustain = bytes[offset + 227] ?? 0;
    const volLoopStart = bytes[offset + 228] ?? 0;
    const volLoopEnd = bytes[offset + 229] ?? 0;
    const panSustain = bytes[offset + 230] ?? 0;
    const panLoopStart = bytes[offset + 231] ?? 0;
    const panLoopEnd = bytes[offset + 232] ?? 0;
    const volType = bytes[offset + 233] ?? 0;
    const panType = bytes[offset + 234] ?? 0;

    const vibratoType = bytes[offset + 235] ?? 0;
    const vibratoSweep = bytes[offset + 236] ?? 0;
    const vibratoDepth = bytes[offset + 237] ?? 0;
    const vibratoRate = bytes[offset + 238] ?? 0;
    const volFadeout = view.getUint16(offset + 239, true);

    const volEnv: Envelope = {
      points: volPoints.slice(0, numVolPts),
      sustainPoint: volSustain,
      loopStart: volLoopStart,
      loopEnd: volLoopEnd,
      enabled: (volType & 1) === 1 && numVolPts > 0,
      sustainEnabled: (volType & 2) === 2,
      loopEnabled: (volType & 4) === 4,
    };

    const panEnv: Envelope = {
      points: panPoints.slice(0, numPanPts),
      sustainPoint: panSustain,
      loopStart: panLoopStart,
      loopEnd: panLoopEnd,
      enabled: (panType & 1) === 1 && numPanPts > 0,
      sustainEnabled: (panType & 2) === 2,
      loopEnabled: (panType & 4) === 4,
    };

    offset += instSize;

    // Sample headers
    const sHeaders: Array<{
      byteLength: number;
      loopStartBytes: number;
      loopLengthBytes: number;
      volume: number;
      finetune: number;
      type: number;
      panning: number;
      relativeNote: number;
      name: string;
    }> = [];

    for (let s = 0; s < numSamples; s++) {
      if (offset + sampleHeaderSize > bytes.length) break;
      const byteLength = view.getUint32(offset, true);
      const loopStartBytes = view.getUint32(offset + 4, true);
      const loopLengthBytes = view.getUint32(offset + 8, true);
      const volume = Math.min(64, bytes[offset + 12]);
      const finetune = (bytes[offset + 13] << 24) >> 24; // signed int8
      const type = bytes[offset + 14];
      const panning = bytes[offset + 15];
      const relativeNote = (bytes[offset + 16] << 24) >> 24; // signed int8
      const name = readAscii(bytes, offset + 18, 22);

      sHeaders.push({
        byteLength,
        loopStartBytes,
        loopLengthBytes,
        volume,
        finetune,
        type,
        panning,
        relativeNote,
        name,
      });
      offset += sampleHeaderSize;
    }

    // Sample PCM data (delta-encoded)
    const instSamples: ModuleSample[] = [];
    for (let s = 0; s < sHeaders.length; s++) {
      const sh = sHeaders[s];
      const is16Bit = (sh.type & 16) === 16;
      const loopBits = sh.type & 3;
      const loopType: LoopType = loopBits === 1 ? 'forward' : loopBits === 2 ? 'pingpong' : 'none';

      const sampleCount = is16Bit ? Math.floor(sh.byteLength / 2) : sh.byteLength;
      const data = new Float32Array(sampleCount);

      if (is16Bit) {
        let old = 0;
        for (let k = 0; k < sampleCount && offset + 1 < bytes.length; k++) {
          const delta = view.getInt16(offset, true);
          offset += 2;
          old = ((old + delta + 32768) & 0xffff) - 32768;
          data[k] = old / 32768;
        }
      } else {
        let old = 0;
        for (let k = 0; k < sampleCount && offset < bytes.length; k++) {
          const delta = (bytes[offset++] << 24) >> 24;
          old = ((old + delta + 128) & 0xff) - 128;
          data[k] = old / 128;
        }
      }

      const loopStart = is16Bit ? Math.floor(sh.loopStartBytes / 2) : sh.loopStartBytes;
      const loopLength = is16Bit ? Math.floor(sh.loopLengthBytes / 2) : sh.loopLengthBytes;
      const validLoop = loopType !== 'none' && loopLength > 0 && loopStart < sampleCount;

      const sampleObj: ModuleSample = {
        index: flatSamples.length + 1,
        name: sh.name || instName,
        length: sampleCount,
        finetune: sh.finetune,
        relativeNote: sh.relativeNote,
        volume: sh.volume,
        panning: sh.panning,
        loopStart: validLoop ? loopStart : 0,
        loopLength: validLoop ? Math.min(loopLength, sampleCount - loopStart) : 0,
        loopType: validLoop ? loopType : 'none',
        data,
      };

      instSamples.push(sampleObj);
      flatSamples.push(sampleObj);
    }

    instruments.push({
      name: instName,
      samples: instSamples,
      sampleMap,
      volEnv,
      panEnv,
      volFadeout,
      vibratoType,
      vibratoSweep,
      vibratoDepth,
      vibratoRate,
    });
  }

  return {
    format: 'XM',
    signature,
    title,
    numChannels,
    songLength,
    restartPosition,
    orderTable,
    patterns: patterns.length > 0 ? patterns : [createEmptyPattern(64, numChannels)],
    instruments,
    samples: flatSamples,
    defaultSpeed,
    defaultBpm,
    linearFrequency,
    sourceByteLength: bytes.length,
    fileName,
    rawBuffer: buffer,
  };
}

function createEmptyPattern(rows: number, numChannels: number): ModulePattern {
  const cells: PatternCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const row: PatternCell[] = [];
    for (let c = 0; c < numChannels; c++) {
      row.push({ note: 0, instrument: 0, volume: -1, effect: 0, param: 0 });
    }
    cells.push(row);
  }
  return { rows, cells };
}
