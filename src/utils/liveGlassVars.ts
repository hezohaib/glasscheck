import type { AccessibilityOverrides, GlassSettings } from '../types/glass';
import { getConcentricInnerRadius } from './codeGenerator';
import { resolveEffectiveGlass } from './pixelSampler';

export type GlassVarMap = Record<string, string>;

/**
 * Single source of truth for the preview's live physics/geometry. The same
 * values are written declaratively by WorkbenchStage and imperatively by the
 * slider drag path, so a drag can update the glass without a React render.
 */
export function buildGlassVars(
  settings: GlassSettings,
  a11y: AccessibilityOverrides
): GlassVarMap {
  const { tintRgb, effectiveOpacity, effectiveBlur } = resolveEffectiveGlass(
    settings,
    a11y
  );
  const effectiveBorderOpacity = a11y.increaseContrast
    ? Math.max(settings.borderOpacity, 0.85)
    : settings.borderOpacity;
  const innerRadius = getConcentricInnerRadius(
    settings.outerRadius,
    settings.padding
  );
  const textColor = a11y.colorScheme === 'light' ? '#0f172a' : settings.textColor;
  const backdrop =
    effectiveBlur > 0
      ? `blur(${effectiveBlur}px) saturate(${settings.saturation}%)`
      : 'none';

  return {
    '--gc-blur': `${effectiveBlur}px`,
    '--gc-sat': `${settings.saturation}%`,
    '--gc-opacity': String(effectiveOpacity),
    '--gc-tint-rgb': `${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}`,
    '--gc-glow': String(effectiveBorderOpacity),
    '--gc-glow-inset': String(Math.min(1, effectiveBorderOpacity + 0.12)),
    '--gc-radius': `${settings.outerRadius}px`,
    '--gc-inner-radius': `${innerRadius}px`,
    '--gc-padding': `${settings.padding}px`,
    '--gc-font-size': `${settings.fontSize}px`,
    '--gc-text': textColor,
    '--gc-backdrop': backdrop,
  };
}

/** Writes the live glass variables straight to a DOM node (no React render). */
export function applyGlassVars(
  element: HTMLElement | null,
  settings: GlassSettings,
  a11y: AccessibilityOverrides
): void {
  if (!element) return;
  const vars = buildGlassVars(settings, a11y);
  for (const name of Object.keys(vars)) {
    element.style.setProperty(name, vars[name]);
  }
}
