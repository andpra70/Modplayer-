import { useEffect, useRef } from 'react';
import type { AmigaTheme } from '../tracker/types';

interface SpectrumBarProps {
  analyser: AnalyserNode | null;
  playing: boolean;
  paused: boolean;
  theme: AmigaTheme;
}

export function SpectrumBar({ analyser, playing, paused, theme }: SpectrumBarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const barCount = 24;
    const freqData = new Uint8Array(analyser ? analyser.frequencyBinCount : 64);
    const peaks = new Float32Array(barCount);
    let rafId = 0;

    const draw = () => {
      ctx.fillStyle = theme === 'amber' ? '#0c0802' : '#03060d';
      ctx.fillRect(0, 0, w, h);

      if (analyser && playing && !paused) {
        analyser.getByteFrequencyData(freqData);
      } else {
        freqData.fill(0);
      }

      const gap = 2;
      const barW = (w - gap * (barCount - 1)) / barCount;

      for (let i = 0; i < barCount; i++) {
        // Logarithmic-ish grouping toward bass/mid house energy
        const binIdx = Math.min(freqData.length - 1, Math.floor(Math.pow(i / barCount, 1.35) * (freqData.length * 0.72)));
        const raw = freqData[binIdx] / 255;
        peaks[i] = Math.max(raw, peaks[i] - 0.025);

        const segs = 10;
        const lit = Math.round(raw * segs);
        const segH = (h - segs) / segs;
        const x = i * (barW + gap);

        for (let s = 0; s < segs; s++) {
          const y = h - (s + 1) * (segH + 1);
          if (s < lit) {
            if (theme === 'amber') {
              ctx.fillStyle = s >= 8 ? '#ffe59c' : s >= 5 ? '#ffaa22' : '#b86200';
            } else {
              ctx.fillStyle = s >= 8 ? '#ff4444' : s >= 6 ? '#ffd24d' : '#52f078';
            }
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
          }
          ctx.fillRect(x, y, barW, segH);
        }

        // Peak cap dot
        const peakY = Math.max(0, h - peaks[i] * h - 2);
        if (peaks[i] > 0.04) {
          ctx.fillStyle = theme === 'amber' ? '#fff0c2' : '#ffffff';
          ctx.fillRect(x, peakY, barW, 2);
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, playing, paused, theme]);

  return (
    <div className="amiga-inset p-1 h-[44px] flex items-center">
      <canvas ref={canvasRef} width={220} height={36} className="w-full h-full block" />
    </div>
  );
}
