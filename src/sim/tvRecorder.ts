import { getShindoTier, mmiToShindoKey, RankedStationIntensity } from '../components/IntensityMapScreen';
import { TsunamiForecastRow } from '../components/TsunamiForecastTable';
import { seismoAudio } from './audio';
import { TsunamiAssessment, TsunamiLevel } from './tsunami';
import { getMmiColor, getMmiDescription } from './physics';

export type TvRecorderStatus = 'idle' | 'recording' | 'saving';

export interface TvRecordTopHeadline {
  line1: string;
  line2: string;
}

export interface TvRecordFrameState {
  phase:
    | 'idle'
    | 'standby'
    | 'p_wave'
    | 's_wave'
    | 'settle'
    | 'studio'
    | 'intensity_map'
    | 'tsunami'
    | 'tsunami_studio'
    | 'tsunami_table'
    | 'coastal_cam'
    | 'returned_studio'
    | 'returned';
  lang: 'jp' | 'cz';
  clockText: string;
  tickerMessage: string;
  quakeStarted: boolean;
  studioShaking: boolean;
  showTelop: boolean;
  showIntensityMap: boolean;
  showTsunamiScreen: boolean;
  showTsunamiTable: boolean;
  showCoastalCam: boolean;
  showStudio: boolean;
  isTsunamiStudio: boolean;
  showFloatingMiniTsunami: boolean;
  broadcastActive: boolean;
  anchorSpeaking: boolean;
  studioLineIndex: number;
  tableLineIndex: number;
  coastalLineIndex: number;
  upgradeStep: number;
  activeMediaUrl: string;
  anchorImgUrl: string;
  coastalHarborUrl: string;
  tsunamiWaveUrl: string;
  isVideo: boolean;
  quakeLabel: string;
  magnitude: number;
  depthKm: number;
  maxMmi: number;
  maxShindoLabel: string;
  epicenterLabel: string;
  warnedNames: string[];
  tsunami: TsunamiAssessment | null;
  activeSubtitle: string;
  topHeadline: TvRecordTopHeadline;
  intensityGroups: { key: string; label: string; bg: string; text: string; names: string[] }[];
  forecastRows: TsunamiForecastRow[];
  rankedStations: RankedStationIntensity[];
  viewportEl: HTMLElement | null;
  mediaEl: HTMLImageElement | HTMLVideoElement | null;
  mediaShakeEl: HTMLElement | null;
  studioShakeEl: HTMLElement | null;
}

export interface TvRecorderPick {
  mimeType: string;
  extension: 'mp4' | 'webm';
}

export function pickSupportedVideoMime(): TvRecorderPick | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }
  const candidates: { mimeType: string; extension: 'mp4' | 'webm' }[] = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4;codecs=avc1,mp4a', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch {
      // continue checking fallbacks
    }
  }
  return { mimeType: '', extension: 'webm' };
}

function formatFilenameTimestamp(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(
    d.getHours()
  )}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  alignTop = false,
  panX = 0,
  panY = 0,
  zoom = 1
): void {
  if (srcW <= 0 || srcH <= 0) return;
  const imgRatio = srcW / srcH;
  const boxRatio = dw / dh;
  let drawW = dw;
  let drawH = dh;
  if (imgRatio > boxRatio) {
    drawH = dh * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = dw * zoom;
    drawH = drawW / imgRatio;
  }
  const ox = dx + (dw - drawW) / 2 + panX;
  const oy = alignTop ? dy + panY : dy + (dh - drawH) / 2 + panY;
  ctx.drawImage(source, ox, oy, drawW, drawH);
}

function parseElementShake(el: HTMLElement | null): {
  tx: number;
  ty: number;
  rotRad: number;
  scale: number;
} {
  if (!el) return { tx: 0, ty: 0, rotRad: 0, scale: 1 };
  const raw = el.style.transform || '';
  if (!raw || raw === 'none') return { tx: 0, ty: 0, rotRad: 0, scale: 1 };
  let tx = 0;
  let ty = 0;
  let rotRad = 0;
  let scale = 1;
  const tMatch = raw.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px/);
  if (tMatch) {
    tx = parseFloat(tMatch[1]) || 0;
    ty = parseFloat(tMatch[2]) || 0;
  }
  const rMatch = raw.match(/rotate\(([-\d.]+)deg\)/);
  if (rMatch) {
    rotRad = ((parseFloat(rMatch[1]) || 0) * Math.PI) / 180;
  }
  const sMatch = raw.match(/scale\(([-\d.]+)\)/);
  if (sMatch) {
    scale = parseFloat(sMatch[1]) || 1;
  }
  return { tx, ty, rotRad, scale };
}

function drawDiagonalBlueBg(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#1458ba';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.strokeStyle = '#0d479b';
  ctx.lineWidth = 28;
  for (let x = -h; x < w + h; x += 62) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h * 0.22, h);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  strokeWidth = 5,
  align: CanvasTextAlign = 'left',
  maxWidth?: number
): void {
  if (!text) return;
  ctx.save();
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = strokeWidth;
  if (maxWidth !== undefined) {
    ctx.strokeText(text, x, y, maxWidth);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y, maxWidth);
  } else {
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  if (!text) return [];
  const words = text.split(/\s+/);
  // If text has no spaces (e.g. Japanese), split by characters
  if (words.length === 1 && ctx.measureText(text).width > maxWidth) {
    const out: string[] = [];
    let cur = '';
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width > maxWidth && cur) {
        out.push(cur);
        cur = ch;
        if (out.length === maxLines) break;
      } else {
        cur += ch;
      }
    }
    if (cur && out.length < maxLines) out.push(cur);
    return out;
  }

  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) {
        break;
      }
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) {
    if (lines.length === maxLines - 1) {
      const consumed = lines.join(' ').length;
      const rest = text.slice(consumed).trim();
      let fitted = rest || line;
      while (fitted.length > 3 && ctx.measureText(fitted).width > maxWidth) {
        fitted = fitted.slice(0, -1);
      }
      lines.push(fitted);
    } else {
      lines.push(line);
    }
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawSubtitleBar(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  yBottom: number,
  maxBoxW: number,
  accentColor: string,
  speaking: boolean,
  nowMs: number,
  alignCenter = false
): void {
  if (!text) return;
  ctx.save();
  ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
  const innerPadX = 18;
  const barsSpace = 28;
  const lines = wrapTextLines(ctx, text, Math.max(180, maxBoxW - innerPadX * 2 - barsSpace), 2);
  const lineH = 24;
  const textW = Math.max(...lines.map((l) => ctx.measureText(l).width), 80);
  const boxW = Math.min(maxBoxW, textW + innerPadX * 2 + barsSpace);
  const boxH = lines.length * lineH + 16;
  const bx = alignCenter ? x - boxW / 2 : x;
  const by = yBottom - boxH;

  ctx.fillStyle = 'rgba(0,0,0,0.84)';
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  // Animated voice equalizer bars
  for (let i = 0; i < 4; i++) {
    const ph = ((nowMs + i * 110) % 520) / 520;
    const barH = speaking ? 4 + Math.abs(Math.sin(ph * Math.PI * 2)) * 13 : 4;
    ctx.fillStyle = speaking ? accentColor : 'rgba(148,163,184,0.45)';
    ctx.fillRect(bx + 14 + i * 5, by + boxH / 2 + 8 - barH, 3.2, barH);
  }

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, bx + 14 + barsSpace, by + 9 + idx * lineH);
  });
  ctx.restore();
}

export class TVBroadcastRecorder {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private rafId: number | null = null;
  private stream: MediaStream | null = null;
  private imageCache = new Map<string, HTMLImageElement>();
  private getState: () => TvRecordFrameState;
  private activeExtension: 'mp4' | 'webm' = 'webm';
  private activeMimeType = '';
  private startMs = 0;
  private isRecording = false;

  constructor(getState: () => TvRecordFrameState) {
    this.getState = getState;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Nelze inicializovat plátno pro nahrávání.');
    }
    this.ctx = ctx;
  }

  private getImage(url: string): HTMLImageElement | null {
    if (!url) return null;
    let img = this.imageCache.get(url);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      this.imageCache.set(url, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  private queryLiveCanvas(viewportEl: HTMLElement | null, key: string): HTMLCanvasElement | null {
    if (!viewportEl) return null;
    return viewportEl.querySelector(`canvas[data-tv-canvas="${key}"]`) as HTMLCanvasElement | null;
  }

  private renderFrame = (nowMs: number): void => {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const s = this.getState();

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#080d14';
    ctx.fillRect(0, 0, w, h);

    const tSec = (nowMs - this.startMs) * 0.001;
    const scaleRatio = s.viewportEl && s.viewportEl.clientWidth > 0 ? w / s.viewportEl.clientWidth : 1.1;

    // 1. Scene layer
    if (s.showIntensityMap) {
      this.drawIntensityScene(ctx, w, h, s, nowMs);
    } else if (s.showTsunamiScreen) {
      this.drawTsunamiScene(ctx, w, h, s, nowMs);
    } else if (s.showTsunamiTable) {
      this.drawTsunamiTableScene(ctx, w, h, s, nowMs, tSec);
    } else if (s.showCoastalCam) {
      this.drawCoastalCamScene(ctx, w, h, s, nowMs, tSec);
    } else if (s.showStudio) {
      this.drawStudioScene(ctx, w, h, s, scaleRatio);
    } else {
      this.drawCameraScene(ctx, w, h, s, scaleRatio, tSec);
    }

    // Subtle cinematic edge vignette matching live TV viewport
    const vig = ctx.createRadialGradient(w / 2, h / 2, w * 0.34, w / 2, h / 2, w * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 2. Top-left LIVE clock pill (+ optional studio tremor pill)
    ctx.save();
    ctx.font = '800 18px "JetBrains Mono", monospace';
    const liveWord = s.lang === 'jp' ? '生放送' : 'ŽIVĚ';
    const lw = ctx.measureText(liveWord).width;
    const cw = ctx.measureText(s.clockText).width;
    const pillW = lw + cw + 34;
    ctx.fillStyle = 'rgba(0,0,0,0.74)';
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, 16, 16, pillW, 32, 4);
    ctx.fill();
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f87171';
    ctx.fillText(liveWord, 26, 33);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s.clockText, 26 + lw + 12, 33);

    if (s.studioShaking) {
      const shTxt = s.lang === 'jp' ? 'スタジオ揺れ' : 'Otřes ve studiu';
      ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
      const sw = ctx.measureText(shTxt).width + 20;
      ctx.fillStyle = 'rgba(234,88,12,0.95)';
      drawRoundedRect(ctx, 24 + pillW, 18, sw, 28, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(shTxt, 34 + pillW, 33);
    }
    ctx.restore();

    // 3. Enlarged transparent blinking mini tsunami overlay (bottom-right corner)
    if (s.showFloatingMiniTsunami && s.tsunami && s.tsunami.level !== 'none') {
      const miniCanvas = this.queryLiveCanvas(s.viewportEl, 'mini-tsunami');
      const legendW = s.lang === 'jp' ? 88 : 148;
      const cwMap = 288;
      const chMap = 245;
      const ox = w - 16 - legendW - cwMap;
      const oy = h - 42 - chMap;

      if (miniCanvas && miniCanvas.width > 0 && miniCanvas.height > 0) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 10;
        ctx.drawImage(miniCanvas, ox, oy, cwMap, chMap);
        ctx.restore();
      }

      // Legend next to the mini map
      ctx.save();
      const lx = ox + cwMap + 8;
      const ly = oy + 46;
      if (s.lang === 'jp') {
        const items = [
          { txt: '大津波警報', bg: '#db2777', whiteTop: true },
          { txt: '津波警報', bg: '#ef4444', whiteTop: false },
          { txt: '津波注意報', bg: '#facc15', whiteTop: false },
        ];
        items.forEach((it, idx) => {
          const ix = lx + idx * 27;
          if (it.whiteTop) {
            const g = ctx.createLinearGradient(0, ly, 0, ly + 16);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.5, '#f472b6');
            g.addColorStop(1, '#db2777');
            ctx.fillStyle = g;
          } else {
            ctx.fillStyle = it.bg;
          }
          ctx.fillRect(ix, ly, 22, 16);
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(ix, ly, 22, 16);

          ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
          ctx.textBaseline = 'top';
          Array.from(it.txt).forEach((ch, ci) => {
            drawOutlinedText(ctx, ch, ix + 11, ly + 22 + ci * 14, '#ffffff', 3.5, 'center');
          });
        });
      } else {
        const items = [
          { txt: 'Velká tsunami', bg: '#db2777', whiteTop: true },
          { txt: 'Varování tsunami', bg: '#ef4444', whiteTop: false },
          { txt: 'Upozornění tsunami', bg: '#facc15', whiteTop: false },
        ];
        ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'middle';
        items.forEach((it, idx) => {
          const iy = ly + idx * 25;
          if (it.whiteTop) {
            const g = ctx.createLinearGradient(0, iy - 7, 0, iy + 7);
            g.addColorStop(0, '#ffffff');
            g.addColorStop(0.5, '#f472b6');
            g.addColorStop(1, '#db2777');
            ctx.fillStyle = g;
          } else {
            ctx.fillStyle = it.bg;
          }
          ctx.fillRect(lx, iy - 7, 20, 14);
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(lx, iy - 7, 20, 14);
          drawOutlinedText(ctx, it.txt, lx + 26, iy, '#ffffff', 3.5, 'left');
        });
      }
      ctx.restore();
    }

    // 4. EEW Telop banner (during p_wave / s_wave / settle)
    if (s.showTelop) {
      this.drawTelopBanner(ctx, w, h, s);
    }

    // 5. Idle pre-broadcast prompt (matching live screen if recording started before broadcast)
    if (!s.broadcastActive && s.phase !== 'returned_studio') {
      ctx.save();
      const grad = ctx.createLinearGradient(0, h - 180, 0, h);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.68)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, h - 180, w, 180);
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const title =
        s.phase === 'returned'
          ? s.lang === 'jp'
            ? '通常番組に戻りました'
            : 'Návrat zpět k původnímu vysílání'
          : `Připraveno vysílání: ${s.quakeLabel} (Mw ${s.magnitude.toFixed(1)}, ${s.depthKm} km)`;
      ctx.fillText(title, w / 2, h - 42);
      ctx.restore();
    }

    // 6. Bottom scrolling ticker bar
    if (s.quakeStarted) {
      const barH = 38;
      const by = h - barH;
      ctx.save();
      ctx.fillStyle = 'rgba(11,29,58,0.96)';
      ctx.fillRect(0, by, w, barH);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(0, by, w, 2.5);

      const tag = s.lang === 'jp' ? '速報' : 'ZPRÁVY';
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      const tagW = Math.max(76, ctx.measureText(tag).width + 26);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, by, tagW, barH);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, tagW / 2, by + barH / 2 + 1);

      ctx.beginPath();
      ctx.rect(tagW, by, w - tagW, barH);
      ctx.clip();

      ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      const msg = `${s.tickerMessage}        `;
      const msgW = Math.max(400, ctx.measureText(msg).width);
      const scrollX = (tSec * 92) % msgW;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(msg, tagW + 18 - scrollX, by + barH / 2 + 1);
      ctx.fillText(msg, tagW + 18 - scrollX + msgW, by + barH / 2 + 1);
      ctx.restore();
    }

    if (this.isRecording) {
      this.rafId = requestAnimationFrame(this.renderFrame);
    }
  };

  private drawCameraScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    scaleRatio: number,
    tSec: number
  ): void {
    const shake = parseElementShake(s.mediaShakeEl);
    ctx.save();
    ctx.translate(w / 2 + shake.tx * scaleRatio, h / 2 + shake.ty * scaleRatio);
    ctx.rotate(shake.rotRad);
    ctx.scale(shake.scale, shake.scale);

    const panZoom = s.broadcastActive && !s.quakeStarted ? 1.05 : 1.0;
    const panX = s.broadcastActive && !s.quakeStarted ? Math.sin(tSec * 0.25) * 18 : 0;

    if (s.isVideo && s.mediaEl instanceof HTMLVideoElement && s.mediaEl.readyState >= 2) {
      drawCoverImage(
        ctx,
        s.mediaEl,
        s.mediaEl.videoWidth,
        s.mediaEl.videoHeight,
        -w / 2,
        -h / 2,
        w,
        h,
        false,
        panX,
        0,
        panZoom
      );
    } else {
      const img = this.getImage(s.activeMediaUrl);
      if (img) {
        drawCoverImage(
          ctx,
          img,
          img.naturalWidth,
          img.naturalHeight,
          -w / 2,
          -h / 2,
          w,
          h,
          false,
          panX,
          0,
          panZoom
        );
      }
    }
    ctx.restore();
  }

  private drawTelopBanner(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState
  ): void {
    const bw = Math.min(1040, w - 56);
    const bh = 166;
    const bx = (w - bw) / 2;
    const by = h - 50 - bh;
    const mapW = 196;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#1455b4';
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.clip();

    // Left mini map copied straight from live TVMiniMapCanvas
    ctx.fillStyle = '#0d2b66';
    ctx.fillRect(bx, by, mapW, bh);
    const miniMap = this.queryLiveCanvas(s.viewportEl, 'minimap');
    if (miniMap && miniMap.width > 0 && miniMap.height > 0) {
      drawCoverImage(ctx, miniMap, miniMap.width, miniMap.height, bx, by, mapW, bh);
    }

    // Divider
    ctx.fillStyle = '#d9e2ec';
    ctx.fillRect(bx + mapW, by, 4, bh);

    // Top red header bar
    const rx = bx + mapW + 4;
    const rw = bw - mapW - 4;
    const redGrad = ctx.createLinearGradient(0, by, 0, by + 50);
    redGrad.addColorStop(0, '#ff7995');
    redGrad.addColorStop(0.46, '#e02447');
    redGrad.addColorStop(1, '#9d0e28');
    ctx.fillStyle = redGrad;
    ctx.fillRect(rx, by, rw, 50);
    ctx.fillStyle = '#d9e2ec';
    ctx.fillRect(rx, by + 50, rw, 3);

    ctx.font = '900 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const hdr =
      s.lang === 'jp' ? '緊急地震速報（気象庁）' : 'Mimořádné varování před zemětřesením';
    ctx.fillText(hdr, rx + rw / 2, by + 26, rw - 24);

    // Blue body
    const blueGrad = ctx.createLinearGradient(0, by + 53, 0, by + bh);
    blueGrad.addColorStop(0, '#1d6ed8');
    blueGrad.addColorStop(1, '#144ea4');
    ctx.fillStyle = blueGrad;
    ctx.fillRect(rx, by + 53, rw, bh - 53);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fef08a';
    const sub =
      s.lang === 'jp'
        ? `${s.epicenterLabel}で地震　強い揺れに警戒`
        : `${s.epicenterLabel} — Pozor na silné otřesy`;
    ctx.fillText(sub, rx + 22, by + 65, rw - 44);

    ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    const cols = 5;
    const colW = (rw - 44) / cols;
    s.warnedNames.slice(0, 10).forEach((city, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      ctx.fillText(city, rx + 22 + col * colW, by + 100 + row * 28, colW - 8);
    });
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#d9e2ec';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawIntensityScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    nowMs: number
  ): void {
    ctx.fillStyle = '#0e3268';
    ctx.fillRect(0, 0, w, h);

    const headerH = 58;
    const sideW = 290;
    const mapAreaW = w - sideW;
    const mapAreaH = h - headerH - 38;

    const liveMap = this.queryLiveCanvas(s.viewportEl, 'intensity');
    if (liveMap && liveMap.width > 0 && liveMap.height > 0) {
      ctx.drawImage(liveMap, 0, headerH, mapAreaW, mapAreaH);
    }

    // Header
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0, '#0a1c3b');
    hGrad.addColorStop(0.5, '#123978');
    hGrad.addColorStop(1, '#0a1c3b');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, headerH);
    ctx.fillStyle = 'rgba(226,232,240,0.8)';
    ctx.fillRect(0, headerH - 2, w, 2);

    ctx.fillStyle = '#dc2626';
    drawRoundedRect(ctx, 180, 15, s.lang === 'jp' ? 92 : 148, 28, 4);
    ctx.fill();
    ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      s.lang === 'jp' ? '震度分布' : 'MAPA INTENZITY',
      180 + (s.lang === 'jp' ? 46 : 74),
      29
    );

    ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    const titleX = 180 + (s.lang === 'jp' ? 106 : 162);
    const titleText =
      s.lang === 'jp'
        ? `${s.epicenterLabel} · M${s.magnitude.toFixed(1)} · 深さ${s.depthKm}km`
        : `${s.epicenterLabel} · Mw ${s.magnitude.toFixed(1)} · ${s.depthKm} km`;
    ctx.fillText(titleText, titleX, 30, w - titleX - 150);

    const maxTier = getShindoTier(mmiToShindoKey(s.maxMmi));
    ctx.fillStyle = maxTier.bg;
    ctx.strokeStyle = maxTier.border;
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, w - 74, 11, 56, 36, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = maxTier.text;
    ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.lang === 'jp' ? maxTier.labelJp : maxTier.labelCz, w - 46, 30);

    // Right Shindo area list
    ctx.fillStyle = 'rgba(8,21,41,0.96)';
    ctx.fillRect(mapAreaW, headerH, sideW, h - headerH - 38);
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(mapAreaW, headerH, 2, h - headerH - 38);

    ctx.fillStyle = '#0f2952';
    ctx.fillRect(mapAreaW + 2, headerH, sideW - 2, 34);
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#fcd34d';
    ctx.textAlign = 'left';
    ctx.fillText(
      s.lang === 'jp' ? '地域ごとの震度' : 'OBLASTI PODLE INTENZITY',
      mapAreaW + 14,
      headerH + 17
    );

    let ry = headerH + 34;
    for (const g of s.intensityGroups.slice(0, 8)) {
      const rowH = 54;
      if (ry + rowH > h - 76) break;
      ctx.fillStyle = g.bg;
      ctx.fillRect(mapAreaW + 2, ry, 52, rowH - 1);
      ctx.fillStyle = g.text;
      ctx.font = '900 20px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.label, mapAreaW + 28, ry + rowH / 2);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      const joined = g.names.join(s.lang === 'jp' ? '・' : ', ');
      const lines = wrapTextLines(ctx, joined, sideW - 74, 2);
      lines.forEach((ln, li) => {
        ctx.fillText(ln, mapAreaW + 64, ry + (lines.length === 1 ? rowH / 2 : 17 + li * 18));
      });
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(mapAreaW + 2, ry + rowH - 1, sideW - 2, 1);
      ry += rowH;
    }

    drawSubtitleBar(
      ctx,
      s.activeSubtitle,
      mapAreaW / 2,
      h - 50,
      mapAreaW - 44,
      '#38bdf8',
      s.anchorSpeaking,
      nowMs,
      true
    );
  }

  private drawTsunamiScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    nowMs: number
  ): void {
    ctx.fillStyle = '#1b5fc5';
    ctx.fillRect(0, 0, w, h);
    const liveTs = this.queryLiveCanvas(s.viewportEl, 'tsunami');
    if (liveTs && liveTs.width > 0 && liveTs.height > 0) {
      ctx.drawImage(liveTs, 0, 0, w, h);
    }

    // Top-right subtle epicenter chip (no big pink banner!)
    ctx.save();
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    const epiTxt =
      s.lang === 'jp'
        ? `震源: ${s.epicenterLabel} · M${s.magnitude.toFixed(1)}`
        : `Epicentrum: ${s.epicenterLabel} · Mw ${s.magnitude.toFixed(1)}`;
    const ew = ctx.measureText(epiTxt).width + 26;
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, w - 16 - ew, 16, ew, 30, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(epiTxt, w - 16 - ew + 13, 32);
    if (s.upgradeStep > 0) {
      const uTxt = s.lang === 'jp' ? `更新 ${s.upgradeStep}` : `UPGRADE ${s.upgradeStep}`;
      const uw = ctx.measureText(uTxt).width + 18;
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      drawRoundedRect(ctx, w - 26 - ew - uw, 16, uw, 30, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.fillText(uTxt, w - 26 - ew - uw + 9, 32);
    }
    ctx.restore();

    // Bottom-right legend card
    ctx.save();
    const lw = 212;
    const lh = 94;
    const lx = w - 18 - lw;
    const ly = h - 48 - lh;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, lx, ly, lw, lh, 6);
    ctx.fill();
    ctx.stroke();

    const legend = [
      { label: s.lang === 'jp' ? '大津波警報' : 'Velká tsunami', major: true, bg: '#ec4899' },
      { label: s.lang === 'jp' ? '津波警報' : 'Varování tsunami', major: false, bg: '#ef4444' },
      { label: s.lang === 'jp' ? '津波注意報' : 'Upozornění tsunami', major: false, bg: '#facc15' },
    ];
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    legend.forEach((it, idx) => {
      const iy = ly + 19 + idx * 27;
      if (it.major) {
        const g = ctx.createLinearGradient(0, iy - 7, 0, iy + 7);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#f472b6');
        g.addColorStop(1, '#db2777');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = it.bg;
      }
      ctx.fillRect(lx + 14, iy - 7, 32, 14);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx + 14, iy - 7, 32, 14);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(it.label, lx + 56, iy);
    });
    ctx.restore();

    drawSubtitleBar(
      ctx,
      s.activeSubtitle,
      w / 2 - 40,
      h - 48,
      w - 340,
      '#f87171',
      s.anchorSpeaking,
      nowMs,
      true
    );
  }

  private drawTsunamiTableScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    nowMs: number,
    tSec: number
  ): void {
    const isCompact = s.tableLineIndex >= 2;
    if (isCompact) {
      const img = this.getImage(s.coastalHarborUrl);
      if (img) {
        drawCoverImage(
          ctx,
          img,
          img.naturalWidth,
          img.naturalHeight,
          0,
          0,
          w,
          h,
          false,
          Math.sin(tSec * 0.28) * 14,
          0,
          1.05
        );
      }
      ctx.save();
      ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
      const badge = s.lang === 'jp' ? '沿岸中継' : 'ŽIVĚ Z POBŘEŽÍ';
      const bw = ctx.measureText(badge).width + 24;
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      drawRoundedRect(ctx, w - 16 - bw, 16, bw, 28, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, w - 16 - bw / 2, 30);
      ctx.restore();
    } else {
      drawDiagonalBlueBg(ctx, w, h);
    }

    const order: TsunamiLevel[] = ['major', 'warning', 'advisory'];
    const grouped = order
      .map((level) => ({ level, items: s.forecastRows.filter((r) => r.level === level) }))
      .filter((g) => g.items.length > 0);

    const tx = isCompact ? 20 : 66;
    const tw = isCompact ? 375 : w - 132;
    const ty = isCompact ? 62 : 72;

    const estRows = grouped.reduce((acc, g) => acc + g.items.length, 0);
    const headerBarH = isCompact ? 28 : 48;
    const colHdrH = isCompact ? 22 : 34;
    const groupHdrH = isCompact ? 20 : 34;
    const rowH = isCompact ? 24 : 48;
    const footerH = isCompact ? 20 : 32;
    const th =
      headerBarH + colHdrH + grouped.length * groupHdrH + estRows * rowH + footerH + (isCompact ? 16 : 30);

    ctx.save();
    ctx.fillStyle = isCompact ? 'rgba(15,60,117,0.85)' : 'rgba(15,60,117,0.96)';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 24;
    ctx.fillRect(tx, ty, tw, th);
    ctx.shadowBlur = 0;
    ctx.strokeRect(tx, ty, tw, th);

    // Metallic silver right-aligned title strip
    const sw = tw * (isCompact ? 0.88 : 0.72);
    const sx = tx + tw - sw;
    const sy = ty + (isCompact ? 6 : 12);
    const sg = ctx.createLinearGradient(sx, 0, sx + sw, 0);
    sg.addColorStop(0, '#6488b0');
    sg.addColorStop(0.5, '#b8cde2');
    sg.addColorStop(1, '#7d9ec2');
    ctx.fillStyle = sg;
    ctx.fillRect(sx, sy, sw, headerBarH - 6);
    ctx.fillStyle = '#0a1d38';
    ctx.font = `900 ${isCompact ? 12 : 24}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      s.lang === 'jp' ? '第1波到達予想時刻・予想高さ' : 'Očekávaný čas a výška 1. vlny',
      sx + sw / 2,
      sy + (headerBarH - 6) / 2,
      sw - 16
    );

    const padX = isCompact ? 14 : 36;
    let cy = sy + headerBarH;
    ctx.font = `900 ${isCompact ? 10 : 16}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText(s.lang === 'jp' ? '到着時刻' : 'Příjezd', tx + tw * 0.62, cy + colHdrH / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s.lang === 'jp' ? '（予想）' : '(Odhad)', tx + tw - padX, cy + colHdrH / 2);
    cy += colHdrH;

    for (const g of grouped) {
      const label =
        g.level === 'major'
          ? s.lang === 'jp'
            ? '大津波警報'
            : 'Velká tsunami'
          : g.level === 'warning'
            ? s.lang === 'jp'
              ? '津波警報'
              : 'Varování tsunami'
            : s.lang === 'jp'
              ? '津波注意報'
              : 'Upozornění tsunami';
      ctx.fillStyle = g.level === 'advisory' ? '#facc15' : '#dc2626';
      ctx.font = `900 ${isCompact ? 10 : 17}px "Plus Jakarta Sans", sans-serif`;
      const bw = ctx.measureText(label).width + (isCompact ? 14 : 26);
      ctx.fillRect(tx + padX, cy + 2, bw, groupHdrH - 4);
      ctx.fillStyle = g.level === 'advisory' ? '#0f172a' : '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, tx + padX + (isCompact ? 7 : 13), cy + groupHdrH / 2);
      cy += groupHdrH;

      for (const row of g.items) {
        ctx.font = `900 ${isCompact ? 12 : 24}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(row.name, tx + padX, cy + rowH / 2, tw * 0.45);

        ctx.font = `900 ${isCompact ? 12 : 24}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(row.arrivalLabel, tx + tw * 0.62, cy + rowH / 2);

        ctx.font = `900 ${isCompact ? 14 : 28}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(row.heightLabel, tx + tw - padX, cy + rowH / 2);

        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(tx + padX, cy + rowH - 1, tw - padX * 2, 1);
        cy += rowH;
      }
    }

    ctx.fillStyle = 'rgba(7,28,54,0.85)';
    ctx.fillRect(tx, ty + th - footerH, tw, footerH);
    ctx.font = `600 ${isCompact ? 9 : 13}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.fillText(
      s.lang === 'jp'
        ? '気象庁発表 · 津波は繰り返し到達します'
        : 'Odhad 1. vlny · Vlny se mohou opakovat',
      tx + padX,
      ty + th - footerH / 2
    );
    ctx.textAlign = 'right';
    ctx.fillText(`1 / 1   ${s.clockText}`, tx + tw - padX, ty + th - footerH / 2);
    ctx.restore();

    if (isCompact) {
      drawSubtitleBar(ctx, s.activeSubtitle, 20, h - 48, w - 410, '#fbbf24', s.anchorSpeaking, nowMs, false);
    } else {
      drawSubtitleBar(ctx, s.activeSubtitle, w / 2, h - 48, w - 120, '#fbbf24', s.anchorSpeaking, nowMs, true);
    }
  }

  private drawCoastalCamScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    nowMs: number,
    tSec: number
  ): void {
    const srcUrl = s.coastalLineIndex === 0 ? s.coastalHarborUrl : s.tsunamiWaveUrl;
    const img = this.getImage(srcUrl);
    if (img) {
      drawCoverImage(
        ctx,
        img,
        img.naturalWidth,
        img.naturalHeight,
        0,
        0,
        w,
        h,
        false,
        Math.sin(tSec * 0.25) * 16,
        0,
        1.05
      );
    }
    const grad = ctx.createLinearGradient(0, h - 180, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, h - 180, w, 180);

    // Top-right LIVE badge
    ctx.save();
    ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
    const bTxt = s.lang === 'jp' ? '沿岸中継 · 津波警戒' : 'ŽIVĚ Z POBŘEŽÍ';
    const bw = ctx.measureText(bTxt).width + 24;
    ctx.fillStyle = 'rgba(220,38,38,0.95)';
    drawRoundedRect(ctx, w - 16 - bw, 16, bw, 28, 3);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bTxt, w - 16 - bw / 2, 30);
    ctx.restore();

    if (s.tsunami) {
      ctx.save();
      ctx.textBaseline = 'top';
      ctx.font = '900 28px "Plus Jakarta Sans", sans-serif';
      const l1 =
        s.lang === 'jp'
          ? `${s.tsunami.labelJp}（予想${s.tsunami.estimatedHeightM}）`
          : `${s.tsunami.labelCz.toUpperCase()} (${s.tsunami.estimatedHeightM})`;
      drawOutlinedText(ctx, l1, 22, 62, '#fef08a', 6, 'left');
      ctx.font = '900 19px "Plus Jakarta Sans", sans-serif';
      const l2 =
        s.lang === 'jp'
          ? '海岸や川には絶対に近づかないでください'
          : 'Okamžitě opusťte pobřeží — hrozí příchod vlny!';
      drawOutlinedText(ctx, l2, 22, 98, '#ffffff', 4.5, 'left');
      ctx.restore();
    }

    drawSubtitleBar(ctx, s.activeSubtitle, 22, h - 48, w - 410, '#fbbf24', s.anchorSpeaking, nowMs, false);
  }

  private drawStudioScene(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: TvRecordFrameState,
    scaleRatio: number
  ): void {
    drawDiagonalBlueBg(ctx, w, h);

    // Top bold NHK outlined headline band
    ctx.save();
    ctx.textBaseline = 'middle';
    const isLine0 = s.phase === 'studio' && s.studioLineIndex === 0;
    const isTsStudio = s.phase === 'tsunami_studio' || s.phase === 'returned_studio';
    ctx.font = `${isLine0 ? 'italic ' : ''}900 ${isLine0 ? 34 : 26}px "Plus Jakarta Sans", sans-serif`;
    const l1Color = isTsStudio ? '#fef08a' : '#ffffff';
    drawOutlinedText(
      ctx,
      s.topHeadline.line1,
      w / 2,
      s.topHeadline.line2 ? 36 : 54,
      l1Color,
      6,
      'center',
      w - 280
    );
    if (s.topHeadline.line2) {
      ctx.font = '900 22px "Plus Jakarta Sans", sans-serif';
      drawOutlinedText(ctx, s.topHeadline.line2, w / 2, 72, '#ffffff', 5, 'center', w - 280);
    }
    ctx.restore();

    // Shrunk studio anchor frame inside blue NHK L-frame
    const fx = 112;
    const fy = 108;
    const fw = w - 224;
    const fh = h - fy - 88;
    const shake = parseElementShake(s.studioShakeEl);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.68)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#091220';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();

    const anchorImg = this.getImage(s.anchorImgUrl);
    if (anchorImg) {
      ctx.save();
      ctx.translate(fx + fw / 2 + shake.tx * scaleRatio, fy + fh / 2 + shake.ty * scaleRatio);
      ctx.rotate(shake.rotRad);
      ctx.scale(shake.scale, shake.scale);
      drawCoverImage(
        ctx,
        anchorImg,
        anchorImg.naturalWidth,
        anchorImg.naturalHeight,
        -fw / 2,
        -fh / 2,
        fw,
        fh,
        true
      );
      ctx.restore();
    }

    const fade = ctx.createLinearGradient(0, fy + fh - 120, 0, fy + fh);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = fade;
    ctx.fillRect(fx, fy + fh - 120, fw, 120);

    // Right compact earthquake info card
    const cw = 230;
    const cx = fx + fw - cw - 16;
    const cy = fy + 16;
    const hasMiniMap = !s.isTsunamiStudio;
    const mapH = hasMiniMap ? 120 : 0;
    const hasTsunamiBadge = s.tsunami && s.tsunami.level !== 'none';
    const ch = 26 + mapH + 108 + (hasTsunamiBadge ? 26 : 0) + (s.lang === 'cz' && !s.isTsunamiStudio ? 24 : 0);

    ctx.fillStyle = 'rgba(11,25,48,0.92)';
    ctx.strokeStyle = '#d9e2ec';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, cx, cy, cw, ch, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.fillRect(cx + 1, cy + 1, cw - 2, 24);
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.lang === 'jp' ? '地震情報' : 'ZPRÁVA O ZEMĚTŘESENÍ', cx + 10, cy + 13);

    if (hasMiniMap) {
      ctx.fillStyle = '#0d2b66';
      ctx.fillRect(cx + 1, cy + 25, cw - 2, mapH);
      const miniMap = this.queryLiveCanvas(s.viewportEl, 'minimap');
      if (miniMap && miniMap.width > 0 && miniMap.height > 0) {
        drawCoverImage(ctx, miniMap, miniMap.width, miniMap.height, cx + 1, cy + 25, cw - 2, mapH);
      }
      ctx.fillStyle = 'rgba(203,213,225,0.4)';
      ctx.fillRect(cx + 1, cy + 25 + mapH, cw - 2, 1);
    }

    let iy = cy + 26 + mapH + 12;
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(s.epicenterLabel, cx + 10, iy, cw - 20);
    iy += 16;

    // Mw & depth boxes
    const boxW = (cw - 26) / 2;
    ctx.fillStyle = '#122647';
    drawRoundedRect(ctx, cx + 10, iy, boxW, 38, 4);
    ctx.fill();
    drawRoundedRect(ctx, cx + 16 + boxW, iy, boxW, 38, 4);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(s.lang === 'jp' ? '規模' : 'Mw', cx + 10 + boxW / 2, iy + 11);
    ctx.fillText(s.lang === 'jp' ? '深さ' : 'Hloubka', cx + 16 + boxW + boxW / 2, iy + 11);

    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.fillStyle = '#fcd34d';
    ctx.fillText(`M${s.magnitude.toFixed(1)}`, cx + 10 + boxW / 2, iy + 27);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`${s.depthKm} km`, cx + 16 + boxW + boxW / 2, iy + 27);
    iy += 50;

    ctx.textAlign = 'left';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(s.lang === 'jp' ? '最大震度' : 'Intenzita', cx + 10, iy);
    ctx.textAlign = 'right';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.fillStyle = getMmiColor(s.maxMmi);
    ctx.fillText(
      s.lang === 'jp' ? `震度 ${s.maxShindoLabel}` : s.maxShindoLabel,
      cx + cw - 10,
      iy
    );
    iy += 16;

    if (hasTsunamiBadge && s.tsunami) {
      ctx.fillStyle = s.tsunami.color;
      drawRoundedRect(ctx, cx + 10, iy, cw - 20, 20, 3);
      ctx.fill();
      ctx.fillStyle = s.tsunami.level === 'advisory' ? '#0f172a' : '#ffffff';
      ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        s.lang === 'jp' ? s.tsunami.labelJp : s.tsunami.labelCz,
        cx + cw / 2,
        iy + 10
      );
      iy += 26;
    }

    if (s.lang === 'cz' && !s.isTsunamiStudio) {
      ctx.textAlign = 'left';
      ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(getMmiDescription(s.maxMmi), cx + 10, iy + 6, cw - 20);
    }

    // Intensity summary strip at line 2 in studio
    if (s.phase === 'studio' && s.studioLineIndex === 2) {
      ctx.save();
      ctx.font = '900 19px "Plus Jakarta Sans", sans-serif';
      const shLabel =
        s.lang === 'jp'
          ? `震度${s.maxShindoLabel}`
          : `Intenzita ${s.maxShindoLabel}`;
      const sw = ctx.measureText(shLabel).width + 18;
      const sx = fx + 150;
      const sy = fy + fh - 60;
      drawOutlinedText(ctx, shLabel, sx, sy, '#ffffff', 4.5, 'left');
      ctx.fillStyle = getMmiColor(s.maxMmi);
      ctx.fillRect(sx, sy + 12, sw, 9);
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx, sy + 12, sw, 9);

      ctx.font = '900 17px "Plus Jakarta Sans", sans-serif';
      drawOutlinedText(
        ctx,
        s.warnedNames.slice(0, 4).join(s.lang === 'jp' ? '　' : ' · '),
        sx + sw + 22,
        sy + 6,
        '#ffffff',
        4,
        'left',
        fw - sw - 190
      );
      ctx.restore();
    }

    // Bottom-left studio label
    ctx.fillStyle = 'rgba(12,29,56,0.9)';
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    const tagTxt =
      s.lang === 'jp' ? '報道スタジオ · 生中継' : 'Zpravodajské studio · Živý vstup';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    const tw = ctx.measureText(tagTxt).width + 38;
    drawRoundedRect(ctx, fx + 14, fy + fh - 34, tw, 24, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(fx + 22, fy + fh - 26, 3, 10);
    ctx.fillRect(fx + 27, fy + fh - 29, 3, 13);
    ctx.fillRect(fx + 32, fy + fh - 24, 3, 8);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tagTxt, fx + 42, fy + fh - 22);

    ctx.restore();

    ctx.strokeStyle = 'rgba(126,168,220,0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(fx, fy, fw, fh);

    // Subtitle in bottom blue band
    drawSubtitleBar(
      ctx,
      s.activeSubtitle,
      s.showFloatingMiniTsunami ? 24 : w / 2,
      h - 46,
      s.showFloatingMiniTsunami ? w - 410 : w - 120,
      '#38bdf8',
      s.anchorSpeaking,
      performance.now(),
      !s.showFloatingMiniTsunami
    );
  }

  public start(): { extension: 'mp4' | 'webm' } {
    if (this.isRecording) {
      return { extension: this.activeExtension };
    }
    const pick = pickSupportedVideoMime();
    if (!pick) {
      throw new Error('Tento prohlížeč nepodporuje nahrávání videa.');
    }

    this.activeMimeType = pick.mimeType;
    this.activeExtension = pick.extension;
    this.chunks = [];
    this.startMs = performance.now();

    // Render initial frame right away before MediaRecorder captures
    this.isRecording = true;
    this.renderFrame(this.startMs);

    const videoStream = this.canvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    const audioStream = seismoAudio.getRecordingStream();
    if (audioStream) {
      for (const t of audioStream.getAudioTracks()) {
        tracks.push(t);
      }
    }

    this.stream = new MediaStream(tracks);
    const options: MediaRecorderOptions = this.activeMimeType
      ? { mimeType: this.activeMimeType, videoBitsPerSecond: 3_500_000 }
      : { videoBitsPerSecond: 3_500_000 };

    this.recorder = new MediaRecorder(this.stream, options);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    this.recorder.start(250);

    return { extension: this.activeExtension };
  }

  public stopAndDownload(): Promise<{ extension: 'mp4' | 'webm'; byteSize: number }> {
    return new Promise((resolve, reject) => {
      if (!this.recorder || this.recorder.state === 'inactive') {
        this.cleanup();
        reject(new Error('Žádné nahrávání neběží.'));
        return;
      }

      const rec = this.recorder;
      const ext = this.activeExtension;
      const mime = this.activeMimeType || (ext === 'mp4' ? 'video/mp4' : 'video/webm');

      rec.onstop = () => {
        try {
          const blob = new Blob(this.chunks, { type: mime });
          const filename = `seismolab-tv-${formatFilenameTimestamp(new Date())}.${ext}`;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = filename;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
          const byteSize = blob.size;
          this.cleanup();
          resolve({ extension: ext, byteSize });
        } catch (err) {
          this.cleanup();
          reject(err instanceof Error ? err : new Error('Chyba při ukládání videa.'));
        }
      };

      rec.onerror = () => {
        this.cleanup();
        reject(new Error('Během nahrávání došlo k chybě.'));
      };

      try {
        rec.stop();
      } catch (err) {
        this.cleanup();
        reject(err instanceof Error ? err : new Error('Nelze ukončit nahrávání.'));
      }
    });
  }

  public dispose(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.onstop = null;
        this.recorder.stop();
      } catch {
        // ignore
      }
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.isRecording = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      for (const t of this.stream.getVideoTracks()) {
        try {
          t.stop();
        } catch {
          // ignore
        }
      }
    }
    // Note: keep seismoAudio's shared recordingDest audio tracks alive for future recordings
    this.stream = null;
    this.recorder = null;
    this.chunks = [];
  }
}
