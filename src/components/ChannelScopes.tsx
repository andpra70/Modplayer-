import { useEffect, useRef } from 'react';
import { formatHex, formatNote } from '../tracker/modParser';
import type { AmigaTheme, ChannelSnapshot } from '../tracker/types';

interface ChannelScopesProps {
  channels: ChannelSnapshot[];
  theme: AmigaTheme;
  onToggleMute: (ch: number) => void;
  onSolo: (ch: number) => void;
}

const SCOPE_COLORS: Record<AmigaTheme, string[]> = {
  protracker: ['#52f078', '#5ec8ff', '#ffd24d', '#ff8811'],
  workbench: ['#66ffaa', '#aaddff', '#ffaa33', '#ffffff'],
  amber: ['#ffaa22', '#ffd47a', '#ff8c1a', '#ffe3a8'],
};

function ScopeCanvas({
  scope,
  color,
  muted,
}: {
  scope: Float32Array;
  color: string;
  muted: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const mid = h / 2;

    ctx.clearRect(0, 0, w, h);

    // Subtle phosphor grid center line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, mid);
    ctx.lineTo(w, mid);
    ctx.stroke();

    // Waveform
    ctx.strokeStyle = muted ? 'rgba(255, 68, 68, 0.35)' : color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const len = scope.length;
    for (let i = 0; i < len; i++) {
      const x = (i / (len - 1)) * w;
      const y = mid - Math.max(-1, Math.min(1, scope[i])) * (mid - 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }, [scope, color, muted]);

  return (
    <canvas
      ref={ref}
      width={220}
      height={54}
      className="w-full h-[52px] block"
    />
  );
}

export function ChannelScopes({
  channels,
  theme,
  onToggleMute,
  onSolo,
}: ChannelScopesProps) {
  const palette = SCOPE_COLORS[theme];
  // Classic 4-up grid for MOD, compact horizontal scroll for multi-channel XM
  const isFour = channels.length <= 4;

  return (
    <div
      className={
        isFour
          ? 'grid grid-cols-2 lg:grid-cols-4 gap-2'
          : 'flex gap-2 overflow-x-auto amiga-scroll pb-1'
      }
    >
      {channels.map((ch) => {
        const color = palette[ch.channel % palette.length];
        const vuHeight = Math.round(Math.min(1, ch.vu * 1.45) * 100);
        const panLabel = ch.pan < -0.15 ? 'L' : ch.pan > 0.15 ? 'R' : 'C';

        return (
          <div
            key={ch.channel}
            className={`amiga-inset crt-scanlines p-1.5 flex flex-col gap-1 ${
              isFour ? 'min-w-0' : 'min-w-[165px] shrink-0'
            }`}
          >
            {/* Header line */}
            <div className="flex items-center justify-between gap-1 text-[11px] font-bold tracking-wide text-[var(--amiga-crt-text)]">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onToggleMute(ch.channel)}
                  title={ch.muted ? `Attiva canale ${ch.channel + 1}` : `Silenzia canale ${ch.channel + 1}`}
                  className={`px-1.5 py-0.5 text-[10px] font-pixel leading-none cursor-pointer transition-colors ${
                    ch.muted
                      ? 'bg-[#661919] text-[#ffaaaa] border border-[#ff4444]'
                      : 'bg-[#1a2c44] text-[var(--amiga-crt-text)] border border-[#3a5578] hover:border-[var(--amiga-accent)]'
                  }`}
                >
                  CH{ch.channel + 1}
                </button>
                <span className="text-[10px] opacity-65 tabular-nums">{panLabel}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="text-[10px] tabular-nums"
                  style={{ color: ch.muted ? '#ff6666' : color }}
                >
                  {ch.muted ? 'MUTE' : formatNote(ch.note)}
                </span>
                <span className="text-[10px] opacity-60 tabular-nums">
                  {ch.instrument > 0 ? formatHex(ch.instrument, 2) : '--'}
                </span>
                <button
                  type="button"
                  onClick={() => onSolo(ch.channel)}
                  title={`Solo canale ${ch.channel + 1}`}
                  className="px-1 py-0.5 text-[9px] font-pixel leading-none text-[var(--amiga-warn)] border border-transparent hover:border-[var(--amiga-warn)] cursor-pointer"
                >
                  S
                </button>
              </div>
            </div>

            {/* Oscilloscope + vertical VU meter */}
            <div className="flex items-stretch gap-1.5">
              <div className="flex-1 min-w-0 overflow-hidden bg-[#02040a] border border-white/10">
                <ScopeCanvas scope={ch.scope} color={color} muted={ch.muted} />
              </div>

              {/* Vertical LED VU Bar */}
              <div
                className="w-2.5 bg-[#02040a] border border-white/15 flex flex-col justify-end p-[1px]"
                aria-label={`Livello canale ${ch.channel + 1}`}
              >
                <div
                  className="w-full transition-[height] duration-75"
                  style={{
                    height: `${ch.muted ? 0 : vuHeight}%`,
                    background:
                      vuHeight > 85
                        ? 'linear-gradient(to top, #52f078 0%, #ffd24d 65%, #ff4444 100%)'
                        : vuHeight > 55
                          ? 'linear-gradient(to top, #52f078 0%, #ffd24d 100%)'
                          : color,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
