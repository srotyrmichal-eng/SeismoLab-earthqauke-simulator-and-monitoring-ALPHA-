import React, { useEffect, useRef } from 'react';
import { drawCustomTsunamiStrokes, TsunamiDrawStroke } from '../sim/customTsunamiSlides';
import { buildProjection, projectLatLon } from '../sim/maps';
import { haversineKm } from '../sim/physics';
import { TsunamiAssessment, TsunamiLevel } from '../sim/tsunami';
import { RegionConfig } from '../sim/types';
import { WORLD_COUNTRIES } from '../sim/worldGeo';

interface MiniTsunamiOverlayProps {
  region: RegionConfig;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  assessment: TsunamiAssessment;
  lang: 'jp' | 'cz';
  customStrokes?: TsunamiDrawStroke[] | null;
}

function getMiniCoastalLevel(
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

/**
 * Transparent floating NHK-style mini tsunami warning overlay (zero blue box/background).
 * Appears directly over the TV studio / original camera after returning from the full-screen
 * tsunami warning & table, blinking with the exact same slow asymmetric cycle (1.35s ON / 0.55s OFF).
 */
export const MiniTsunamiOverlay: React.FC<MiniTsunamiOverlayProps> = ({
  region,
  epicenterLat,
  epicenterLon,
  magnitude,
  assessment,
  lang,
  customStrokes = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;

    const draw = (nowMs: number) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const w = 288;
        const h = 245;
        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          // 100% transparent background — no blue box!
          ctx.clearRect(0, 0, w, h);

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
                  bounds: { minLon: 128.8, maxLon: 146.4, minLat: 30.0, maxLat: 45.8 },
                },
                w,
                h,
                1,
                0,
                0
              )
            : buildProjection(region, w, h, 1, 0, 0);

          const cycleMs = nowMs % 1900;
          const blinkOn = cycleMs < 1350;
          const targets = isJapanFocus
            ? WORLD_COUNTRIES.filter((c) => c.isJapan)
            : WORLD_COUNTRIES;
          const coastalScale = !isJapanFocus && region.id === 'world' ? 3.5 : 1;

          // 1. Thick outer coastal warning glow stripes (when blink is ON)
          if (blinkOn) {
            if (customStrokes && customStrokes.length > 0) {
              drawCustomTsunamiStrokes(ctx, proj, customStrokes, { scaleFactor: 0.44 });
            } else if (!customStrokes) {
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              for (const c of targets) {
                for (const ring of c.rings) {
                  const pts = ring.points;
                  for (let i = 0; i < pts.length - 1; i++) {
                    const [lon1, lat1] = pts[i];
                    const [lon2, lat2] = pts[i + 1];
                    if (Math.abs(lon2 - lon1) > 150) continue;
                    const midLat = (lat1 + lat2) / 2;
                    const midLon = (lon1 + lon2) / 2;
                    const dist =
                      haversineKm(epicenterLat, epicenterLon, midLat, midLon) / coastalScale;
                    const segLevel = getMiniCoastalLevel(dist, magnitude, assessment.level);
                    if (segLevel === 'none') continue;

                    const p1 = projectLatLon(proj, lat1, lon1);
                    const p2 = projectLatLon(proj, lat2, lon2);
                    ctx.beginPath();
                    ctx.moveTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);

                    if (segLevel === 'major') {
                      ctx.strokeStyle = '#ec4899';
                      ctx.lineWidth = 10.5;
                      ctx.stroke();
                      ctx.strokeStyle = '#ffffff';
                      ctx.lineWidth = 4;
                      ctx.stroke();
                    } else if (segLevel === 'warning') {
                      ctx.strokeStyle = '#ef4444';
                      ctx.lineWidth = 8.4;
                      ctx.stroke();
                    } else if (segLevel === 'advisory') {
                      ctx.strokeStyle = '#facc15';
                      ctx.lineWidth = 6.8;
                      ctx.stroke();
                    }
                  }
                }
              }
            }
          }

          // 2. Crisp dark-outlined bright sage-green landmass silhouette
          ctx.lineJoin = 'round';
          for (const c of targets) {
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
              ctx.fillStyle = '#6ec83d';
              ctx.fill();
              ctx.strokeStyle = '#071207';
              ctx.lineWidth = 1.65;
              ctx.stroke();
            }
          }

          // 3. White-with-black-outline L-shaped bracket lines for Okinawa & Ogasawara (Japan view)
          if (isJapanFocus) {
            const sx = w / 178;
            const sy = h / 152;
            const drawBracket = (pts: [number, number][]) => {
              ctx.save();
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              pts.forEach(([bx, by], i) =>
                i === 0 ? ctx.moveTo(bx * sx, by * sy) : ctx.lineTo(bx * sx, by * sy)
              );
              ctx.strokeStyle = '#000000';
              ctx.lineWidth = 4.2;
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.restore();
            };

            // Okinawa bracket (top-left)
            drawBracket([
              [14, 72],
              [60, 72],
              [78, 54],
              [78, 12],
            ]);

            // Ogasawara bracket (bottom-right)
            drawBracket([
              [118, 146],
              [118, 114],
              [154, 114],
            ]);

            // Subtle Okinawa & Ogasawara island dots with optional blink
            const okiDots: [number, number][] = [
              [34, 52],
              [44, 42],
              [54, 30],
              [63, 19],
            ];
            for (const [dx, dy] of okiDots) {
              if (blinkOn && assessment.level === 'major') {
                ctx.beginPath();
                ctx.arc(dx * sx, dy * sy, 5.2, 0, Math.PI * 2);
                ctx.fillStyle = '#facc15';
                ctx.fill();
              }
              ctx.beginPath();
              ctx.arc(dx * sx, dy * sy, 2.7, 0, Math.PI * 2);
              ctx.fillStyle = '#6ec83d';
              ctx.fill();
              ctx.strokeStyle = '#071207';
              ctx.lineWidth = 1;
              ctx.stroke();
            }

            const ogDots: [number, number][] = [
              [130, 128],
              [130, 136],
            ];
            for (const [dx, dy] of ogDots) {
              if (blinkOn && assessment.level !== 'none') {
                ctx.beginPath();
                ctx.arc(dx * sx, dy * sy, 4.6, 0, Math.PI * 2);
                ctx.fillStyle = '#facc15';
                ctx.fill();
              }
              ctx.beginPath();
              ctx.arc(dx * sx, dy * sy, 2.3, 0, Math.PI * 2);
              ctx.fillStyle = '#6ec83d';
              ctx.fill();
              ctx.strokeStyle = '#071207';
              ctx.lineWidth = 1;
              ctx.stroke();
            }

            // Crisp outlined inset labels
            ctx.font = '900 14px "Plus Jakarta Sans", sans-serif';
            ctx.textAlign = 'left';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3.6;
            ctx.lineJoin = 'round';
            const okiTxt = lang === 'jp' ? '沖縄' : 'Okinawa';
            ctx.strokeText(okiTxt, 24 * sx, 62 * sy);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(okiTxt, 24 * sx, 62 * sy);

            const ogTxt = lang === 'jp' ? '小笠原' : 'Ogasawara';
            ctx.strokeText(ogTxt, 122 * sx, 134 * sy);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(ogTxt, 122 * sx, 134 * sy);
          }
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [region, epicenterLat, epicenterLon, magnitude, assessment.level, lang, customStrokes]);

  return (
    <div className="pointer-events-none flex items-start gap-1.5 select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
      <canvas ref={canvasRef} data-tv-canvas="mini-tsunami" className="w-[288px] h-[245px] block shrink-0" />

      {/* Transparent floating legend (JP vertical columns / CZ compact stacked labels) */}
      {lang === 'jp' ? (
        <div className="flex items-start gap-1.5 pt-10">
          <div className="flex flex-col items-center gap-0.5">
            <span className="w-6 h-4 border border-black bg-gradient-to-b from-white via-[#f472b6] to-[#db2777] shadow" />
            <span className="nhk-outline-text-sm writing-vertical-rl text-[12px] font-black text-white tracking-widest leading-none">
              大津波警報
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="w-6 h-4 border border-black bg-[#ef4444] shadow" />
            <span className="nhk-outline-text-sm writing-vertical-rl text-[12px] font-black text-white tracking-widest leading-none">
              津波警報
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5">
            <span className="w-6 h-4 border border-black bg-[#facc15] shadow" />
            <span className="nhk-outline-text-sm writing-vertical-rl text-[12px] font-black text-white tracking-widest leading-none">
              津波注意報
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 pt-10">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-3.5 border border-black bg-gradient-to-b from-white via-[#f472b6] to-[#db2777] shrink-0" />
            <span className="nhk-outline-text-sm text-[12px] font-black text-white leading-tight whitespace-nowrap">
              Velká tsunami
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-3.5 border border-black bg-[#ef4444] shrink-0" />
            <span className="nhk-outline-text-sm text-[12px] font-black text-white leading-tight whitespace-nowrap">
              Varování tsunami
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-3.5 border border-black bg-[#facc15] shrink-0" />
            <span className="nhk-outline-text-sm text-[12px] font-black text-white leading-tight whitespace-nowrap">
              Upozornění tsunami
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
