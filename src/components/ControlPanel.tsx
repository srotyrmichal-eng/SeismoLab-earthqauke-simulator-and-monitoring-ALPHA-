import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Zap,
  Crosshair,
  Layers,
  Tag,
} from 'lucide-react';
import {
  findNearestStation,
  formatCoords,
  getMagnitudeLabel,
  getWaveVelocities,
} from '../sim/physics';
import { assessTsunamiRisk } from '../sim/tsunami';
import { EarthquakeEvent, LatLon, RegionConfig, RegionPreset } from '../sim/types';
import { DepthCrossSection } from './DepthCrossSection';

interface ControlPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  region: RegionConfig;
  epicenter: LatLon;
  magnitude: number;
  depthKm: number;
  onMagnitudeChange: (mw: number) => void;
  onDepthChange: (km: number) => void;
  onTriggerQuake: () => void;
  onApplyPreset: (preset: RegionPreset) => void;
  showFaults: boolean;
  onToggleFaults: () => void;
  showStationLabels: boolean;
  onToggleStationLabels: () => void;
  showFeltPreview: boolean;
  onToggleFeltPreview: () => void;
  showRealRadars: boolean;
  onToggleRealRadars: () => void;
  showCities: boolean;
  onToggleCities: () => void;
  latestActiveEvent: EarthquakeEvent | null;
}

const MAG_QUICK = [5.0, 7.5, 9.0, 10.0];
const MAG_MEGA = [10.0, 10.3, 10.6, 10.9];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  open,
  onToggleOpen,
  region,
  epicenter,
  magnitude,
  depthKm,
  onMagnitudeChange,
  onDepthChange,
  onTriggerQuake,
  onApplyPreset,
  showFaults,
  onToggleFaults,
  showStationLabels,
  onToggleStationLabels,
  showFeltPreview,
  onToggleFeltPreview,
  showRealRadars,
  onToggleRealRadars,
  showCities,
  onToggleCities,
  latestActiveEvent,
}) => {
  if (!open) {
    return (
      <button
        onClick={onToggleOpen}
        className="pointer-events-auto flex items-center gap-1.5 px-3 py-2 bg-[#0d141f]/95 border border-[#243347] rounded-md text-xs font-medium text-slate-200 hover:border-sky-500/60 hover:text-white transition-colors cursor-pointer shadow-lg"
        aria-label="Otevřít panel parametrů"
      >
        <ChevronRight className="w-4 h-4 text-sky-400" />
        <span>Parametry</span>
      </button>
    );
  }

  const nearest = findNearestStation(region.stations, epicenter.lat, epicenter.lon);
  const { vpKmS, vsKmS } = getWaveVelocities(depthKm);
  const surfaceBreakSec = depthKm / vpKmS;
  const tsunamiRisk = assessTsunamiRisk(region, epicenter.lat, epicenter.lon, magnitude, depthKm);

  return (
    <aside className="pointer-events-auto w-[288px] max-h-full flex flex-col bg-[#0d141f]/95 border border-[#243347] rounded-md shadow-2xl overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#1e2b3e] shrink-0">
        <div className="flex items-center gap-2">
          <Crosshair className="w-3.5 h-3.5 text-amber-400" />
          <h2 className="text-xs font-semibold text-slate-100">Tvorba zemětřesení</h2>
        </div>
        <button
          onClick={onToggleOpen}
          className="p-1 rounded text-slate-400 hover:text-slate-100 hover:bg-[#192435] transition-colors cursor-pointer"
          aria-label="Skrýt panel"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
      </div>

      <div className="overflow-y-auto seismo-scroll p-3.5 space-y-4">
        {/* Epicenter coordinates */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Epicentrum</span>
            <span>Klikněte do mapy</span>
          </div>
          <div className="text-xs font-mono font-semibold text-slate-100 tabular-nums">
            {formatCoords(epicenter.lat, epicenter.lon)}
          </div>
          <div className="text-[11px] text-slate-400">
            Nejblíže: <span className="text-slate-200">{nearest.station.name}</span>{' '}
            <span className="font-mono tabular-nums">({Math.round(nearest.distanceKm)} km)</span>
          </div>
          <div className="text-[11px] pt-0.5 flex items-center justify-between">
            <span className="text-slate-500">
              {tsunamiRisk.isOffshore ? 'Epicentrum v moři' : 'Epicentrum na pevnině'}
            </span>
            <span className="font-semibold" style={{ color: tsunamiRisk.color }}>
              {tsunamiRisk.level === 'none' ? 'Bez tsunami' : tsunamiRisk.labelCz.replace(' před tsunami', '').replace(' na tsunami', '')}
            </span>
          </div>
        </div>

        {/* Magnitude control */}
        <div className="space-y-2 pt-3 border-t border-[#1e2b3e]">
          <div className="flex items-baseline justify-between">
            <label htmlFor="mag-slider" className="text-[11px] text-slate-400">
              Magnitudo (síla)
            </label>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] text-slate-400">{getMagnitudeLabel(magnitude)}</span>
              <span className="text-base font-mono font-bold text-amber-400 tabular-nums">
                {magnitude.toFixed(1)}
              </span>
            </div>
          </div>
          <input
            id="mag-slider"
            type="range"
            min={2.0}
            max={10.9}
            step={0.1}
            value={magnitude}
            onChange={(e) => onMagnitudeChange(parseFloat(e.target.value))}
            className="seismo-slider mag-slider"
          />
          <div className="grid grid-cols-4 gap-1.5">
            {MAG_QUICK.map((mw) => (
              <button
                key={mw}
                onClick={() => onMagnitudeChange(mw)}
                className={`py-1 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                  Math.abs(magnitude - mw) < 0.05
                    ? 'bg-amber-500/20 border-amber-500/70 text-amber-200'
                    : 'bg-[#121c2a] border-[#243347] text-slate-400 hover:text-slate-200 hover:border-[#344966]'
                }`}
              >
                M{mw.toFixed(1)}
              </button>
            ))}
          </div>
          <div className="space-y-1 pt-0.5">
            <div className="text-[10px] text-pink-300/90 font-semibold">
              Extrémní síla (10.0 – 10.9 · až 9× update tsunami)
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {MAG_MEGA.map((mw) => (
                <button
                  key={mw}
                  onClick={() => onMagnitudeChange(mw)}
                  className={`py-1 text-[11px] font-mono tabular-nums rounded border transition-colors cursor-pointer ${
                    Math.abs(magnitude - mw) < 0.05
                      ? 'bg-pink-500/25 border-pink-400/80 text-pink-100 font-bold'
                      : 'bg-[#1a1324] border-[#3d2549] text-pink-200/80 hover:text-white hover:border-pink-400/60'
                  }`}
                >
                  M{mw.toFixed(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Depth control */}
        <div className="space-y-2 pt-3 border-t border-[#1e2b3e]">
          <div className="flex items-baseline justify-between">
            <label htmlFor="depth-slider" className="text-[11px] text-slate-400">
              Hloubka hypocentra
            </label>
            <span className="text-base font-mono font-bold text-sky-400 tabular-nums">
              {depthKm} <span className="text-[11px] font-normal text-slate-400">km</span>
            </span>
          </div>
          <input
            id="depth-slider"
            type="range"
            min={5}
            max={650}
            step={1}
            value={depthKm}
            onChange={(e) => onDepthChange(parseInt(e.target.value, 10))}
            className="seismo-slider"
          />
          <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono text-slate-400 tabular-nums">
            <div className="bg-[#101824] border border-[#1f2d40] rounded px-2 py-1">
              <div className="text-sky-400 font-semibold">P-vlna</div>
              <div className="text-slate-200">{vpKmS} km/s</div>
            </div>
            <div className="bg-[#101824] border border-[#1f2d40] rounded px-2 py-1">
              <div className="text-amber-400 font-semibold">S-vlna</div>
              <div className="text-slate-200">{vsKmS} km/s</div>
            </div>
            <div className="bg-[#101824] border border-[#1f2d40] rounded px-2 py-1">
              <div className="text-slate-400">Na povrch</div>
              <div className="text-slate-200">{surfaceBreakSec.toFixed(1)} s</div>
            </div>
          </div>

          {/* Earth crust cross-section */}
          <DepthCrossSection
            depthKm={depthKm}
            magnitude={magnitude}
            activeEvent={latestActiveEvent}
          />
        </div>

        {/* Trigger primary action */}
        <button
          onClick={onTriggerQuake}
          className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-bold text-sm rounded flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md"
        >
          <Zap className="w-4 h-4 fill-current" />
          <span>Vytvořit zemětřesení</span>
        </button>

        {/* Scenario presets */}
        <div className="space-y-1.5 pt-3 border-t border-[#1e2b3e]">
          <div className="text-[11px] text-slate-400">Rychlé scénáře ({region.label})</div>
          <div className="space-y-1.5">
            {region.presets.map((preset) => (
              <button
                key={preset.name}
                onClick={() => onApplyPreset(preset)}
                className="w-full text-left px-2.5 py-1.5 rounded bg-[#111a28] hover:bg-[#172436] border border-[#223146] hover:border-[#344966] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200 truncate">{preset.name}</span>
                  <span className="font-mono text-[10px] text-amber-400 tabular-nums shrink-0 ml-2">
                    M{preset.magnitude.toFixed(1)} · {preset.depthKm}km
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 truncate mt-0.5">
                  {preset.description}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Map layers */}
        <div className="space-y-1.5 pt-3 border-t border-[#1e2b3e]">
          <div className="text-[11px] text-slate-400">Vrstvy mapy</div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={onToggleFaults}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                showFaults
                  ? 'bg-red-500/15 border-red-500/45 text-red-200'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>Zlomy</span>
            </button>
            <button
              onClick={onToggleStationLabels}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                showStationLabels
                  ? 'bg-sky-500/15 border-sky-500/45 text-sky-200'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              <Tag className="w-3 h-3" />
              <span>Názvy</span>
            </button>
            <button
              onClick={onToggleFeltPreview}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                showFeltPreview
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-200'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              <Crosshair className="w-3 h-3" />
              <span>Dosah</span>
            </button>
            <button
              onClick={onToggleRealRadars}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                showRealRadars
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              <span>Radary</span>
            </button>
            <button
              onClick={onToggleCities}
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                showCities
                  ? 'bg-slate-400/15 border-slate-400/45 text-slate-100'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              <span>Města</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
