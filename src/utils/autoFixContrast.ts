import type {
  AccessibilityOverrides,
  GlassOptics,
  GlassSettings,
} from '../types/glass';
import {
  blendOverBackdrop,
  getApcaContrast,
  getWcagContrastRatio,
} from './contrast';
import {
  extractBlurredBackdropSamples,
  getForegroundRgb,
  getRequiredApcaLc,
  resolveEffectiveGlass,
  type SampleRegion,
} from './pixelSampler';

export interface AutoFixInput {
  imageSource: HTMLImageElement | HTMLCanvasElement | null;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  region: SampleRegion;
  includeScrollingText: boolean;
  scrollOffset: number;
  focalPoint?: { x: number; y: number };
  targetLevel?: 'AA' | 'AAA';
}

/**
 * Finds the minimum tint opacity (and optimal glass tint polarity) needed
 * so worst-case WCAG 2.1 & APCA scores pass across the entire backdrop.
 *
 * Returns an optics-only patch: card geometry and typography are never
 * touched by Auto-Fix, even when no passing tint is found.
 */
export function computeAutoFixedSettings(input: AutoFixInput): GlassOptics {
  const isLargeText =
    input.settings.fontSize >= 24 ||
    (input.settings.fontSize >= 19 && input.settings.fontWeight >= 700);
  const targetRatio =
    input.targetLevel === 'AAA'
      ? isLargeText
        ? 4.6
        : 7.1
      : isLargeText
        ? 3.1
        : 4.6;
  const targetApca = getRequiredApcaLc(
    input.settings.fontSize,
    input.settings.fontWeight
  );

  // Text Color is only the foreground input to the contrast math below.
  // Tint polarity is chosen by measured WCAG/APCA scores, never by a
  // luminance/darkness check on the text color.
  const textRgb = getForegroundRgb(input.settings);
  const candidateTints = Array.from(
    new Set([input.settings.tintColor, '#fafafa', '#09090b'])
  );
  let bestTint = input.settings.tintColor;
  let bestRatio = -1;

  const optimalBlur = Math.max(input.settings.blur, 22);

  /**
   * Every candidate is expressed as optics only; geometry/typography stay on
   * the caller's settings object and are never rewritten by the solver.
   */
  const opticsFor = (
    tintColor: string,
    tintOpacity: number,
    borderOpacity = input.settings.borderOpacity
  ): GlassOptics => ({
    blur: optimalBlur,
    tintColor,
    tintOpacity,
    saturation: input.settings.saturation,
    borderOpacity,
  });

  const baseSamples = extractBlurredBackdropSamples(
    {
      imageSource: input.imageSource,
      settings: { ...input.settings, blur: optimalBlur },
      a11y: input.a11y,
      region: input.region,
      includeScrollingText: input.includeScrollingText,
      scrollOffset: input.scrollOffset,
      focalPoint: input.focalPoint,
    },
    input.a11y.reduceTransparency ? 0 : optimalBlur
  );

  let winningTint: string | null = null;
  let winningOpacity: number | null = null;

  for (const candidateTint of candidateTints) {
    for (let step = 10; step <= 96; step += 2) {
      const candidateOpacity = Number((step / 100).toFixed(2));
      const candidateSettings: GlassSettings = {
        ...input.settings,
        ...opticsFor(candidateTint, candidateOpacity),
      };

      const { tintRgb, effectiveOpacity } = resolveEffectiveGlass(
        candidateSettings,
        input.a11y
      );

      let worstRatio = Infinity;
      let worstBackdrop = { r: 128, g: 128, b: 128 };

      for (const sample of baseSamples) {
        const composited = blendOverBackdrop(
          sample.rgb,
          tintRgb,
          effectiveOpacity
        );
        const ratio = getWcagContrastRatio(textRgb, composited);
        if (ratio < worstRatio) {
          worstRatio = ratio;
          worstBackdrop = composited;
        }
      }

      const apcaScore = getApcaContrast(textRgb, worstBackdrop);

      if (worstRatio > bestRatio) {
        bestRatio = worstRatio;
        bestTint = candidateTint;
      }

      if (worstRatio >= targetRatio && Math.abs(apcaScore) >= targetApca) {
        // Opacity steps ascend from 0.10 → 0.96, so the first passing step
        // for a tint is its lowest passing opacity. Evaluate every candidate
        // tint and keep the one with the lowest overall tintOpacity.
        if (winningOpacity === null || candidateOpacity < winningOpacity) {
          winningTint = candidateTint;
          winningOpacity = candidateOpacity;
        }
        break;
      }
    }
  }

  if (winningTint !== null && winningOpacity !== null) {
    return opticsFor(winningTint, winningOpacity);
  }

  return opticsFor(
    bestTint,
    0.92,
    Math.max(input.settings.borderOpacity, 0.35)
  );
}
