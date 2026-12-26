export type ModuleFormat = 'MOD' | 'XM';

export type LoopType = 'none' | 'forward' | 'pingpong';

export interface EnvelopePoint {
  tick: number;
  value: number; // 0..64
}

export interface Envelope {
  points: EnvelopePoint[];
  sustainPoint: number;
  loopStart: number;
  loopEnd: number;
  enabled: boolean;
  sustainEnabled: boolean;
  loopEnabled: boolean;
}

export interface ModuleSample {
  index: number; // 1-based for display
  name: string;
  length: number; // in samples
  finetune: number; // -8..7 (MOD) or -128..127 (XM)
  relativeNote: number; // XM semitone offset
  volume: number; // 0..64
  panning: number; // 0..255
  loopStart: number;
  loopLength: number;
  loopType: LoopType;
  data: Float32Array; // normalized -1..1
}

export interface ModuleInstrument {
  name: string;
  samples: ModuleSample[];
  sampleMap: number[]; // 96 entries: note index -> sample index within instrument
  volEnv: Envelope;
  panEnv: Envelope;
  volFadeout: number;
  vibratoType: number;
  vibratoSweep: number;
  vibratoDepth: number;
  vibratoRate: number;
}

export interface PatternCell {
  note: number; // 0 = empty, 1..96 = C-0..B-7 (MOD maps C-1=13..B-3=48), 97 = note off (===)
  instrument: number; // 0 = none, 1..128
  volume: number; // -1 = none, else XM vol column raw byte (0..255)
  effect: number; // 0..35
  param: number; // 0..255
  period?: number; // original MOD Amiga period if present
}

export interface ModulePattern {
  rows: number;
  cells: PatternCell[][]; // [row][channel]
}

export interface ModuleData {
  format: ModuleFormat;
  signature: string;
  title: string;
  numChannels: number;
  songLength: number;
  restartPosition: number;
  orderTable: number[];
  patterns: ModulePattern[];
  instruments: ModuleInstrument[];
  samples: ModuleSample[]; // flat view of primary samples for MOD or sample inspector
  defaultSpeed: number;
  defaultBpm: number;
  linearFrequency: boolean;
  sourceByteLength: number;
  fileName: string;
  rawBuffer?: ArrayBuffer;
}

export interface ChannelSnapshot {
  channel: number;
  note: number;
  instrument: number;
  volume: number; // 0..64
  vu: number; // 0..1 peak meter
  muted: boolean;
  active: boolean;
  pan: number; // -1..1
  period: number;
  effect: number;
  param: number;
  scope: Float32Array; // recent PCM samples for oscilloscope
}

export interface TrackerSnapshot {
  playing: boolean;
  paused: boolean;
  position: number;
  patternIndex: number;
  row: number;
  tick: number;
  speed: number;
  bpm: number;
  songLength: number;
  patternRows: number;
  elapsedSeconds: number;
  ledFilter: boolean;
  stereoSeparation: number;
  masterVolume: number;
  channels: ChannelSnapshot[];
}

export type HouseSubgenre =
  | 'Acid House'
  | 'Chicago House'
  | 'Italo House'
  | 'Deep House'
  | 'Hip House'
  | 'Detroit Techno'
  | 'Garage House'
  | 'New Beat';

export interface TrackCatalogEntry {
  id: number; // 1..100
  code: string; // e.g. "MOD-001"
  title: string; // 20-char ProTracker title
  displayTitle: string;
  artist: string;
  year: number;
  city: string;
  subgenre: HouseSubgenre;
  bpm: number;
  keyRoot: number; // MIDI-like root (e.g. 24 = C-2, 27 = D#2)
  scale: 'minor' | 'phrygian' | 'dorian' | 'major' | 'blues';
  drumStyle: number;
  bassStyle: number;
  chordStyle: number;
  leadStyle: number;
  acidResonance: number; // 0..1
  swing: number; // 0..1
  lengthBars: number; // number of patterns in arrangement
  seed: number;
  description: string;
  isCustom?: boolean;
  format?: ModuleFormat;
  fileName?: string;
}

export type AmigaTheme = 'protracker' | 'workbench' | 'amber';
