export type RegionId = 'japan' | 'europe' | 'world';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED';

export type StationPhase = 'idle' | 'p_wave' | 's_wave' | 'coda';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface PolygonRing {
  points: [number, number][]; // [lon, lat]
  highlight?: boolean;
}

export interface FaultLine {
  name: string;
  type: 'subduction' | 'transform' | 'rift' | 'thrust';
  points: [number, number][]; // [lon, lat]
}

export interface SeismicStation {
  id: string;
  code: string;
  name: string;
  lat: number;
  lon: number;
  isMajorCity?: boolean;
}

export interface RegionPreset {
  name: string;
  lat: number;
  lon: number;
  magnitude: number;
  depthKm: number;
  description: string;
}

export interface RegionConfig {
  id: RegionId;
  label: string;
  shortLabel: string;
  subtitle: string;
  bounds: {
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
  };
  defaultEpicenter: LatLon;
  defaultTargetStationId: string;
  defaultMagnitude: number;
  defaultDepthKm: number;
  defaultTimeScale: number;
  maxWaveRadiusKm: number;
  gridStepDeg: number;
  scaleBarKm: number;
  land: PolygonRing[];
  borders?: PolygonRing[];
  faults: FaultLine[];
  stations: SeismicStation[];
  presets: RegionPreset[];
}

export interface TriggeredStationInfo {
  stationId: string;
  triggerTimeSec: number;
  distanceKm: number;
  peakPgaGal: number;
  peakMmi: number;
  sArrived: boolean;
  pDetectedPlayed?: boolean;
  sArrivalPlayed?: boolean;
}

export interface EEWState {
  active: boolean;
  level: 'advisory' | 'warning' | 'emergency';
  issuedAtSec: number;
  lastUpdatedAtSec: number;
  stationsUsed: number;
  estimatedLat: number;
  estimatedLon: number;
  estimatedMagnitude: number;
  estimatedDepthKm: number;
  confidencePct: number;
  uncertaintyKm: number;
  maxPredictedMmi: number;
  targetStationId: string;
  targetDistanceKm: number;
  targetEtaPSec: number;
  targetEtaSSec: number;
  targetPredictedMmi: number;
  alertSoundPlayed: boolean;
}

export interface EarthquakeEvent {
  id: string;
  regionId: RegionId;
  label: string;
  lat: number;
  lon: number;
  magnitude: number;
  depthKm: number;
  vpKmS: number;
  vsKmS: number;
  elapsedSec: number; // Simulation seconds since rupture
  createdAtMs: number;
  finished: boolean;
  maxStationsTriggered: number;
  maxPgaGal: number;
  maxMmi: number;
  triggered: Record<string, TriggeredStationInfo>;
  eew: EEWState;
  isDemo?: boolean;
  shakeTriggeredForTarget?: boolean;
}

export interface StationLiveReading {
  stationId: string;
  code: string;
  name: string;
  phase: StationPhase;
  distanceKm: number;
  pgaGal: number;
  mmi: number;
  peakMmi: number;
  peakPgaGal: number;
  etaPSec: number | null;
  etaSSec: number | null;
  instantValue: number; // normalized seismic motion
  isMajorCity?: boolean;
}

export interface QuakeHistoryEntry {
  id: string;
  regionId: RegionId;
  label: string;
  lat: number;
  lon: number;
  magnitude: number;
  depthKm: number;
  maxMmi: number;
  stationsTriggered: number;
  timestampMs: number;
}

export interface CameraState {
  zoom: number; // 1 = fit region
  offsetX: number; // normalized pan offset in map pixels at zoom 1
  offsetY: number;
}

export interface SimulationSnapshot {
  activeEvents: EarthquakeEvent[];
  stationReadings: StationLiveReading[];
  activeEewEventId: string | null;
  targetStationId: string;
  elapsedClockSec: number;
  recentHistory: QuakeHistoryEntry[];
}
