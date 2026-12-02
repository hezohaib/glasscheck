import type {
  AccessibilityOverrides,
  ContrastMetrics,
  FontWeightOption,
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
  /** Rendered CSS pixel dimensions of the stage for cover-crop & blur scaling */
  stageWidth?: number;
  stageHeight?: number;
}

export interface SamplerInput {
  imageSource: HTMLImageElement | HTMLCanvasElement | null;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  region: SampleRegion;
  includeScrollingText: boolean;
  scrollOffset: number;
  /** Normalized CSS object-position focal point (0..1) for cover cropping. */
  focalPoint?: { x: number; y: number };
}

export interface BackdropSamplePoint {
  rgb: RGB;
  nx: number;
  ny: number;
}

let cachedBaseCanvas: HTMLCanvasElement | null = null;
let cachedBlurCanvas: HTMLCanvasElement | null = null;

function getReusableCanvases(
  width: number,
  height: number
): {
  baseCanvas: HTMLCanvasElement;
  baseCtx: CanvasRenderingContext2D;
  blurCanvas: HTMLCanvasElement;
  blurCtx: CanvasRenderingContext2D;
} | null {
  if (!cachedBaseCanvas) {
    cachedBaseCanvas = document.createElement('canvas');
  }
  if (!cachedBlurCanvas) {
    cachedBlurCanvas = document.createElement('canvas');
  }

  if (cachedBaseCanvas.width !== width || cachedBaseCanvas.height !== height) {
    cachedBaseCanvas.width = width;
    cachedBaseCanvas.height = height;
  }
  if (cachedBlurCanvas.width !== width || cachedBlurCanvas.height !== height) {
    cachedBlurCanvas.width = width;
    cachedBlurCanvas.height = height;
  }

  const baseCtx = cachedBaseCanvas.getContext('2d');
  const blurCtx = cachedBlurCanvas.getContext('2d', { willReadFrequently: true });

  if (!baseCtx || !blurCtx) {
    return null;
  }

  return {
    baseCanvas: cachedBaseCanvas,
    baseCtx,
    blurCanvas: cachedBlurCanvas,
    blurCtx,
  };
}

/**
 * Returns the minimum required APCA Lc value based on font size & weight.
 */
export function getRequiredApcaLc(
  fontSize: number,
  fontWeight: FontWeightOption
): number {
  if (fontSize >= 22) {
    return fontWeight >= 600 ? 45 : 50;
  }
  if (fontSize >= 18) {
    return fontWeight >= 600 ? 45 : fontWeight >= 500 ? 55 : 60;
  }
  if (fontSize >= 16) {
    return fontWeight >= 700 ? 55 : fontWeight >= 500 ? 60 : 65;
  }
  return fontWeight >= 700 ? 60 : fontWeight >= 500 ? 65 : 75;
}

/**
 * Resolves effective glass tint & opacity after macOS accessibility overrides.
 */
export function resolveEffectiveGlass(
  settings: GlassSettings,
  a11y: AccessibilityOverrides
): { tintRgb: RGB; effectiveOpacity: number; effectiveBlur: number } {
  // Glass surface resolution never reads Text Color, and no color scheme
  // overrides Glass Tint. The foreground is resolved separately by
  // getForegroundRgb() for text/contrast math only.
  const baseTint = hexToRgb(settings.tintColor);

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
    effectiveBlur,
  };
}

/** Foreground-only accessor: preview text and WCAG/APCA math, never surfaces. */
export function getForegroundRgb(settings: GlassSettings): RGB {
  return hexToRgb(settings.textColor);
}

/**
 * Draws the wallpaper using the exact CSS object-cover + object-position
 * geometry applied by WorkbenchStage, including responsive focal offsets.
 */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  focalPoint: { x: number; y: number } = { x: 0.5, y: 0.5 }
): void {
  const srcWidth =
    source instanceof HTMLImageElement
      ? source.naturalWidth || source.width
      : source.width;
  const srcHeight =
    source instanceof HTMLImageElement
      ? source.naturalHeight || source.height
      : source.height;

  if (srcWidth <= 0 || srcHeight <= 0) {
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return;
  }

  const scale = Math.max(targetWidth / srcWidth, targetHeight / srcHeight);
  const drawWidth = srcWidth * scale;
  const drawHeight = srcHeight * scale;

  // object-position allocates the cropped overflow by its percentage value.
  // 50% centers the old behavior; 0% / 100% pin to the start / end edges.
  const overflowX = drawWidth - targetWidth;
  const overflowY = drawHeight - targetHeight;
  const focusX = Math.max(0, Math.min(1, focalPoint.x));
  const focusY = Math.max(0, Math.min(1, focalPoint.y));
  const offsetX = overflowX > 0 ? -overflowX * focusX : 0;
  const offsetY = overflowY > 0 ? -overflowY * focusY : 0;

  ctx.drawImage(source, offsetX, offsetY, drawWidth, drawHeight);
}

/**
 * Draws the simulated white document layer matching WorkbenchStage's DOM position.
 */
function drawScrollingDocumentLayer(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  stageWidth: number,
  stageHeight: number,
  scrollOffset: number
): void {
  const scaleX = canvasWidth / stageWidth;
  const scaleY = canvasHeight / stageHeight;

  const cardWidth = Math.min(canvasWidth * 0.56, 576 * scaleX);
  const cardX = (canvasWidth - cardWidth) / 2;
  const cardHeight = 172 * scaleY;

  const scrollPercent = ((scrollOffset % 900) / 900) * 140 - 45;
  const cardY = (scrollPercent / 100) * canvasHeight;

  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 6 * scaleX);
  ctx.fill();

  const pad = 24 * scaleX;
  const lineStartX = cardX + pad;
  const lineWidth = Math.max(12, cardWidth - pad * 2);

  ctx.fillStyle = '#27272a';
  ctx.fillRect(lineStartX, cardY + pad, lineWidth * 0.66, Math.max(2, 14 * scaleY));

  ctx.fillStyle = '#d4d4d8';
  const barWidths = [1, 0.92, 0.8, 1, 0.75];
  for (let i = 0; i < barWidths.length; i++) {
    const ly = cardY + pad + (26 + i * 22) * scaleY;
    if (ly > cardY + cardHeight - pad * 0.5) break;
    ctx.fillRect(lineStartX, ly, lineWidth * barWidths[i], Math.max(2, 10 * scaleY));
  }
  ctx.restore();
}

/**
 * Renders and blurs the backdrop once and extracts a 24x14 grid of raw RGB samples
 * inside the glass panel region before tint compositing.
 */
export function extractBlurredBackdropSamples(
  input: SamplerInput,
  blurOverride?: number
): BackdropSamplePoint[] {
  const stageWidth =
    input.region.stageWidth && input.region.stageWidth > 0
      ? input.region.stageWidth
      : 920;
  const stageHeight =
    input.region.stageHeight && input.region.stageHeight > 0
      ? input.region.stageHeight
      : 460;

  const canvasWidth = 640;
  const canvasHeight = Math.max(
    180,
    Math.min(640, Math.round(canvasWidth * (stageHeight / stageWidth)))
  );

  const canvases = getReusableCanvases(canvasWidth, canvasHeight);
  if (!canvases) {
    return [];
  }

  const { baseCanvas, baseCtx, blurCtx } = canvases;
  const { effectiveBlur } = resolveEffectiveGlass(input.settings, input.a11y);
  const activeBlur = blurOverride !== undefined ? blurOverride : effectiveBlur;

  baseCtx.clearRect(0, 0, canvasWidth, canvasHeight);
  baseCtx.fillStyle = '#09090b';
  baseCtx.fillRect(0, 0, canvasWidth, canvasHeight);

  if (input.imageSource) {
    drawImageCover(
      baseCtx,
      input.imageSource,
      canvasWidth,
      canvasHeight,
      input.focalPoint
    );
  }

  if (input.includeScrollingText) {
    drawScrollingDocumentLayer(
      baseCtx,
      canvasWidth,
      canvasHeight,
      stageWidth,
      stageHeight,
      input.scrollOffset
    );
  }

  blurCtx.save();
  blurCtx.clearRect(0, 0, canvasWidth, canvasHeight);
  const filters: string[] = [];
  if (activeBlur > 0) {
    const scaledBlur = activeBlur * (canvasWidth / stageWidth);
    filters.push(`blur(${scaledBlur.toFixed(2)}px)`);
  }
  if (input.settings.saturation !== 100) {
    filters.push(`saturate(${input.settings.saturation}%)`);
  }
  blurCtx.filter = filters.length > 0 ? filters.join(' ') : 'none';
  blurCtx.drawImage(baseCanvas, 0, 0);
  blurCtx.restore();

  const rx = Math.min(
    Math.max(0, Math.floor(input.region.x * canvasWidth)),
    canvasWidth - 1
  );
  const ry = Math.min(
    Math.max(0, Math.floor(input.region.y * canvasHeight)),
    canvasHeight - 1
  );
  const rw = Math.max(
    24,
    Math.min(canvasWidth - rx, Math.floor(input.region.width * canvasWidth))
  );
  const rh = Math.max(
    14,
    Math.min(canvasHeight - ry, Math.floor(input.region.height * canvasHeight))
  );

  const imageData = blurCtx.getImageData(rx, ry, rw, rh).data;

  const cols = 24;
  const rows = 14;
  const samples: BackdropSamplePoint[] = [];

  for (let row = 0; row < rows; row++) {
    const ny = 0.02 + (row / (rows - 1)) * 0.96;
    const py = Math.min(rh - 1, Math.floor(ny * rh));

    for (let col = 0; col < cols; col++) {
      const nx = 0.02 + (col / (cols - 1)) * 0.96;
      const px = Math.min(rw - 1, Math.floor(nx * rw));

      const idx = (py * rw + px) * 4;
      samples.push({
        rgb: {
          r: imageData[idx],
          g: imageData[idx + 1],
          b: imageData[idx + 2],
        },
        nx,
        ny,
      });
    }
  }

  return samples;
}

/**
 * Samples composited backdrop pixels on an offscreen canvas and computes
 * average & worst-case WCAG 2.1 + APCA scores.
 */
export function sampleGlassContrast(input: SamplerInput): ContrastMetrics {
  const samples = extractBlurredBackdropSamples(input);
  if (samples.length === 0) {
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

  const { tintRgb, effectiveOpacity } = resolveEffectiveGlass(
    input.settings,
    input.a11y
  );
  const textRgb = getForegroundRgb(input.settings);

  let ratioSum = 0;
  let worstCaseRatio = Infinity;
  let worstBackdrop: RGB = { r: 128, g: 128, b: 128 };
  let worstCasePoint: { x: number; y: number } | null = null;

  for (const sample of samples) {
    const compositedBg = blendOverBackdrop(
      sample.rgb,
      tintRgb,
      effectiveOpacity
    );
    const ratio = getWcagContrastRatio(textRgb, compositedBg);

    ratioSum += ratio;

    if (ratio < worstCaseRatio) {
      worstCaseRatio = ratio;
      worstBackdrop = compositedBg;
      worstCasePoint = { x: sample.nx, y: sample.ny };
    }
  }

  const averageRatio = ratioSum / samples.length;
  const finalWorstRatio = Number.isFinite(worstCaseRatio) ? worstCaseRatio : 1;
  const apcaScore = getApcaContrast(textRgb, worstBackdrop);

  const isLargeText =
    input.settings.fontSize >= 24 ||
    (input.settings.fontSize >= 19 && input.settings.fontWeight >= 700);
  const aaThreshold = isLargeText ? 3.0 : 4.5;
  const aaaThreshold = isLargeText ? 4.5 : 7.0;
  const requiredApca = getRequiredApcaLc(
    input.settings.fontSize,
    input.settings.fontWeight
  );

  return {
    averageRatio: Math.round(averageRatio * 100) / 100,
    worstCaseRatio: Math.round(finalWorstRatio * 100) / 100,
    apcaScore,
    wcagAA: finalWorstRatio >= aaThreshold,
    wcagAAA: finalWorstRatio >= aaaThreshold,
    apcaPass: Math.abs(apcaScore) >= requiredApca,
    worstCasePoint,
  };
}