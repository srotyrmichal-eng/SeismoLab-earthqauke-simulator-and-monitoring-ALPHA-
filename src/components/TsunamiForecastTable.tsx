import React, { useMemo } from 'react';
import { haversineKm } from '../sim/physics';
import { getStationDisplayName, TsunamiAssessment, TsunamiLevel } from '../sim/tsunami';
import { RegionConfig } from '../sim/types';

export interface TsunamiForecastRow {
  stationId: string;
  name: string;
  level: TsunamiLevel;
  arrivalLabel: string;
  arrivalMinutes: number;
  heightLabel: string;
  heightMeters: number;
}

interface TsunamiForecastTableProps {
  region: RegionConfig;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  eventTimeMs: number;
  assessment: TsunamiAssessment;
  lang: 'jp' | 'cz';
  subtitleText?: string;
  anchorSpeaking?: boolean;
  activeHighlightLevel?: TsunamiLevel | 'all';
  hasSideMiniMap?: boolean;
  backgroundImageUrl?: string;
  variant?: 'fullscreen' | 'compact';
}

function formatClockHhMm(ms: number, lang: 'jp' | 'cz'): string {
  const d = new Date(ms);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  if (lang === 'jp') {
    const isPm = h >= 12;
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${isPm ? '午後' : '午前'} ${h12}:${m}`;
  }
  return `${String(h).padStart(2, '0')}:${m}`;
}

export function buildTsunamiForecastRows(
  region: RegionConfig,
  epicenterLat: number,
  epicenterLon: number,
  magnitude: number,
  eventTimeMs: number,
  assessment: TsunamiAssessment,
  lang: 'jp' | 'cz'
): TsunamiForecastRow[] {
  if (assessment.level === 'none') return [];

  const reachFactor = Math.max(0.55, (magnitude - 5.2) / 3.8);
  const majorDist = 240 * reachFactor;
  const warnDist = 520 * reachFactor;
  const advDist = 960 * reachFactor;

  const baseMaxM =
    assessment.level === 'major'
      ? magnitude >= 10.5
        ? 30
        : magnitude >= 10.0
          ? 20
          : magnitude >= 8.8
            ? 10
            : magnitude >= 8.2
              ? 6
              : 5
      : assessment.level === 'warning'
        ? magnitude >= 7.3
          ? 3
          : 2
        : 1;

  // Approximate coastal wave speed in deep ocean (~650 km/h average shoaling)
  const sorted = region.stations
    .map((st) => {
      const distKm = haversineKm(epicenterLat, epicenterLon, st.lat, st.lon);
      let level: TsunamiLevel = 'none';
      if (assessment.level === 'major') {
        if (distKm <= majorDist) level = 'major';
        else if (distKm <= warnDist) level = 'warning';
        else if (distKm <= advDist) level = 'advisory';
      } else if (assessment.level === 'warning') {
        if (distKm <= warnDist * 0.78) level = 'warning';
        else if (distKm <= advDist * 0.85) level = 'advisory';
      } else {
        if (distKm <= warnDist * 0.7) level = 'advisory';
      }

      const rawMinutes = Math.max(4, Math.round((distKm / 650) * 60));
      // Round arrival time nicely to 5-min increments beyond 10 min for authentic NHK look
      const arrivalMinutes =
        rawMinutes <= 10 ? rawMinutes : Math.round(rawMinutes / 5) * 5;

      const atten = Math.max(0.25, 1 - distKm / Math.max(300, advDist * 1.15));
      let heightMeters = 1;
      if (level === 'major') {
        heightMeters = Math.max(3, Math.round(baseMaxM * (0.55 + atten * 0.55)));
      } else if (level === 'warning') {
        heightMeters = Math.max(1, Math.min(3, Math.round(1 + atten * 2)));
      } else {
        heightMeters = 1;
      }

      const heightLabel =
        heightMeters >= 30
          ? lang === 'jp'
            ? '30m超'
            : '30m+'
          : heightMeters >= 20
            ? lang === 'jp'
              ? '20m超'
              : '20m+'
            : heightMeters >= 10
              ? lang === 'jp'
                ? '10m超'
                : '10m+'
              : `${heightMeters}m`;

      const arrivalLabel =
        arrivalMinutes <= 8
          ? lang === 'jp'
            ? '到達と推測'
            : 'Již zasahuje'
          : formatClockHhMm(eventTimeMs + arrivalMinutes * 60_000, lang);

      const displayName = getStationDisplayName(st.id, st.name, lang);
      const regionSuffix =
        lang === 'jp'
          ? region.id === 'japan' || st.id.startsWith('jp-')
            ? '沿岸'
            : '周辺'
          : '';

      return {
        stationId: st.id,
        name: `${displayName}${regionSuffix}`,
        level,
        arrivalLabel,
        arrivalMinutes,
        heightLabel,
        heightMeters,
        distKm,
      };
    })
    .filter((r) => r.level !== 'none');

  // If epicenter is offshore far from region stations, ensure at least nearest 5 stations show up
  const finalPool =
    sorted.length >= 3
      ? sorted
      : region.stations
          .map((st) => {
            const distKm = haversineKm(epicenterLat, epicenterLon, st.lat, st.lon);
            const arrivalMinutes = Math.max(10, Math.round((distKm / 650) * 60 / 5) * 5);
            return {
              stationId: st.id,
              name: getStationDisplayName(st.id, st.name, lang),
              level: assessment.level,
              arrivalLabel: formatClockHhMm(eventTimeMs + arrivalMinutes * 60_000, lang),
              arrivalMinutes,
              heightLabel:
                assessment.level === 'major'
                  ? baseMaxM >= 10
                    ? lang === 'jp'
                      ? '10m超'
                      : '10m+'
                    : `${baseMaxM}m`
                  : assessment.level === 'warning'
                    ? '2m'
                    : '1m',
              heightMeters: assessment.level === 'major' ? baseMaxM : assessment.level === 'warning' ? 2 : 1,
              distKm,
            };
          })
          .sort((a, b) => a.distKm - b.distKm)
          .slice(0, 5);

  const rank = (lvl: TsunamiLevel) =>
    lvl === 'major' ? 3 : lvl === 'warning' ? 2 : lvl === 'advisory' ? 1 : 0;

  return finalPool
    .sort((a, b) => rank(b.level) - rank(a.level) || a.arrivalMinutes - b.arrivalMinutes)
    .slice(0, 6)
    .map(({ distKm: _dist, ...rest }) => rest);
}

/**
 * Authentic 2011 NHK-style blue first-wave arrival time & expected height forecast table.
 */
export const TsunamiForecastTable: React.FC<TsunamiForecastTableProps> = ({
  region,
  epicenterLat,
  epicenterLon,
  magnitude,
  eventTimeMs,
  assessment,
  lang,
  subtitleText,
  anchorSpeaking = false,
  activeHighlightLevel = 'all',
  backgroundImageUrl,
  variant = 'fullscreen',
}) => {
  const isCompact = variant === 'compact';
  const rows = useMemo(
    () =>
      buildTsunamiForecastRows(
        region,
        epicenterLat,
        epicenterLon,
        magnitude,
        eventTimeMs,
        assessment,
        lang
      ),
    [region, epicenterLat, epicenterLon, magnitude, eventTimeMs, assessment, lang]
  );

  const grouped = useMemo(() => {
    const order: TsunamiLevel[] = ['major', 'warning', 'advisory'];
    return order
      .map((lvl) => ({
        level: lvl,
        items: rows.filter((r) => r.level === lvl),
      }))
      .filter((g) => g.items.length > 0);
  }, [rows]);

  const topGroup =
    activeHighlightLevel !== 'all'
      ? grouped.find((g) => g.level === activeHighlightLevel) || grouped[0]
      : grouped[0];

  const badgeStyle = (lvl: TsunamiLevel) => {
    if (lvl === 'major') {
      return {
        label: lang === 'jp' ? '大津波警報' : 'Velká tsunami',
        cls: 'bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] text-white border-[#fecaca]',
      };
    }
    if (lvl === 'warning') {
      return {
        label: lang === 'jp' ? '津波警報' : 'Varování tsunami',
        cls: 'bg-gradient-to-b from-[#f87171] via-[#dc2626] to-[#b91c1c] text-white border-[#fee2e2]',
      };
    }
    return {
      label: lang === 'jp' ? '津波注意報' : 'Upozornění tsunami',
      cls: 'bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#ca8a04] text-slate-950 border-[#fef9c3]',
    };
  };

  const nowClock = new Date().toLocaleTimeString('cs-CZ', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <div
      className={`relative w-full h-full overflow-hidden flex flex-col transition-all duration-500 ${
        isCompact
          ? 'items-start justify-start pt-12 pl-3 sm:pl-5 pr-3 pb-24'
          : 'items-center justify-center px-4 sm:px-8 pt-10 pb-20'
      }`}
      style={
        backgroundImageUrl && isCompact
          ? undefined
          : {
              background:
                'repeating-linear-gradient(-12deg, #165cc2 0px, #165cc2 28px, #0f4ea9 28px, #0f4ea9 56px)',
            }
      }
    >
      {/* Live coastal harbor surveillance camera behind the compact table */}
      {backgroundImageUrl && isCompact && (
        <>
          <img
            src={backgroundImageUrl}
            alt={lang === 'jp' ? '沿岸カメラ中継' : 'Živá kamera z pobřeží'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover tv-ambient-pan"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04142b]/35 via-transparent to-transparent" />
          <div className="pointer-events-none absolute top-3 right-3 z-10 bg-black/72 border border-white/35 px-2.5 py-0.5 rounded-sm text-[11px] font-extrabold text-white tracking-wider shadow">
            {lang === 'jp' ? '沿岸中継' : 'ŽIVĚ Z POBŘEŽÍ'}
          </div>
        </>
      )}

      {/* NHK 2011 forecast table: full-screen first, then shrunk compact card on the left */}
      <div
        className={`relative z-10 border-2 border-white/90 shadow-[0_14px_38px_rgba(0,0,0,0.72)] overflow-hidden transition-all duration-500 ${
          isCompact
            ? 'w-[250px] sm:w-[325px] max-w-[44%] bg-gradient-to-b from-[#0f3c75]/82 via-[#144c8e]/84 to-[#0b2f5e]/88'
            : 'w-full max-w-[980px] sm:w-[92%] bg-gradient-to-b from-[#0f3c75]/96 via-[#144c8e]/96 to-[#0b2f5e]/98'
        }`}
      >
        {/* Right-aligned metallic silver header strip matching NHK 2011 */}
        <div className={`flex justify-end ${isCompact ? 'pt-1.5' : 'pt-3'}`}>
          <div
            className={`bg-gradient-to-r from-[#6488b0] via-[#b8cde2] to-[#7d9ec2] shadow border-y border-white/70 flex items-center justify-center ${
              isCompact ? 'w-[88%] px-2 py-0.5' : 'w-[76%] sm:w-[68%] px-4 py-1.5'
            }`}
          >
            <span
              className={`font-black text-[#0a1d38] tracking-wider drop-shadow-[0_1px_0_rgba(255,255,255,0.75)] truncate ${
                isCompact ? 'text-[10px] sm:text-xs' : 'text-base sm:text-2xl'
              }`}
            >
              {lang === 'jp'
                ? '第1波到達予想時刻・予想高さ'
                : 'Očekávaný čas a výška 1. vlny'}
            </span>
          </div>
        </div>

        {/* Column sub-header */}
        <div
          className={`grid grid-cols-[1.45fr_1.15fr_0.55fr] items-end font-black text-white/95 ${
            isCompact
              ? 'px-2.5 pt-1 pb-0.5 text-[9px] sm:text-[11px]'
              : 'px-6 sm:px-8 pt-2.5 pb-1 text-xs sm:text-base'
          }`}
        >
          <span className="text-amber-300 drop-shadow">
            {topGroup ? badgeStyle(topGroup.level).label : ''}
          </span>
          <span className="text-center text-[#fde047] drop-shadow">
            {lang === 'jp' ? '到着時刻' : 'Příjezd'}
          </span>
          <span className="text-right drop-shadow">
            {lang === 'jp' ? '（予想）' : '(Odhad)'}
          </span>
        </div>

        {/* Rows grouped by warning tier */}
        <div
          className={
            isCompact
              ? 'px-2.5 pb-2 space-y-1'
              : 'px-6 sm:px-8 pb-4 space-y-2'
          }
        >
          {grouped.map(({ level, items }) => {
            const b = badgeStyle(level);
            return (
              <div key={level} className={isCompact ? 'space-y-0' : 'space-y-1'}>
                <div className={isCompact ? 'pt-0.5' : 'pt-1'}>
                  <span
                    className={`inline-block font-black border-b-2 shadow ${b.cls} ${
                      isCompact
                        ? 'px-1.5 py-[1px] text-[9px] sm:text-[11px]'
                        : 'px-3 py-0.5 text-sm sm:text-lg'
                    }`}
                  >
                    {b.label}
                  </span>
                </div>
                <div className="divide-y divide-white/22">
                  {items.map((row) => (
                    <div
                      key={row.stationId}
                      className={`grid grid-cols-[1.45fr_1.15fr_0.55fr] items-center gap-1.5 ${
                        isCompact ? 'py-[2px]' : 'py-1.5 gap-3'
                      }`}
                    >
                      <span
                        className={`font-black text-white tracking-wide drop-shadow-[0_2px_2px_rgba(0,0,0,0.9)] truncate ${
                          isCompact ? 'text-[11px] sm:text-xs' : 'text-base sm:text-2xl'
                        }`}
                      >
                        {row.name}
                      </span>
                      <span
                        className={`text-center font-mono tabular-nums font-black text-[#fef08a] drop-shadow-[0_2px_2px_rgba(0,0,0,0.92)] ${
                          isCompact ? 'text-[11px] sm:text-xs' : 'text-base sm:text-2xl'
                        }`}
                      >
                        {row.arrivalLabel}
                      </span>
                      <span
                        className={`text-right font-mono tabular-nums font-black text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.92)] ${
                          isCompact ? 'text-xs sm:text-sm' : 'text-lg sm:text-3xl'
                        }`}
                      >
                        {row.heightLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-right page / clock meta */}
        <div
          className={`bg-[#071c36]/82 border-t border-white/25 flex items-center justify-between font-mono text-slate-200 tabular-nums ${
            isCompact ? 'px-2 py-0.5 text-[8px] sm:text-[9px]' : 'px-5 py-1 text-[11px] sm:text-xs'
          }`}
        >
          <span className="truncate">
            {lang === 'jp'
              ? '気象庁発表 · 津波は繰り返し到達します'
              : 'Odhad 1. vlny · Vlny se mohou opakovat'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span>1 / 1</span>
            <span className="font-bold">{nowClock}</span>
          </div>
        </div>
      </div>

      {/* Bottom subtitle caption: centered in fullscreen mode, left-aligned clear of mini map in compact mode */}
      {subtitleText && (
        <div
          className={`absolute bottom-10 pointer-events-none z-20 ${
            isCompact
              ? 'left-3 sm:left-5 right-64 sm:right-80'
              : 'inset-x-4 sm:inset-x-10 flex justify-center'
          }`}
        >
          <div className="inline-flex max-w-[820px] bg-black/84 border border-white/25 px-3.5 py-1.5 rounded items-center gap-2.5 shadow-xl">
            <div className="flex items-end gap-[2px] h-3.5 w-4 shrink-0">
              {[0, 120, 240, 80].map((delay, i) => (
                <span
                  key={i}
                  className={`w-[3px] h-full rounded-xs bg-amber-400 ${
                    anchorSpeaking ? 'tv-voice-bar' : 'opacity-35 scale-y-[0.25]'
                  }`}
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
            <span className="text-xs sm:text-sm font-bold text-white leading-snug">
              {subtitleText}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
