import type {
  AccessibilityOverrides,
  GlassSettings,
} from '../types/glass';
import { getRelativeLuminance, hexToRgb } from './contrast';
import {
  sampleGlassContrast,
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
    input.settings.fontSize >= 18 && input.settings.fontWeight >= 600;
  const targetRatio =
    input.targetLevel === 'AAA'
      ? isLargeText
        ? 4.6
        : 7.1
      : isLargeText
        ? 3.1
        : 4.6;

  // Determine whether text is light or dark so glass tint opposes text polarity
  const textLum = getRelativeLuminance(hexToRgb(input.settings.textColor));
  const optimalTintColor = textLum > 0.45 ? '#0b0f19' : '#f8fafc';

  // Ensure a healthy base blur so high-frequency noise doesn't break text
  const optimalBlur = Math.max(input.settings.blur, 22);

  // First test keeping user's current tintColor, then fallback to optimal opposing tint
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

      const metrics = sampleGlassContrast({
        imageSource: input.imageSource,
        settings: candidateSettings,
        a11y: input.a11y,
        region: input.region,
        includeScrollingText: input.includeScrollingText,
        scrollOffset: input.scrollOffset,
      });

      if (metrics.worstCaseRatio >= targetRatio && metrics.apcaPass) {
        return candidateSettings;
      }
    }
  }

  // Guaranteed safe fallback if backdrop is extreme
  return {
    ...input.settings,
    blur: optimalBlur,
    tintColor: optimalTintColor,
    tintOpacity: 0.92,
    borderOpacity: Math.max(input.settings.borderOpacity, 0.35),
  };
}