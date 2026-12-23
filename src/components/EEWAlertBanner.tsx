import React from 'react';
import { AlertTriangle, Radio, Tv, Waves, X } from 'lucide-react';
import { REGIONS } from '../sim/maps';
import {
  formatCoords,
  getMmiColor,
  getMmiDescription,
  mmiToRoman,
} from '../sim/physics';
import { assessTsunamiRisk } from '../sim/tsunami';
import { EarthquakeEvent } from '../sim/types';

interface EEWAlertBannerProps {
  event: EarthquakeEvent;
  targetStationName: string;
  onDismiss: () => void;
  onOpenTvMode?: () => void;
}

export const EEWAlertBanner: React.FC<EEWAlertBannerProps> = ({
  event,
  targetStationName,
  onDismiss,
  onOpenTvMode,
}) => {
  const { eew } = event;
  const isEmergency = eew.level === 'emergency';
  const isWarning = eew.level === 'warning';
  const tsunami = assessTsunamiRisk(
    REGIONS[event.regionId],
    event.lat,
    event.lon,
    event.magnitude,
    event.depthKm
  );

  const headerBg = isEmergency
    ? 'bg-red-600 text-white'
    : isWarning
      ? 'bg-amber-500 text-slate-950'
      : 'bg-sky-600 text-white';

  const borderColor = isEmergency
    ? 'border-red-500/75'
    : isWarning
      ? 'border-amber-500/70'
      : 'border-sky-500/65';

  const titleText = isEmergency
    ? 'Mimořádné varování EEW'
    : isWarning
      ? 'Varování před zemětřesením'
      : 'Detekce seismických vln';

  const sArrived = eew.targetEtaSSec <= 0.1;
  const pArrived = eew.targetEtaPSec <= 0.1;

  return (
    <div
      className={`w-[320px] sm:w-[348px] bg-[#0b121e]/96 border ${borderColor} rounded-md overflow-hidden shadow-2xl pointer-events-auto`}
      role="alert"
    >
      {/* Solid high-contrast alert header */}
      <div className={`flex items-center justify-between px-3 py-2 ${headerBg}`}>
        <div className="flex items-center gap-2 min-w-0">
          {isEmergency || isWarning ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Radio className="w-4 h-4 shrink-0" />
          )}
          <span className="text-xs font-bold tracking-wide truncate">{titleText}</span>
        </div>
        <button
          onClick={onDismiss}
          className="p-0.5 rounded hover:bg-black/20 transition-colors cursor-pointer"
          aria-label="Zavřít varování"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body with converging EEW telemetry */}
      <div className="p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-100 truncate">{event.label}</div>
            <div className="text-[11px] font-mono text-slate-400 tabular-nums">
              {formatCoords(eew.estimatedLat, eew.estimatedLon)}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Stanic: <span className="font-mono text-slate-200 tabular-nums">{eew.stationsUsed}</span>
              {' · '}
              Přesnost: <span className="font-mono text-slate-200 tabular-nums">{eew.confidencePct}%</span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] text-slate-400">Odhad Mw</div>
            <div className="text-2xl font-mono font-bold text-white leading-none tabular-nums">
              {eew.estimatedMagnitude.toFixed(1)}
            </div>
            <div className="text-[10px] font-mono text-slate-400 tabular-nums mt-0.5">
              Hloubka {eew.estimatedDepthKm} km
            </div>
          </div>
        </div>

        {/* 3-tier Tsunami Warning row when triggered offshore */}
        {tsunami.level !== 'none' && (
          <div
            className={`px-2.5 py-1.5 rounded flex items-center justify-between gap-2 text-xs font-bold ${
              tsunami.level === 'major'
                ? 'bg-pink-600 text-white'
                : tsunami.level === 'warning'
                  ? 'bg-red-600 text-white'
                  : 'bg-yellow-400 text-slate-950'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Waves className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tsunami.labelCz}</span>
            </div>
            <span className="font-mono tabular-nums shrink-0">{tsunami.estimatedHeightM}</span>
          </div>
        )}

        {/* Target city S-wave countdown */}
        <div className="pt-2.5 border-t border-[#1e2c3f] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] text-slate-400 truncate">
              Cíl: <span className="text-slate-200 font-medium">{targetStationName}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span
                className="font-mono font-bold text-xs tabular-nums"
                style={{ color: getMmiColor(eew.targetPredictedMmi) }}
              >
                Intenzita {mmiToRoman(eew.targetPredictedMmi)}
              </span>
              <span className="text-[10px] text-slate-400 truncate">
                {getMmiDescription(eew.targetPredictedMmi)}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            {sArrived ? (
              <div className="text-xs font-mono font-bold text-red-400">S-vlna zasáhla</div>
            ) : (
              <>
                <div className="text-[10px] text-slate-400">
                  {pArrived ? 'S-vlna dorazí za' : 'P / S vlna za'}
                </div>
                <div className="text-lg font-mono font-bold text-amber-400 leading-none tabular-nums">
                  {eew.targetEtaSSec.toFixed(1)}
                  <span className="text-[11px] font-medium text-slate-400 ml-0.5">s</span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono tabular-nums pt-0.5">
          <span>Odchylka: ±{eew.uncertaintyKm} km</span>
          <span>Vzdálenost: {Math.round(eew.targetDistanceKm)} km</span>
        </div>

        {onOpenTvMode && (
          <button
            onClick={onOpenTvMode}
            className="w-full py-1.5 px-2.5 rounded bg-[#162233] hover:bg-[#1e3049] border border-[#2a3f5c] text-sky-200 hover:text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Spustit jako TV vysílání</span>
          </button>
        )}
      </div>
    </div>
  );
};
