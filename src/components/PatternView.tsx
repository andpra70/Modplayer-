import { formatEffect, formatHex, formatNote } from '../tracker/modParser';
import type { ModuleData, ModuleSample } from '../tracker/types';

interface PatternViewProps {
  mod: ModuleData;
  patternIndex: number;
  currentRow: number;
  mutedChannels: boolean[];
  onToggleMute: (ch: number) => void;
  viewMode: 'pattern' | 'samples';
}

function SampleMiniWave({ sample }: { sample: ModuleSample }) {
  if (sample.length === 0) {
    return <span className="text-[10px] opacity-40">vuoto</span>;
  }
  const bars = 28;
  const step = Math.max(1, Math.floor(sample.length / bars));
  const points: string[] = [];
  for (let i = 0; i < bars; i++) {
    let peak = 0;
    const start = i * step;
    const end = Math.min(sample.length, start + step);
    for (let k = start; k < end; k++) {
      const v = Math.abs(sample.data[k]);
      if (v > peak) peak = v;
    }
    const h = Math.max(1, Math.round(peak * 11));
    points.push(`M${i * 3 + 1},${12 - h}V${12 + h}`);
  }
  return (
    <svg width={84} height={24} className="block bg-[#02040a] border border-white/10">
      <path d={points.join('')} stroke="var(--amiga-accent-2)" strokeWidth="2" />
    </svg>
  );
}

export function PatternView({
  mod,
  patternIndex,
  currentRow,
  mutedChannels,
  onToggleMute,
  viewMode,
}: PatternViewProps) {
  if (viewMode === 'samples') {
    const activeSamples = mod.samples.filter((s) => s.length > 0 || s.name.trim().length > 0);
    return (
      <div className="amiga-inset crt-scanlines h-[264px] overflow-auto amiga-scroll p-2 text-xs text-[var(--amiga-crt-text)]">
        <div className="grid grid-cols-[36px_minmax(130px,1fr)_88px_68px_50px_68px] gap-2 pb-1.5 mb-1 border-b border-white/15 font-pixel text-[10px] text-[var(--amiga-accent)]">
          <span>#</span>
          <span>Campione</span>
          <span>Forma d'onda</span>
          <span className="text-right">Byte</span>
          <span className="text-right">Vol</span>
          <span className="text-right">Loop</span>
        </div>

        {activeSamples.length === 0 ? (
          <div className="py-12 text-center opacity-60">Nessun campione caricato nel modulo.</div>
        ) : (
          activeSamples.map((smp) => (
            <div
              key={smp.index}
              className="grid grid-cols-[36px_minmax(130px,1fr)_88px_68px_50px_68px] gap-2 items-center py-1 border-b border-white/5 hover:bg-white/5 tabular-nums"
            >
              <span className="text-[var(--amiga-warn)] font-bold">{formatHex(smp.index, 2)}</span>
              <span className="truncate font-medium">{smp.name || `SAMPLE_${smp.index}`}</span>
              <SampleMiniWave sample={smp} />
              <span className="text-right opacity-85">{smp.length.toLocaleString('it-IT')}</span>
              <span className="text-right text-[var(--amiga-accent-3)]">{smp.volume}</span>
              <span className="text-right text-[11px] opacity-80">
                {smp.loopType === 'none'
                  ? '—'
                  : smp.loopType === 'pingpong'
                    ? 'P-P'
                    : formatHex(smp.loopStart, 4)}
              </span>
            </div>
          ))
        )}
      </div>
    );
  }

  const pattern = mod.patterns[patternIndex] ?? mod.patterns[0];
  const numRows = pattern?.rows ?? 64;
  const visibleChannels = mod.numChannels;

  // Classic ProTracker centered viewport: 11 rows visible (5 above, active center row, 5 below)
  const WINDOW_HALF = 5;
  const rowIndices: number[] = [];
  for (let offset = -WINDOW_HALF; offset <= WINDOW_HALF; offset++) {
    rowIndices.push(currentRow + offset);
  }

  return (
    <div className="amiga-inset crt-scanlines overflow-x-auto amiga-scroll h-[264px] flex flex-col justify-between">
      {/* Pattern Channel Headers */}
      <div className="min-w-fit">
        <div className="flex items-center border-b border-white/20 bg-[var(--amiga-screen-alt)] text-[10px] font-pixel sticky top-0 z-10">
          <div className="w-[38px] shrink-0 px-2 py-1.5 text-[var(--amiga-accent)] border-r border-white/15">
            RW
          </div>
          {Array.from({ length: visibleChannels }, (_, ch) => {
            const muted = mutedChannels[ch];
            return (
              <button
                key={ch}
                type="button"
                onClick={() => onToggleMute(ch)}
                className={`w-[126px] shrink-0 px-2 py-1.5 text-left border-r border-white/15 cursor-pointer transition-colors hover:bg-white/10 ${
                  muted ? 'text-[#ff6666] line-through' : 'text-[var(--amiga-crt-text)]'
                }`}
              >
                CH {ch + 1}
              </button>
            );
          })}
        </div>

        {/* Scrolling Pattern Rows */}
        <div className="text-[12.5px] leading-[21px] tabular-nums select-none">
          {rowIndices.map((rIdx, slot) => {
            const isActive = slot === WINDOW_HALF;
            const outOfBounds = rIdx < 0 || rIdx >= numRows;
            const rowData = !outOfBounds ? pattern.cells[rIdx] : null;
            const isBeat = !outOfBounds && rIdx % 4 === 0;

            return (
              <div
                key={slot}
                className={`flex items-center border-b border-white/[0.03] ${
                  isActive
                    ? 'bg-[var(--amiga-row-active)] text-white font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.45)]'
                    : isBeat
                      ? 'bg-white/[0.04]'
                      : ''
                }`}
              >
                <div
                  className={`w-[38px] shrink-0 px-2 border-r border-white/15 text-[11px] ${
                    isActive
                      ? 'text-[var(--amiga-warn)]'
                      : isBeat
                        ? 'text-[var(--amiga-accent)]'
                        : 'text-white/40'
                  }`}
                >
                  {outOfBounds ? '  ' : formatHex(rIdx, 2)}
                </div>

                {Array.from({ length: visibleChannels }, (_, ch) => {
                  if (outOfBounds || !rowData) {
                    return (
                      <div
                        key={ch}
                        className="w-[126px] shrink-0 px-2 border-r border-white/10 opacity-15"
                      >
                        --- -- ---
                      </div>
                    );
                  }
                  const cell = rowData[ch];
                  const muted = mutedChannels[ch];
                  const noteStr = formatNote(cell.note);
                  const instStr = cell.instrument > 0 ? formatHex(cell.instrument, 2) : '..';
                  const effStr = formatEffect(cell.effect, cell.param);

                  return (
                    <div
                      key={ch}
                      className={`w-[126px] shrink-0 px-2 border-r border-white/10 flex items-center gap-2 whitespace-nowrap ${
                        muted ? 'opacity-35' : ''
                      }`}
                    >
                      <span
                        className={
                          cell.note === 97
                            ? 'text-[#ff6666]'
                            : cell.note > 0
                              ? isActive
                                ? 'text-white'
                                : 'text-[var(--amiga-accent-3)]'
                              : 'text-white/25'
                        }
                      >
                        {noteStr}
                      </span>
                      <span
                        className={
                          cell.instrument > 0
                            ? isActive
                              ? 'text-[var(--amiga-warn)]'
                              : 'text-[var(--amiga-accent)]'
                            : 'text-white/20'
                        }
                      >
                        {instStr}
                      </span>
                      <span
                        className={
                          cell.effect !== 0 || cell.param !== 0
                            ? isActive
                              ? 'text-[#9affb3]'
                              : 'text-[var(--amiga-accent-2)]'
                            : 'text-white/20'
                        }
                      >
                        {effStr}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
