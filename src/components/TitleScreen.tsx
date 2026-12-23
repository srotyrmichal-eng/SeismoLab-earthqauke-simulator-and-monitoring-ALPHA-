import React from 'react';
import { Play } from 'lucide-react';
import { RegionId } from '../sim/types';

interface TitleScreenProps {
  selectedRegion: RegionId;
  onSelectRegion: (r: RegionId) => void;
  onStart: () => void;
  onStartLive: () => void;
}

const REGION_OPTIONS: { id: RegionId; label: string; detail: string }[] = [
  { id: 'world', label: 'Svět', detail: 'Všechny státy' },
  { id: 'europe', label: 'Střední Evropa', detail: 'Česko a Alpy' },
  { id: 'japan', label: 'Japonsko', detail: 'Subdukční příkop' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedRegion,
  onSelectRegion,
  onStart,
  onStartLive,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060b12]/62 px-6">
      <div className="max-w-lg w-full flex flex-col items-center text-center space-y-6">
        {/* Bespoke inline SVG title lockup */}
        <div className="space-y-3">
          <svg
            viewBox="0 0 380 86"
            className="w-[310px] sm:w-[370px] mx-auto h-auto"
            aria-label="SeismoLab"
          >
            {/* Subtle radar reticle behind wave */}
            <circle
              cx="190"
              cy="43"
              r="34"
              fill="none"
              stroke="rgba(56, 189, 248, 0.2)"
              strokeWidth="1.2"
            />
            <circle
              cx="190"
              cy="43"
              r="22"
              fill="none"
              stroke="rgba(245, 158, 11, 0.28)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            {/* Continuous P + S wave trace */}
            <path
              d="M 10 43 L 62 43 L 70 36 L 76 50 L 82 32 L 88 48 L 94 43 L 145 43 L 154 22 L 164 68 L 175 10 L 187 78 L 199 18 L 210 64 L 220 32 L 229 52 L 238 40 L 246 46 L 256 43 L 370 43"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Highlighted S-wave peak overlay */}
            <path
              d="M 145 43 L 154 22 L 164 68 L 175 10 L 187 78 L 199 18 L 210 64 L 220 32 L 229 52 L 238 40"
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Crisp wordmark beneath/integrated */}
            <rect x="78" y="25" width="224" height="36" fill="rgba(6, 11, 18, 0.78)" rx="4" />
            <text
              x="190"
              y="52"
              textAnchor="middle"
              fill="#f8fafc"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="800"
              fontSize="30"
              letterSpacing="4"
            >
              SEISMOLAB
            </text>
          </svg>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md mx-auto">
            Vytvářejte vlastní zemětřesení s fyzikou P a S vln, sledujte radarovou detekci stanic
            a včasná varování v reálném čase.
          </p>
        </div>

        {/* Starting region picker */}
        <div className="w-full max-w-sm">
          <div className="text-[11px] text-slate-400 mb-2">Zvolte oblast</div>
          <div className="grid grid-cols-3 gap-2">
            {REGION_OPTIONS.map((opt) => {
              const active = selectedRegion === opt.id;
              return (
                <button
                  key={opt.id}
                  onClick={() => onSelectRegion(opt.id)}
                  className={`px-2.5 py-2.5 rounded border text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/18 border-sky-400 text-white'
                      : 'bg-[#0d1521]/90 border-[#243347] text-slate-300 hover:border-[#3b5272]'
                  }`}
                >
                  <div className="text-xs font-semibold whitespace-nowrap">{opt.label}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">
                    {opt.detail}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Start CTAs */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <button
            onClick={onStart}
            className="px-7 py-3 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-sm rounded-md flex items-center gap-2 transition-colors cursor-pointer shadow-xl"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Spustit simulátor</span>
          </button>
          <button
            onClick={onStartLive}
            className="px-6 py-3 bg-emerald-600/90 hover:bg-emerald-500 text-white font-bold text-sm rounded-md flex items-center gap-2 transition-colors cursor-pointer shadow-xl border border-emerald-400/50"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-white animate-pulse" />
            <span>Reálná data LIVE</span>
          </button>
        </div>

        {/* Single flat control-hint line */}
        <p className="text-[11px] text-slate-400 font-mono">
          Kliknutí: Epicentrum · Mezerník: Spustit otřes · Kolečko: Zoom · M: Zvuk · Esc: Pauza
        </p>
      </div>
    </div>
  );
};
