import React, { useEffect, useRef } from 'react';
import { StationPhase } from '../sim/types';

export interface SeismoSample {
  ew: number;
  ns: number;
  z: number;
  phase: StationPhase;
}

interface SeismographCanvasProps {
  stationName: string;
  stationCode: string;
  phase: StationPhase;
  pgaGal: number;
  samplesRef: React.MutableRefObject<SeismoSample[]>;
}

const PHASE_LABEL: Record<StationPhase, { text: string; color: string }> = {
  idle: { text: 'Klid', color: '#64748b' },
  p_wave: { text: 'Detekce P-vlny', color: '#38bdf8' },
  s_wave: { text: 'Silná S-vlna', color: '#ef4444' },
  coda: { text: 'Doznívání', color: '#f59e0b' },
};

export const SeismographCanvas: React.FC<SeismographCanvasProps> = ({
  stationName,
  stationCode,
  phase,
  pgaGal,
  samplesRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(100, Math.floor(rect.width));
        const h = Math.max(80, Math.floor(rect.height));

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.fillStyle = '#080e16';
          ctx.fillRect(0, 0, w, h);

          // Grid lines
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          const cols = 12;
          for (let i = 1; i < cols; i++) {
            const x = (w / cols) * i;
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
          }
          ctx.stroke();

          const channels: Array<{
            key: 'ew' | 'ns' | 'z';
            label: string;
            color: string;
            yCenter: number;
          }> = [
            { key: 'ew', label: 'E-W', color: '#38bdf8', yCenter: h * 0.2 },
            { key: 'ns', label: 'N-S', color: '#fbbf24', yCenter: h * 0.52 },
            { key: 'z', label: 'Z', color: '#34d399', yCenter: h * 0.84 },
          ];

          const samples = samplesRef.current;
          const maxSamples = 240;
          const ampPx = Math.max(10, h * 0.14);

          // Channel baseline dividers
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.beginPath();
          channels.forEach((ch) => {
            ctx.moveTo(0, ch.yCenter);
            ctx.lineTo(w, ch.yCenter);
          });
          ctx.stroke();

          // Phase background highlight bands (P cyan, S red/orange)
          if (samples.length > 1) {
            const dx = w / (maxSamples - 1);
            const startIdx = Math.max(0, maxSamples - samples.length);
            for (let i = 0; i < samples.length; i++) {
              const s = samples[i];
              if (s.phase === 'idle') continue;
              const x = (startIdx + i) * dx;
              if (s.phase === 'p_wave') {
                ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
              } else if (s.phase === 's_wave') {
                ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
              } else {
                ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
              }
              ctx.fillRect(x, 0, dx + 0.6, h);
            }

            // Draw waveform lines
            channels.forEach((ch) => {
              ctx.beginPath();
              ctx.strokeStyle = ch.color;
              ctx.lineWidth = 1.45;
              for (let i = 0; i < samples.length; i++) {
                const x = (startIdx + i) * dx;
                const val = Math.max(-1, Math.min(1, samples[i][ch.key]));
                const y = ch.yCenter - val * ampPx;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
              }
              ctx.stroke();
            });
          }

          // Channel tags on left
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          channels.forEach((ch) => {
            ctx.fillStyle = ch.color;
            ctx.fillText(ch.label, 8, ch.yCenter - ampPx * 0.45);
          });
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [samplesRef]);

  const badge = PHASE_LABEL[phase];

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#223044] bg-[#0d141f]">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="font-mono font-semibold text-sky-400 shrink-0">{stationCode}</span>
          <span className="text-slate-200 font-medium truncate">{stationName}</span>
          <span className="text-slate-500">·</span>
          <span className="font-mono text-[11px] font-semibold" style={{ color: badge.color }}>
            {badge.text}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums shrink-0">
          <span className="text-slate-400">
            PGA: <strong className="text-slate-100">{pgaGal.toFixed(1)}</strong> gal
          </span>
        </div>
      </div>
      <div className="flex-1 min-h-[112px] relative">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    </div>
  );
};
