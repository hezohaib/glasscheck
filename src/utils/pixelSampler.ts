import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassSettings,
} from '../types/glass';
import {
  blendOverBackdrop,
  getApcaContrast,
  getWcagContrastRatio,
  hexToRgb,
  type RGB,
} from './contrast';

export interface SampleRegion {
  /** Normalized 0..1 coordinates of the glass panel inside the stage */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SamplerInput {
  imageSource: HTMLImageElement | HTMLCanvasElement | null;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  region: SampleRegion;
  includeScrollingText: boolean;
  scrollOffset: number;
}

/**
 * Resolves effective glass tint & opacity after macOS accessibility overrides.
 */
export function resolveEffectiveGlass(
  settings: GlassSettings,
  a11y: AccessibilityOverrides
): { tintRgb: RGB; effectiveOpacity: number; textRgb: RGB; effectiveBlur: number } {
  const baseTint =
    a11y.colorScheme === 'light'
      ? hexToRgb('#f8fafc')
      : hexToRgb(settings.tintColor);

  const baseText =
    a11y.colorScheme === 'light'
      ? hexToRgb('#0f172a')
      : hexToRgb(settings.textColor);

  let effectiveOpacity = settings.tintOpacity;
  let effectiveBlur = settings.blur;

  if (a11y.reduceTransparency) {
    effectiveOpacity = 0.96;
    effectiveBlur = 0;
  } else if (a11y.increaseContrast) {
    effectiveOpacity = Math.min(1, Math.max(settings.tintOpacity + 0.25, 0.78));
  }

  return {
    tintRgb: baseTint,
    effectiveOpacity,
    textRgb: baseText,
    effectiveBlur,
  };
}

/**
 * Draws an optional simulated white document layer behind the glass to expose
 * real-world "white-on-white" scroll contrast failures.
 */
function drawScrollingDocumentLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scrollOffset: number
): void {
  const cardWidth = width * 0.56;
  const cardX = (width - cardWidth) / 2;
  const cardHeight = height * 0.65;
  const cycle = height + cardHeight;
  const cardY = ((scrollOffset % cycle) + cycle) % cycle - cardHeight * 0.5;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 12);
  ctx.fill();

  // Simulated dark document lines on white page
  ctx.fillStyle = '#1e293b';
  const lineStartX = cardX + 24;
  const lineWidth = cardWidth - 48;
  for (let i = 0; i < 8; i++) {
    const ly = cardY + 28 + i * 24;
    if (ly > cardY + cardHeight - 20) break;
    const w = i % 3 === 2 ? lineWidth * 0.62 : lineWidth;
    ctx.fillRect(lineStartX, ly, w, 8);
  }
  ctx.restore();
}

/**
 * Samples composited backdrop pixels on an offscreen canvas and computes
 * average & worst-case WCAG 2.1 + APCA scores in < 1ms.
 */
export function sampleGlassContrast(input: SamplerInput): ContrastMetrics {
  const canvasWidth = 480;
  const canvasHeight = 300;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      averageRatio: 1,
      worstCaseRatio: 1,
      apcaScore: 0,
      wcagAA: false,
      wcagAAA: false,
      apcaPass: false,
      worstCasePoint: null,
    };
  }

  const { tintRgb, effectiveOpacity, textRgb, effectiveBlur } =
    resolveEffectiveGlass(input.settings, input.a11y);

  // 1. Draw base wallpaper + optional scrolling page onto an unblurred buffer
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = canvasWidth;
  baseCanvas.height = canvasHeight;
  const baseCtx = baseCanvas.getContext('2d');

  if (baseCtx) {
    baseCtx.fillStyle = '#111827';
    baseCtx.fillRect(0, 0, canvasWidth, canvasHeight);

    if (input.imageSource) {
      baseCtx.drawImage(input.imageSource, 0, 0, canvasWidth, canvasHeight);
    }

    if (input.includeScrollingText) {
      drawScrollingDocumentLayer(
        baseCtx,
        canvasWidth,
        canvasHeight,
        input.scrollOffset * (canvasHeight / 500)
      );
    }
  }

  // 2. Apply Gaussian blur & saturation approximation onto sampling canvas
  ctx.save();
  if (effectiveBlur > 0) {
    const scaledBlur = Math.max(1, Math.round(effectiveBlur * 0.6));
    ctx.filter = `blur(${scaledBlur}px) saturate(${input.settings.saturation}%)`;
  }
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.restore();

  // 3. Read pixels inside the glass text bounding box (16x8 grid = 128 samples)
  const rx = Math.max(0, Math.floor(input.region.x * canvasWidth));
  const ry = Math.max(0, Math.floor(input.region.y * canvasHeight));
  const rw = Math.max(16, Math.min(canvasWidth - rx, Math.floor(input.region.width * canvasWidth)));
  const rh = Math.max(12, Math.min(canvasHeight - ry, Math.floor(input.region.height * canvasHeight)));

  const imageData = ctx.getImageData(rx, ry, rw, rh).data;

  const cols = 16;
  const rows = 8;

  let ratioSum = 0;
  let sampleCount = 0;
  let worstCaseRatio = Infinity;
  let worstBackdrop: RGB = { r: 128, g: 128, b: 128 };
  let worstCasePoint: { x: number; y: number } | null = null;

  for (let row = 0; row < rows; row++) {
    const ny = (row + 0.5) / rows;
    const py = Math.min(rh - 1, Math.floor(ny * rh));

    for (let col = 0; col < cols; col++) {
      const nx = (col + 0.5) / cols;
      const px = Math.min(rw - 1, Math.floor(nx * rw));

      const idx = (py * rw + px) * 4;
      const rawBackdrop: RGB = {
        r: imageData[idx],
        g: imageData[idx + 1],
        b: imageData[idx + 2],
      };

      const compositedBg = blendOverBackdrop(rawBackdrop, tintRgb, effectiveOpacity);
      const ratio = getWcagContrastRatio(textRgb, compositedBg);

      ratioSum += ratio;
      sampleCount++;

      if (ratio < worstCaseRatio) {
        worstCaseRatio = ratio;
        worstBackdrop = compositedBg;
        worstCasePoint = { x: nx, y: ny };
      }
    }
  }

  const averageRatio = sampleCount > 0 ? ratioSum / sampleCount : 1;
  const finalWorstRatio = Number.isFinite(worstCaseRatio) ? worstCaseRatio : 1;
  const apcaScore = getApcaContrast(textRgb, worstBackdrop);

  const isLargeText = input.settings.fontSize >= 18 && input.settings.fontWeight >= 600;
  const aaThreshold = isLargeText ? 3.0 : 4.5;
  const aaaThreshold = isLargeText ? 4.5 : 7.0;

  return {
    averageRatio: Math.round(averageRatio * 100) / 100,
    worstCaseRatio: Math.round(finalWorstRatio * 100) / 100,
    apcaScore,
    wcagAA: finalWorstRatio >= aaThreshold,
    wcagAAA: finalWorstRatio >= aaaThreshold,
    apcaPass: Math.abs(apcaScore) >= (isLargeText ? 45 : 60),
    worstCasePoint,
  };
}