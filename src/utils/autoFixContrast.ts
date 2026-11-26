import type {
  AccessibilityOverrides,
  GlassSettings,
} from '../types/glass';
import {
  blendOverBackdrop,
  getApcaContrast,
  getRelativeLuminance,
  getWcagContrastRatio,
  hexToRgb,
} from './contrast';
import {
  extractBlurredBackdropSamples,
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
  targetLevel?: 'AA' | 'AAA';
}

/**
 * Finds the minimum tint opacity (and optimal glass tint polarity) needed
 * so worst-case WCAG 2.1 & APCA scores pass across the entire backdrop.
 */
export function computeAutoFixedSettings(input: AutoFixInput): GlassSettings {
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

  const textLum = getRelativeLuminance(hexToRgb(input.settings.textColor));
  const optimalTintColor = textLum > 0.45 ? '#09090b' : '#fafafa';

  const optimalBlur = Math.max(input.settings.blur, 22);

  const baseSamples = extractBlurredBackdropSamples(
    {
      imageSource: input.imageSource,
      settings: { ...input.settings, blur: optimalBlur },
      a11y: input.a11y,
      region: input.region,
      includeScrollingText: input.includeScrollingText,
      scrollOffset: input.scrollOffset,
    },
    input.a11y.reduceTransparency ? 0 : optimalBlur
  );

  const candidateTints = [input.settings.tintColor, optimalTintColor];

  for (const candidateTint of candidateTints) {
    for (let step = 10; step <= 96; step += 2) {
      const candidateOpacity = Number((step / 100).toFixed(2));
      const candidateSettings: GlassSettings = {
        ...input.settings,
        blur: optimalBlur,
        tintColor: candidateTint,
        tintOpacity: candidateOpacity,
      };

      const { tintRgb, effectiveOpacity, textRgb } = resolveEffectiveGlass(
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

      if (worstRatio >= targetRatio && Math.abs(apcaScore) >= targetApca) {
        return candidateSettings;
      }
    }
  }

  return {
    ...input.settings,
    blur: optimalBlur,
    tintColor: optimalTintColor,
    tintOpacity: 0.92,
    borderOpacity: Math.max(input.settings.borderOpacity, 0.35),
  };
}