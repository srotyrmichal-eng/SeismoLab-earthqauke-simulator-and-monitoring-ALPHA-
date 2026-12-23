import { projectLatLon, ProjectionViewport } from './maps';
import { TsunamiLevel } from './tsunami';
import { RegionId } from './types';

export type TsunamiDrawLevel = Exclude<TsunamiLevel, 'none'>;

export interface TsunamiDrawStroke {
  id: string;
  level: TsunamiDrawLevel;
  /** Stroke thickness in logical map pixels (relative to a 900px reference width) */
  widthPx: number;
  /** Ordered sequence of [lon, lat] points */
  points: [number, number][];
}

export interface CustomTsunamiSlide {
  id: string;
  strokes: TsunamiDrawStroke[];
}

export interface CustomTsunamiScenario {
  id: string;
  name: string;
  regionId: RegionId;
  epicenterLat: number;
  epicenterLon: number;
  magnitude: number;
  slides: CustomTsunamiSlide[];
  updatedAt: number;
}

const STORAGE_KEY = 'seismolab_custom_tsunami_scenarios_v1';

export function makeSlideId(prefix = 'slide'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptySlide(): CustomTsunamiSlide {
  return {
    id: makeSlideId('slide'),
    strokes: [],
  };
}

export function createScenario(
  name: string,
  regionId: RegionId,
  epicenterLat: number,
  epicenterLon: number,
  magnitude: number
): CustomTsunamiScenario {
  return {
    id: makeSlideId('scen'),
    name: name.trim() || 'Nový scénář tsunami',
    regionId,
    epicenterLat,
    epicenterLon,
    magnitude,
    slides: [createEmptySlide()],
    updatedAt: Date.now(),
  };
}

export function loadCustomTsunamiScenarios(): CustomTsunamiScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is CustomTsunamiScenario =>
        s &&
        typeof s.id === 'string' &&
        typeof s.name === 'string' &&
        Array.isArray(s.slides) &&
        s.slides.length > 0
    );
  } catch {
    return [];
  }
}

export function saveCustomTsunamiScenarios(scenarios: CustomTsunamiScenario[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  } catch {
    // Ignore quota / storage errors silently
  }
}

/**
 * Returns the highest tsunami warning level present among a slide's drawn strokes.
 */
export function getHighestDrawLevel(strokes: TsunamiDrawStroke[]): TsunamiLevel {
  let hasAdv = false;
  let hasWarn = false;
  for (const s of strokes) {
    if (s.points.length === 0) continue;
    if (s.level === 'major') return 'major';
    if (s.level === 'warning') hasWarn = true;
    if (s.level === 'advisory') hasAdv = true;
  }
  if (hasWarn) return 'warning';
  if (hasAdv) return 'advisory';
  return 'none';
}

/**
 * Shared geographic stroke renderer used identically by:
 * - TsunamiSlideEditor (active strokes + faint onion-skin reference layer)
 * - TsunamiWarningMap (fullscreen TV broadcast)
 * - MiniTsunamiOverlay (transparent bottom-right mini-map)
 * - TVBroadcastRecorder (exported MP4/WebM video)
 *
 * Drawing strokes BEFORE the landmass polygons naturally clips every brushstroke
 * cleanly along the real 1:50m coastline, matching authentic NHK tsunami graphics.
 */
export function drawCustomTsunamiStrokes(
  ctx: CanvasRenderingContext2D,
  proj: ProjectionViewport,
  strokes: TsunamiDrawStroke[],
  options?: {
    alpha?: number;
    scaleFactor?: number;
  }
): void {
  if (!strokes || strokes.length === 0) return;

  const alpha = options?.alpha ?? 1;
  // Scale stroke width proportionally to current canvas width relative to a 900px editor baseline
  const widthScale = options?.scaleFactor ?? Math.max(0.42, Math.min(1.6, proj.width / 900));

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Render lowest priority first so Major (pink/white) sits crisply on top of Warning/Advisory
  const order: TsunamiDrawLevel[] = ['advisory', 'warning', 'major'];
  for (const tier of order) {
    for (const stroke of strokes) {
      if (stroke.level !== tier || stroke.points.length === 0) continue;
      const baseW = Math.max(4, stroke.widthPx * widthScale);

      const tracePath = () => {
        ctx.beginPath();
        let prevLon = stroke.points[0][0];
        if (stroke.points.length === 1) {
          const p = projectLatLon(proj, stroke.points[0][1], stroke.points[0][0]);
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 0.01, p.y);
          return;
        }
        for (let i = 0; i < stroke.points.length; i++) {
          const [lon, lat] = stroke.points[i];
          const p = projectLatLon(proj, lat, lon);
          if (i === 0 || Math.abs(lon - prevLon) > 150) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
          prevLon = lon;
        }
      };

      if (tier === 'major') {
        tracePath();
        ctx.strokeStyle = '#ec4899';
        ctx.lineWidth = baseW;
        ctx.stroke();

        tracePath();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.8, baseW * 0.36);
        ctx.stroke();
      } else if (tier === 'warning') {
        tracePath();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = Math.max(3.5, baseW * 0.86);
        ctx.stroke();
      } else {
        tracePath();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(3, baseW * 0.76);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}
