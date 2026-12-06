import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassSettings,
} from '../types/glass';
import { hexToRgb } from './contrast';
import { getForegroundRgb, resolveEffectiveGlass } from './pixelSampler';

export interface AuditCardInput {
  imageSource: HTMLImageElement | null;
  wallpaperName: string;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  metrics: ContrastMetrics;
}

/**
 * Renders a crisp 2x Retina PNG "Audit Card" directly via native Canvas 2D API
 * and triggers an instant local file download.
 */
export function downloadAuditCardPng(input: AuditCardInput): void {
  const width = 1200;
  const height = 675;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. Flat neutral studio backdrop + main audit surface
  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#111113';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(24, 24, width - 48, height - 48, 28);
  ctx.fill();
  ctx.stroke();

  // 2. Top Header
  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 28px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  ctx.fillText('GlassCheck', 60, 78);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 18px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  ctx.fillText(`Liquid Glass Readability Audit  •  ${input.wallpaperName}`, 232, 77);

  // Overall pass/fail status tag: crisp rectangle, neutral surface, status dot
  const passed = input.metrics.wcagAA && input.metrics.apcaPass;
  const statusText = passed
    ? input.metrics.wcagAAA
      ? 'Pass · WCAG AAA'
      : 'Pass · WCAG AA'
    : 'Fail · Low Contrast';

  ctx.font = '500 16px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  const tagPaddingX = 14;
  const dotRadius = 3.5;
  const dotGap = 10;
  const tagWidth =
    tagPaddingX * 2 + dotRadius * 2 + dotGap + ctx.measureText(statusText).width;
  const tagX = width - 60 - tagWidth;

  ctx.fillStyle = '#18181B';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(tagX, 48, tagWidth, 40, 6);
  ctx.fill();
  ctx.stroke();

  const dotX = tagX + tagPaddingX + dotRadius;
  ctx.fillStyle = passed ? '#22C55E' : '#EF4444';
  ctx.beginPath();
  ctx.arc(dotX, 68, dotRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E4E4E7';
  ctx.fillText(statusText, dotX + dotRadius + dotGap, 74);

  // 3. Left Visual Preview Window (Wallpaper + Simulated Glass Panel)
  const previewX = 60;
  const previewY = 116;
  const previewW = 640;
  const previewH = 460;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(previewX, previewY, previewW, previewH, 22);
  ctx.clip();

  if (input.imageSource) {
    ctx.drawImage(input.imageSource, previewX, previewY, previewW, previewH);
  } else {
    ctx.fillStyle = '#18181B';
    ctx.fillRect(previewX, previewY, previewW, previewH);
  }

  // Draw simulated glass card in center of preview
  const cardW = 460;
  const cardH = 190;
  const cardX = previewX + (previewW - cardW) / 2;
  const cardY = previewY + (previewH - cardH) / 2;

  const { tintRgb, effectiveOpacity, effectiveBlur } = resolveEffectiveGlass(
    input.settings,
    input.a11y
  );
  const textRgb = getForegroundRgb(input.settings);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, input.settings.outerRadius);
  ctx.clip();

  if (input.imageSource && effectiveBlur > 0) {
    ctx.filter = `blur(${effectiveBlur}px) saturate(${input.settings.saturation}%)`;
    ctx.drawImage(input.imageSource, previewX, previewY, previewW, previewH);
    ctx.filter = 'none';
  }

  ctx.fillStyle = `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, ${effectiveOpacity})`;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  // Sample UI text inside glass card
  ctx.fillStyle = `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`;
  ctx.font = `${input.settings.fontWeight} 22px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif`;
  ctx.fillText('Translucent Control Surface', cardX + 28, cardY + 62);

  const subtitleLines = passed
    ? [
        'Legibility verified across dynamic backdrops',
        'and macOS accessibility preferences.',
      ]
    : [
        'Low-contrast legibility failure detected',
        'over bright or mixed backdrops.',
      ];

  ctx.globalAlpha = 0.85;
  ctx.font = `400 16px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif`;
  ctx.fillText(subtitleLines[0], cardX + 28, cardY + 96);
  ctx.fillText(subtitleLines[1], cardX + 28, cardY + 120);
  ctx.globalAlpha = 1;
  ctx.restore();

  // Specular border around glass card
  ctx.strokeStyle = `rgba(255, 255, 255, ${input.settings.borderOpacity})`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, input.settings.outerRadius);
  ctx.stroke();

  ctx.restore();

  // Preview outer border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(previewX, previewY, previewW, previewH, 22);
  ctx.stroke();

  // 4. Right Metrics & Specs Column
  const colX = 732;
  const colW = 408;

  drawMetricTile(ctx, colX, 116, colW, 102, {
    label: 'WORST-CASE WCAG 2.1',
    value: `${input.metrics.worstCaseRatio.toFixed(2)}:1`,
    status: input.metrics.wcagAAA
      ? 'AAA PASS'
      : input.metrics.wcagAA
        ? 'AA PASS'
        : 'FAIL (< 4.5:1)',
    pass: input.metrics.wcagAA,
  });

  drawMetricTile(ctx, colX, 234, colW, 102, {
    label: 'APCA PERCEPTUAL SCORE',
    value: `Lc ${Math.abs(input.metrics.apcaScore).toFixed(1)}`,
    status: input.metrics.apcaPass ? 'READABLE' : 'BELOW Lc 60',
    pass: input.metrics.apcaPass,
  });

  // Token summary box
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(colX, 352, colW, 224, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const specs: Array<[string, string]> = [
    ['Blur Radius', `${input.settings.blur}px`],
    ['Tint & Opacity', `${input.settings.tintColor.toUpperCase()} (${Math.round(input.settings.tintOpacity * 100)}%)`],
    ['Text Color', `${input.settings.textColor.toUpperCase()} • ${input.settings.fontWeight}w`],
    ['Average Contrast', `${input.metrics.averageRatio.toFixed(2)}:1`],
    [
      'A11y Mode',
      input.a11y.reduceTransparency
        ? 'Reduce Transparency'
        : input.a11y.increaseContrast
          ? 'Increase Contrast'
          : 'Standard Glass',
    ],
  ];

  specs.forEach(([key, val], i) => {
    const rowY = 392 + i * 38;
    ctx.fillStyle = '#71717A';
    ctx.font = '500 15px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
    ctx.fillText(key, colX + 22, rowY);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '600 15px "SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
    const valWidth = ctx.measureText(val).width;
    ctx.fillText(val, colX + colW - 22 - valWidth, rowY);
  });

  // 5. Footer Watermark
  const attribution = 'Tested with GlassCheck — Open-Source Contrast Lab';
  const siteUrl = 'glasscheckui.vercel.app';

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 15px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  ctx.fillText(attribution, 60, 622);
  ctx.fillText(siteUrl, width - 60 - ctx.measureText(siteUrl).width, 622);

  // Trigger instant PNG download
  const dataUrl = canvas.toDataURL('image/png');
  const verdict = passed ? 'pass' : 'fail';
  const worstRatio = Number.isFinite(input.metrics.worstCaseRatio)
    ? input.metrics.worstCaseRatio.toFixed(2)
    : 'unknown';
  const fileName = `glasscheck-audit-${verdict}-${worstRatio}.png`
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '');

  const link = document.createElement('a');
  link.download = fileName;
  link.href = dataUrl;
  link.click();
}

function drawMetricTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tile: { label: string; value: string; status: string; pass: boolean }
): void {
  ctx.fillStyle = '#18181B';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#71717A';
  ctx.font = '600 13px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  ctx.fillText(tile.label, x + 22, y + 32);

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 34px "SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(tile.value, x + 22, y + 76);

  ctx.fillStyle = tile.pass ? '#4ADE80' : '#F87171';
  ctx.font = '700 14px "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif';
  const badgeW = ctx.measureText(tile.status).width;
  ctx.fillText(tile.status, x + w - 22 - badgeW, y + 72);
}

// Keep hexToRgb imported if needed for future swatch extensions
void hexToRgb;