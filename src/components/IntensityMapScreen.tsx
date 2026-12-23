import React, { useEffect, useMemo, useRef } from 'react';
import { buildProjection, projectLatLon } from '../sim/maps';
import { haversineKm } from '../sim/physics';
import { getStationDisplayName } from '../sim/tsunami';
import { RegionConfig } from '../sim/types';
import { WORLD_COUNTRIES, WORLD_INTERNAL_BORDERS } from '../sim/worldGeo';

export interface ShindoTierInfo {
  key: string;
  labelCz: string;
  labelJp: string;
  rank: number;
  bg: string;
  text: string;
  border: string;
}

export const SHINDO_TIERS: ShindoTierInfo[] = [
  { key: '7', labelCz: '7', labelJp: '7', rank: 9, bg: '#9333ea', text: '#ffffff', border: '#f5d0fe' },
  { key: '6+', labelCz: '6+', labelJp: '6強', rank: 8, bg: '#991b1b', text: '#ffffff', border: '#fecaca' },
  { key: '6-', labelCz: '6-', labelJp: '6弱', rank: 7, bg: '#ef4444', text: '#ffffff', border: '#fee2e2' },
  { key: '5+', labelCz: '5+', labelJp: '5強', rank: 6, bg: '#ea580c', text: '#ffffff', border: '#fed7aa' },
  { key: '5-', labelCz: '5-', labelJp: '5弱', rank: 5, bg: '#f59e0b', text: '#0f172a', border: '#fef3c7' },
  { key: '4', labelCz: '4', labelJp: '4', rank: 4, bg: '#facc15', text: '#0f172a', border: '#fef9c3' },
  { key: '3', labelCz: '3', labelJp: '3', rank: 3, bg: '#22c55e', text: '#052e16', border: '#dcfce7' },
  { key: '2', labelCz: '2', labelJp: '2', rank: 2, bg: '#38bdf8', text: '#082f49', border: '#e0f2fe' },
  { key: '1', labelCz: '1', labelJp: '1', rank: 1, bg: '#cbd5e1', text: '#0f172a', border: '#f8fafc' },
];

export function mmiToShindoKey(mmi: number): string {
  if (mmi < 2.0) return '1';
  if (mmi < 3.0) return '2';
  if (mmi < 4.0) return '3';
  if (mmi < 5.0) return '4';
  if (mmi < 6.0) return '5-';
  if (mmi < 7.0) return '5+';
  if (mmi < 8.0) return '6-';
  if (mmi < 9.0) return '6+';
  return '7';
}

export function getShindoTier(key: string): ShindoTierInfo {
  return SHINDO_TIERS.find((t) => t.key === key) || SHINDO_TIERS[SHINDO_TIERS.length - 1];
}

export interface RankedStationIntensity {
  station: { id: string; name: string; lat: number; lon: number };
  distKm: number;
  pga: number;
  mmi: number;
  shindoKey: string;
  tier: ShindoTierInfo;
}

interface IntensityMapScreenProps {
  region: RegionConfig;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  depthKm: number;
  maxMmi: number;
  rankedStations: RankedStationIntensity[];
  lang: 'jp' | 'cz';
  epicenterLabel: string;
  subtitleText?: string;
  anchorSpeaking?: boolean;
}

export const IntensityMapScreen: React.FC<IntensityMapScreenProps> = ({
  region,
  epicenterLat,
  epicenterLon,
  magnitude,
  depthKm,
  maxMmi,
  rankedStations,
  lang,
  epicenterLabel,
  subtitleText,
  anchorSpeaking = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const groupedAreas = useMemo(() => {
    const map = new Map<string, { tier: ShindoTierInfo; names: string[] }>();
    for (const r of rankedStations) {
      let bucket = map.get(r.shindoKey);
      if (!bucket) {
        bucket = { tier: r.tier, names: [] };
        map.set(r.shindoKey, bucket);
      }
      const displayName = getStationDisplayName(r.station.id, r.station.name, lang);
      if (!bucket.names.includes(displayName)) {
        bucket.names.push(displayName);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.tier.rank - a.tier.rank);
  }, [rankedStations, lang]);

  const maxTier = getShindoTier(mmiToShindoKey(maxMmi));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#0f346b');
      bgGrad.addColorStop(1, '#1954a6');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const isJapanFocus =
        (region.id === 'japan' && epicenterLon >= 129.0) ||
        (region.id === 'world' &&
          epicenterLat >= 29.5 &&
          epicenterLat <= 46.5 &&
          epicenterLon >= 129.0 &&
          epicenterLon <= 147.5);

      const proj = isJapanFocus
        ? buildProjection(
            {
              ...region,
              id: 'japan',
              bounds: { minLon: 129.0, maxLon: 146.5, minLat: 30.2, maxLat: 45.8 },
            },
            w,
            h,
            1,
            0,
            0
          )
        : buildProjection(region, w, h, 1, 0, 0);

      const traceCountriesList = (list: typeof WORLD_COUNTRIES) => {
        ctx.beginPath();
        for (const c of list) {
          for (const ring of c.rings) {
            let prevLon = ring.points[0][0];
            for (let i = 0; i < ring.points.length; i++) {
              const [lon, lat] = ring.points[i];
              const p = projectLatLon(proj, lat, lon);
              if (i === 0 || Math.abs(lon - prevLon) > 150) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
              prevLon = lon;
            }
            ctx.closePath();
          }
        }
      };

      const japanCountries = WORLD_COUNTRIES.filter((c) => c.isJapan);
      const otherCountries = WORLD_COUNTRIES.filter((c) => !c.isJapan);

      if (isJapanFocus) {
        traceCountriesList(otherCountries);
        ctx.fillStyle = '#4f644d';
        ctx.fill();

        traceCountriesList(japanCountries);
        ctx.fillStyle = '#739864';
        ctx.fill();
      } else {
        traceCountriesList(WORLD_COUNTRIES);
        ctx.fillStyle = '#6c8f5e';
        ctx.fill();
      }

      ctx.save();
      traceCountriesList(isJapanFocus ? japanCountries : WORLD_COUNTRIES);
      ctx.clip();

      const paintOrder = [...rankedStations].sort((a, b) => a.tier.rank - b.tier.rank);
      for (const r of paintOrder) {
        const p = projectLatLon(proj, r.station.lat, r.station.lon);
        const radiusPx = isJapanFocus ? 34 : region.id === 'world' ? 48 : 44;
        const grad = ctx.createRadialGradient(p.x, p.y, 3, p.x, p.y, radiusPx);
        grad.addColorStop(0, r.tier.bg);
        grad.addColorStop(0.55, r.tier.bg + 'd0');
        grad.addColorStop(1, r.tier.bg + '00');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radiusPx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      traceCountriesList(WORLD_COUNTRIES);
      ctx.strokeStyle = '#15251a';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.beginPath();
      for (const line of WORLD_INTERNAL_BORDERS.lines) {
        let prevLon = line[0][0];
        for (let i = 0; i < line.length; i++) {
          const [lon, lat] = line[i];
          const p = projectLatLon(proj, lat, lon);
          if (i === 0 || Math.abs(lon - prevLon) > 150) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
          prevLon = lon;
        }
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      const epi = projectLatLon(proj, epicenterLat, epicenterLon);
      ctx.save();
      ctx.translate(epi.x, epi.y);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-7.5, -7.5);
      ctx.lineTo(7.5, 7.5);
      ctx.moveTo(7.5, -7.5);
      ctx.lineTo(-7.5, 7.5);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-7.5, -7.5);
      ctx.lineTo(7.5, 7.5);
      ctx.moveTo(7.5, -7.5);
      ctx.lineTo(-7.5, 7.5);
      ctx.stroke();
      ctx.restore();

      const badgeOrder = [...rankedStations].sort(
        (a, b) => b.tier.rank - a.tier.rank || a.distKm - b.distKm
      );
      const placed: { x: number; y: number }[] = [];
      const minGap = region.id === 'world' ? 24 : 27;

      for (const r of badgeOrder) {
        const p = projectLatLon(proj, r.station.lat, r.station.lon);
        if (p.x < 16 || p.x > w - 16 || p.y < 16 || p.y > h - 16) continue;
        const distToEpi = Math.hypot(p.x - epi.x, p.y - epi.y);
        if (distToEpi < 18) continue;
        if (placed.some((other) => Math.hypot(p.x - other.x, p.y - other.y) < minGap)) {
          continue;
        }
        placed.push({ x: p.x, y: p.y });

        const label = lang === 'jp' ? r.tier.labelJp : r.tier.labelCz;
        const bw = label.length > 1 ? 26 : 21;
        const bh = 21;

        ctx.save();
        ctx.fillStyle = r.tier.bg;
        ctx.strokeStyle = r.tier.border;
        ctx.lineWidth = 1.8;
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.roundRect(p.x - bw / 2, p.y - bh / 2, bw, bh, 4);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.stroke();

        ctx.font = '900 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = r.tier.text;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, p.y + 0.5);
        ctx.restore();
      }
    };

    draw();
    window.addEventListener('resize', draw);
    return () => window.removeEventListener('resize', draw);
  }, [region, epicenterLat, epicenterLon, rankedStations, lang]);

  const farthest = rankedStations[rankedStations.length - 1];
  const farthestLabel = farthest
    ? `${getStationDisplayName(farthest.station.id, farthest.station.name, lang)}: ${
        lang === 'jp' ? farthest.tier.labelJp : farthest.tier.labelCz
      }`
    : '';
  const nearest = rankedStations[0];
  const nearestDistKm = nearest
    ? Math.round(haversineKm(epicenterLat, epicenterLon, nearest.station.lat, nearest.station.lon))
    : 0;

  return (
    <div className="relative w-full h-full bg-[#0e3268] overflow-hidden flex flex-col">
      <div className="h-12 shrink-0 bg-gradient-to-r from-[#0a1c3b] via-[#123978] to-[#0a1c3b] border-b-2 border-[#e2e8f0]/80 px-4 pl-28 flex items-center justify-between gap-3 z-10">
        <div className="min-w-0 flex items-center gap-3">
          <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-black tracking-wide shrink-0">
            {lang === 'jp' ? '震度分布' : 'MAPA INTENZITY'}
          </span>
          <span className="text-sm sm:text-lg font-black text-white truncate">
            {lang === 'jp'
              ? `${epicenterLabel} · M${magnitude.toFixed(1)} · 深さ${depthKm}km`
              : `${epicenterLabel} · Mw ${magnitude.toFixed(1)} · ${depthKm} km`}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold text-slate-200 hidden sm:inline">
            {lang === 'jp' ? '最大震度' : 'Max.'}
          </span>
          <span
            className="px-2.5 py-0.5 rounded font-black text-base sm:text-xl border-2 leading-tight tabular-nums"
            style={{
              backgroundColor: maxTier.bg,
              color: maxTier.text,
              borderColor: maxTier.border,
            }}
          >
            {lang === 'jp' ? maxTier.labelJp : maxTier.labelCz}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex pb-8">
        <div className="flex-1 min-w-0 relative">
          <canvas ref={canvasRef} data-tv-canvas="intensity" className="w-full h-full block" />
          <div className="absolute top-2.5 left-3 bg-black/72 border border-white/25 rounded px-2.5 py-1 text-[10px] sm:text-[11px] font-bold text-white flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
            <span>
              {lang === 'jp'
                ? `震源（最寄り約${nearestDistKm}km）`
                : `Epicentrum (nejbližší oblast ~${nearestDistKm} km)`}
            </span>
          </div>
          {farthest && (
            <div className="absolute top-2.5 right-3 bg-black/72 border border-white/25 rounded px-2.5 py-1 text-[10px] sm:text-[11px] font-semibold text-slate-100 hidden md:block">
              {lang === 'jp' ? `遠方地域 ${farthestLabel}` : `Okrajové oblasti: ${farthestLabel}`}
            </div>
          )}
        </div>

        <aside className="w-[215px] sm:w-[270px] shrink-0 bg-[#081529]/95 border-l-2 border-white/40 flex flex-col overflow-hidden">
          <div className="px-3 py-1.5 bg-[#0f2952] border-b border-white/20 flex items-center justify-between">
            <span className="text-[11px] font-extrabold text-amber-300 tracking-wide">
              {lang === 'jp' ? '地域ごとの震度' : 'OBLASTI PODLE INTENZITY'}
            </span>
            <span className="text-[10px] font-bold text-slate-300 tabular-nums">1–7</span>
          </div>

          <div className="flex-1 overflow-y-auto seismo-scroll divide-y divide-white/10">
            {groupedAreas.map(({ tier, names }) => (
              <div key={tier.key} className="flex items-stretch">
                <div
                  className="w-11 shrink-0 flex items-center justify-center font-black text-base sm:text-lg border-r border-black/25 tabular-nums"
                  style={{ backgroundColor: tier.bg, color: tier.text }}
                >
                  {lang === 'jp' ? tier.labelJp : tier.labelCz}
                </div>
                <div className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-white leading-snug flex items-center">
                  <span className="break-words">{names.join(lang === 'jp' ? '・' : ', ')}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="px-2 py-1.5 bg-[#061020] border-t border-white/20 flex items-center justify-between gap-0.5 shrink-0">
            {['1', '2', '3', '4', '5-', '5+', '6-', '6+', '7'].map((k) => {
              const t = getShindoTier(k);
              return (
                <span
                  key={k}
                  className="flex-1 text-center rounded-xs py-0.5 text-[9px] font-black tabular-nums leading-none"
                  style={{ backgroundColor: t.bg, color: t.text }}
                >
                  {lang === 'jp' ? t.labelJp : t.labelCz}
                </span>
              );
            })}
          </div>
        </aside>
      </div>

      {subtitleText && (
        <div className="absolute bottom-10 left-4 right-[230px] sm:right-[286px] flex justify-center pointer-events-none z-20">
          <div className="max-w-[820px] bg-black/84 border border-white/25 px-4 py-1.5 rounded flex items-center gap-3 shadow-xl">
            <div className="flex items-end gap-[2px] h-3.5 w-4 shrink-0">
              {[0, 120, 240, 80].map((delay, i) => (
                <span
                  key={i}
                  className={`w-[3px] h-full rounded-xs bg-sky-400 ${
                    anchorSpeaking ? 'tv-voice-bar' : 'opacity-35 scale-y-[0.25]'
                  }`}
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
            </div>
            <span className="text-xs sm:text-sm font-semibold text-white leading-snug">
              {subtitleText}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
