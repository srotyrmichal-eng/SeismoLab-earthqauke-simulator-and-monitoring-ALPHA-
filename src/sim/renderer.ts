import {
  buildProjection,
  kmToPixelsAt,
  projectLatLon,
  ProjectionViewport,
} from './maps';
import { getLiveMagColor, LiveEarthquake } from './liveQuakes';
import {
  getFeltRadiusKm,
  getMmiColor,
  getSurfaceWaveRadiusKm,
  haversineKm,
  mmiToRoman,
} from './physics';
import { REAL_FDSN_STATIONS, RealFdsnStation } from './realStations';
import {
  CameraState,
  EarthquakeEvent,
  LatLon,
  RegionConfig,
  StationLiveReading,
} from './types';
import {
  GLOBAL_TECTONIC_PLATES,
  WORLD_CITIES,
  WORLD_COASTLINES,
  WORLD_COUNTRIES,
  WORLD_INTERNAL_BORDERS,
} from './worldGeo';

export interface RenderFrameInput {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  region: RegionConfig;
  camera: CameraState;
  events: EarthquakeEvent[];
  readingsById: Map<string, StationLiveReading>;
  selectedEpicenter: LatLon;
  selectedMagnitude: number;
  selectedDepthKm: number;
  targetStationId: string;
  hoveredStationId: string | null;
  hoverLatLon: LatLon | null;
  showFaults: boolean;
  showStationLabels: boolean;
  showFeltPreview: boolean;
  showRealRadars?: boolean;
  showCities?: boolean;
  showCountryBorders?: boolean;
  shakeOffsetX: number;
  shakeOffsetY: number;
  timeSec: number;
  isTitleMode: boolean;
  // Live Real-World Earthquake mode overlays
  isLiveMode?: boolean;
  liveQuakes?: LiveEarthquake[];
  selectedLiveQuakeId?: string | null;
  hoveredLiveQuakeId?: string | null;
  nowMs?: number;
}

const COUNTRY_SHADES = ['#182433', '#1d2b3d', '#15202e', '#203044'];

// Persistent offscreen static base-map cache so 241 countries, coastlines, borders, plates & labels
// blit in ~0.3ms instead of re-projecting 100k+ vertices every single animation frame.
let baseCacheCanvas: HTMLCanvasElement | null = null;
let baseCacheKey = '';
let cachedLiveInput: LiveEarthquake[] | null = null;
let cachedLiveSorted: LiveEarthquake[] = [];
let cachedDpr = 1;

function getSortedLiveQuakes(quakes: LiveEarthquake[]): LiveEarthquake[] {
  if (quakes === cachedLiveInput) return cachedLiveSorted;
  cachedLiveInput = quakes;
  cachedLiveSorted = [...quakes].sort((a, b) => a.timeMs - b.timeMs);
  return cachedLiveSorted;
}

function getBaseCacheCanvas(width: number, height: number, dpr: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!baseCacheCanvas) {
    baseCacheCanvas = document.createElement('canvas');
  }
  const tw = Math.max(1, Math.floor(width * dpr));
  const th = Math.max(1, Math.floor(height * dpr));
  if (baseCacheCanvas.width !== tw || baseCacheCanvas.height !== th) {
    baseCacheCanvas.width = tw;
    baseCacheCanvas.height = th;
    baseCacheKey = '';
  }
  return baseCacheCanvas;
}

function getVisibleLonLatBounds(proj: ProjectionViewport): {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
} {
  const halfLon = (proj.width / 2 + Math.abs(proj.offsetX) + 40) / (proj.cosLat * proj.scale);
  const halfLat = (proj.height / 2 + Math.abs(proj.offsetY) + 40) / proj.scale;
  return {
    minLon: proj.centerLon - proj.offsetX / (proj.cosLat * proj.scale) - halfLon,
    maxLon: proj.centerLon - proj.offsetX / (proj.cosLat * proj.scale) + halfLon,
    minLat: proj.centerLat + proj.offsetY / proj.scale - halfLat,
    maxLat: proj.centerLat + proj.offsetY / proj.scale + halfLat,
  };
}

function getNetworkColor(net: string): string {
  switch (net) {
    case 'CZ':
      return '#38bdf8'; // bright sky for real Czech stations
    case 'JP':
      return '#fb7185'; // coral rose for real Japanese stations
    case 'IU':
    case 'II':
      return '#34d399'; // emerald for Global Seismographic Network
    case 'GE':
      return '#a78bfa'; // violet for GEOFON Europe/Global
    case 'G':
      return '#facc15'; // gold for GEOSCOPE
    default:
      return '#94a3b8';
  }
}

export function renderSeismoMap(input: RenderFrameInput): ProjectionViewport {
  const {
    ctx,
    width,
    height,
    region,
    camera,
    events,
    readingsById,
    selectedEpicenter,
    selectedMagnitude,
    selectedDepthKm,
    targetStationId,
    hoveredStationId,
    hoverLatLon,
    showFaults,
    showStationLabels,
    showFeltPreview,
    showRealRadars = true,
    showCities = true,
    showCountryBorders = true,
    shakeOffsetX,
    shakeOffsetY,
    timeSec,
    isTitleMode,
    isLiveMode = false,
    liveQuakes = [],
    selectedLiveQuakeId = null,
    hoveredLiveQuakeId = null,
    nowMs = Date.now(),
  } = input;

  const proj = buildProjection(region, width, height, camera.zoom, camera.offsetX, camera.offsetY);
  const vis = getVisibleLonLatBounds(proj);
  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  if (dpr !== cachedDpr) {
    cachedDpr = dpr;
    baseCacheKey = '';
  }

  // Build static base-layer cache key (intentionally excludes shake, timeSec, waves, hover & live quakes)
  const nextCacheKey = [
    width,
    height,
    dpr,
    region.id,
    camera.zoom.toFixed(4),
    camera.offsetX.toFixed(1),
    camera.offsetY.toFixed(1),
    showFaults ? 1 : 0,
    showCities ? 1 : 0,
    showCountryBorders ? 1 : 0,
    isTitleMode ? 1 : 0,
  ].join('|');

  const cache = getBaseCacheCanvas(width, height, dpr);
  if (cache && nextCacheKey !== baseCacheKey) {
    const bctx = cache.getContext('2d');
    if (bctx) {
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep GlobalQuake-inspired bathymetric ocean gradient
      const bgGrad = bctx.createRadialGradient(
        width * 0.5,
        height * 0.46,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, '#0f2035');
      bgGrad.addColorStop(0.58, '#091524');
      bgGrad.addColorStop(1, '#050b13');
      bctx.fillStyle = bgGrad;
      bctx.fillRect(0, 0, width, height);

      // 1. Graticule (lat/lon grid + equator highlight)
      drawGraticule(bctx, proj, region);

      // 2. Real 1:50m countries (241 nations) with sub-pixel decimation
      drawRealCountries(bctx, proj, vis, region, showCountryBorders);

      // 3. Global tectonic plate boundaries & regional fault lines
      if (showFaults) {
        drawFaultLines(bctx, proj, region);
      }

      // 4. Subtle country names (collision-free)
      if (!isTitleMode && showCountryBorders) {
        drawCountryLabels(bctx, proj, region);
      }

      // 5. Major world cities (collision-free tiered labels)
      if (!isTitleMode && showCities) {
        drawWorldCities(bctx, proj, region);
      }

      baseCacheKey = nextCacheKey;
    }
  }

  ctx.save();

  // Single ultra-fast GPU blit for the entire static world map!
  const hasShake = Math.abs(shakeOffsetX) > 0.05 || Math.abs(shakeOffsetY) > 0.05;
  if (hasShake) {
    ctx.fillStyle = '#050b13';
    ctx.fillRect(0, 0, width, height);
    ctx.translate(shakeOffsetX, shakeOffsetY);
  }
  if (cache) {
    ctx.drawImage(cache, 0, 0, width, height);
  }

  // Dynamic foreground layers: FDSN stations, waves, markers, pins
  if (showRealRadars) {
    drawRealFdsnStations(
      ctx,
      proj,
      isLiveMode ? liveQuakes : [],
      selectedLiveQuakeId,
      nowMs,
      timeSec,
      isLiveMode
    );
  }

  // 7. Simulation overlays (only in Simulation mode or Title Screen)
  if (!isLiveMode) {
    if (!isTitleMode && showFeltPreview) {
      drawPreviewReticle(ctx, proj, selectedEpicenter, selectedMagnitude, selectedDepthKm, timeSec);
    }

    for (const eq of events) {
      drawEarthquakeWaves(ctx, proj, eq, region, timeSec);
    }

    drawSimStations(
      ctx,
      proj,
      region,
      readingsById,
      targetStationId,
      hoveredStationId,
      showStationLabels,
      timeSec,
      isTitleMode
    );

    if (!isTitleMode) {
      drawSelectedEpicenterPin(ctx, proj, selectedEpicenter, selectedMagnitude, selectedDepthKm);
    }
  } else {
    // 8. LIVE real-world earthquakes from USGS + EMSC
    drawLiveEarthquakes(
      ctx,
      proj,
      liveQuakes,
      selectedLiveQuakeId,
      hoveredLiveQuakeId,
      nowMs,
      timeSec
    );
  }

  // 9. Scale bar + hover coordinates readout
  if (!isTitleMode) {
    drawScaleBarAndMeta(ctx, proj, region, hoverLatLon);
  }

  ctx.restore();
  return proj;
}

function drawGraticule(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig
): void {
  const step = region.id === 'world' ? (proj.zoom >= 2.2 ? 10 : 20) : region.gridStepDeg;
  const startLon = -180;
  const endLon = 180;
  const startLat = -80;
  const endLat = 80;

  ctx.save();
  ctx.lineWidth = 1;

  for (let lon = startLon; lon <= endLon; lon += step) {
    const p1 = projectLatLon(proj, 0, lon);
    if (p1.x < -10 || p1.x > proj.width + 10) continue;
    ctx.strokeStyle = lon === 0 ? 'rgba(125, 211, 252, 0.14)' : 'rgba(148, 163, 184, 0.065)';
    ctx.beginPath();
    ctx.moveTo(p1.x, 0);
    ctx.lineTo(p1.x, proj.height);
    ctx.stroke();
  }

  for (let lat = startLat; lat <= endLat; lat += step) {
    const p1 = projectLatLon(proj, lat, 0);
    if (p1.y < -10 || p1.y > proj.height + 10) continue;
    ctx.strokeStyle =
      lat === 0
        ? 'rgba(125, 211, 252, 0.16)'
        : Math.abs(lat) === 23.5 || Math.abs(lat) === 60
          ? 'rgba(148, 163, 184, 0.08)'
          : 'rgba(148, 163, 184, 0.065)';
    ctx.beginPath();
    ctx.moveTo(0, p1.y);
    ctx.lineTo(proj.width, p1.y);
    ctx.stroke();
  }

  // Subtle coordinate ticks along bottom edge
  ctx.font = '500 9.5px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.36)';
  ctx.textAlign = 'center';
  for (let lon = startLon; lon <= endLon; lon += step * (region.id === 'world' ? 2 : 1)) {
    const p = projectLatLon(proj, 0, lon);
    if (p.x < 36 || p.x > proj.width - 36) continue;
    const label = lon === 0 ? '0°' : `${Math.abs(lon)}°${lon > 0 ? 'E' : 'W'}`;
    ctx.fillText(label, p.x, proj.height - 6);
  }
  ctx.restore();
}

function drawPolylineNoWrap(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  points: [number, number][],
  minPixelStep = 1.25
): void {
  const len = points.length;
  if (len < 2) return;
  const cx = proj.width / 2 + proj.offsetX;
  const cy = proj.height / 2 + proj.offsetY;
  const sx = proj.cosLat * proj.scale;
  const sy = proj.scale;
  let prevLon = points[0][0];
  let lastX = 0;
  let lastY = 0;
  let started = false;

  for (let i = 0; i < len; i++) {
    const lon = points[i][0];
    const lat = points[i][1];
    const x = cx + (lon - proj.centerLon) * sx;
    const y = cy - (lat - proj.centerLat) * sy;

    // Skip antimeridian wrap jumps so Russia/USA/Fiji never draw horizontal streaks
    if (!started || Math.abs(lon - prevLon) > 150) {
      ctx.moveTo(x, y);
      lastX = x;
      lastY = y;
      started = true;
    } else if (
      i === len - 1 ||
      Math.abs(x - lastX) + Math.abs(y - lastY) >= minPixelStep
    ) {
      ctx.lineTo(x, y);
      lastX = x;
      lastY = y;
    }
    prevLon = lon;
  }
}

function drawRealCountries(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  vis: { minLon: number; maxLon: number; minLat: number; maxLat: number },
  region: RegionConfig,
  showCountryBorders: boolean
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cx = proj.width / 2 + proj.offsetX;
  const cy = proj.height / 2 + proj.offsetY;
  const sx = proj.cosLat * proj.scale;
  const sy = proj.scale;
  const decimatePx = proj.zoom >= 3.5 ? 0.9 : 1.35;

  // 1. Filled real 1:50m country polygons (bbox-culled + sub-pixel decimated)
  for (const country of WORLD_COUNTRIES) {
    if (
      country.maxLon < vis.minLon ||
      country.minLon > vis.maxLon ||
      country.maxLat < vis.minLat ||
      country.minLat > vis.maxLat
    ) {
      continue;
    }

    ctx.beginPath();
    for (const ring of country.rings) {
      if (
        ring.maxLon < vis.minLon ||
        ring.minLon > vis.maxLon ||
        ring.maxLat < vis.minLat ||
        ring.minLat > vis.maxLat
      ) {
        continue;
      }
      const pts = ring.points;
      const len = pts.length;
      if (len < 3) continue;
      let prevLon = pts[0][0];
      let lastX = 0;
      let lastY = 0;
      for (let i = 0; i < len; i++) {
        const lon = pts[i][0];
        const lat = pts[i][1];
        const x = cx + (lon - proj.centerLon) * sx;
        const y = cy - (lat - proj.centerLat) * sy;
        if (i === 0 || Math.abs(lon - prevLon) > 150) {
          ctx.moveTo(x, y);
          lastX = x;
          lastY = y;
        } else if (i === len - 1 || Math.abs(x - lastX) + Math.abs(y - lastY) >= decimatePx) {
          ctx.lineTo(x, y);
          lastX = x;
          lastY = y;
        }
        prevLon = lon;
      }
      ctx.closePath();
    }

    if (country.isCzechia && (region.id === 'europe' || proj.zoom >= 1.8)) {
      ctx.fillStyle = '#1e3c5c';
    } else if (country.isJapan && region.id === 'japan') {
      ctx.fillStyle = '#1f3750';
    } else {
      ctx.fillStyle = COUNTRY_SHADES[country.shade];
    }
    ctx.fill();
  }

  // 2. Soft coastal shelf glow & sharp outer coastline strokes
  ctx.beginPath();
  for (const line of WORLD_COASTLINES.lines) {
    drawPolylineNoWrap(ctx, proj, line);
  }
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.11)';
  ctx.lineWidth = Math.min(6, 2.5 + proj.zoom * 0.6);
  ctx.stroke();

  ctx.strokeStyle = '#3b5c82';
  ctx.lineWidth = Math.min(1.8, 0.85 + proj.zoom * 0.18);
  ctx.stroke();

  // 3. Razor-sharp shared internal borders for EVERY country on Earth
  if (showCountryBorders) {
    ctx.beginPath();
    for (const line of WORLD_INTERNAL_BORDERS.lines) {
      drawPolylineNoWrap(ctx, proj, line);
    }
    ctx.strokeStyle = 'rgba(148, 184, 224, 0.44)';
    ctx.lineWidth = Math.min(1.4, 0.68 + proj.zoom * 0.14);
    ctx.stroke();

    // Extra crisp highlight outline for Czechia when viewing Europe or zoomed into Central Europe
    if (region.id === 'europe' || proj.zoom >= 2.2) {
      const cz = WORLD_COUNTRIES.find((c) => c.isCzechia);
      if (cz) {
        ctx.beginPath();
        for (const ring of cz.rings) {
          drawPolylineNoWrap(ctx, proj, ring.points);
          ctx.closePath();
        }
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
        ctx.lineWidth = 1.65;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function drawFaultLines(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig
): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const faultsToDraw = region.id === 'world' ? GLOBAL_TECTONIC_PLATES : region.faults;

  for (const fault of faultsToDraw) {
    ctx.beginPath();
    drawPolylineNoWrap(ctx, proj, fault.points);

    ctx.strokeStyle =
      fault.type === 'subduction'
        ? 'rgba(248, 113, 113, 0.42)'
        : fault.type === 'thrust'
          ? 'rgba(251, 146, 60, 0.36)'
          : fault.type === 'rift'
            ? 'rgba(56, 189, 248, 0.28)'
            : 'rgba(250, 204, 21, 0.34)';
    ctx.lineWidth = fault.type === 'subduction' ? 1.8 : 1.3;
    ctx.setLineDash(
      fault.type === 'subduction' ? [6, 4] : fault.type === 'rift' ? [2, 4] : [4, 4]
    );
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();
}

function drawCountryLabels(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig
): void {
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  const minArea =
    region.id === 'world'
      ? proj.zoom >= 3.2
        ? 4
        : proj.zoom >= 1.9
          ? 22
          : 75
      : 5;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const c of WORLD_COUNTRIES) {
    if (!c.name) continue;
    const isSpecial = (c.isCzechia && (region.id === 'europe' || proj.zoom >= 2.2)) || (c.isJapan && region.id === 'japan');
    if (!isSpecial && c.areaScore < minArea) continue;
    // Skip Antarctica label clipping at bottom
    if (c.id === '010') continue;

    const p = projectLatLon(proj, c.labelLat, c.labelLon);
    if (p.x < 30 || p.x > proj.width - 30 || p.y < 24 || p.y > proj.height - 24) continue;

    const label = c.name.toUpperCase();
    ctx.font = isSpecial
      ? '700 10.5px "Plus Jakarta Sans", sans-serif'
      : '600 9px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(label).width + 6;
    const h = 13;

    const collides = placed.some(
      (b) => Math.abs(b.x - p.x) < (b.w + w) / 2 + 8 && Math.abs(b.y - p.y) < (b.h + h) / 2 + 4
    );
    if (collides) continue;
    placed.push({ x: p.x, y: p.y, w, h });

    ctx.fillStyle = isSpecial ? 'rgba(186, 230, 253, 0.72)' : 'rgba(186, 204, 224, 0.34)';
    ctx.fillText(label, p.x, p.y);
  }
  ctx.restore();
}

function drawWorldCities(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig
): void {
  const maxTier =
    region.id === 'world'
      ? proj.zoom >= 2.8
        ? 3
        : proj.zoom >= 1.65
          ? 2
          : 1
      : 3;

  const placed: { x: number; y: number; w: number; h: number }[] = [];

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (const city of WORLD_CITIES) {
    if (city.tier > maxTier) continue;
    const p = projectLatLon(proj, city.lat, city.lon);
    if (p.x < 12 || p.x > proj.width - 12 || p.y < 12 || p.y > proj.height - 12) continue;

    // Small crisp city dot
    ctx.beginPath();
    ctx.arc(p.x, p.y, city.capital ? 2.2 : 1.6, 0, Math.PI * 2);
    ctx.fillStyle = city.capital ? '#e2e8f0' : 'rgba(203, 213, 225, 0.75)';
    ctx.fill();

    ctx.font = city.tier === 1
      ? '600 9.5px "Plus Jakarta Sans", sans-serif'
      : '500 9px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(city.name).width;
    const lx = p.x + 5;
    const ly = p.y - 1;

    const collides = placed.some(
      (b) => Math.abs(b.x - (lx + tw / 2)) < (b.w + tw) / 2 + 6 && Math.abs(b.y - ly) < 12
    );
    if (collides) continue;
    placed.push({ x: lx + tw / 2, y: ly, w: tw, h: 11 });

    ctx.fillStyle = 'rgba(5, 11, 19, 0.72)';
    ctx.fillRect(lx - 1.5, ly - 5.5, tw + 3, 11);
    ctx.fillStyle = city.capital ? '#f1f5f9' : '#cbd5e1';
    ctx.fillText(city.name, lx, ly);
  }

  ctx.restore();
}

function drawRealFdsnStations(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  liveQuakes: LiveEarthquake[],
  selectedLiveQuakeId: string | null,
  nowMs: number,
  timeSec: number,
  isLiveMode: boolean
): void {
  const focusQuake =
    selectedLiveQuakeId
      ? liveQuakes.find((q) => q.id === selectedLiveQuakeId) || null
      : liveQuakes[0] || null;
  const focusElapsedSec = focusQuake ? Math.max(0, (nowMs - focusQuake.timeMs) / 1000) : 0;
  const showWaveHit =
    isLiveMode && focusQuake && focusElapsedSec >= 0 && focusElapsedSec < 2200;
  const pRadKm = showWaveHit && focusQuake
    ? getSurfaceWaveRadiusKm(focusElapsedSec, focusQuake.vpKmS, focusQuake.depthKm)
    : 0;
  const sRadKm = showWaveHit && focusQuake
    ? getSurfaceWaveRadiusKm(focusElapsedSec, focusQuake.vsKmS, focusQuake.depthKm)
    : 0;

  ctx.save();
  const baseSize = proj.zoom >= 2.6 ? 3.8 : 2.9;

  for (const st of REAL_FDSN_STATIONS as RealFdsnStation[]) {
    const p = projectLatLon(proj, st.lat, st.lon);
    if (p.x < -10 || p.x > proj.width + 10 || p.y < -10 || p.y > proj.height + 10) continue;

    let fill = getNetworkColor(st.net);
    let size = baseSize;
    let wavePhase: 'none' | 'p' | 's' = 'none';

    if (showWaveHit && focusQuake) {
      const dist = haversineKm(focusQuake.lat, focusQuake.lon, st.lat, st.lon);
      if (dist <= sRadKm && sRadKm - dist < 700) {
        wavePhase = 's';
        fill = '#f97316';
        size = baseSize + 1.5;
      } else if (dist <= pRadKm && pRadKm - dist < 800) {
        wavePhase = 'p';
        fill = '#38bdf8';
        size = baseSize + 1.1;
      }
    }

    if (wavePhase !== 'none') {
      const pulse = (((timeSec * 2.2 + st.lon) % 1) + 1) % 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + pulse * 10, 0, Math.PI * 2);
      ctx.strokeStyle = wavePhase === 's' ? 'rgba(249, 115, 22, 0.7)' : 'rgba(56, 189, 248, 0.7)';
      ctx.globalAlpha = 1 - pulse;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Crisp seismic radar triangle
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - size);
    ctx.lineTo(p.x + size * 0.9, p.y + size * 0.75);
    ctx.lineTo(p.x - size * 0.9, p.y + size * 0.75);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.globalAlpha = isLiveMode ? 0.9 : 0.62;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#07111d';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // Show station code when zoomed very closely
    if (proj.zoom >= 5.0 || (isLiveMode && proj.zoom >= 3.4 && (st.net === 'CZ' || st.net === 'JP'))) {
      ctx.font = '600 8px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
      ctx.textAlign = 'left';
      ctx.fillText(st.id, p.x + 5, p.y + 2);
    }
  }

  ctx.restore();
}

function drawLiveEarthquakes(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  quakes: LiveEarthquake[],
  selectedId: string | null,
  hoveredId: string | null,
  nowMs: number,
  timeSec: number
): void {
  ctx.save();

  // Reuse sorted array unless liveQuakes reference changed (avoids sorting 200+ items every frame)
  const ordered = getSortedLiveQuakes(quakes);

  for (const q of ordered) {
    const p = projectLatLon(proj, q.lat, q.lon);
    if (p.x < -60 || p.x > proj.width + 60 || p.y < -60 || p.y > proj.height + 60) continue;

    const ageSec = Math.max(0, (nowMs - q.timeMs) / 1000);
    const isSelected = q.id === selectedId;
    const isHovered = q.id === hoveredId;
    const isFresh = ageSec < 1200; // last 20 minutes
    const color = getLiveMagColor(q.magnitude);

    // Expanding real-time theoretical P/S wave rings for selected quake or very fresh (<25 min) quakes
    if ((isSelected || ageSec < 1500) && ageSec < 2400) {
      const pKm = getSurfaceWaveRadiusKm(ageSec, q.vpKmS, q.depthKm);
      const sKm = getSurfaceWaveRadiusKm(ageSec, q.vsKmS, q.depthKm);
      const pPx = kmToPixelsAt(proj, pKm);
      const sPx = kmToPixelsAt(proj, sKm);
      const fade = isSelected ? 0.85 : Math.max(0.18, 1 - ageSec / 1500);

      if (sPx > 4 && sPx < Math.max(proj.width, proj.height) * 1.4) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, sPx, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.72 * fade})`;
        ctx.lineWidth = isSelected ? 2.2 : 1.3;
        ctx.stroke();
      }
      if (pPx > 4 && pPx < Math.max(proj.width, proj.height) * 1.4) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, pPx, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.65 * fade})`;
        ctx.lineWidth = isSelected ? 1.8 : 1.1;
        ctx.stroke();
      }
    }

    // Magnitude-scaled epicenter marker
    const r = Math.max(3.5, Math.min(18, 2.8 + Math.max(0, q.magnitude) * 1.85));

    if (isFresh || isSelected) {
      const pulse = (((timeSec * 0.9 + q.lon) % 1) + 1) % 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + pulse * (isSelected ? 20 : 12), 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = (1 - pulse) * (isSelected ? 0.85 : 0.55);
      ctx.lineWidth = isSelected ? 2.2 : 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Soft outer halo
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.globalAlpha = isSelected ? 0.34 : 0.2;
    ctx.fill();
    ctx.globalAlpha = 1;

    // Main solid dot
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : '#060d17';
    ctx.lineWidth = isSelected ? 2.2 : 1.2;
    ctx.stroke();

    // Magnitude text inside bigger markers
    if (q.magnitude >= 4.0 || isSelected || isHovered) {
      ctx.font = '800 8.5px "IBM Plex Mono", monospace';
      ctx.fillStyle = q.magnitude >= 5.0 || q.magnitude < 2.5 ? '#ffffff' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(q.magnitude.toFixed(1), p.x, p.y + 0.5);
    }

    // Detailed floating label on selected or hovered real earthquake
    if (isSelected || isHovered) {
      const minAgo = Math.floor(ageSec / 60);
      const ageLabel = minAgo < 1 ? `před ${Math.floor(ageSec)} s` : `před ${minAgo} min`;
      const tag = `M${q.magnitude.toFixed(1)} · ${q.depthKm} km · ${ageLabel} · ${q.source}`;
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(tag).width + 12;
      const ty = p.y - r - 18;
      ctx.fillStyle = 'rgba(7, 15, 28, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(p.x - tw / 2, ty - 9, tw, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, p.x, ty);
    }
  }

  ctx.restore();
}

function drawPreviewReticle(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  epi: LatLon,
  magnitude: number,
  depthKm: number,
  timeSec: number
): void {
  const p = projectLatLon(proj, epi.lat, epi.lon);
  const feltKm = getFeltRadiusKm(magnitude, depthKm, 3.0);
  const strongKm = getFeltRadiusKm(magnitude, depthKm, 5.5);
  const feltPx = kmToPixelsAt(proj, feltKm);
  const strongPx = kmToPixelsAt(proj, strongKm);

  ctx.save();
  if (feltPx > 6 && feltPx < Math.max(proj.width, proj.height) * 2.5) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, feltPx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 6]);
    ctx.stroke();
  }

  if (strongPx > 6 && strongPx < Math.max(proj.width, proj.height) * 2.5) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, strongPx, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const pulse = (timeSec * 0.8) % 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 10 + pulse * 18, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(245, 158, 11, ${(1 - pulse) * 0.45})`;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();
}

function drawEarthquakeWaves(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  eq: EarthquakeEvent,
  region: RegionConfig,
  timeSec: number
): void {
  const epi = projectLatLon(proj, eq.lat, eq.lon);
  const pKm = getSurfaceWaveRadiusKm(eq.elapsedSec, eq.vpKmS, eq.depthKm);
  const sKm = getSurfaceWaveRadiusKm(eq.elapsedSec, eq.vsKmS, eq.depthKm);
  const pPx = kmToPixelsAt(proj, pKm);
  const sPx = kmToPixelsAt(proj, sKm);
  const maxPx = kmToPixelsAt(proj, region.maxWaveRadiusKm);
  const fadeAlpha = eq.isDemo
    ? Math.max(0, 1 - pKm / (region.maxWaveRadiusKm * 0.72)) * 0.55
    : Math.max(
        0.15,
        1 - Math.max(0, sKm - region.maxWaveRadiusKm * 0.55) / (region.maxWaveRadiusKm * 0.75)
      );

  ctx.save();

  if (!eq.isDemo && Object.keys(eq.triggered).length > 0 && pPx < maxPx * 1.1) {
    ctx.lineWidth = 0.85;
    for (const stId of Object.keys(eq.triggered)) {
      const info = eq.triggered[stId];
      const age = eq.elapsedSec - info.triggerTimeSec;
      if (age > 18) continue;
      const st = region.stations.find((s) => s.id === stId);
      if (!st) continue;
      const sp = projectLatLon(proj, st.lat, st.lon);
      const a = Math.max(0, 1 - age / 18) * 0.35;
      ctx.strokeStyle = info.sArrived ? `rgba(249, 115, 22, ${a})` : `rgba(56, 189, 248, ${a})`;
      ctx.beginPath();
      ctx.moveTo(epi.x, epi.y);
      ctx.lineTo(sp.x, sp.y);
      ctx.stroke();
    }
  }

  if (pKm <= 0) {
    const pSurfaceDelay = eq.depthKm / eq.vpKmS;
    const progress = Math.min(1, eq.elapsedSec / Math.max(0.1, pSurfaceDelay));
    const ringR = 26 * (1 - progress) + 6;
    ctx.beginPath();
    ctx.arc(epi.x, epi.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '600 10px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.textAlign = 'center';
    const remainingKm = Math.max(0, eq.depthKm - eq.elapsedSec * eq.vpKmS).toFixed(0);
    ctx.fillText(`P stoupá: ${remainingKm} km`, epi.x, epi.y - 24);
  }

  if (sPx > 1 && fadeAlpha > 0.02) {
    const sIntensityNorm = Math.max(0.18, Math.min(1, (eq.magnitude - 2.5) / 6.5));
    const sFill = ctx.createRadialGradient(epi.x, epi.y, sPx * 0.38, epi.x, epi.y, sPx);
    sFill.addColorStop(0, 'rgba(239, 68, 68, 0)');
    sFill.addColorStop(0.75, `rgba(245, 158, 11, ${0.09 * sIntensityNorm * fadeAlpha})`);
    sFill.addColorStop(1, `rgba(239, 68, 68, ${0.28 * sIntensityNorm * fadeAlpha})`);

    ctx.beginPath();
    ctx.arc(epi.x, epi.y, sPx, 0, Math.PI * 2);
    ctx.fillStyle = sFill;
    ctx.fill();

    const sColor = eq.magnitude >= 7.0 ? '#ef4444' : eq.magnitude >= 5.5 ? '#f97316' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(epi.x, epi.y, sPx, 0, Math.PI * 2);
    ctx.strokeStyle = sColor;
    ctx.globalAlpha = Math.min(0.95, fadeAlpha + 0.15);
    ctx.lineWidth = eq.isDemo ? 1.8 : 2.8;
    ctx.stroke();

    if (!eq.isDemo && sPx > 32 && sPx < Math.max(proj.width, proj.height) * 0.85) {
      const lx = epi.x + Math.cos(-Math.PI * 0.25) * sPx;
      const ly = epi.y + Math.sin(-Math.PI * 0.25) * sPx;
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(`S · ${Math.round(sKm)} km`, lx + 6, ly - 4);
    }
    ctx.globalAlpha = 1;
  }

  if (pPx > 1 && fadeAlpha > 0.02) {
    const pFill = ctx.createRadialGradient(epi.x, epi.y, Math.max(0, pPx - 28), epi.x, epi.y, pPx);
    pFill.addColorStop(0, 'rgba(56, 189, 248, 0)');
    pFill.addColorStop(1, `rgba(56, 189, 248, ${0.14 * fadeAlpha})`);

    ctx.beginPath();
    ctx.arc(epi.x, epi.y, pPx, 0, Math.PI * 2);
    ctx.fillStyle = pFill;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(epi.x, epi.y, pPx, 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.globalAlpha = Math.min(0.92, fadeAlpha + 0.1);
    ctx.lineWidth = eq.isDemo ? 1.4 : 2.0;
    ctx.stroke();

    if (!eq.isDemo && pPx > 32 && pPx < Math.max(proj.width, proj.height) * 0.9) {
      const lx = epi.x + Math.cos(-Math.PI * 0.12) * pPx;
      const ly = epi.y + Math.sin(-Math.PI * 0.12) * pPx;
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(`P · ${Math.round(pKm)} km`, lx + 6, ly + 3);
    }
    ctx.globalAlpha = 1;
  }

  if (!eq.isDemo && eq.eew.active) {
    const estPos = projectLatLon(proj, eq.eew.estimatedLat, eq.eew.estimatedLon);
    const uncPx = Math.max(10, kmToPixelsAt(proj, eq.eew.uncertaintyKm));
    if (eq.eew.uncertaintyKm > 5) {
      ctx.beginPath();
      ctx.arc(estPos.x, estPos.y, uncPx, 0, Math.PI * 2);
      ctx.strokeStyle =
        eq.eew.level === 'emergency' ? 'rgba(239, 68, 68, 0.7)' : 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  if (!eq.isDemo) {
    const pulse = 0.65 + 0.35 * Math.sin(timeSec * 6);
    const r = 7.5 + (eq.magnitude - 4) * 0.9;
    ctx.save();
    ctx.translate(epi.x, epi.y);
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-r, -r);
    ctx.lineTo(r, r);
    ctx.moveTo(r, -r);
    ctx.lineTo(-r, r);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.65);
    ctx.lineTo(r * 0.65, r * 0.65);
    ctx.moveTo(r * 0.65, -r * 0.65);
    ctx.lineTo(-r * 0.65, r * 0.65);
    ctx.stroke();

    ctx.font = '700 10px "IBM Plex Mono", monospace';
    const tag = `Mw ${eq.magnitude.toFixed(1)} · ${eq.depthKm} km`;
    const tw = ctx.measureText(tag).width + 10;
    ctx.fillStyle = 'rgba(9, 15, 23, 0.85)';
    ctx.fillRect(-tw / 2, r + 5, tw, 16);
    ctx.strokeStyle = eq.magnitude >= 7 ? 'rgba(239, 68, 68, 0.8)' : 'rgba(245, 158, 11, 0.7)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-tw / 2, r + 5, tw, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, 0, r + 13);
    ctx.restore();
  }

  ctx.restore();
}

function drawSimStations(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig,
  readingsById: Map<string, StationLiveReading>,
  targetStationId: string,
  hoveredStationId: string | null,
  showStationLabels: boolean,
  timeSec: number,
  isTitleMode: boolean
): void {
  ctx.save();

  for (const st of region.stations) {
    const baseP = projectLatLon(proj, st.lat, st.lon);
    if (baseP.x < -30 || baseP.x > proj.width + 30 || baseP.y < -30 || baseP.y > proj.height + 30) {
      continue;
    }

    const r = readingsById.get(st.id);
    const isTarget = !isTitleMode && st.id === targetStationId;
    const isHovered = !isTitleMode && st.id === hoveredStationId;
    const phase = r?.phase || 'idle';
    const mmi = r?.mmi || 1;
    const peakMmi = r?.peakMmi || 1;

    let sx = baseP.x;
    let sy = baseP.y;
    if (phase === 's_wave' && mmi > 2.5) {
      const amp = Math.min(4.2, (mmi - 2.0) * 0.55);
      sx += Math.sin(timeSec * 55 + st.lat * 10) * amp;
      sy += Math.cos(timeSec * 49 + st.lon * 10) * amp;
    }

    let fill = '#64748b';
    let stroke = '#0b121e';
    let glow: string | null = null;
    if (phase === 'p_wave') {
      fill = '#38bdf8';
      glow = 'rgba(56, 189, 248, 0.55)';
    } else if (phase === 's_wave' || phase === 'coda') {
      fill = getMmiColor(Math.max(mmi, 2.2));
      glow = fill;
    } else if (peakMmi >= 2.2 && !isTitleMode) {
      fill = getMmiColor(peakMmi);
    } else if (st.isMajorCity) {
      fill = '#94a3b8';
    }

    if (phase === 'p_wave' || (phase === 's_wave' && mmi >= 2.5)) {
      const pulse = (((timeSec * 2.1 + st.lon) % 1) + 1) % 1;
      const radius = 6 + pulse * (phase === 's_wave' ? 18 : 13);
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = glow || 'rgba(56, 189, 248, 0.5)';
      ctx.globalAlpha = (1 - pulse) * 0.65;
      ctx.lineWidth = phase === 's_wave' ? 2 : 1.3;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (isTarget) {
      const b = 11;
      const c = 4;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(baseP.x - b, baseP.y - b + c);
      ctx.lineTo(baseP.x - b, baseP.y - b);
      ctx.lineTo(baseP.x - b + c, baseP.y - b);
      ctx.moveTo(baseP.x + b - c, baseP.y - b);
      ctx.lineTo(baseP.x + b, baseP.y - b);
      ctx.lineTo(baseP.x + b, baseP.y - b + c);
      ctx.moveTo(baseP.x - b, baseP.y + b - c);
      ctx.lineTo(baseP.x - b, baseP.y + b);
      ctx.lineTo(baseP.x - b + c, baseP.y + b);
      ctx.moveTo(baseP.x + b - c, baseP.y + b);
      ctx.lineTo(baseP.x + b, baseP.y + b);
      ctx.lineTo(baseP.x + b, baseP.y + b - c);
      ctx.stroke();
    }

    const size = isTarget || isHovered ? 6.5 : st.isMajorCity ? 5.2 : 4.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - size);
    ctx.lineTo(sx + size * 0.92, sy + size * 0.72);
    ctx.lineTo(sx - size * 0.92, sy + size * 0.72);
    ctx.closePath();

    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = isHovered ? '#ffffff' : stroke;
    ctx.lineWidth = isHovered ? 1.5 : 1.1;
    ctx.stroke();

    const showLabel =
      !isTitleMode &&
      (isTarget ||
        isHovered ||
        phase === 'p_wave' ||
        (phase === 's_wave' && mmi >= 3.5) ||
        (showStationLabels && (st.isMajorCity || proj.zoom >= 1.75)));

    if (showLabel) {
      ctx.font = isTarget || isHovered
        ? '600 10.5px "Plus Jakarta Sans", sans-serif'
        : '500 9.5px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      let labelText = st.name;
      if (phase === 's_wave' && mmi >= 2.5) {
        labelText += ` (${mmiToRoman(mmi)})`;
      } else if (phase === 'p_wave') {
        labelText += ' · P';
      }

      const tx = baseP.x + 10;
      const ty = baseP.y - (isTarget ? 1 : 0);
      ctx.fillStyle = 'rgba(9, 15, 23, 0.78)';
      ctx.fillRect(tx - 2, ty - 6.5, ctx.measureText(labelText).width + 4, 13);
      ctx.fillStyle = isTarget ? '#e0f2fe' : phase === 's_wave' ? '#fef3c7' : '#cbd5e1';
      ctx.fillText(labelText, tx, ty);
    }
  }

  ctx.restore();
}

function drawSelectedEpicenterPin(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  epi: LatLon,
  magnitude: number,
  depthKm: number
): void {
  const p = projectLatLon(proj, epi.lat, epi.lon);
  ctx.save();
  ctx.translate(p.x, p.y);

  ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(-4, 0);
  ctx.moveTo(4, 0);
  ctx.lineTo(12, 0);
  ctx.moveTo(0, -12);
  ctx.lineTo(0, -4);
  ctx.moveTo(0, 4);
  ctx.lineTo(0, 12);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = '#090f17';
  ctx.lineWidth = 1;
  ctx.stroke();

  const label = `EPICENTRUM · M${magnitude.toFixed(1)} · ${depthKm} km`;
  ctx.font = '600 9.5px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  const tw = ctx.measureText(label).width + 8;
  ctx.fillStyle = 'rgba(9, 15, 23, 0.85)';
  ctx.fillRect(-tw / 2, -26, tw, 14);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(label, 0, -16);
  ctx.restore();
}

function drawScaleBarAndMeta(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  region: RegionConfig,
  hoverLatLon: LatLon | null
): void {
  ctx.save();
  const baseKm = region.scaleBarKm;
  const candidates = [25, 50, 100, 150, 200, 300, 500, 1000, 2000, 4000];
  let barKm = baseKm;
  for (const c of candidates) {
    const px = kmToPixelsAt(proj, c);
    if (px >= 58 && px <= 145) {
      barKm = c;
      break;
    }
  }
  const barPx = kmToPixelsAt(proj, barKm);
  const x = proj.width - 20 - barPx;
  const y = proj.height - 26;

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.lineTo(x, y);
  ctx.lineTo(x + barPx, y);
  ctx.lineTo(x + barPx, y - 4);
  ctx.stroke();

  ctx.font = '500 10px "IBM Plex Mono", monospace';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.82)';
  ctx.textAlign = 'right';
  ctx.fillText(`${barKm} km`, proj.width - 20, y - 7);

  if (hoverLatLon) {
    const latS = `${Math.abs(hoverLatLon.lat).toFixed(2)}°${hoverLatLon.lat >= 0 ? 'N' : 'S'}`;
    const lonS = `${Math.abs(hoverLatLon.lon).toFixed(2)}°${hoverLatLon.lon >= 0 ? 'E' : 'W'}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.fillText(`${latS}  ${lonS}`, proj.width - 20, y - 22);
  }

  ctx.restore();
}
