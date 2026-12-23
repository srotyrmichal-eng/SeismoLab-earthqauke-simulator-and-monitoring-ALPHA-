import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Radio,
  RefreshCw,
  Zap,
} from 'lucide-react';
import {
  formatRelativeAgeCz,
  getLiveMagColor,
  LiveEarthquake,
  LiveWindow,
} from '../sim/liveQuakes';
import { formatCoords, haversineKm } from '../sim/physics';
import { REAL_FDSN_STATIONS } from '../sim/realStations';

interface LiveDataPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  quakes: LiveEarthquake[];
  selectedQuakeId: string | null;
  onSelectQuake: (quake: LiveEarthquake) => void;
  onSimulateQuake: (quake: LiveEarthquake) => void;
  windowMode: LiveWindow;
  onWindowModeChange: (w: LiveWindow) => void;
  minMag: number;
  onMinMagChange: (m: number) => void;
  loading: boolean;
  lastUpdatedMs: number | null;
  usgsOk: boolean;
  emscOk: boolean;
  usgsCount: number;
  emscCount: number;
  errors: string[];
  onRefresh: () => void;
  nowMs: number;
}

const MAG_FILTERS = [
  { label: 'Vše', value: -1 },
  { label: 'M2.5+', value: 2.5 },
  { label: 'M4.0+', value: 4.0 },
  { label: 'M5.0+', value: 5.0 },
];

const NETWORK_LEGEND = [
  { net: 'CZ', label: 'Česko (26)', color: '#38bdf8' },
  { net: 'JP', label: 'Japonsko (21)', color: '#fb7185' },
  { net: 'GSN', label: 'IU/II (120)', color: '#34d399' },
  { net: 'GE', label: 'GEOFON (64)', color: '#a78bfa' },
  { net: 'G', label: 'GEOSCOPE (37)', color: '#facc15' },
];

export const LiveDataPanel: React.FC<LiveDataPanelProps> = ({
  open,
  onToggleOpen,
  quakes,
  selectedQuakeId,
  onSelectQuake,
  onSimulateQuake,
  windowMode,
  onWindowModeChange,
  minMag,
  onMinMagChange,
  loading,
  lastUpdatedMs,
  usgsOk,
  emscOk,
  usgsCount,
  emscCount,
  errors,
  onRefresh,
  nowMs,
}) => {
  const filtered = useMemo(
    () => quakes.filter((q) => q.magnitude >= minMag),
    [quakes, minMag]
  );

  const selectedQuake = useMemo(
    () => filtered.find((q) => q.id === selectedQuakeId) || quakes.find((q) => q.id === selectedQuakeId) || null,
    [filtered, quakes, selectedQuakeId]
  );

  const nearestRealStation = useMemo(() => {
    if (!selectedQuake) return null;
    let best = REAL_FDSN_STATIONS[0];
    let bestDist = Infinity;
    for (const st of REAL_FDSN_STATIONS) {
      const d = haversineKm(selectedQuake.lat, selectedQuake.lon, st.lat, st.lon);
      if (d < bestDist) {
        bestDist = d;
        best = st;
      }
    }
    return { station: best, distKm: bestDist };
  }, [selectedQuake]);

  if (!open) {
    return (
      <button
        onClick={onToggleOpen}
        className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 bg-[#0d141f]/95 border border-[#243347] rounded-md text-xs font-medium text-slate-200 hover:border-emerald-500/60 hover:text-white transition-colors cursor-pointer shadow-lg"
        aria-label="Otevřít živá data"
      >
        <ChevronRight className="w-4 h-4 text-emerald-400" />
        <span>Živá data ({filtered.length})</span>
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto w-[312px] max-h-full flex flex-col bg-[#0b1320]/96 border border-[#243347] rounded-md shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#1e2b3e] shrink-0">
        <div className="flex items-center gap-2">
          <Radio className="w-3.5 h-3.5 text-emerald-400" />
          <h2 className="text-xs font-bold text-slate-100">Živá zemětřesení</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onRefresh}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#192435] transition-colors cursor-pointer"
            title="Obnovit data hned"
            aria-label="Obnovit data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <button
            onClick={onToggleOpen}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#192435] transition-colors cursor-pointer"
            aria-label="Skrýt panel"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Source Summary */}
      <div className="px-3.5 py-2 bg-[#0d1828] border-b border-[#1c2a3e] text-[10px] space-y-1 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono">
            <span className={usgsOk ? 'text-emerald-300' : 'text-red-400'}>
              USGS {usgsOk ? `(${usgsCount})` : 'chyba'}
            </span>
            <span className="text-slate-600">·</span>
            <span className={emscOk ? 'text-sky-300' : 'text-red-400'}>
              EMSC {emscOk ? `(${emscCount})` : 'chyba'}
            </span>
          </div>
          <span className="text-slate-400 font-mono tabular-nums">
            {lastUpdatedMs
              ? new Date(lastUpdatedMs).toLocaleTimeString('cs-CZ', { hour12: false })
              : '—'}
          </span>
        </div>

        {/* Time window & Magnitude filters */}
        <div className="flex items-center gap-1.5 pt-1">
          <div className="flex bg-[#09111c] border border-[#223146] rounded p-0.5 shrink-0">
            <button
              onClick={() => onWindowModeChange('hour')}
              className={`px-2 py-0.5 rounded-xs text-[10px] font-semibold cursor-pointer ${
                windowMode === 'hour' ? 'bg-emerald-500/25 text-emerald-200' : 'text-slate-400 hover:text-white'
              }`}
            >
              1 h
            </button>
            <button
              onClick={() => onWindowModeChange('day')}
              className={`px-2 py-0.5 rounded-xs text-[10px] font-semibold cursor-pointer ${
                windowMode === 'day' ? 'bg-emerald-500/25 text-emerald-200' : 'text-slate-400 hover:text-white'
              }`}
            >
              24 h
            </button>
          </div>
          <div className="flex-1 flex bg-[#09111c] border border-[#223146] rounded p-0.5">
            {MAG_FILTERS.map((f) => (
              <button
                key={f.label}
                onClick={() => onMinMagChange(f.value)}
                className={`flex-1 py-0.5 rounded-xs text-[10px] font-mono cursor-pointer ${
                  minMag === f.value ? 'bg-sky-500/25 text-sky-200 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Real Earthquake Details */}
      {selectedQuake && (
        <div className="px-3.5 py-2.5 bg-[#102034] border-b border-[#253b57] space-y-2 shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white leading-snug line-clamp-2">
                {selectedQuake.place}
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {formatCoords(selectedQuake.lat, selectedQuake.lon)} · {selectedQuake.depthKm} km
              </div>
            </div>
            <div
              className="px-2 py-1 rounded text-sm font-mono font-extrabold shrink-0 tabular-nums leading-none"
              style={{
                backgroundColor: getLiveMagColor(selectedQuake.magnitude),
                color: selectedQuake.magnitude >= 5.0 || selectedQuake.magnitude < 2.5 ? '#ffffff' : '#0f172a',
              }}
            >
              M{selectedQuake.magnitude.toFixed(1)}
            </div>
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-300 font-mono tabular-nums">
            <span>{formatRelativeAgeCz(selectedQuake.timeMs, nowMs)}</span>
            <span className="px-1.5 py-0.5 rounded bg-black/30 text-sky-300 font-bold">
              {selectedQuake.source}
            </span>
          </div>

          {nearestRealStation && (
            <div className="text-[10px] text-slate-400">
              Nejbližší radar:{' '}
              <span className="text-slate-200 font-mono">{nearestRealStation.station.id}</span>{' '}
              ({Math.round(nearestRealStation.distKm)} km)
            </div>
          )}

          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              onClick={() => onSimulateQuake(selectedQuake)}
              className="flex-1 py-1.5 px-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] rounded flex items-center justify-center gap-1 transition-colors cursor-pointer"
            >
              <Zap className="w-3 h-3 fill-current" />
              <span>Simulovat otřes</span>
            </button>
            {selectedQuake.url && (
              <a
                href={selectedQuake.url}
                target="_blank"
                rel="noopener noreferrer"
                className="py-1.5 px-2 bg-[#162840] hover:bg-[#1f3654] border border-[#2a4263] text-slate-200 text-[11px] rounded flex items-center gap-1 transition-colors"
                title="Otevřít zdroj USGS/EMSC"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Error Notice */}
      {errors.length > 0 && (
        <div className="px-3.5 py-1.5 bg-red-500/15 border-b border-red-500/35 text-[10px] text-red-200 shrink-0">
          {errors.join(' · ')}
        </div>
      )}

      {/* Live Earthquake Feed */}
      <div className="flex-1 overflow-y-auto seismo-scroll divide-y divide-[#182538]">
        {filtered.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-400">
            {loading
              ? 'Načítám živá seismická data z USGS a EMSC…'
              : 'Pro zvolený filtr nebylo v tomto okně detekováno žádné zemětřesení.'}
          </div>
        ) : (
          filtered.slice(0, 120).map((q) => {
            const active = q.id === selectedQuakeId;
            const color = getLiveMagColor(q.magnitude);
            return (
              <button
                key={q.id}
                onClick={() => onSelectQuake(q)}
                className={`w-full text-left px-3 py-2 flex items-center gap-2.5 transition-colors cursor-pointer ${
                  active ? 'bg-sky-500/16' : 'hover:bg-[#132033]'
                }`}
              >
                <div
                  className="w-10 h-8 rounded flex items-center justify-center font-mono font-extrabold text-xs tabular-nums shrink-0"
                  style={{
                    backgroundColor: color + '26',
                    color,
                    border: `1px solid ${color}88`,
                  }}
                >
                  {q.magnitude.toFixed(1)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-semibold text-slate-100 truncate">
                    {q.place}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums mt-0.5">
                    <span>
                      {formatRelativeAgeCz(q.timeMs, nowMs)} · {q.depthKm} km
                    </span>
                    <span className="text-[9px] text-slate-300">{q.source}</span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Real FDSN Radar Legend */}
      <div className="px-3 py-2 bg-[#08101c] border-t border-[#1c2a3e] shrink-0">
        <div className="text-[10px] font-semibold text-slate-300 mb-1">
          Reálné FDSN radary ({REAL_FDSN_STATIONS.length})
        </div>
        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[9.5px] text-slate-400">
          {NETWORK_LEGEND.map((item) => (
            <span key={item.net} className="flex items-center gap-1">
              <span
                className="inline-block w-2 h-2 rounded-xs"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
};
