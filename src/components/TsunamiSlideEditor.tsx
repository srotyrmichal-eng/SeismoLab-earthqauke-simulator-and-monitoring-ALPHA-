import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Eraser,
  Eye,
  EyeOff,
  Play,
  Plus,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  createEmptySlide,
  createScenario,
  CustomTsunamiScenario,
  drawCustomTsunamiStrokes,
  TsunamiDrawLevel,
  TsunamiDrawStroke,
} from '../sim/customTsunamiSlides';
import { buildProjection, projectLatLon, REGIONS, unprojectXY } from '../sim/maps';
import { RegionConfig, RegionId } from '../sim/types';
import { WORLD_COUNTRIES, WORLD_INTERNAL_BORDERS } from '../sim/worldGeo';

interface TsunamiSlideEditorProps {
  scenarios: CustomTsunamiScenario[];
  activeScenarioId: string | null;
  defaultRegionId: RegionId;
  defaultEpicenter: { lat: number; lon: number; magnitude: number };
  onChangeScenarios: (next: CustomTsunamiScenario[], nextActiveId: string | null) => void;
  onPlayStandalone: (scenario: CustomTsunamiScenario) => void;
  onClose: () => void;
}

type ToolMode = TsunamiDrawLevel | 'eraser';

function buildEditorProjection(
  region: RegionConfig,
  epiLat: number,
  epiLon: number,
  w: number,
  h: number
) {
  const isJapanFocus =
    (region.id === 'japan' && epiLon >= 129.0) ||
    (region.id === 'world' &&
      epiLat >= 29.5 &&
      epiLat <= 46.5 &&
      epiLon >= 129.0 &&
      epiLon <= 147.5);

  if (isJapanFocus) {
    return buildProjection(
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
    );
  }
  return buildProjection(region, w, h, 1, 0, 0);
}

function renderTsunamiMapCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  region: RegionConfig,
  epiLat: number,
  epiLon: number,
  activeStrokes: TsunamiDrawStroke[],
  ghostStrokes: TsunamiDrawStroke[] | null
) {
  ctx.fillStyle = '#1b5fc5';
  ctx.fillRect(0, 0, w, h);

  const proj = buildEditorProjection(region, epiLat, epiLon, w, h);

  // 1. Faint onion-skin ghost reference layer (first or previous slide) drawn beneath active strokes
  if (ghostStrokes && ghostStrokes.length > 0) {
    drawCustomTsunamiStrokes(ctx, proj, ghostStrokes, { alpha: 0.25 });
  }

  // 2. Active slide coastline strokes (drawn under land so coasts clip them cleanly!)
  if (activeStrokes.length > 0) {
    drawCustomTsunamiStrokes(ctx, proj, activeStrokes, { alpha: 1 });
  }

  // 3. Real 1:50m landmasses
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
      ctx.lineWidth = w < 220 ? 0.5 : 0.9;
      ctx.stroke();
    }
  }

  // 4. Shared internal borders (skip on tiny thumbnails for speed & clarity)
  if (w >= 220) {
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
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // 5. Bare red epicenter X marker
  const epi = projectLatLon(proj, epiLat, epiLon);
  const arm = w < 220 ? 3.5 : 7;
  ctx.save();
  ctx.translate(epi.x, epi.y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = w < 220 ? 3 : 5.5;
  ctx.beginPath();
  ctx.moveTo(-arm, -arm);
  ctx.lineTo(arm, arm);
  ctx.moveTo(arm, -arm);
  ctx.lineTo(-arm, arm);
  ctx.stroke();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = w < 220 ? 1.8 : 3.2;
  ctx.beginPath();
  ctx.moveTo(-arm, -arm);
  ctx.lineTo(arm, arm);
  ctx.moveTo(arm, -arm);
  ctx.lineTo(-arm, arm);
  ctx.stroke();
  ctx.restore();

  return proj;
}

const SlideThumb: React.FC<{
  region: RegionConfig;
  epiLat: number;
  epiLon: number;
  strokes: TsunamiDrawStroke[];
}> = ({ region, epiLat, epiLon, strokes }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderTsunamiMapCanvas(ctx, c.width, c.height, region, epiLat, epiLon, strokes, null);
  }, [region, epiLat, epiLon, strokes]);

  return <canvas ref={ref} width={144} height={82} className="w-full h-[64px] rounded-sm block" />;
};

export const TsunamiSlideEditor: React.FC<TsunamiSlideEditorProps> = ({
  scenarios,
  activeScenarioId,
  defaultRegionId,
  defaultEpicenter,
  onChangeScenarios,
  onPlayStandalone,
  onClose,
}) => {
  // Ensure there is always at least one editable scenario
  const ensuredScenario = useMemo<CustomTsunamiScenario>(() => {
    const found = scenarios.find((s) => s.id === activeScenarioId) || scenarios[0];
    if (found) return found;
    return createScenario(
      'Vlastní scénář 1',
      defaultRegionId,
      defaultEpicenter.lat,
      defaultEpicenter.lon,
      defaultEpicenter.magnitude
    );
  }, [scenarios, activeScenarioId, defaultRegionId, defaultEpicenter]);

  useEffect(() => {
    if (scenarios.length === 0) {
      onChangeScenarios([ensuredScenario], ensuredScenario.id);
    } else if (!scenarios.some((s) => s.id === activeScenarioId)) {
      onChangeScenarios(scenarios, scenarios[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [tool, setTool] = useState<ToolMode>('warning');
  const [brushSize, setBrushSize] = useState<number>(22);
  const [ghostEnabled, setGhostEnabled] = useState<boolean>(true);
  const [ghostSource, setGhostSource] = useState<'first' | 'prev'>('first');
  const [undoStack, setUndoStack] = useState<TsunamiDrawStroke[][]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const activeStrokeRef = useRef<TsunamiDrawStroke | null>(null);
  const draftStrokesRef = useRef<TsunamiDrawStroke[] | null>(null);
  const canvasSizeRef = useRef<{ w: number; h: number }>({ w: 900, h: 520 });

  const safeSlideIdx = Math.min(slideIndex, Math.max(0, ensuredScenario.slides.length - 1));
  const currentSlide = ensuredScenario.slides[safeSlideIdx];
  const region = REGIONS[ensuredScenario.regionId];

  // Ghost reference strokes: saved first slide (or previous slide) shown faint beneath active strokes
  const ghostStrokes = useMemo<TsunamiDrawStroke[] | null>(() => {
    if (!ghostEnabled || safeSlideIdx === 0) return null;
    const refIdx = ghostSource === 'first' ? 0 : safeSlideIdx - 1;
    const refSlide = ensuredScenario.slides[refIdx];
    return refSlide && refSlide.strokes.length > 0 ? refSlide.strokes : null;
  }, [ghostEnabled, ghostSource, safeSlideIdx, ensuredScenario.slides]);

  const updateScenario = (updater: (scen: CustomTsunamiScenario) => CustomTsunamiScenario) => {
    const exists = scenarios.some((s) => s.id === ensuredScenario.id);
    const base = exists ? scenarios : [ensuredScenario, ...scenarios];
    const next = base.map((s) =>
      s.id === ensuredScenario.id ? { ...updater(s), updatedAt: Date.now() } : s
    );
    onChangeScenarios(next, ensuredScenario.id);
  };

  const commitSlideStrokes = (nextStrokes: TsunamiDrawStroke[]) => {
    updateScenario((s) => ({
      ...s,
      slides: s.slides.map((sl, i) => (i === safeSlideIdx ? { ...sl, strokes: nextStrokes } : sl)),
    }));
  };

  const redrawMain = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    canvasSizeRef.current = { w, h };
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const strokesToDraw = draftStrokesRef.current ?? currentSlide.strokes;
    renderTsunamiMapCanvas(
      ctx,
      w,
      h,
      region,
      ensuredScenario.epicenterLat,
      ensuredScenario.epicenterLon,
      strokesToDraw,
      ghostStrokes
    );
  };

  useEffect(() => {
    draftStrokesRef.current = null;
    redrawMain();
    const onResize = () => redrawMain();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, ensuredScenario.epicenterLat, ensuredScenario.epicenterLon, currentSlide.strokes, ghostStrokes]);

  const screenToLonLat = (clientX: number, clientY: number): [number, number] | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const proj = buildEditorProjection(
      region,
      ensuredScenario.epicenterLat,
      ensuredScenario.epicenterLon,
      rect.width,
      rect.height
    );
    const { lat, lon } = unprojectXY(proj, x, y);
    return [Number(lon.toFixed(3)), Number(lat.toFixed(3))];
  };

  const eraseAtPoint = (strokes: TsunamiDrawStroke[], clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return strokes;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const proj = buildEditorProjection(
      region,
      ensuredScenario.epicenterLat,
      ensuredScenario.epicenterLon,
      rect.width,
      rect.height
    );
    const hitRadius = Math.max(12, brushSize * 0.75 * (rect.width / 900));
    const hitSq = hitRadius * hitRadius;

    const result: TsunamiDrawStroke[] = [];
    for (const st of strokes) {
      let chunk: [number, number][] = [];
      for (const pt of st.points) {
        const p = projectLatLon(proj, pt[1], pt[0]);
        const dx = p.x - mx;
        const dy = p.y - my;
        if (dx * dx + dy * dy <= hitSq) {
          if (chunk.length > 0) {
            result.push({
              ...st,
              id: `${st.id}-${Math.random().toString(36).slice(2, 6)}`,
              points: chunk,
            });
            chunk = [];
          }
        } else {
          chunk.push(pt);
        }
      }
      if (chunk.length > 0) {
        result.push({ ...st, points: chunk });
      }
    }
    return result;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = screenToLonLat(e.clientX, e.clientY);
    if (!pt) return;

    isDrawingRef.current = true;
    setUndoStack((prev) => [...prev.slice(-29), currentSlide.strokes.map((s) => ({ ...s, points: [...s.points] }))]);

    if (tool === 'eraser') {
      const next = eraseAtPoint(currentSlide.strokes, e.clientX, e.clientY);
      draftStrokesRef.current = next;
      redrawMain();
      return;
    }

    const newStroke: TsunamiDrawStroke = {
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      level: tool,
      widthPx: brushSize,
      points: [pt],
    };
    activeStrokeRef.current = newStroke;
    draftStrokesRef.current = [...currentSlide.strokes, newStroke];
    redrawMain();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    if (tool === 'eraser') {
      const base = draftStrokesRef.current ?? currentSlide.strokes;
      draftStrokesRef.current = eraseAtPoint(base, e.clientX, e.clientY);
      redrawMain();
      return;
    }
    const active = activeStrokeRef.current;
    if (!active) return;
    const pt = screenToLonLat(e.clientX, e.clientY);
    if (!pt) return;

    const last = active.points[active.points.length - 1];
    if (Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 0.04) return;
    active.points.push(pt);
    redrawMain();
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    activeStrokeRef.current = null;
    if (draftStrokesRef.current) {
      const committed = draftStrokesRef.current;
      draftStrokesRef.current = null;
      commitSlideStrokes(committed);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    commitSlideStrokes(prev);
  };

  const handleClearSlide = () => {
    if (currentSlide.strokes.length === 0) return;
    setUndoStack((prev) => [...prev.slice(-29), currentSlide.strokes.map((s) => ({ ...s, points: [...s.points] }))]);
    commitSlideStrokes([]);
  };

  const handleAddEmptySlide = () => {
    const newSlide = createEmptySlide();
    const nextIdx = ensuredScenario.slides.length;
    updateScenario((s) => ({
      ...s,
      slides: [...s.slides, newSlide],
    }));
    setSlideIndex(nextIdx);
    setUndoStack([]);
  };

  const handleDuplicateSlide = () => {
    const copy = {
      id: createEmptySlide().id,
      strokes: currentSlide.strokes.map((st) => ({
        ...st,
        id: `${st.id}-c${Math.random().toString(36).slice(2, 5)}`,
        points: [...st.points],
      })),
    };
    const insertAt = safeSlideIdx + 1;
    updateScenario((s) => {
      const arr = [...s.slides];
      arr.splice(insertAt, 0, copy);
      return { ...s, slides: arr };
    });
    setSlideIndex(insertAt);
    setUndoStack([]);
  };

  const handleDeleteSlide = (idx: number) => {
    if (ensuredScenario.slides.length <= 1) return;
    updateScenario((s) => ({
      ...s,
      slides: s.slides.filter((_, i) => i !== idx),
    }));
    setSlideIndex((cur) => Math.max(0, Math.min(cur >= idx ? cur - 1 : cur, ensuredScenario.slides.length - 2)));
    setUndoStack([]);
  };

  const handleMoveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= ensuredScenario.slides.length) return;
    updateScenario((s) => {
      const arr = [...s.slides];
      const [item] = arr.splice(idx, 1);
      arr.splice(target, 0, item);
      return { ...s, slides: arr };
    });
    setSlideIndex(target);
  };

  const handleNewScenario = () => {
    const nextScen = createScenario(
      `Scénář ${scenarios.length + 1}`,
      defaultRegionId,
      defaultEpicenter.lat,
      defaultEpicenter.lon,
      defaultEpicenter.magnitude
    );
    onChangeScenarios([...scenarios, nextScen], nextScen.id);
    setSlideIndex(0);
    setUndoStack([]);
  };

  const handleDeleteScenario = () => {
    if (scenarios.length <= 1) {
      const fresh = createScenario(
        'Vlastní scénář 1',
        defaultRegionId,
        defaultEpicenter.lat,
        defaultEpicenter.lon,
        defaultEpicenter.magnitude
      );
      onChangeScenarios([fresh], fresh.id);
      setSlideIndex(0);
      setUndoStack([]);
      return;
    }
    const remaining = scenarios.filter((s) => s.id !== ensuredScenario.id);
    onChangeScenarios(remaining, remaining[0].id);
    setSlideIndex(0);
    setUndoStack([]);
  };

  const totalStrokesCount = currentSlide.strokes.length;

  return (
    <div className="fixed inset-0 z-50 bg-[#080d16]/96 flex flex-col text-slate-100 select-none">
      {/* Clean top bar */}
      <div className="h-14 px-4 sm:px-6 border-b border-[#1d2b3e] bg-[#0d1522] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-white whitespace-nowrap shrink-0">
            Editor tsunami slidů
          </h2>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <input
            type="text"
            value={ensuredScenario.name}
            onChange={(e) => updateScenario((s) => ({ ...s, name: e.target.value }))}
            className="bg-[#111a28] border border-[#223146] rounded px-2.5 py-1 text-xs sm:text-sm font-medium text-white w-44 sm:w-64 focus:outline-none focus:border-sky-400"
            placeholder="Název scénáře"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onPlayStandalone(ensuredScenario)}
            className="px-3.5 py-1.5 rounded bg-pink-600 hover:bg-pink-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Přehrát slidy</span>
          </button>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded bg-[#182334] hover:bg-[#223146] border border-[#2a3b54] text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Hotovo</span>
          </button>
        </div>
      </div>

      {/* Main two-zone workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Interactive drawing stage */}
        <div className="flex-1 min-h-0 p-4 flex flex-col gap-3">
          <div className="flex-1 min-h-[260px] relative rounded-md overflow-hidden border border-[#223146] bg-[#1b5fc5]">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full h-full block touch-none ${
                tool === 'eraser' ? 'cursor-cell' : 'cursor-crosshair'
              }`}
            />

            <div className="pointer-events-none absolute top-3 left-3 bg-black/72 border border-white/25 px-2.5 py-1 rounded text-[11px] font-semibold text-white tabular-nums">
              Slide {safeSlideIdx + 1} / {ensuredScenario.slides.length} · Tahů: {totalStrokesCount}
            </div>

            {safeSlideIdx > 0 && (
              <div className="absolute top-3 right-3 flex items-center gap-1.5">
                <button
                  onClick={() => setGhostEnabled((v) => !v)}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                    ghostEnabled
                      ? 'bg-sky-600/90 border-sky-300/70 text-white'
                      : 'bg-black/72 border-white/25 text-slate-300'
                  }`}
                >
                  {ghostEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>Předloha: {ghostEnabled ? 'Zapnuto' : 'Vypnuto'}</span>
                </button>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 bg-black/68 px-2.5 py-1 rounded text-[11px] text-slate-200">
              Tažením podél pobřeží kreslíte varování — barvy se automaticky oříznou podle pevniny.
            </div>
          </div>

          {/* Slide timeline strip */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 shrink-0">
            {ensuredScenario.slides.map((sl, idx) => {
              const active = idx === safeSlideIdx;
              return (
                <div
                  key={sl.id}
                  onClick={() => {
                    setSlideIndex(idx);
                    setUndoStack([]);
                  }}
                  className={`w-[152px] shrink-0 rounded border p-1.5 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#17263c] border-pink-400'
                      : 'bg-[#0f1826] border-[#223146] hover:border-[#374c6b]'
                  }`}
                >
                  <SlideThumb
                    region={region}
                    epiLat={ensuredScenario.epicenterLat}
                    epiLon={ensuredScenario.epicenterLon}
                    strokes={sl.strokes}
                  />
                  <div className="flex items-center justify-between pt-1.5 px-0.5 text-[11px]">
                    <span className="font-bold text-slate-100 tabular-nums">Slide {idx + 1}</span>
                    <div
                      className="flex items-center gap-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleMoveSlide(idx, -1)}
                        disabled={idx === 0}
                        title="Posunout vlevo"
                        className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveSlide(idx, 1)}
                        disabled={idx === ensuredScenario.slides.length - 1}
                        title="Posunout vpravo"
                        className="p-0.5 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSlide(idx)}
                        disabled={ensuredScenario.slides.length <= 1}
                        title="Smazat slide"
                        className="p-0.5 text-slate-400 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-col gap-1.5 shrink-0 pl-1">
              <button
                onClick={handleAddEmptySlide}
                className="px-3 py-2 rounded border border-dashed border-sky-400/60 bg-sky-500/10 hover:bg-sky-500/20 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nový slide</span>
              </button>
              <button
                onClick={handleDuplicateSlide}
                className="px-3 py-2 rounded border border-[#2d405c] bg-[#142033] hover:bg-[#1b2b44] text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplikovat</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right tool deck */}
        <aside className="w-full lg:w-[296px] shrink-0 border-t lg:border-t-0 lg:border-l border-[#1d2b3e] bg-[#0d1522] p-4 space-y-5 overflow-y-auto">
          {/* Scenario selector */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold text-slate-300">Uložený scénář</div>
            <div className="flex items-center gap-1.5">
              <select
                value={ensuredScenario.id}
                onChange={(e) => {
                  onChangeScenarios(scenarios, e.target.value);
                  setSlideIndex(0);
                  setUndoStack([]);
                }}
                className="flex-1 min-w-0 bg-[#111a28] border border-[#223146] rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
              >
                {(scenarios.length > 0 ? scenarios : [ensuredScenario]).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.slides.length}×)
                  </option>
                ))}
              </select>
              <button
                onClick={handleNewScenario}
                title="Nový scénář"
                className="p-1.5 rounded bg-[#142033] hover:bg-[#1e304c] border border-[#2a3d5a] text-sky-300 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={handleDeleteScenario}
                title="Smazat scénář"
                className="p-1.5 rounded bg-[#142033] hover:bg-red-950/60 border border-[#2a3d5a] text-slate-400 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Brush level tools */}
          <div className="space-y-2 pt-3 border-t border-[#1d2b3e]">
            <div className="text-[11px] font-semibold text-slate-300">Štětec a úroveň varování</div>
            <div className="space-y-1.5">
              <button
                onClick={() => setTool('major')}
                className={`w-full px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tool === 'major'
                    ? 'bg-pink-500/20 border-pink-400 text-white'
                    : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#374c6b]'
                }`}
              >
                <span className="w-5 h-3 rounded-xs border border-white/80 bg-gradient-to-b from-white via-[#f472b6] to-[#db2777] shrink-0" />
                <span>Velká tsunami</span>
              </button>

              <button
                onClick={() => setTool('warning')}
                className={`w-full px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tool === 'warning'
                    ? 'bg-red-500/20 border-red-400 text-white'
                    : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#374c6b]'
                }`}
              >
                <span className="w-5 h-3 rounded-xs border border-white/40 bg-[#ef4444] shrink-0" />
                <span>Varování tsunami</span>
              </button>

              <button
                onClick={() => setTool('advisory')}
                className={`w-full px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tool === 'advisory'
                    ? 'bg-yellow-500/20 border-yellow-400 text-white'
                    : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#374c6b]'
                }`}
              >
                <span className="w-5 h-3 rounded-xs border border-white/40 bg-[#facc15] shrink-0" />
                <span>Upozornění tsunami</span>
              </button>

              <button
                onClick={() => setTool('eraser')}
                className={`w-full px-3 py-2 rounded border text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                  tool === 'eraser'
                    ? 'bg-slate-600/35 border-slate-300 text-white'
                    : 'bg-[#111a28] border-[#223146] text-slate-300 hover:border-[#374c6b]'
                }`}
              >
                <Eraser className="w-4 h-4 text-slate-200 shrink-0" />
                <span>Guma</span>
              </button>
            </div>
          </div>

          {/* Brush size */}
          <div className="space-y-1.5 pt-3 border-t border-[#1d2b3e]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Velikost štětce</span>
              <span className="font-bold text-white tabular-nums">{brushSize} px</span>
            </div>
            <input
              type="range"
              min={8}
              max={48}
              step={2}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full h-1.5 bg-[#1e2d42] rounded-lg appearance-none cursor-pointer accent-pink-400"
            />
          </div>

          {/* Faint ghost reference overlay controls */}
          <div className="space-y-2 pt-3 border-t border-[#1d2b3e]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-300 font-semibold">Průsvitná předloha</span>
              <span className="text-slate-400">{ghostEnabled ? 'Zapnuto' : 'Vypnuto'}</span>
            </div>
            <button
              onClick={() => setGhostEnabled((v) => !v)}
              className={`w-full py-1.5 px-3 rounded border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                ghostEnabled
                  ? 'bg-sky-500/20 border-sky-400/80 text-sky-100'
                  : 'bg-[#111a28] border-[#223146] text-slate-400'
              }`}
            >
              {ghostEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{ghostEnabled ? 'Zobrazit jako duch' : 'Předloha skrytá'}</span>
            </button>
            {ghostEnabled && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setGhostSource('first')}
                  className={`py-1 rounded text-[11px] font-medium border cursor-pointer ${
                    ghostSource === 'first'
                      ? 'bg-[#1c2f4a] border-sky-400 text-white'
                      : 'bg-[#0f1826] border-[#223146] text-slate-400'
                  }`}
                >
                  První slide
                </button>
                <button
                  onClick={() => setGhostSource('prev')}
                  className={`py-1 rounded text-[11px] font-medium border cursor-pointer ${
                    ghostSource === 'prev'
                      ? 'bg-[#1c2f4a] border-sky-400 text-white'
                      : 'bg-[#0f1826] border-[#223146] text-slate-400'
                  }`}
                >
                  Předchozí slide
                </button>
              </div>
            )}
          </div>

          {/* Undo & clear */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#1d2b3e]">
            <button
              onClick={handleUndo}
              disabled={undoStack.length === 0}
              className="py-1.5 px-2 rounded border border-[#2a3b54] bg-[#142033] hover:bg-[#1e2f48] text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Zpět</span>
            </button>
            <button
              onClick={handleClearSlide}
              disabled={currentSlide.strokes.length === 0}
              className="py-1.5 px-2 rounded border border-[#2a3b54] bg-[#142033] hover:bg-red-950/60 text-slate-200 hover:text-red-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-35 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vyčistit</span>
            </button>
          </div>

          {/* Map region */}
          <div className="space-y-2 pt-3 border-t border-[#1d2b3e]">
            <div className="text-[11px] font-semibold text-slate-300">Mapa podkladu</div>
            <div className="grid grid-cols-3 gap-1">
              {(['japan', 'europe', 'world'] as RegionId[]).map((rid) => (
                <button
                  key={rid}
                  onClick={() => updateScenario((s) => ({ ...s, regionId: rid }))}
                  className={`py-1.5 rounded text-[11px] font-semibold border cursor-pointer ${
                    ensuredScenario.regionId === rid
                      ? 'bg-[#1c2f4a] border-sky-400 text-white'
                      : 'bg-[#0f1826] border-[#223146] text-slate-400'
                  }`}
                >
                  {REGIONS[rid].label}
                </button>
              ))}
            </div>
            <button
              onClick={() =>
                updateScenario((s) => ({
                  ...s,
                  regionId: defaultRegionId,
                  epicenterLat: defaultEpicenter.lat,
                  epicenterLon: defaultEpicenter.lon,
                  magnitude: defaultEpicenter.magnitude,
                }))
              }
              className="w-full py-1.5 px-2.5 rounded border border-[#2a3b54] bg-[#111a28] hover:bg-[#1a283e] text-slate-300 text-[11px] font-medium cursor-pointer"
            >
              Přenést epicentrum z vybraného otřesu
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
