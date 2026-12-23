import { EarthquakeEvent, EEWState, RegionConfig, SeismicStation, StationPhase } from './types';

const EARTH_RADIUS_KM = 6371;
const DEG_TO_RAD = Math.PI / 180;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) * Math.cos(lat2 * DEG_TO_RAD) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Simplified crustal + upper-mantle velocity model.
 * Deeper hypocenters propagate faster in denser mantle rock.
 */
export function getWaveVelocities(depthKm: number): { vpKmS: number; vsKmS: number } {
  const t = Math.min(1, Math.max(0, depthKm / 400));
  const vpKmS = Number((6.0 + t * 2.35).toFixed(2));
  const vsKmS = Number((vpKmS / 1.732).toFixed(2));
  return { vpKmS, vsKmS };
}

/**
 * Surface horizontal radius of P or S wave given 3D slant propagation from depth h.
 * Until v*t > h, the wave has not yet reached the surface!
 */
export function getSurfaceWaveRadiusKm(elapsedSec: number, velocityKmS: number, depthKm: number): number {
  const slant = velocityKmS * elapsedSec;
  if (slant <= depthKm) return 0;
  return Math.sqrt(slant * slant - depthKm * depthKm);
}

/**
 * Time in seconds when P or S wave hits a surface point at epicentral distance distKm.
 */
export function getArrivalTimeSec(distKm: number, depthKm: number, velocityKmS: number): number {
  const slant = Math.sqrt(distKm * distKm + depthKm * depthKm);
  return slant / velocityKmS;
}

/**
 * Simplified GMPE (Ground Motion Prediction Equation) returning peak ground acceleration in gal (cm/s²).
 */
export function estimatePgaGal(magnitude: number, epicentralKm: number, depthKm: number): number {
  const hypoDist = Math.sqrt(epicentralKm * epicentralKm + depthKm * depthKm);
  // Effective distance floor prevents infinity directly at Mw 9 shallow epicenter
  const r = Math.max(12, hypoDist + 0.005 * Math.pow(10, 0.48 * magnitude));
  // Empirical log10(PGA) shape resembling JMA / Wald relationships
  const logPga = 0.56 * magnitude - 1.62 * Math.log10(r) + 0.92;
  const pga = Math.pow(10, logPga);
  return Math.max(0.02, Math.min(5000, pga));
}

/**
 * Approximate MMI intensity scale (1.0 - 12.0) from PGA (gal).
 */
export function pgaToMmi(pgaGal: number): number {
  if (pgaGal < 0.17) return 1.0;
  const logPga = Math.log10(pgaGal);
  let mmi: number;
  if (pgaGal < 12) {
    mmi = 2.2 * logPga + 2.35;
  } else {
    mmi = 3.55 * logPga + 0.9;
  }
  return Math.max(1.0, Math.min(12.0, mmi));
}

/**
 * Maximum epicentral distance where wave reaches MMI ~ II-III (felt ring preview).
 */
export function getFeltRadiusKm(magnitude: number, depthKm: number, targetMmi = 3.0): number {
  // Binary search simple monotonic curve
  let lo = 0;
  let hi = 4000;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    const mmi = pgaToMmi(estimatePgaGal(magnitude, mid, depthKm));
    if (mmi >= targetMmi) lo = mid;
    else hi = mid;
  }
  return lo;
}

export function mmiToRoman(mmi: number): string {
  const rounded = Math.max(1, Math.min(10, Math.round(mmi)));
  const romans = ['I', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X+'];
  return romans[rounded] || 'X+';
}

export function getMagnitudeLabel(mw: number): string {
  if (mw < 3.0) return 'Mikro';
  if (mw < 4.0) return 'Velmi slabé';
  if (mw < 5.0) return 'Slabé';
  if (mw < 6.0) return 'Střední';
  if (mw < 7.0) return 'Silné';
  if (mw < 8.0) return 'Velmi silné';
  if (mw < 8.8) return 'Ničivé';
  if (mw < 10.0) return 'Katastrofální';
  return 'Mega-katastrofální';
}

export function getMmiColor(mmi: number): string {
  if (mmi < 2.0) return '#475569'; // calm slate
  if (mmi < 3.5) return '#22c55e'; // green I-III
  if (mmi < 4.5) return '#84cc16'; // lime IV
  if (mmi < 5.5) return '#eab308'; // yellow V
  if (mmi < 6.8) return '#f97316'; // orange VI-VII
  if (mmi < 8.2) return '#ef4444'; // red VIII
  return '#ec4899'; // magenta IX-X+
}

export function getMmiDescription(mmi: number): string {
  if (mmi < 2.0) return 'Nepocititelné';
  if (mmi < 3.5) return 'Slabé chvění';
  if (mmi < 4.5) return 'Mírné otřesy';
  if (mmi < 5.5) return 'Znatelné otřesy';
  if (mmi < 6.8) return 'Silné otřesy';
  if (mmi < 8.2) return 'Velmi silné / škody';
  return 'Destruktivní';
}

export function formatCoords(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'S' : 'J'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'V' : 'Z'}`;
  return `${latStr}, ${lonStr}`;
}

export function findNearestStation(
  stations: SeismicStation[],
  lat: number,
  lon: number
): { station: SeismicStation; distanceKm: number } {
  let best = stations[0];
  let bestDist = Infinity;
  for (const s of stations) {
    const d = haversineKm(lat, lon, s.lat, s.lon);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return { station: best, distanceKm: bestDist };
}

/**
 * Deterministic pseudo-random helper so EEW estimation error looks realistic and converges smoothly.
 */
function seededJitter(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function createEarthquakeEvent(
  region: RegionConfig,
  lat: number,
  lon: number,
  magnitude: number,
  depthKm: number,
  targetStationId: string,
  isDemo = false
): EarthquakeEvent {
  const { vpKmS, vsKmS } = getWaveVelocities(depthKm);
  const nearest = findNearestStation(region.stations, lat, lon);
  const label = isDemo
    ? 'Ukázkový otřes'
    : `Oblast ${nearest.station.name}`;

  const eew: EEWState = {
    active: false,
    level: magnitude >= 7.0 ? 'emergency' : magnitude >= 5.5 ? 'warning' : 'advisory',
    issuedAtSec: 0,
    lastUpdatedAtSec: 0,
    stationsUsed: 0,
    estimatedLat: lat,
    estimatedLon: lon,
    estimatedMagnitude: magnitude,
    estimatedDepthKm: depthKm,
    confidencePct: 0,
    uncertaintyKm: 80,
    maxPredictedMmi: 1,
    targetStationId,
    targetDistanceKm: 0,
    targetEtaPSec: 0,
    targetEtaSSec: 0,
    targetPredictedMmi: 1,
    alertSoundPlayed: false,
  };

  return {
    id: `eq-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    regionId: region.id,
    label,
    lat,
    lon,
    magnitude,
    depthKm,
    vpKmS,
    vsKmS,
    elapsedSec: 0,
    createdAtMs: Date.now(),
    finished: false,
    maxStationsTriggered: 0,
    maxPgaGal: 0,
    maxMmi: 1,
    triggered: {},
    eew,
    isDemo,
  };
}

/**
 * Evaluates live phase and instantaneous synthetic seismic amplitude for a station given an earthquake.
 */
export function evaluateStationWave(
  eq: EarthquakeEvent,
  station: SeismicStation
): {
  phase: StationPhase;
  distKm: number;
  pArrival: number;
  sArrival: number;
  pgaGal: number;
  mmi: number;
  etaPSec: number | null;
  etaSSec: number | null;
  signal: number; // roughly -1..1 scaled relative to seismic strength
} {
  const distKm = haversineKm(eq.lat, eq.lon, station.lat, station.lon);
  const pArrival = getArrivalTimeSec(distKm, eq.depthKm, eq.vpKmS);
  const sArrival = getArrivalTimeSec(distKm, eq.depthKm, eq.vsKmS);
  const peakPga = estimatePgaGal(eq.magnitude, distKm, eq.depthKm);
  const peakMmi = pgaToMmi(peakPga);

  const t = eq.elapsedSec;
  const codaDuration = Math.max(25, eq.magnitude * 11);

  if (t < pArrival) {
    return {
      phase: 'idle',
      distKm,
      pArrival,
      sArrival,
      pgaGal: 0,
      mmi: 1,
      etaPSec: pArrival - t,
      etaSSec: sArrival - t,
      signal: 0,
    };
  }

  // Amplitude scaling for seismogram visualization (normalized log scale)
  const visAmp = Math.min(1, Math.max(0.06, (peakMmi - 1) / 8.5));

  if (t < sArrival) {
    const dtP = t - pArrival;
    const pEnvelope = (1 - Math.exp(-dtP * 4.5)) * Math.exp(-dtP * 0.08);
    const pSignal =
      visAmp *
      0.34 *
      pEnvelope *
      (Math.sin(dtP * 28.0) * 0.65 + Math.sin(dtP * 47.0 + station.lon) * 0.35);
    const currentPga = peakPga * 0.22 * pEnvelope;
    return {
      phase: 'p_wave',
      distKm,
      pArrival,
      sArrival,
      pgaGal: currentPga,
      mmi: pgaToMmi(currentPga),
      etaPSec: null,
      etaSSec: sArrival - t,
      signal: pSignal,
    };
  }

  const dtS = t - sArrival;
  if (dtS < codaDuration) {
    const attack = 1 - Math.exp(-dtS * 5.0);
    const decay = Math.exp(-dtS / (codaDuration * 0.36));
    const sEnvelope = attack * decay;
    const sSignal =
      visAmp *
      sEnvelope *
      (Math.sin(dtS * 12.5 + station.lat) * 0.55 +
        Math.sin(dtS * 21.3) * 0.3 +
        Math.cos(dtS * 7.8) * 0.15);
    const currentPga = peakPga * sEnvelope;
    return {
      phase: dtS < codaDuration * 0.45 ? 's_wave' : 'coda',
      distKm,
      pArrival,
      sArrival,
      pgaGal: currentPga,
      mmi: pgaToMmi(currentPga),
      etaPSec: null,
      etaSSec: null,
      signal: sSignal,
    };
  }

  return {
    phase: 'idle',
    distKm,
    pArrival,
    sArrival,
    pgaGal: 0,
    mmi: 1,
    etaPSec: null,
    etaSSec: null,
    signal: 0,
  };
}

/**
 * Updates EEW state based on number of stations that have detected the P-wave.
 * Simulates real JQuake / GlobalQuake convergence as more stations report in.
 */
export function updateEventEEW(
  eq: EarthquakeEvent,
  region: RegionConfig,
  targetStationId: string
): boolean {
  const triggeredCount = Object.keys(eq.triggered).length;
  const eew = eq.eew;
  eew.targetStationId = targetStationId;

  const targetStation = region.stations.find((s) => s.id === targetStationId) || region.stations[0];
  const distToTarget = haversineKm(eq.lat, eq.lon, targetStation.lat, targetStation.lon);
  const pArr = getArrivalTimeSec(distToTarget, eq.depthKm, eq.vpKmS);
  const sArr = getArrivalTimeSec(distToTarget, eq.depthKm, eq.vsKmS);
  const targetMmi = pgaToMmi(estimatePgaGal(eq.magnitude, distToTarget, eq.depthKm));

  eew.targetDistanceKm = distToTarget;
  eew.targetEtaPSec = Math.max(0, pArr - eq.elapsedSec);
  eew.targetEtaSSec = Math.max(0, sArr - eq.elapsedSec);
  eew.targetPredictedMmi = targetMmi;

  // Need at least 3 stations to trigger an EEW warning (real-world triangulation threshold)
  const minStations = eq.isDemo ? 999 : 3;
  let newlyActivated = false;

  if (triggeredCount >= minStations) {
    if (!eew.active) {
      eew.active = true;
      eew.issuedAtSec = eq.elapsedSec;
      newlyActivated = true;
    }

    if (triggeredCount !== eew.stationsUsed) {
      eew.stationsUsed = triggeredCount;
      eew.lastUpdatedAtSec = eq.elapsedSec;

      // Convergence factor: high uncertainty at 3 stations, converges sharply by 10+
      const convergence = Math.max(0.03, Math.exp(-(triggeredCount - 3) * 0.42));
      const seed = eq.createdAtMs % 10000;

      const latErrDeg = (region.id === 'world' ? 2.4 : 0.45) * convergence * seededJitter(seed + 1);
      const lonErrDeg = (region.id === 'world' ? 2.8 : 0.55) * convergence * seededJitter(seed + 2);
      const magErr = 0.75 * convergence * seededJitter(seed + 3);
      const depthErr = Math.max(2, eq.depthKm * 0.42 * convergence) * seededJitter(seed + 4);

      eew.estimatedLat = eq.lat + latErrDeg;
      eew.estimatedLon = eq.lon + lonErrDeg;
      eew.estimatedMagnitude = Number(Math.max(1.5, Math.min(9.9, eq.magnitude + magErr)).toFixed(1));
      eew.estimatedDepthKm = Math.round(Math.max(2, eq.depthKm + depthErr));
      eew.confidencePct = Math.min(99, Math.round(48 + (1 - convergence) * 51));
      eew.uncertaintyKm = Math.round((region.id === 'world' ? 320 : 55) * convergence + 2);

      const estMaxPga = estimatePgaGal(eew.estimatedMagnitude, 0, eew.estimatedDepthKm);
      eew.maxPredictedMmi = pgaToMmi(estMaxPga);

      if (eew.maxPredictedMmi >= 7.0 || eew.estimatedMagnitude >= 7.2) {
        eew.level = 'emergency';
      } else if (eew.maxPredictedMmi >= 4.8 || eew.estimatedMagnitude >= 5.5) {
        eew.level = 'warning';
      } else {
        eew.level = 'advisory';
      }
    }
  }

  return newlyActivated;
}
