import React, { useEffect, useRef } from 'react';
import { drawCustomTsunamiStrokes, TsunamiDrawStroke } from '../sim/customTsunamiSlides';
import { buildProjection, projectLatLon } from '../sim/maps';
import { haversineKm } from '../sim/physics';
import { TsunamiAssessment, TsunamiLevel } from '../sim/tsunami';
import { RegionConfig } from '../sim/types';
import { WORLD_COUNTRIES, WORLD_INTERNAL_BORDERS } from '../sim/worldGeo';

interface TsunamiWarningMapProps {
  region: RegionConfig;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  depthKm: number;
  assessment: TsunamiAssessment;
  lang: 'jp' | 'cz';
  epicenterLabel: string;
  subtitleText?: string;
  anchorSpeaking?: boolean;
  updateVersion?: number;
  customStrokes?: TsunamiDrawStroke[] | null;
}

function getCoastalSegmentLevel(
  distKm: number,
  magnitude: number,
  overall: TsunamiLevel
): TsunamiLevel {
  if (overall === 'none') return 'none';
  const reachFactor = Math.max(0.55, (magnitude - 5.2) / 3.8);
  const majorDist = 220 * reachFactor;
  const warnDist = 470 * reachFactor;
  const advDist = 860 * reachFactor;

  if (overall === 'major') {
    if (distKm <= majorDist) return 'major';
    if (distKm <= warnDist) return 'warning';
    if (distKm <= advDist) return 'advisory';
    return 'none';
  }
  if (overall === 'warning') {
    if (distKm <= warnDist * 0.72) return 'warning';
    if (distKm <= advDist * 0.85) return 'advisory';
    return 'none';
  }
  if (overall === 'advisory') {
    if (distKm <= warnDist * 0.65) return 'advisory';
    return 'none';
  }
  return 'none';
}

export const TsunamiWarningMap: React.FC<TsunamiWarningMapProps> = ({
  region,
  epicenterLat,
  epicenterLon,
  magnitude,
  assessment,
  lang,
  epicenterLabel,
  subtitleText,
  anchorSpeaking = false,
  updateVersion = 0,
  customStrokes = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const draw = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(200, Math.floor(rect.width));
        const h = Math.max(120, Math.floor(rect.height));

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // Iconic NHK royal blue ocean
          ctx.fillStyle = '#1b5fc5';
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

          // Slower asymmetric blink: colors stay ON longer (1.35s) than OFF (0.55s)
          const cycleMs = nowMs % 1900;
          const blinkOn = cycleMs < 1350;
          const japanCoastOnly = isJapanFocus && epicenterLon >= 131.5;

          if (blinkOn) {
            if (customStrokes && customStrokes.length > 0) {
              drawCustomTsunamiStrokes(ctx, proj, customStrokes);
            } else if (!customStrokes) {
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              const coastalScale = !isJapanFocus && region.id === 'world' ? 3.5 : 1;

              for (const c of WORLD_COUNTRIES) {
                if (japanCoastOnly && !c.isJapan) continue;
                for (const ring of c.rings) {
                  const pts = ring.points;
                  for (let i = 0; i < pts.length - 1; i++) {
                    const [lon1, lat1] = pts[i];
                    const [lon2, lat2] = pts[i + 1];
                    if (Math.abs(lon2 - lon1) > 150) continue;
                    const midLat = (lat1 + lat2) / 2;
                    const midLon = (lon1 + lon2) / 2;
                    const dist = haversineKm(epicenterLat, epicenterLon, midLat, midLon) / coastalScale;
                    const segLevel = getCoastalSegmentLevel(dist, magnitude, assessment.level);
                    if (segLevel === 'none') continue;

                    const p1 = projectLatLon(proj, lat1, lon1);
                    const p2 = projectLatLon(proj, lat2, lon2);
                    if (
                      (p1.x < -20 && p2.x < -20) ||
                      (p1.x > w + 20 && p2.x > w + 20) ||
                      (p1.y < -20 && p2.y < -20) ||
                      (p1.y > h + 20 && p2.y > h + 20)
                    ) {
                      continue;
                    }

                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);

                    if (segLevel === 'major') {
                      ctx.strokeStyle = '#ec4899';
                      ctx.lineWidth = 14;
                      ctx.stroke();
                      ctx.strokeStyle = '#ffffff';
                      ctx.lineWidth = 5;
                      ctx.stroke();
                    } else if (segLevel === 'warning') {
                      ctx.strokeStyle = '#ef4444';
                      ctx.lineWidth = 11;
                      ctx.stroke();
                    } else if (segLevel === 'advisory') {
                      ctx.strokeStyle = '#facc15';
                      ctx.lineWidth = 9;
                      ctx.stroke();
                    }
                  }
                }
              }
            }
          }

          // Sage green real 1:50m landmasses
          for (const c of WORLD_COUNTRIES) {
            for (const ring of c.rings) {
              const pts = ring.points;
              if (pts.length < 3) continue;
              ctx.beginPath();
              let prevLon = pts[0][0];
              for (let i = 0; i < pts.length; i++) {
                const [lon, lat] = pts[i];
                const p = projectLatLon(proj, lat, lon);
                if (i === 0 || Math.abs(lon - prevLon) > 150) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
                prevLon = lon;
              }
              ctx.closePath();
              ctx.fillStyle = '#80ac68';
              ctx.fill();
              ctx.strokeStyle = '#1d2d1d';
              ctx.lineWidth = 0.9;
              ctx.stroke();
            }
          }

          // Country borders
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
          ctx.strokeStyle = '#1d2d1d';
          ctx.lineWidth = 0.75;
          ctx.stroke();

          const epi = projectLatLon(proj, epicenterLat, epicenterLon);

          // Epicenter X (no rings, no white circle halo)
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

          if (isJapanFocus) {
            drawInsetBox(
              ctx,
              w * 0.16,
              h * 0.13,
              130,
              110,
              lang === 'jp' ? '沖縄' : 'Okinawa',
              blinkOn && assessment.level === 'major' ? '#facc15' : undefined
            );
            drawInsetBox(
              ctx,
              w * 0.66,
              h * 0.51,
              96,
              84,
              lang === 'jp' ? '小笠原' : 'Ogasawara',
              blinkOn && assessment.level !== 'none' ? '#facc15' : undefined
            );
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [region, epicenterLat, epicenterLon, magnitude, assessment.level, lang, customStrokes]);

  return (
    <div className="relative w-full h-full bg-[#1b5fc5] overflow-hidden">
      <canvas ref={canvasRef} data-tv-canvas="tsunami" className="w-full h-full block" />

      <div className="absolute top-3 right-3 flex items-center gap-2">
        {updateVersion > 0 && (
          <span className="px-2 py-0.5 rounded bg-black/82 text-[#fef08a] border border-white/50 text-[10px] sm:text-xs font-black tracking-wider shadow">
            {lang === 'jp' ? `更新 ${updateVersion}` : `UPGRADE ${updateVersion}`}
          </span>
        )}
        <div className="bg-black/72 border border-white/30 px-3 py-1 rounded text-xs font-bold text-white shadow">
          {lang === 'jp'
            ? `震源: ${epicenterLabel} · M${magnitude.toFixed(1)}`
            : `Epicentrum: ${epicenterLabel} · Mw ${magnitude.toFixed(1)}`}
        </div>
      </div>

      <div className="absolute bottom-11 right-4 bg-black/82 border border-white/40 rounded px-3 py-2 space-y-1.5 text-xs font-bold text-white shadow-xl">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-7 h-3.5 rounded-xs border border-white bg-gradient-to-b from-white via-[#f472b6] to-[#db2777]" />
          <span>{lang === 'jp' ? '大津波警報' : 'Velká tsunami'}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-7 h-3.5 rounded-xs border border-white/40 bg-[#ef4444]" />
          <span>{lang === 'jp' ? '津波警報' : 'Varování tsunami'}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-7 h-3.5 rounded-xs border border-white/40 bg-[#facc15]" />
          <span>{lang === 'jp' ? '津波注意報' : 'Upozornění tsunami'}</span>
        </div>
      </div>

      {subtitleText && (
        <div className="absolute bottom-11 inset-x-4 sm:inset-x-44 flex justify-center pointer-events-none z-20">
          <div className="max-w-[760px] bg-black/86 border-2 border-white/35 px-4 py-2 rounded flex items-center gap-3 shadow-2xl">
            <div className="flex items-end gap-[2px] h-3.5 w-4 shrink-0">
              {[0, 120, 240, 80].map((delay, i) => (
                <span
                  key={i}
                  className={`w-[3px] h-full rounded-xs bg-red-400 ${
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

function drawInsetBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  dotColor?: string
): void {
  ctx.save();
  ctx.fillStyle = '#1854b0';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);

  const dots = [
    [0.38, 0.36],
    [0.48, 0.28],
    [0.58, 0.22],
    [0.28, 0.56],
  ];
  for (const [fx, fy] of dots) {
    if (dotColor) {
      ctx.beginPath();
      ctx.arc(x + w * fx, y + h * fy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x + w * fx, y + h * fy, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#80ac68';
    ctx.fill();
  }

  ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w * 0.52, y + h - 14);
  ctx.restore();
}
