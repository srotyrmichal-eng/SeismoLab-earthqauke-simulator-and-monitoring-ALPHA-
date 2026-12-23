import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pause,
  Play,
  Radio,
  RotateCcw,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ControlPanel } from './components/ControlPanel';
import { EEWAlertBanner } from './components/EEWAlertBanner';
import { LiveDataPanel } from './components/LiveDataPanel';
import { SeismoSample } from './components/SeismographCanvas';
import { TelemetryTray } from './components/TelemetryTray';
import { TitleScreen } from './components/TitleScreen';
import { TVBroadcastMode } from './components/TVBroadcastMode';
import { seismoAudio } from './sim/audio';
import {
  fetchLiveEarthquakes,
  LiveEarthquake,
  LiveWindow,
} from './sim/liveQuakes';
import {
  buildProjection,
  projectLatLon,
  ProjectionViewport,
  REGIONS,
  unprojectXY,
} from './sim/maps';
import {
  createEarthquakeEvent,
  evaluateStationWave,
  getSurfaceWaveRadiusKm,
  updateEventEEW,
} from './sim/physics';
import { renderSeismoMap } from './sim/renderer';
import {
  CameraState,
  EarthquakeEvent,
  GameState,
  LatLon,
  QuakeHistoryEntry,
  RegionId,
  RegionPreset,
  StationLiveReading,
} from './sim/types';

const HISTORY_STORAGE_KEY = 'seismolab_history_v1';

const TIME_SCALES: Record<RegionId, number[]> = {
  japan: [1, 2, 4, 10],
  europe: [1, 2, 3, 8],
  world: [10, 25, 45, 90],
};

function loadHistory(): QuakeHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 30);
  } catch {
    return [];
  }
}

function saveHistory(entries: QuakeHistoryEntry[]): void {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [appMode, setAppMode] = useState<'simulation' | 'live'>('simulation');
  const [tvOpen, setTvOpen] = useState<boolean>(false);
  const [regionId, setRegionId] = useState<RegionId>('world');
  const [epicenter, setEpicenter] = useState<LatLon>(REGIONS.world.defaultEpicenter);
  const [magnitude, setMagnitude] = useState<number>(REGIONS.world.defaultMagnitude);
  const [depthKm, setDepthKm] = useState<number>(REGIONS.world.defaultDepthKm);
  const [targetStationId, setTargetStationId] = useState<string>(
    REGIONS.world.defaultTargetStationId
  );
  const [timeScale, setTimeScale] = useState<number>(REGIONS.world.defaultTimeScale);
  const [muted, setMuted] = useState<boolean>(false);
  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [trayOpen, setTrayOpen] = useState<boolean>(true);
  const [showFaults, setShowFaults] = useState<boolean>(true);
  const [showStationLabels, setShowStationLabels] = useState<boolean>(true);
  const [showFeltPreview, setShowFeltPreview] = useState<boolean>(true);
  const [showRealRadars, setShowRealRadars] = useState<boolean>(true);
  const [showCities, setShowCities] = useState<boolean>(true);
  const [dismissedEewIds, setDismissedEewIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<QuakeHistoryEntry[]>(() => loadHistory());

  // Real-time LIVE earthquake monitoring state (USGS + EMSC)
  const [liveWindow, setLiveWindow] = useState<LiveWindow>('day');
  const [liveMinMag, setLiveMinMag] = useState<number>(-1);
  const [liveQuakes, setLiveQuakes] = useState<LiveEarthquake[]>([]);
  const [liveSelectedId, setLiveSelectedId] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(false);
  const [liveLastUpdatedMs, setLiveLastUpdatedMs] = useState<number | null>(null);
  const [liveUsgsOk, setLiveUsgsOk] = useState<boolean>(true);
  const [liveEmscOk, setLiveEmscOk] = useState<boolean>(true);
  const [liveUsgsCount, setLiveUsgsCount] = useState<number>(0);
  const [liveEmscCount, setLiveEmscCount] = useState<number>(0);
  const [liveErrors, setLiveErrors] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Throttled UI telemetry snapshot
  const [uiEvents, setUiEvents] = useState<EarthquakeEvent[]>([]);
  const [uiReadings, setUiReadings] = useState<StationLiveReading[]>([]);

  const region = REGIONS[regionId];
  const visibleLiveQuakes = useMemo(
    () => liveQuakes.filter((q) => q.magnitude >= liveMinMag),
    [liveQuakes, liveMinMag]
  );

  // Mutable simulation refs (isolated from React render loop for 60fps canvas!)
  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const projRef = useRef<ProjectionViewport | null>(null);
  const eventsRef = useRef<EarthquakeEvent[]>([]);
  const readingsByIdRef = useRef<Map<string, StationLiveReading>>(new Map());
  const seismoSamplesRef = useRef<SeismoSample[]>([]);
  const cameraRef = useRef<CameraState>({ zoom: 1, offsetX: 0, offsetY: 0 });
  const hoverLatLonRef = useRef<LatLon | null>(null);
  const hoveredStationIdRef = useRef<string | null>(null);
  const hoveredLiveQuakeIdRef = useRef<string | null>(null);
  const seenLiveIdsRef = useRef<Set<string>>(new Set());
  const firstLiveLoadRef = useRef<boolean>(true);
  const hadUiEventsRef = useRef<boolean>(false);
  const shakeRef = useRef<{ intensity: number; x: number; y: number }>({
    intensity: 0,
    x: 0,
    y: 0,
  });
  const demoSpawnTimerRef = useRef<number>(0.6);
  const draggingRef = useRef<{
    active: boolean;
    button: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
    moved: boolean;
  }>({
    active: false,
    button: 0,
    startX: 0,
    startY: 0,
    origOffsetX: 0,
    origOffsetY: 0,
    moved: false,
  });

  // Live mirrors for RAF closure
  const stateRef = useRef({
    gameState,
    appMode,
    tvOpen,
    region,
    epicenter,
    magnitude,
    depthKm,
    targetStationId,
    timeScale,
    showFaults,
    showStationLabels,
    showFeltPreview,
    showRealRadars,
    showCities,
    liveQuakes,
    visibleLiveQuakes,
    liveSelectedId,
    liveMinMag,
  });

  useEffect(() => {
    stateRef.current = {
      gameState,
      appMode,
      tvOpen,
      region,
      epicenter,
      magnitude,
      depthKm,
      targetStationId,
      timeScale,
      showFaults,
      showStationLabels,
      showFeltPreview,
      showRealRadars,
      showCities,
      liveQuakes,
      visibleLiveQuakes,
      liveSelectedId,
      liveMinMag,
    };
  }, [
    gameState,
    appMode,
    tvOpen,
    region,
    epicenter,
    magnitude,
    depthKm,
    targetStationId,
    timeScale,
    showFaults,
    showStationLabels,
    showFeltPreview,
    showRealRadars,
    showCities,
    liveQuakes,
    visibleLiveQuakes,
    liveSelectedId,
    liveMinMag,
  ]);

  // Cache canvas size via ResizeObserver so the 60fps loop never triggers forced layout reflows
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const updateSize = () => {
      const w = Math.max(200, Math.floor(canvas.clientWidth));
      const h = Math.max(200, Math.floor(canvas.clientHeight));
      canvasSizeRef.current = { w, h };
    };
    updateSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateSize);
      ro.observe(canvas);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [tvOpen]);

  // Clear waveform buffer on region / target station switch
  useEffect(() => {
    seismoSamplesRef.current = [];
  }, [regionId, targetStationId]);

  const handleRegionChange = useCallback((nextId: RegionId) => {
    const next = REGIONS[nextId];
    setRegionId(nextId);
    setEpicenter(next.defaultEpicenter);
    setMagnitude(next.defaultMagnitude);
    setDepthKm(next.defaultDepthKm);
    setTargetStationId(next.defaultTargetStationId);
    setTimeScale(next.defaultTimeScale);
    cameraRef.current = { zoom: 1, offsetX: 0, offsetY: 0 };
    eventsRef.current = [];
    readingsByIdRef.current.clear();
    seismoSamplesRef.current = [];
    setDismissedEewIds(new Set());
    setUiEvents([]);
    setUiReadings([]);
  }, []);

  const stopBroadcastSpeechAndAudio = useCallback(() => {
    seismoAudio.stopAllBroadcastAudio();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancellation errors
      }
    }
  }, []);

  const handleOpenTv = useCallback(() => {
    seismoAudio.unlock();
    setAppMode('simulation');
    setTvOpen(true);
  }, []);

  const handleCloseTv = useCallback(() => {
    stopBroadcastSpeechAndAudio();
    setTvOpen(false);
  }, [stopBroadcastSpeechAndAudio]);

  // Load real earthquakes from USGS + EMSC
  const loadLiveFeed = useCallback(async (wMode: LiveWindow) => {
    setLiveLoading(true);
    try {
      const result = await fetchLiveEarthquakes(wMode);
      setLiveQuakes(result.quakes);
      setLiveUsgsCount(result.usgsCount);
      setLiveEmscCount(result.emscCount);
      setLiveUsgsOk(result.usgsOk);
      setLiveEmscOk(result.emscOk);
      setLiveLastUpdatedMs(result.fetchedAtMs);
      setLiveErrors(result.errors);
      setNowMs(Date.now());

      // Ping audibly if a brand-new real earthquake arrives after the initial load
      if (!firstLiveLoadRef.current) {
        let newestNew: LiveEarthquake | null = null;
        for (const q of result.quakes) {
          if (!seenLiveIdsRef.current.has(q.id)) {
            if (!newestNew || q.magnitude > newestNew.magnitude) newestNew = q;
          }
        }
        if (newestNew) {
          if (newestNew.magnitude >= 5.0) {
            seismoAudio.playEEWAlert(newestNew.magnitude >= 6.5 ? 'emergency' : 'warning');
          } else if (newestNew.magnitude >= 3.0) {
            seismoAudio.playStationPing(Math.min(1, newestNew.magnitude / 6));
          }
        }
      }

      const seen = seenLiveIdsRef.current;
      for (const q of result.quakes) seen.add(q.id);
      firstLiveLoadRef.current = false;

      setLiveSelectedId((prev) => {
        if (prev && result.quakes.some((q) => q.id === prev)) return prev;
        return result.quakes[0]?.id || null;
      });
    } catch (err) {
      setLiveErrors([String((err as Error)?.message || 'Nepodařilo se načíst živá data')]);
    } finally {
      setLiveLoading(false);
    }
  }, []);

  // Auto-poll live feed every 20 seconds when in Real Data mode
  useEffect(() => {
    if (appMode !== 'live' || gameState === 'TITLE_MENU') return;
    loadLiveFeed(liveWindow);
    const pollId = window.setInterval(() => {
      loadLiveFeed(liveWindow);
    }, 20_000);
    const clockId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(pollId);
      window.clearInterval(clockId);
    };
  }, [appMode, liveWindow, gameState, loadLiveFeed]);

  const focusMapOnLatLon = useCallback((lat: number, lon: number, targetZoom?: number) => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    const z = targetZoom ? Math.max(cam.zoom, targetZoom) : cam.zoom;
    const baseProj = buildProjection(stateRef.current.region, rect.width, rect.height, z, 0, 0);
    const dx = (lon - baseProj.centerLon) * baseProj.cosLat * baseProj.scale;
    const dy = -(lat - baseProj.centerLat) * baseProj.scale;
    cam.zoom = z;
    cam.offsetX = -dx;
    cam.offsetY = -dy;
  }, []);

  const triggerEarthquakeAt = useCallback(
    (lat: number, lon: number, mw: number, depth: number, customRegionId?: RegionId) => {
      seismoAudio.unlock();
      const targetRegion = customRegionId ? REGIONS[customRegionId] : stateRef.current.region;
      const targetSt = targetRegion.stations.find((s) => s.id === stateRef.current.targetStationId)
        ? stateRef.current.targetStationId
        : targetRegion.defaultTargetStationId;

      const eq = createEarthquakeEvent(targetRegion, lat, lon, mw, depth, targetSt, false);
      eventsRef.current = [...eventsRef.current.filter((e) => !e.isDemo).slice(-5), eq];
      seismoAudio.playRupture(mw);

      shakeRef.current.intensity = Math.max(
        shakeRef.current.intensity,
        Math.min(7, Math.max(0, (mw - 5.2) * 1.4))
      );

      const entry: QuakeHistoryEntry = {
        id: eq.id,
        regionId: targetRegion.id,
        label: eq.label,
        lat: eq.lat,
        lon: eq.lon,
        magnitude: eq.magnitude,
        depthKm: eq.depthKm,
        maxMmi: 1,
        stationsTriggered: 0,
        timestampMs: eq.createdAtMs,
      };
      setHistory((prev) => {
        const updated = [entry, ...prev].slice(0, 30);
        saveHistory(updated);
        return updated;
      });
    },
    []
  );

  const handleSimulateLiveQuake = useCallback(
    (q: LiveEarthquake) => {
      seismoAudio.unlock();
      stopBroadcastSpeechAndAudio();
      setTvOpen(false);
      setAppMode('simulation');
      const targetRegion: RegionId =
        q.lon >= 127 && q.lon <= 148 && q.lat >= 30 && q.lat <= 46
          ? 'japan'
          : q.lon >= 6 && q.lon <= 24 && q.lat >= 44 && q.lat <= 54
            ? 'europe'
            : 'world';
      if (targetRegion !== regionId) {
        handleRegionChange(targetRegion);
      }
      setEpicenter({ lat: q.lat, lon: q.lon });
      setMagnitude(Math.max(2.0, Math.min(10.9, Number(q.magnitude.toFixed(1)))));
      setDepthKm(Math.max(5, Math.min(650, Math.round(q.depthKm || 10))));
      setTimeout(() => {
        triggerEarthquakeAt(
          q.lat,
          q.lon,
          Math.max(2.0, Math.min(10.9, q.magnitude)),
          Math.max(5, Math.min(650, Math.round(q.depthKm || 10))),
          targetRegion
        );
      }, 40);
    },
    [regionId, handleRegionChange, triggerEarthquakeAt, stopBroadcastSpeechAndAudio]
  );

  const handleTriggerQuake = useCallback(() => {
    const s = stateRef.current;
    triggerEarthquakeAt(s.epicenter.lat, s.epicenter.lon, s.magnitude, s.depthKm);
  }, [triggerEarthquakeAt]);

  const handleApplyPreset = useCallback(
    (preset: RegionPreset) => {
      setEpicenter({ lat: preset.lat, lon: preset.lon });
      setMagnitude(preset.magnitude);
      setDepthKm(preset.depthKm);
      triggerEarthquakeAt(preset.lat, preset.lon, preset.magnitude, preset.depthKm);
    },
    [triggerEarthquakeAt]
  );

  const handleReplayHistory = useCallback(
    (entry: QuakeHistoryEntry) => {
      if (entry.regionId !== regionId) {
        handleRegionChange(entry.regionId);
      }
      setEpicenter({ lat: entry.lat, lon: entry.lon });
      setMagnitude(entry.magnitude);
      setDepthKm(entry.depthKm);
      setTimeout(() => {
        triggerEarthquakeAt(entry.lat, entry.lon, entry.magnitude, entry.depthKm, entry.regionId);
      }, 30);
    },
    [regionId, handleRegionChange, triggerEarthquakeAt]
  );

  const handleClearWaves = useCallback(() => {
    eventsRef.current = [];
    readingsByIdRef.current.clear();
    seismoSamplesRef.current = [];
    setDismissedEewIds(new Set());
    setUiEvents([]);
  }, []);

  const handleToggleMute = useCallback(() => {
    seismoAudio.unlock();
    const isNowMuted = seismoAudio.toggleMute();
    setMuted(isNowMuted);
  }, []);

  const handleResetView = useCallback(() => {
    cameraRef.current = { zoom: 1, offsetX: 0, offsetY: 0 };
  }, []);

  const handleZoomBy = useCallback((factor: number) => {
    const cam = cameraRef.current;
    cam.zoom = Math.max(0.85, Math.min(12.0, cam.zoom * factor));
  }, []);

  const handleStartGame = useCallback(() => {
    seismoAudio.unlock();
    stopBroadcastSpeechAndAudio();
    eventsRef.current = [];
    readingsByIdRef.current.clear();
    seismoSamplesRef.current = [];
    setTvOpen(false);
    setAppMode('simulation');
    setGameState('PLAYING');
  }, [stopBroadcastSpeechAndAudio]);

  const handleStartLive = useCallback(() => {
    seismoAudio.unlock();
    stopBroadcastSpeechAndAudio();
    eventsRef.current = [];
    readingsByIdRef.current.clear();
    seismoSamplesRef.current = [];
    setRegionId('world');
    cameraRef.current = { zoom: 1, offsetX: 0, offsetY: 0 };
    setTvOpen(false);
    setAppMode('live');
    setGameState('PLAYING');
    setPanelOpen(true);
  }, [stopBroadcastSpeechAndAudio]);

  const handleSwitchMode = useCallback(
    (nextMode: 'simulation' | 'live') => {
      seismoAudio.unlock();
      stopBroadcastSpeechAndAudio();
      setTvOpen(false);
      setAppMode(nextMode);
      if (nextMode === 'live') {
        setRegionId('world');
        cameraRef.current = { zoom: 1, offsetX: 0, offsetY: 0 };
      }
    },
    [stopBroadcastSpeechAndAudio]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (tvOpen) {
          handleCloseTv();
          return;
        }
        setGameState((prev) =>
          prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
        );
        return;
      }

      if (gameState === 'TITLE_MENU') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (gameState === 'PLAYING' && !tvOpen) {
        if (appMode === 'simulation' && e.code === 'Space') {
          e.preventDefault();
          handleTriggerQuake();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          handleResetView();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState,
    appMode,
    tvOpen,
    handleCloseTv,
    handleToggleMute,
    handleStartGame,
    handleTriggerQuake,
    handleResetView,
  ]);

  // Main 60fps simulation + canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let totalTime = 0;
    let uiSyncAccum = 0;
    let sampleAccum = 0;

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      totalTime += dt;

      const s = stateRef.current;
      const isTitle = s.gameState === 'TITLE_MENU';
      const isPaused = s.gameState === 'PAUSED';
      const isLive = s.appMode === 'live' && !isTitle;
      const isTvActive = s.appMode === 'simulation' && s.tvOpen && !isTitle;

      // Ambient demo waves on Title Screen
      if (isTitle) {
        demoSpawnTimerRef.current -= dt;
        if (demoSpawnTimerRef.current <= 0) {
          demoSpawnTimerRef.current = 4.6;
          const preset =
            s.region.presets[Math.floor(Math.random() * s.region.presets.length)];
          const jitterLat = (Math.random() - 0.5) * (s.region.id === 'world' ? 12 : 2.2);
          const jitterLon = (Math.random() - 0.5) * (s.region.id === 'world' ? 16 : 2.6);
          const demoEq = createEarthquakeEvent(
            s.region,
            preset.lat + jitterLat,
            preset.lon + jitterLon,
            preset.magnitude,
            preset.depthKm,
            s.targetStationId,
            true
          );
          eventsRef.current = [...eventsRef.current.slice(-2), demoEq];
        }
      }

      // Advance simulation physics when not paused, not live, and not inside TV broadcast overlay
      if (!isPaused && !isLive && !isTvActive) {
        const simDt = dt * (isTitle ? s.region.defaultTimeScale * 1.15 : s.timeScale);
        for (const eq of eventsRef.current) {
          eq.elapsedSec += simDt;
          const pRadius = getSurfaceWaveRadiusKm(eq.elapsedSec, eq.vpKmS, eq.depthKm);
          if (pRadius > s.region.maxWaveRadiusKm * (eq.isDemo ? 0.72 : 1.35)) {
            eq.finished = true;
          }
        }
        eventsRef.current = eventsRef.current.filter((eq) => !eq.finished);

        const nextReadings = new Map<string, StationLiveReading>();
        let targetSignalTotal = 0;
        let targetPhaseTotal: StationLiveReading['phase'] = 'idle';

        for (const st of s.region.stations) {
          let phase: StationLiveReading['phase'] = 'idle';
          let pga = 0;
          let mmi = 1;
          let peakMmi = 1;
          let peakPga = 0;
          let nearestDist = 0;
          let etaP: number | null = null;
          let etaS: number | null = null;
          let signalSum = 0;

          for (const eq of eventsRef.current) {
            const res = evaluateStationWave(eq, st);
            signalSum += res.signal;

            if (nearestDist === 0 || res.distKm < nearestDist) {
              nearestDist = res.distKm;
            }
            if (res.pgaGal > pga) pga = res.pgaGal;
            if (res.mmi > mmi) mmi = res.mmi;

            if (res.phase !== 'idle') {
              let trig = eq.triggered[st.id];
              if (!trig) {
                trig = {
                  stationId: st.id,
                  triggerTimeSec: eq.elapsedSec,
                  distanceKm: res.distKm,
                  peakPgaGal: res.pgaGal,
                  peakMmi: res.mmi,
                  sArrived: res.phase === 's_wave' || res.phase === 'coda',
                };
                eq.triggered[st.id] = trig;
                if (!eq.isDemo) {
                  seismoAudio.playStationPing(Math.min(1, res.mmi / 8));
                }
              }
              if (res.pgaGal > trig.peakPgaGal) trig.peakPgaGal = res.pgaGal;
              if (res.mmi > trig.peakMmi) trig.peakMmi = res.mmi;
              if (trig.peakMmi > eq.maxMmi) eq.maxMmi = trig.peakMmi;
              if (trig.peakPgaGal > eq.maxPgaGal) eq.maxPgaGal = trig.peakPgaGal;

              if (
                !eq.isDemo &&
                !trig.sArrived &&
                (res.phase === 's_wave' || res.phase === 'coda')
              ) {
                trig.sArrived = true;
                if (st.id === s.targetStationId) {
                  seismoAudio.playSWaveRumble(res.mmi);
                  shakeRef.current.intensity = Math.max(
                    shakeRef.current.intensity,
                    Math.min(10, Math.max(0, (res.mmi - 2.2) * 1.35))
                  );
                }
              }
            }

            const existingTrig = eq.triggered[st.id];
            if (existingTrig) {
              if (existingTrig.peakMmi > peakMmi) peakMmi = existingTrig.peakMmi;
              if (existingTrig.peakPgaGal > peakPga) peakPga = existingTrig.peakPgaGal;
            }

            const rank = (p: StationLiveReading['phase']) =>
              p === 's_wave' ? 3 : p === 'p_wave' ? 2 : p === 'coda' ? 1 : 0;
            if (rank(res.phase) > rank(phase)) {
              phase = res.phase;
            }
            if (res.etaPSec !== null && (etaP === null || res.etaPSec < etaP)) {
              etaP = res.etaPSec;
            }
            if (res.etaSSec !== null && (etaS === null || res.etaSSec < etaS)) {
              etaS = res.etaSSec;
            }
          }

          nextReadings.set(st.id, {
            stationId: st.id,
            code: st.code,
            name: st.name,
            phase,
            distanceKm: nearestDist,
            pgaGal: pga,
            mmi,
            peakMmi,
            peakPgaGal: peakPga,
            etaPSec: etaP,
            etaSSec: etaS,
            instantValue: signalSum,
            isMajorCity: st.isMajorCity,
          });

          if (st.id === s.targetStationId) {
            targetSignalTotal = signalSum;
            targetPhaseTotal = phase;
          }
        }

        for (const eq of eventsRef.current) {
          eq.maxStationsTriggered = Object.keys(eq.triggered).length;
          const newlyActivated = updateEventEEW(eq, s.region, s.targetStationId);
          if (newlyActivated && !eq.eew.alertSoundPlayed && !eq.isDemo) {
            eq.eew.alertSoundPlayed = true;
            seismoAudio.playEEWAlert(eq.eew.level);
          }
        }

        readingsByIdRef.current = nextReadings;

        sampleAccum += dt;
        if (sampleAccum >= 0.032) {
          sampleAccum = 0;
          const micro = (Math.random() - 0.5) * 0.045;
          const ew = targetSignalTotal * 1.15 + micro + Math.sin(totalTime * 29) * Math.abs(targetSignalTotal) * 0.25;
          const ns =
            targetSignalTotal * 0.92 +
            (Math.random() - 0.5) * 0.045 +
            Math.cos(totalTime * 23) * Math.abs(targetSignalTotal) * 0.28;
          const z =
            targetSignalTotal * (targetPhaseTotal === 'p_wave' ? 1.2 : 0.62) +
            (Math.random() - 0.5) * 0.038;

          const buf = seismoSamplesRef.current;
          buf.push({ ew, ns, z, phase: targetPhaseTotal });
          if (buf.length > 240) buf.shift();
        }
      }

      // Decay camera shake smoothly
      if (shakeRef.current.intensity > 0.02) {
        shakeRef.current.x = (Math.random() - 0.5) * 2 * shakeRef.current.intensity;
        shakeRef.current.y = (Math.random() - 0.5) * 2 * shakeRef.current.intensity;
        shakeRef.current.intensity *= Math.pow(0.08, dt);
      } else {
        shakeRef.current.x = 0;
        shakeRef.current.y = 0;
        shakeRef.current.intensity = 0;
      }

      // Render high-precision real-world map canvas (skipped when hidden behind TV broadcast overlay)
      const canvas = mapCanvasRef.current;
      if (canvas && !isTvActive) {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        let { w, h } = canvasSizeRef.current;
        if (w < 200 || h < 200) {
          w = Math.max(200, Math.floor(canvas.clientWidth));
          h = Math.max(200, Math.floor(canvas.clientHeight));
          canvasSizeRef.current = { w, h };
        }

        if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
          canvas.width = w * dpr;
          canvas.height = h * dpr;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          projRef.current = renderSeismoMap({
            ctx,
            width: w,
            height: h,
            region: s.region,
            camera: cameraRef.current,
            events: eventsRef.current,
            readingsById: readingsByIdRef.current,
            selectedEpicenter: s.epicenter,
            selectedMagnitude: s.magnitude,
            selectedDepthKm: s.depthKm,
            targetStationId: s.targetStationId,
            hoveredStationId: hoveredStationIdRef.current,
            hoverLatLon: hoverLatLonRef.current,
            showFaults: s.showFaults,
            showStationLabels: s.showStationLabels,
            showFeltPreview: s.showFeltPreview,
            showRealRadars: isLive ? true : s.showRealRadars,
            showCities: s.showCities,
            showCountryBorders: true,
            shakeOffsetX: shakeRef.current.x,
            shakeOffsetY: shakeRef.current.y,
            timeSec: totalTime,
            isTitleMode: isTitle,
            isLiveMode: isLive,
            liveQuakes: isLive ? s.visibleLiveQuakes : [],
            selectedLiveQuakeId: s.liveSelectedId,
            hoveredLiveQuakeId: hoveredLiveQuakeIdRef.current,
            nowMs: Date.now(),
          });
        }
      }

      // Push throttled snapshot to React panels (~10 Hz) only when active events exist
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.1 && !isTitle && !isLive && !isTvActive) {
        uiSyncAccum = 0;
        const rawActive = eventsRef.current.filter((e) => !e.isDemo);
        if (rawActive.length > 0) {
          hadUiEventsRef.current = true;
          const activeList = rawActive.map((e) => ({ ...e, eew: { ...e.eew } }));
          setUiEvents(activeList);
          setUiReadings(Array.from(readingsByIdRef.current.values()));

          setHistory((prev) => {
            let changed = false;
            const next = prev.map((item) => {
              const match = activeList.find((e) => e.id === item.id);
              if (
                match &&
                (match.maxStationsTriggered !== item.stationsTriggered ||
                  match.maxMmi > item.maxMmi)
              ) {
                changed = true;
                return {
                  ...item,
                  stationsTriggered: match.maxStationsTriggered,
                  maxMmi: Math.max(item.maxMmi, match.maxMmi),
                };
              }
              return item;
            });
            if (changed) saveHistory(next);
            return changed ? next : prev;
          });
        } else if (hadUiEventsRef.current) {
          hadUiEventsRef.current = false;
          setUiEvents([]);
          setUiReadings(Array.from(readingsByIdRef.current.values()));
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Hit-testing helpers
  const hitTestStation = useCallback((x: number, y: number): string | null => {
    const proj = projRef.current;
    if (!proj) return null;
    let bestId: string | null = null;
    let bestDist = 14;
    for (const st of stateRef.current.region.stations) {
      const p = projectLatLon(proj, st.lat, st.lon);
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestId = st.id;
      }
    }
    return bestId;
  }, []);

  const hitTestLiveQuake = useCallback((x: number, y: number): LiveEarthquake | null => {
    const proj = projRef.current;
    if (!proj) return null;
    const filtered = stateRef.current.liveQuakes.filter(
      (q) => q.magnitude >= stateRef.current.liveMinMag
    );
    let best: LiveEarthquake | null = null;
    let bestDist = 18;
    for (const q of filtered) {
      const p = projectLatLon(proj, q.lat, q.lon);
      const r = Math.max(6, Math.min(20, 4 + q.magnitude * 1.9));
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < Math.max(bestDist, r + 4) && d < bestDist) {
        bestDist = d;
        best = q;
      }
    }
    return best;
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    seismoAudio.unlock();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    draggingRef.current = {
      active: true,
      button: e.button,
      startX: x,
      startY: y,
      origOffsetX: cameraRef.current.offsetX,
      origOffsetY: cameraRef.current.offsetY,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (projRef.current) {
      hoverLatLonRef.current = unprojectXY(projRef.current, x, y);
    }

    if (stateRef.current.appMode === 'live') {
      const hit = hitTestLiveQuake(x, y);
      hoveredLiveQuakeIdRef.current = hit?.id || null;
      hoveredStationIdRef.current = null;
    } else {
      hoveredStationIdRef.current = hitTestStation(x, y);
      hoveredLiveQuakeIdRef.current = null;
    }

    const drag = draggingRef.current;
    if (drag.active) {
      const dx = x - drag.startX;
      const dy = y - drag.startY;
      if (Math.hypot(dx, dy) > 5) {
        drag.moved = true;
      }
      if (drag.moved) {
        cameraRef.current.offsetX = drag.origOffsetX + dx;
        cameraRef.current.offsetY = drag.origOffsetY + dy;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = draggingRef.current;
    if (!drag.active) return;
    drag.active = false;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!drag.moved && drag.button === 0 && gameState === 'PLAYING') {
      if (appMode === 'live') {
        const hit = hitTestLiveQuake(x, y);
        if (hit) {
          setLiveSelectedId(hit.id);
        }
      } else {
        const stationHit = hitTestStation(x, y);
        if (stationHit) {
          setTargetStationId(stationHit);
        } else {
          const proj =
            projRef.current ||
            buildProjection(
              region,
              rect.width,
              rect.height,
              cameraRef.current.zoom,
              cameraRef.current.offsetX,
              cameraRef.current.offsetY
            );
          setEpicenter(unprojectXY(proj, x, y));
        }
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const cam = cameraRef.current;
    const factor = e.deltaY < 0 ? 1.18 : 0.85;
    const nextZoom = Math.max(0.85, Math.min(12.0, cam.zoom * factor));
    const ratio = nextZoom / cam.zoom;

    // Zoom smoothly toward cursor position
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    cam.offsetX = mx - cx - (mx - cx - cam.offsetX) * ratio;
    cam.offsetY = my - cy - (my - cy - cam.offsetY) * ratio;
    cam.zoom = nextZoom;
  };

  const activeEewEvent = useMemo(() => {
    const candidates = uiEvents.filter(
      (ev) => ev.eew.active && !dismissedEewIds.has(ev.id)
    );
    if (candidates.length === 0) return null;
    return candidates[candidates.length - 1];
  }, [uiEvents, dismissedEewIds]);

  const latestActiveEvent = uiEvents.length > 0 ? uiEvents[uiEvents.length - 1] : null;
  const targetStationReading =
    uiReadings.find((r) => r.stationId === targetStationId) ||
    uiReadings[0] || {
      stationId: targetStationId,
      code: region.stations[0].code,
      name: region.stations[0].name,
      phase: 'idle' as const,
      distanceKm: 0,
      pgaGal: 0,
      mmi: 1,
      peakMmi: 1,
      peakPgaGal: 0,
      etaPSec: null,
      etaSSec: null,
      instantValue: 0,
    };

  const targetStationObj =
    region.stations.find((s) => s.id === targetStationId) || region.stations[0];

  return (
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-[#070d16] text-slate-100 select-none">
      {/* Compact observatory top ribbon */}
      {gameState !== 'TITLE_MENU' && (
        <header className="h-12 px-3 sm:px-4 bg-[#0b121d] border-b border-[#202e42] flex items-center justify-between gap-4 shrink-0 z-20">
          {/* Brand + Mode Switch */}
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              SeismoLab
            </span>

            <div className="flex items-center gap-0.5 p-0.5 bg-[#121b28] border border-[#223146] rounded">
              <button
                onClick={() => handleSwitchMode('simulation')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  appMode === 'simulation' && !tvOpen
                    ? 'bg-sky-500/22 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Simulace
              </button>
              <button
                onClick={() => handleSwitchMode('live')}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-sm whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                  appMode === 'live'
                    ? 'bg-emerald-500/22 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Radio className={`w-3 h-3 ${appMode === 'live' ? 'text-emerald-400 animate-pulse' : ''}`} />
                <span>Reálná data</span>
              </button>
            </div>

            {/* TV Broadcast mode toggle — strictly available inside Simulace, never in Reálná data */}
            {appMode === 'simulation' && (
              <button
                onClick={() => (tvOpen ? handleCloseTv() : handleOpenTv())}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded border whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 transition-colors ${
                  tvOpen
                    ? 'bg-red-500/22 border-red-500/55 text-red-200'
                    : 'bg-[#121b28] border-[#223146] text-slate-300 hover:text-white hover:border-[#344b6b]'
                }`}
                title={tvOpen ? 'Zpět do mapy simulace' : 'Otevřít režim televize'}
              >
                <Tv className={`w-3.5 h-3.5 ${tvOpen ? 'text-red-300' : ''}`} />
                <span>Televize</span>
              </button>
            )}
          </div>

          {/* Region switcher (works in both Simulace and Reálná data!) */}
          <div className="flex items-center gap-1 p-0.5 bg-[#121b28] border border-[#223146] rounded">
            {(['world', 'europe', 'japan'] as RegionId[]).map((id) => (
              <button
                key={id}
                onClick={() => handleRegionChange(id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  regionId === id
                    ? 'bg-[#223248] text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span className="hidden md:inline">{REGIONS[id].label}</span>
                <span className="md:hidden">{REGIONS[id].shortLabel}</span>
              </button>
            ))}
          </div>

          {/* Right tools: speed, clear, audio, pause */}
          <div className="flex items-center gap-1.5 shrink-0">
            {appMode === 'simulation' && !tvOpen && (
              <div className="hidden lg:flex items-center gap-0.5 bg-[#121b28] border border-[#223146] rounded p-0.5 font-mono text-[10px] tabular-nums">
                {TIME_SCALES[regionId].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => setTimeScale(spd)}
                    className={`px-1.5 py-1 rounded-sm cursor-pointer transition-colors ${
                      timeScale === spd
                        ? 'bg-amber-500/20 text-amber-300 font-semibold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>
            )}

            {appMode === 'simulation' && !tvOpen && uiEvents.length > 0 && (
              <button
                onClick={handleClearWaves}
                className="p-1.5 rounded border border-[#223146] bg-[#121b28] text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors cursor-pointer"
                title="Smazat aktivní vlny"
                aria-label="Smazat aktivní vlny"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={handleToggleMute}
              className={`p-1.5 rounded border transition-colors cursor-pointer ${
                muted
                  ? 'border-[#223146] bg-[#121b28] text-slate-500'
                  : 'border-[#2a3f5c] bg-[#152234] text-sky-300'
              }`}
              title={muted ? 'Zapnout zvuk (M)' : 'Ztlumit zvuk (M)'}
              aria-label={muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                if (tvOpen) {
                  stopBroadcastSpeechAndAudio();
                  setTvOpen(false);
                }
                setGameState((prev) => (prev === 'PAUSED' ? 'PLAYING' : 'PAUSED'));
              }}
              className="p-1.5 rounded border border-[#223146] bg-[#121b28] text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Pauza (Esc)"
              aria-label="Pauza"
            >
              {gameState === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </header>
      )}

      {/* Main map canvas viewport (kept mounted, hidden while TV mode is active) */}
      <main
        className={`relative flex-1 min-h-0 overflow-hidden ${
          gameState !== 'TITLE_MENU' && appMode === 'simulation' && tvOpen ? 'hidden' : 'block'
        }`}
      >
        <canvas
          ref={mapCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={() => {
            hoverLatLonRef.current = null;
            hoveredStationIdRef.current = null;
            hoveredLiveQuakeIdRef.current = null;
            draggingRef.current.active = false;
          }}
          onContextMenu={(e) => e.preventDefault()}
          onWheel={handleWheel}
          className={`absolute inset-0 w-full h-full block touch-none ${
            gameState === 'PLAYING'
              ? appMode === 'live'
                ? 'cursor-grab active:cursor-grabbing'
                : 'cursor-crosshair'
              : 'cursor-default'
          }`}
        />

        {/* Active Play HUD overlays */}
        {gameState !== 'TITLE_MENU' && (
          <>
            <div className="pointer-events-none absolute inset-x-3 top-3 bottom-3 flex items-start justify-between gap-3 z-10">
              {/* Left panel: Simulator Controls OR Real-Time Live Feed */}
              {appMode === 'simulation' ? (
                <ControlPanel
                  open={panelOpen}
                  onToggleOpen={() => setPanelOpen((o) => !o)}
                  region={region}
                  epicenter={epicenter}
                  magnitude={magnitude}
                  depthKm={depthKm}
                  onMagnitudeChange={setMagnitude}
                  onDepthChange={setDepthKm}
                  onTriggerQuake={handleTriggerQuake}
                  onApplyPreset={handleApplyPreset}
                  showFaults={showFaults}
                  onToggleFaults={() => setShowFaults((v) => !v)}
                  showStationLabels={showStationLabels}
                  onToggleStationLabels={() => setShowStationLabels((v) => !v)}
                  showFeltPreview={showFeltPreview}
                  onToggleFeltPreview={() => setShowFeltPreview((v) => !v)}
                  showRealRadars={showRealRadars}
                  onToggleRealRadars={() => setShowRealRadars((v) => !v)}
                  showCities={showCities}
                  onToggleCities={() => setShowCities((v) => !v)}
                  latestActiveEvent={latestActiveEvent}
                />
              ) : (
                <LiveDataPanel
                  open={panelOpen}
                  onToggleOpen={() => setPanelOpen((o) => !o)}
                  quakes={liveQuakes}
                  selectedQuakeId={liveSelectedId}
                  onSelectQuake={(q) => {
                    setLiveSelectedId(q.id);
                    focusMapOnLatLon(q.lat, q.lon, 2.2);
                  }}
                  onSimulateQuake={handleSimulateLiveQuake}
                  windowMode={liveWindow}
                  onWindowModeChange={setLiveWindow}
                  minMag={liveMinMag}
                  onMinMagChange={setLiveMinMag}
                  loading={liveLoading}
                  lastUpdatedMs={liveLastUpdatedMs}
                  usgsOk={liveUsgsOk}
                  emscOk={liveEmscOk}
                  usgsCount={liveUsgsCount}
                  emscCount={liveEmscCount}
                  errors={liveErrors}
                  onRefresh={() => loadLiveFeed(liveWindow)}
                  nowMs={nowMs}
                />
              )}

              {/* Right column: EEW Alert banner + map zoom controls */}
              <div className="flex flex-col items-end gap-2.5 max-h-full">
                {appMode === 'simulation' && activeEewEvent && (
                  <EEWAlertBanner
                    event={activeEewEvent}
                    targetStationName={targetStationObj.name}
                    onDismiss={() =>
                      setDismissedEewIds((prev) => new Set(prev).add(activeEewEvent.id))
                    }
                    onOpenTvMode={handleOpenTv}
                  />
                )}

                <div className="pointer-events-auto flex flex-col bg-[#0d141f]/95 border border-[#243347] rounded overflow-hidden">
                  <button
                    onClick={() => handleZoomBy(1.3)}
                    className="p-2 text-slate-300 hover:text-white hover:bg-[#192638] transition-colors cursor-pointer"
                    title="Přiblížit"
                    aria-label="Přiblížit"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleZoomBy(0.77)}
                    className="p-2 text-slate-300 hover:text-white hover:bg-[#192638] border-t border-[#1e2c3f] transition-colors cursor-pointer"
                    title="Oddálit"
                    aria-label="Oddálit"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={handleResetView}
                    className="p-2 text-slate-300 hover:text-white hover:bg-[#192638] border-t border-[#1e2c3f] transition-colors cursor-pointer"
                    title="Obnovit pohled (R)"
                    aria-label="Obnovit pohled"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {!panelOpen && (
              <div className="pointer-events-none absolute left-3 bottom-3 z-10 flex items-center gap-3 text-[10px] font-mono text-slate-300 bg-[#0d141f]/85 px-2.5 py-1 rounded border border-[#243347]">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-0.5 bg-sky-400" /> P-vlna
                </span>
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2.5 h-0.5 bg-amber-500" /> S-vlna
                </span>
              </div>
            )}
          </>
        )}

        {/* Title Screen overlay */}
        {gameState === 'TITLE_MENU' && (
          <TitleScreen
            selectedRegion={regionId}
            onSelectRegion={handleRegionChange}
            onStart={handleStartGame}
            onStartLive={handleStartLive}
          />
        )}

        {/* Pause modal */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060b12]/72 p-4">
            <div className="w-full max-w-xs bg-[#0d1521] border border-[#243347] rounded-md p-5 space-y-4 shadow-2xl text-center">
              <h2 className="text-lg font-bold text-white">Pozastaveno</h2>
              <p className="text-xs text-slate-400">
                Šíření vln je zastaveno. Pokračujte v pozorování nebo se vraťte na výběr oblasti.
              </p>
              <div className="space-y-2">
                <button
                  onClick={() => setGameState('PLAYING')}
                  className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded transition-colors cursor-pointer"
                >
                  Pokračovat
                </button>
                <button
                  onClick={() => {
                    handleClearWaves();
                    setGameState('TITLE_MENU');
                  }}
                  className="w-full py-2 bg-[#162233] hover:bg-[#1e2f46] text-slate-200 font-medium text-xs rounded border border-[#243347] transition-colors cursor-pointer"
                >
                  Úvodní obrazovka
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Television broadcast mode overlay (only available inside Simulace) */}
      {gameState !== 'TITLE_MENU' && appMode === 'simulation' && tvOpen && (
        <TVBroadcastMode
          regionId={regionId}
          history={history}
          muted={muted}
          onToggleMute={handleToggleMute}
          onBackToSim={handleCloseTv}
        />
      )}

      {/* Bottom collapsible telemetry tray (only in simulation map view) */}
      {gameState !== 'TITLE_MENU' && appMode === 'simulation' && !tvOpen && (
        <TelemetryTray
          open={trayOpen}
          onToggleOpen={() => setTrayOpen((o) => !o)}
          targetStation={targetStationReading}
          stationReadings={uiReadings}
          history={history}
          onSelectStation={(stId) => setTargetStationId(stId)}
          onReplayHistory={handleReplayHistory}
          samplesRef={seismoSamplesRef}
        />
      )}
    </div>
  );
}
