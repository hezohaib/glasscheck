export interface RGB {
  r: number;
  g: number;
  b: number;
}

/**
 * Safely parses a 3-digit or 6-digit hex color string into RGB (0-255).
 */
export function hexToRgb(hex: string): RGB {
  const cleaned = hex.trim().replace(/^#/, '');

  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return Number.isNaN(r) ? { r: 255, g: 255, b: 255 } : { r, g, b };
  }

  if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return Number.isNaN(r) ? { r: 255, g: 255, b: 255 } : { r, g, b };
  }

  return { r: 255, g: 255, b: 255 };
}

/**
 * Alpha-blends a translucent foreground/tint layer over an opaque backdrop pixel.
 */
export function blendOverBackdrop(backdrop: RGB, tint: RGB, alpha: number): RGB {
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  const inv = 1 - clampedAlpha;

  return {
    r: Math.round(tint.r * clampedAlpha + backdrop.r * inv),
    g: Math.round(tint.g * clampedAlpha + backdrop.g * inv),
    b: Math.round(tint.b * clampedAlpha + backdrop.b * inv),
  };
}

/**
 * Computes WCAG 2.1 relative luminance (0.0 to 1.0).
 */
export function getRelativeLuminance({ r, g, b }: RGB): number {
  const linearize = (channel: number): number => {
    const sRGB = channel / 255;
    return sRGB <= 0.04045
      ? sRGB / 12.92
      : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  };

  const R = linearize(r);
  const G = linearize(g);
  const B = linearize(b);

  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

/**
 * Computes WCAG 2.1 contrast ratio (1.0 to 21.0).
 */
export function getWcagContrastRatio(fg: RGB, bg: RGB): number {
  const lum1 = getRelativeLuminance(fg);
  const lum2 = getRelativeLuminance(bg);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Computes APCA (0.0.98G-4g) perceptual lightness contrast score (Lc).
 * Positive = dark text on light bg; Negative = light text on dark bg.
 */
export function getApcaContrast(textRgb: RGB, bgRgb: RGB): number {
  const sRco = 0.2126729;
  const sGco = 0.7151522;
  const sBco = 0.0721750;

  const normBG = 0.56;
  const normTXT = 0.57;
  const revTXT = 0.62;
  const revBG = 0.65;

  const blkThrs = 0.022;
  const blkClmp = 1.414;
  const scaleBoW = 1.14;
  const scaleWoB = 1.14;
  const loBoWoffset = 0.027;
  const loWoBoffset = 0.027;
  const loClip = 0.1;
  const deltaYmin = 0.0005;

  const toLuminance = ({ r, g, b }: RGB): number => {
    const y =
      sRco * Math.pow(r / 255, 2.4) +
      sGco * Math.pow(g / 255, 2.4) +
      sBco * Math.pow(b / 255, 2.4);
    return y > blkThrs ? y : y + Math.pow(blkThrs - y, blkClmp);
  };

  const txtY = toLuminance(textRgb);
  const bgY = toLuminance(bgRgb);

  if (Math.abs(bgY - txtY) < deltaYmin) {
    return 0;
  }

  let outputContrast = 0;

  if (bgY > txtY) {
    // Dark text on light background (BoW)
    const sapc = (Math.pow(bgY, normBG) - Math.pow(txtY, normTXT)) * scaleBoW;
    outputContrast = sapc < loClip ? 0 : sapc - loBoWoffset;
  } else {
    // Light text on dark background (WoB)
    const sapc = (Math.pow(bgY, revBG) - Math.pow(txtY, revTXT)) * scaleWoB;
    outputContrast = sapc > -loClip ? 0 : sapc + loWoBoffset;
  }

  return Math.round(outputContrast * 1000) / 10;
}