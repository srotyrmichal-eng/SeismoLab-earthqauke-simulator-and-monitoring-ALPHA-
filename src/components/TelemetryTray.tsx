import React, { useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Clock, Radio } from 'lucide-react';
import { getMmiColor, mmiToRoman } from '../sim/physics';
import {
  QuakeHistoryEntry,
  StationLiveReading,
} from '../sim/types';
import { SeismoSample, SeismographCanvas } from './SeismographCanvas';

type TrayTab = 'seismograph' | 'stations' | 'history';

interface TelemetryTrayProps {
  open: boolean;
  onToggleOpen: () => void;
  targetStation: StationLiveReading | null;
  stationReadings: StationLiveReading[];
  history: QuakeHistoryEntry[];
  onSelectStation: (stationId: string) => void;
  onReplayHistory: (entry: QuakeHistoryEntry) => void;
  samplesRef: React.MutableRefObject<SeismoSample[]>;
}

const PHASE_TEXT: Record<string, { label: string; color: string }> = {
  idle: { label: 'Klid', color: 'text-slate-500' },
  p_wave: { label: 'P-vlna', color: 'text-sky-400' },
  s_wave: { label: 'S-vlna', color: 'text-red-400' },
  coda: { label: 'Doznívání', color: 'text-amber-400' },
};

export const TelemetryTray: React.FC<TelemetryTrayProps> = ({
  open,
  onToggleOpen,
  targetStation,
  stationReadings,
  history,
  onSelectStation,
  onReplayHistory,
  samplesRef,
}) => {
  const [tab, setTab] = useState<TrayTab>('seismograph');

  const triggeredCount = stationReadings.filter(
    (s) => s.phase !== 'idle' || s.peakMmi >= 2.0
  ).length;

  const sortedStations = [...stationReadings].sort((a, b) => {
    const phaseRank = (p: string) =>
      p === 's_wave' ? 0 : p === 'p_wave' ? 1 : p === 'coda' ? 2 : 3;
    const diff = phaseRank(a.phase) - phaseRank(b.phase);
    if (diff !== 0) return diff;
    return b.pgaGal - a.pgaGal || a.distanceKm - b.distanceKm;
  });

  return (
    <section
      className={`pointer-events-auto bg-[#0d141f]/95 border-t border-[#243347] flex flex-col transition-transform duration-150 ${
        open ? 'h-[194px]' : 'h-[36px]'
      }`}
    >
      {/* Tray bar / tabs */}
      <div className="h-[36px] px-3 flex items-center justify-between border-b border-[#1d2a3d] shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              setTab('seismograph');
              if (!open) onToggleOpen();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === 'seismograph' && open
                ? 'bg-[#192638] text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Seismograf</span>
          </button>

          <button
            onClick={() => {
              setTab('stations');
              if (!open) onToggleOpen();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === 'stations' && open
                ? 'bg-[#192638] text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>
              Stanice{' '}
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                ({triggeredCount}/{stationReadings.length})
              </span>
            </span>
          </button>

          <button
            onClick={() => {
              setTab('history');
              if (!open) onToggleOpen();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === 'history' && open
                ? 'bg-[#192638] text-sky-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>
              Historie{' '}
              <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                ({history.length})
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Compact MMI legend */}
          <div className="hidden md:flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
            <span>Intenzita:</span>
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#22c55e]" title="II-III Slabé" />
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#eab308]" title="V Znatelné" />
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#f97316]" title="VI-VII Silné" />
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#ef4444]" title="VIII Velmi silné" />
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#ec4899]" title="IX-X+ Ničivé" />
          </div>

          <button
            onClick={onToggleOpen}
            className="flex items-center gap-1 px-2 py-1 text-xs text-slate-400 hover:text-slate-100 rounded hover:bg-[#192435] transition-colors cursor-pointer"
            aria-label={open ? 'Sbalit telemetrii' : 'Rozbalit telemetrii'}
          >
            <span className="hidden sm:inline">{open ? 'Sbalit' : 'Telemetrie'}</span>
            {open ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Tab content */}
      {open && (
        <div className="flex-1 min-h-0 overflow-hidden">
          {tab === 'seismograph' && targetStation && (
            <SeismographCanvas
              stationName={targetStation.name}
              stationCode={targetStation.code}
              phase={targetStation.phase}
              pgaGal={targetStation.pgaGal}
              samplesRef={samplesRef}
            />
          )}

          {tab === 'stations' && (
            <div className="h-full overflow-y-auto seismo-scroll">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-[#0b121d] text-[10px] text-slate-400 border-b border-[#1e2c3f]">
                  <tr>
                    <th className="py-1.5 px-3 font-medium">Kód</th>
                    <th className="py-1.5 px-3 font-medium">Stanice</th>
                    <th className="py-1.5 px-3 font-medium">Stav vlny</th>
                    <th className="py-1.5 px-3 font-medium text-right">Vzdálenost</th>
                    <th className="py-1.5 px-3 font-medium text-right">PGA (gal)</th>
                    <th className="py-1.5 px-3 font-medium text-right">Max. intenzita</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172233] font-mono tabular-nums">
                  {sortedStations.map((st) => {
                    const phaseInfo = PHASE_TEXT[st.phase] || PHASE_TEXT.idle;
                    const isSelected = targetStation?.stationId === st.stationId;
                    return (
                      <tr
                        key={st.stationId}
                        onClick={() => onSelectStation(st.stationId)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-sky-500/12 text-sky-100'
                            : 'hover:bg-[#131e2e] text-slate-300'
                        }`}
                      >
                        <td className="py-1.5 px-3 text-sky-400">{st.code}</td>
                        <td className="py-1.5 px-3 font-sans font-medium">{st.name}</td>
                        <td className={`py-1.5 px-3 font-sans font-medium ${phaseInfo.color}`}>
                          {phaseInfo.label}
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-400">
                          {st.distanceKm > 0 ? `${Math.round(st.distanceKm)} km` : '—'}
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          {st.pgaGal > 0.05 ? st.pgaGal.toFixed(1) : '0.0'}
                        </td>
                        <td
                          className="py-1.5 px-3 text-right font-bold"
                          style={{ color: getMmiColor(st.peakMmi) }}
                        >
                          {st.peakMmi >= 1.5 ? `MMI ${mmiToRoman(st.peakMmi)}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'history' && (
            <div className="h-full overflow-y-auto seismo-scroll">
              {history.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Zatím jste nevytvořili žádné zemětřesení. Klikněte do mapy a stiskněte Mezerník.
                </div>
              ) : (
                <table className="w-full text-xs text-left">
                  <thead className="sticky top-0 bg-[#0b121d] text-[10px] text-slate-400 border-b border-[#1e2c3f]">
                    <tr>
                      <th className="py-1.5 px-3 font-medium">Čas</th>
                      <th className="py-1.5 px-3 font-medium">Oblast</th>
                      <th className="py-1.5 px-3 font-medium text-right">Magnitudo</th>
                      <th className="py-1.5 px-3 font-medium text-right">Hloubka</th>
                      <th className="py-1.5 px-3 font-medium text-right">Stanice</th>
                      <th className="py-1.5 px-3 font-medium text-right">Akce</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#172233] font-mono tabular-nums">
                    {history.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#131e2e] text-slate-300">
                        <td className="py-1.5 px-3 text-slate-400">
                          {new Date(entry.timestampMs).toLocaleTimeString('cs-CZ')}
                        </td>
                        <td className="py-1.5 px-3 font-sans font-medium text-slate-100">
                          {entry.label}
                        </td>
                        <td className="py-1.5 px-3 text-right text-amber-400 font-semibold">
                          Mw {entry.magnitude.toFixed(1)}
                        </td>
                        <td className="py-1.5 px-3 text-right text-sky-400">
                          {entry.depthKm} km
                        </td>
                        <td className="py-1.5 px-3 text-right text-slate-400">
                          {entry.stationsTriggered}
                        </td>
                        <td className="py-1.5 px-3 text-right">
                          <button
                            onClick={() => onReplayHistory(entry)}
                            className="font-sans text-[11px] font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
                          >
                            Opakovat
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
