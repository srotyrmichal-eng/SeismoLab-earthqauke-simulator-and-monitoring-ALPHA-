import { getWaveVelocities, haversineKm } from './physics';

export type LiveSourceTag = 'USGS' | 'EMSC' | 'USGS+EMSC';
export type LiveWindow = 'hour' | 'day';

export interface LiveEarthquake {
  id: string;
  source: LiveSourceTag;
  sources: ('USGS' | 'EMSC')[];
  place: string;
  lat: number;
  lon: number;
  magnitude: number;
  magType: string;
  depthKm: number;
  timeMs: number;
  url?: string;
  vpKmS: number;
  vsKmS: number;
  alert?: string | null;
  tsunami?: boolean;
  isNew?: boolean;
}

export interface LiveFetchResult {
  quakes: LiveEarthquake[];
  usgsCount: number;
  emscCount: number;
  usgsOk: boolean;
  emscOk: boolean;
  fetchedAtMs: number;
  errors: string[];
}

function normalizePlace(raw: string): string {
  return (raw || 'Neznámá oblast')
    .replace(/\s+of\s+/gi, ' od ')
    .replace(/\bregion\b/gi, 'oblast')
    .trim();
}

async function fetchWithTimeout(url: string, timeoutMs = 9000): Promise<Response> {
  const ctrl = new AbortController();
  const id = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
  } finally {
    window.clearTimeout(id);
  }
}

async function fetchUsgs(windowMode: LiveWindow): Promise<LiveEarthquake[]> {
  const endpoint =
    windowMode === 'hour'
      ? 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson'
      : 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';

  const res = await fetchWithTimeout(endpoint);
  if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
  const data = await res.json();
  const feats = Array.isArray(data?.features) ? data.features : [];
  const out: LiveEarthquake[] = [];

  for (const f of feats) {
    const p = f?.properties;
    const coords = f?.geometry?.coordinates;
    if (!p || !Array.isArray(coords) || coords.length < 2) continue;
    const lon = Number(coords[0]);
    const lat = Number(coords[1]);
    const depthKm = Math.max(0, Number(coords[2] ?? 10));
    const mag = Number(p.mag);
    const timeMs = Number(p.time);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mag) || !Number.isFinite(timeMs)) {
      continue;
    }
    const { vpKmS, vsKmS } = getWaveVelocities(depthKm);
    out.push({
      id: `usgs-${f.id || timeMs}`,
      source: 'USGS',
      sources: ['USGS'],
      place: normalizePlace(String(p.place || p.title || '')),
      lat,
      lon,
      magnitude: mag,
      magType: String(p.magType || 'M'),
      depthKm: Math.round(depthKm * 10) / 10,
      timeMs,
      url: typeof p.url === 'string' ? p.url : undefined,
      vpKmS,
      vsKmS,
      alert: p.alert || null,
      tsunami: p.tsunami === 1,
    });
  }
  return out;
}

async function fetchEmsc(windowMode: LiveWindow): Promise<LiveEarthquake[]> {
  const limit = windowMode === 'hour' ? 45 : 120;
  const startIso = new Date(Date.now() - (windowMode === 'hour' ? 3600_000 : 86_400_000)).toISOString();
  const url = `https://www.seismicportal.eu/fdsnws/event/1/query?format=json&limit=${limit}&orderby=time&start=${encodeURIComponent(startIso)}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`EMSC HTTP ${res.status}`);
  const data = await res.json();
  const feats = Array.isArray(data?.features) ? data.features : [];
  const out: LiveEarthquake[] = [];

  for (const f of feats) {
    const p = f?.properties;
    if (!p) continue;
    const lat = Number(p.lat ?? f?.geometry?.coordinates?.[1]);
    const lon = Number(p.lon ?? f?.geometry?.coordinates?.[0]);
    const depthKm = Math.max(0, Number(p.depth ?? f?.geometry?.coordinates?.[2] ?? 10));
    const mag = Number(p.mag);
    const timeMs = Date.parse(String(p.time || ''));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mag) || !Number.isFinite(timeMs)) {
      continue;
    }
    const { vpKmS, vsKmS } = getWaveVelocities(depthKm);
    const unid = String(p.unid || p.source_id || timeMs);
    out.push({
      id: `emsc-${unid}`,
      source: 'EMSC',
      sources: ['EMSC'],
      place: normalizePlace(String(p.flynn_region || '')),
      lat,
      lon,
      magnitude: mag,
      magType: String(p.magtype || 'M').toUpperCase(),
      depthKm: Math.round(depthKm * 10) / 10,
      timeMs,
      url: `https://www.emsc-csem.org/Earthquake_information/earthquake.php?id=${encodeURIComponent(unid)}`,
      vpKmS,
      vsKmS,
      alert: null,
      tsunami: false,
    });
  }
  return out;
}

/**
 * Fetches REAL live earthquakes from USGS & EMSC SeismicPortal simultaneously,
 * merges duplicate detections within 40s / 65km, and sorts newest first.
 */
export async function fetchLiveEarthquakes(windowMode: LiveWindow): Promise<LiveFetchResult> {
  const errors: string[] = [];
  const [usgsSettled, emscSettled] = await Promise.allSettled([
    fetchUsgs(windowMode),
    fetchEmsc(windowMode),
  ]);

  const usgsList = usgsSettled.status === 'fulfilled' ? usgsSettled.value : [];
  const emscList = emscSettled.status === 'fulfilled' ? emscSettled.value : [];

  if (usgsSettled.status === 'rejected') {
    errors.push(`USGS: ${String(usgsSettled.reason?.message || 'chyba spojení')}`);
  }
  if (emscSettled.status === 'rejected') {
    errors.push(`EMSC: ${String(emscSettled.reason?.message || 'chyba spojení')}`);
  }

  // Merge duplicates (prioritize USGS metadata where both detected the same event)
  const merged: LiveEarthquake[] = [...usgsList];

  for (const em of emscList) {
    const match = merged.find((u) => {
      if (Math.abs(u.timeMs - em.timeMs) > 40_000) return false;
      return haversineKm(u.lat, u.lon, em.lat, em.lon) < 65;
    });

    if (match) {
      if (!match.sources.includes('EMSC')) {
        match.sources = ['USGS', 'EMSC'];
        match.source = 'USGS+EMSC';
      }
      // Keep higher magnitude precision or EMSC region name if cleaner
      if (match.depthKm === 0 && em.depthKm > 0) match.depthKm = em.depthKm;
    } else {
      merged.push(em);
    }
  }

  merged.sort((a, b) => b.timeMs - a.timeMs);

  return {
    quakes: merged,
    usgsCount: usgsList.length,
    emscCount: emscList.length,
    usgsOk: usgsSettled.status === 'fulfilled',
    emscOk: emscSettled.status === 'fulfilled',
    fetchedAtMs: Date.now(),
    errors,
  };
}

export function formatRelativeAgeCz(timeMs: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - timeMs) / 1000));
  if (sec < 60) return `před ${sec} s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `před ${min} min`;
  const hrs = Math.floor(min / 60);
  const remMin = min % 60;
  if (hrs < 24) return remMin > 0 ? `před ${hrs} h ${remMin} m` : `před ${hrs} h`;
  const days = Math.floor(hrs / 24);
  return `před ${days} d`;
}

export function getLiveMagColor(mag: number): string {
  if (mag >= 7.0) return '#ec4899'; // magenta
  if (mag >= 6.0) return '#ef4444'; // red
  if (mag >= 5.0) return '#f97316'; // orange
  if (mag >= 4.0) return '#facc15'; // yellow
  if (mag >= 2.5) return '#38bdf8'; // sky
  return '#22c55e'; // green micro
}
