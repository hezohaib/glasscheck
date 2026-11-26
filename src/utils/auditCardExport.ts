import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassSettings,
} from '../types/glass';
import { hexToRgb } from './contrast';
import { resolveEffectiveGlass } from './pixelSampler';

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

  // 1. Dark studio backdrop
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, width, height);

  // Subtle outer frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 24, width - 48, height - 48, 28);
  ctx.stroke();

  // 2. Top Header
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillText('GlassCheck', 60, 78);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillText(`Liquid Glass Readability Audit  •  ${input.wallpaperName}`, 232, 77);

  // Overall Pass/Fail Pill on top-right
  const passed = input.metrics.wcagAA && input.metrics.apcaPass;
  const pillText = passed ? 'PASS  •  ACCESSIBLE' : 'FAIL  •  LOW CONTRAST';
  ctx.font = '700 16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  const pillWidth = ctx.measureText(pillText).width + 44;
  const pillX = width - 60 - pillWidth;

  ctx.fillStyle = passed ? 'rgba(16, 185, 129, 0.16)' : 'rgba(244, 63, 94, 0.18)';
  ctx.beginPath();
  ctx.roundRect(pillX, 48, pillWidth, 40, 20);
  ctx.fill();

  ctx.strokeStyle = passed ? 'rgba(52, 211, 153, 0.55)' : 'rgba(251, 113, 133, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = passed ? '#34d399' : '#fb7185';
  ctx.fillText(pillText, pillX + 22, 74);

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
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(previewX, previewY, previewW, previewH);
  }

  // Draw simulated glass card in center of preview
  const cardW = 460;
  const cardH = 190;
  const cardX = previewX + (previewW - cardW) / 2;
  const cardY = previewY + (previewH - cardH) / 2;

  const { tintRgb, effectiveOpacity, textRgb, effectiveBlur } = resolveEffectiveGlass(
    input.settings,
    input.a11y
  );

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
  ctx.font = `${input.settings.fontWeight} 22px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.fillText('Translucent Control Surface', cardX + 28, cardY + 62);

  ctx.globalAlpha = 0.85;
  ctx.font = `400 16px -apple-system, BlinkMacSystemFont, "Inter", sans-serif`;
  ctx.fillText('Legibility verified across dynamic backdrops', cardX + 28, cardY + 96);
  ctx.fillText('and macOS accessibility preferences.', cardX + 28, cardY + 120);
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
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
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
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.beginPath();
  ctx.roundRect(colX, 352, colW, 224, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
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
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
    ctx.fillText(key, colX + 22, rowY);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    const valWidth = ctx.measureText(val).width;
    ctx.fillText(val, colX + colW - 22 - valWidth, rowY);
  });

  // 5. Footer Watermark
  ctx.fillStyle = '#64748b';
  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillText(
    'Tested with GlassCheck — Open-Source Liquid Glass Accessibility Lab',
    60,
    622
  );

  // Trigger instant PNG download
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `glasscheck-audit-${Date.now()}.png`;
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
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 13px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  ctx.fillText(tile.label, x + 22, y + 32);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(tile.value, x + 22, y + 76);

  ctx.fillStyle = tile.pass ? '#34d399' : '#fb7185';
  ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Inter", sans-serif';
  const badgeW = ctx.measureText(tile.status).width;
  ctx.fillText(tile.status, x + w - 22 - badgeW, y + 72);
}

// Keep hexToRgb imported if needed for future swatch extensions
void hexToRgb;