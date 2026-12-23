import React, { useEffect, useRef } from 'react';
import {
  estimateCountryIntensity,
  estimatePrefectureIntensity,
  JAPAN_PREFECTURES,
  JapanPrefecture,
} from '../sim/japanPrefectures';
import { projectLatLon, ProjectionViewport } from '../sim/maps';
import { RegionConfig } from '../sim/types';
import { CountryFeature, WORLD_COUNTRIES, WORLD_INTERNAL_BORDERS } from '../sim/worldGeo';

interface TVMiniMapCanvasProps {
  region: RegionConfig;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  depthKm: number;
  elapsedSec: number;
  showWaves?: boolean;
}

function traceCountryRings(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  country: CountryFeature
) {
  ctx.beginPath();
  for (const r of country.rings) {
    let prevLon = r.points[0][0];
    for (let i = 0; i < r.points.length; i++) {
      const [lon, lat] = r.points[i];
      const p = projectLatLon(proj, lat, lon);
      if (i === 0 || Math.abs(lon - prevLon) > 150) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
      prevLon = lon;
    }
    ctx.closePath();
  }
}

function tracePrefectureRings(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  pref: JapanPrefecture
) {
  ctx.beginPath();
  for (const ring of pref.rings) {
    for (let i = 0; i < ring.length; i++) {
      const [lon, lat] = ring[i];
      const p = projectLatLon(proj, lat, lon);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
  }
}

/**
 * Authentic NHK/JMA EEW mini-map:
 * - Zero circular radar blobs, zero orange/red gradients.
 * - Pure solid yellow (#fde047) fill on every ENTIRE Japanese prefecture (real 47-prefecture
 *   polygons) or country whose expected shaking intensity is >= 4.0 (Shindo/MMI 4+).
 * - Neutral grey (#8a908d) for unaffected prefectures/countries with crisp thin dark borders.
 */
export const TVMiniMapCanvas: React.FC<TVMiniMapCanvasProps> = ({
  region,
  epicenterLat,
  epicenterLon,
  magnitude,
  depthKm,
  elapsedSec,
  showWaves = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 220;
    const h = 156;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Classic NHK slate-blue sea
    ctx.fillStyle = '#53628a';
    ctx.fillRect(0, 0, w, h);

    // Detect Japan-area epicenters even when created from the World map
    const isJapanFocus =
      (region.id === 'japan' && epicenterLon >= 129.0) ||
      (region.id === 'world' &&
        epicenterLat >= 29.5 &&
        epicenterLat <= 46.5 &&
        epicenterLon >= 129.0 &&
        epicenterLon <= 147.5);

    const WARN_THRESHOLD_MMI = 4.0;

    // Frame dynamically around warned prefectures in Japan or around epicenter elsewhere
    let centerLat = Math.max(-72, Math.min(72, epicenterLat));
    let centerLon = epicenterLon;
    let latSpan = isJapanFocus
      ? Math.max(4.6, Math.min(13.8, 4.4 + Math.max(0, magnitude - 4.8) * 1.4))
      : region.id === 'world'
        ? Math.max(12.0, Math.min(54, 10.5 + Math.max(0, magnitude - 4.8) * 6.0))
        : Math.max(5.5, Math.min(16.0, 5.0 + Math.max(0, magnitude - 4.2) * 1.7));

    if (isJapanFocus) {
      const warned = JAPAN_PREFECTURES.filter(
        (p) =>
          estimatePrefectureIntensity(p, epicenterLat, epicenterLon, magnitude, depthKm) >=
          WARN_THRESHOLD_MMI
      );
      if (warned.length > 0) {
        let minLat = epicenterLat;
        let maxLat = epicenterLat;
        let minLon = epicenterLon;
        let maxLon = epicenterLon;
        for (const p of warned) {
          if (p.minLat < minLat) minLat = p.minLat;
          if (p.maxLat > maxLat) maxLat = p.maxLat;
          if (p.minLon < minLon) minLon = p.minLon;
          if (p.maxLon > maxLon) maxLon = p.maxLon;
        }
        centerLat = (minLat + maxLat) / 2;
        centerLon = (minLon + maxLon) / 2;
        const padLat = Math.max(1.4, (maxLat - minLat) * 0.28);
        const rawSpanLat = maxLat - minLat + padLat * 2;
        const cos = Math.max(0.4, Math.cos((centerLat * Math.PI) / 180));
        const rawSpanLonAsLat = ((maxLon - minLon) * cos * h) / w + padLat * 2;
        latSpan = Math.max(4.6, Math.min(16.5, Math.max(rawSpanLat, rawSpanLonAsLat)));
      }
    }

    const cosLat = Math.max(0.28, Math.cos((centerLat * Math.PI) / 180));
    const scale = (h * 0.96) / latSpan;

    const proj: ProjectionViewport = {
      width: w,
      height: h,
      scale,
      centerLon,
      centerLat,
      cosLat,
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
    };

    const halfLonDeg = (w / 2 / (scale * cosLat)) * 1.35;
    const halfLatDeg = (h / 2 / scale) * 1.35;
    const visibleCountries = WORLD_COUNTRIES.filter(
      (c) =>
        c.maxLat >= centerLat - halfLatDeg &&
        c.minLat <= centerLat + halfLatDeg &&
        c.maxLon >= centerLon - halfLonDeg &&
        c.minLon <= centerLon + halfLonDeg
    );

    if (isJapanFocus) {
      // 1. Draw neighboring countries (Korea / Russia / China) in neutral muted grey
      const neighbors = visibleCountries.filter((c) => !c.isJapan);
      for (const c of neighbors) {
        traceCountryRings(ctx, proj, c);
        ctx.fillStyle = '#6f7775';
        ctx.fill();
        ctx.strokeStyle = '#1f2937';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }

      // 2. Draw ALL 47 real Japanese prefectures: entire prefecture solid yellow if intensity >= 4.0!
      for (const pref of JAPAN_PREFECTURES) {
        if (
          pref.maxLat < centerLat - halfLatDeg ||
          pref.minLat > centerLat + halfLatDeg ||
          pref.maxLon < centerLon - halfLonDeg ||
          pref.minLon > centerLon + halfLonDeg
        ) {
          continue;
        }
        const mmi = estimatePrefectureIntensity(pref, epicenterLat, epicenterLon, magnitude, depthKm);
        const isWarned = mmi >= WARN_THRESHOLD_MMI;
        tracePrefectureRings(ctx, proj, pref);
        ctx.fillStyle = isWarned ? '#fde047' : '#8a918e';
        ctx.fill();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    } else {
      // Europe / World view: highlight ENTIRE country polygon solid yellow if intensity >= 4.0!
      for (const c of visibleCountries) {
        const mmi = estimateCountryIntensity(c, epicenterLat, epicenterLon, magnitude, depthKm);
        const isWarned = mmi >= WARN_THRESHOLD_MMI;
        traceCountryRings(ctx, proj, c);
        ctx.fillStyle = isWarned ? '#fde047' : '#858d8a';
        ctx.fill();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Re-stroke shared internal borders crisply on top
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
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }

    // 3. Bare red X epicenter marker (no white circle halo, no wave rings)
    const epi = projectLatLon(proj, epicenterLat, epicenterLon);
    ctx.save();
    ctx.translate(epi.x, epi.y);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-6.5, -6.5);
    ctx.lineTo(6.5, 6.5);
    ctx.moveTo(6.5, -6.5);
    ctx.lineTo(-6.5, 6.5);
    ctx.stroke();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-6.5, -6.5);
    ctx.lineTo(6.5, 6.5);
    ctx.moveTo(6.5, -6.5);
    ctx.lineTo(-6.5, 6.5);
    ctx.stroke();
    ctx.restore();
  }, [region, epicenterLat, epicenterLon, magnitude, depthKm, elapsedSec, showWaves]);

  return <canvas ref={canvasRef} data-tv-canvas="minimap" className="w-[220px] h-[156px] block" />;
};
