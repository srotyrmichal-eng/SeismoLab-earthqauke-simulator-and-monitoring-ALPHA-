import japanPrefsRaw from '../data/japanPrefectures.json';
import { estimatePgaGal, haversineKm, pgaToMmi } from './physics';
import { CountryFeature } from './worldGeo';

export interface JapanPrefecture {
  id: number;
  nameEn: string;
  nameJp: string;
  lat: number;
  lon: number;
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
  rings: [number, number][][];
}

export const JAPAN_PREFECTURES: JapanPrefecture[] = japanPrefsRaw as JapanPrefecture[];

/**
 * Computes approximate minimum distance (km) from an epicenter to a geographic bounding box,
 * blended with its center distance so huge territories don't falsely light up from a single corner
 * on small quakes while coastal prefectures react accurately to offshore quakes.
 */
function effectiveDistToBoxKm(
  epiLat: number,
  epiLon: number,
  minLat: number,
  maxLat: number,
  minLon: number,
  maxLon: number,
  centerLat: number,
  centerLon: number
): number {
  const clampedLat = Math.max(minLat, Math.min(maxLat, epiLat));
  const clampedLon = Math.max(minLon, Math.min(maxLon, epiLon));
  const edgeDist = haversineKm(epiLat, epiLon, clampedLat, clampedLon);
  const centerDist = haversineKm(epiLat, epiLon, centerLat, centerLon);
  return edgeDist * 0.65 + centerDist * 0.35;
}

/**
 * Evaluates expected intensity (MMI/Shindo-like 1..12) for a single Japanese prefecture.
 */
export function estimatePrefectureIntensity(
  pref: JapanPrefecture,
  epiLat: number,
  epiLon: number,
  magnitude: number,
  depthKm: number
): number {
  const distKm = effectiveDistToBoxKm(
    epiLat,
    epiLon,
    pref.minLat,
    pref.maxLat,
    pref.minLon,
    pref.maxLon,
    pref.lat,
    pref.lon
  );
  return pgaToMmi(estimatePgaGal(magnitude, distKm, depthKm));
}

/**
 * Returns all Japanese prefectures whose expected shaking intensity meets or exceeds thresholdMmi
 * (default 4.0 for authentic NHK EEW yellow warning highlighting), sorted strongest first.
 */
export function getWarnedJapanPrefectures(
  epiLat: number,
  epiLon: number,
  magnitude: number,
  depthKm: number,
  thresholdMmi = 4.0
): { pref: JapanPrefecture; mmi: number }[] {
  const results: { pref: JapanPrefecture; mmi: number }[] = [];
  for (const pref of JAPAN_PREFECTURES) {
    const mmi = estimatePrefectureIntensity(pref, epiLat, epiLon, magnitude, depthKm);
    if (mmi >= thresholdMmi) {
      results.push({ pref, mmi });
    }
  }
  results.sort((a, b) => b.mmi - a.mmi);
  return results;
}

/**
 * Evaluates expected intensity for a world country polygon using closest point distance.
 */
export function estimateCountryIntensity(
  country: CountryFeature,
  epiLat: number,
  epiLon: number,
  magnitude: number,
  depthKm: number
): number {
  const clampedLat = Math.max(country.minLat, Math.min(country.maxLat, epiLat));
  const clampedLon = Math.max(country.minLon, Math.min(country.maxLon, epiLon));
  const distKm = haversineKm(epiLat, epiLon, clampedLat, clampedLon);
  return pgaToMmi(estimatePgaGal(magnitude, distKm, depthKm));
}
