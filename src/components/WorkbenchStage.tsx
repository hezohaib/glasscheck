import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  AlertTriangle,
  Columns2,
  GripHorizontal,
  ImagePlus,
  MoveVertical,
} from 'lucide-react';
import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassSettings,
  PreviewComponentType,
  WallpaperOption,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';
import { hexToRgb } from '../utils/contrast';
import { buildGlassVars } from '../utils/liveGlassVars';
import {
  resolveEffectiveGlass,
  type SampleRegion,
} from '../utils/pixelSampler';
import { GlassMockupContent } from './GlassMockupContent';

// BaseLayout loads Inter's true 400/500/600/700 faces. Put it ahead of the
// generic system stack on the preview cards so Linux can't snap 500/600.
const PREVIEW_FONT_STACK =
  '"Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

interface WorkbenchStageProps {
  /** Stage node that owns the live --gc-* variables shared with the sidebar. */
  stageRef: RefObject<HTMLDivElement | null>;
  wallpapers: WallpaperOption[];
  activeWallpaper: WallpaperOption;
  onSelectWallpaper: (wp: WallpaperOption) => void;
  onUploadWallpaper: (file: File) => void;
  settings: GlassSettings;
  baselineSettings: GlassSettings;
  a11y: AccessibilityOverrides;
  metrics: ContrastMetrics;
  activeComponent: PreviewComponentType;
  onAutoFix: () => void;
  canUndoAutoFix: boolean;
  onUndoAutoFix: () => void;
  compareSplit: boolean;
  onToggleCompareSplit: () => void;
  includeScrollingText: boolean;
  onToggleScrollingText: (enabled: boolean) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  onRegionChange: (region: SampleRegion) => void;
}

export function WorkbenchStage({
  stageRef,
  wallpapers,
  activeWallpaper,
  onSelectWallpaper,
  onUploadWallpaper,
  settings,
  baselineSettings,
  a11y,
  metrics,
  activeComponent,
  onAutoFix,
  canUndoAutoFix,
  onUndoAutoFix,
  compareSplit,
  onToggleCompareSplit,
  includeScrollingText,
  onToggleScrollingText,
  scrollOffset,
  onScrollOffsetChange,
  onRegionChange,
}: WorkbenchStageProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const scrollCardRef = useRef<HTMLDivElement | null>(null);
  const liveScrollRef = useRef(scrollOffset);

  useEffect(() => {
    liveScrollRef.current = scrollOffset;
  }, [scrollOffset]);

  useEffect(() => {
    if (!includeScrollingText) return;

    let frameId = 0;
    let lastTime = performance.now();
    let lastSyncTime = lastTime;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 50);
      lastTime = now;

      const nextOffset = (liveScrollRef.current + dt * 0.09) % 900;
      liveScrollRef.current = nextOffset;

      // Direct GPU transform update (zero React re-render jitter)
      const stageEl = stageRef.current;
      const docEl = scrollCardRef.current;
      if (stageEl && docEl) {
        const stageH = stageEl.clientHeight;
        const pct = (nextOffset / 900) * 140 - 45;
        const yPx = (pct / 100) * stageH;
        docEl.style.transform = `translate3d(-50%, ${yPx.toFixed(2)}px, 0)`;
      }

      // Sync contrast sampler at ~20fps so canvas blur never blocks smooth scroll
      if (now - lastSyncTime >= 50) {
        lastSyncTime = now;
        onScrollOffsetChange(nextOffset);
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [includeScrollingText, onScrollOffsetChange]);

  useEffect(() => {
    const stageEl = stageRef.current;
    const cardEl = cardRef.current;
    if (!stageEl || !cardEl) return;

    let frameId = 0;
    // ResizeObserver + slider-driven geometry can fire several times per
    // frame; measure once, in rAF, instead of forcing sync layout each tick.
    const updateRegion = () => {
      if (frameId !== 0) return;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        const sRect = stageEl.getBoundingClientRect();
        const cRect = cardEl.getBoundingClientRect();
        if (sRect.width === 0 || sRect.height === 0) return;

        onRegionChange({
          x: Math.max(0, Math.min(1, (cRect.left - sRect.left) / sRect.width)),
          y: Math.max(0, Math.min(1, (cRect.top - sRect.top) / sRect.height)),
          width: Math.max(0.05, Math.min(1, cRect.width / sRect.width)),
          height: Math.max(0.05, Math.min(1, cRect.height / sRect.height)),
          stageWidth: sRect.width,
          stageHeight: sRect.height,
        });
      });
    };

    updateRegion();

    const observer = new ResizeObserver(updateRegion);
    observer.observe(stageEl);
    observer.observe(cardEl);
    window.addEventListener('resize', updateRegion);

    return () => {
      if (frameId !== 0) cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener('resize', updateRegion);
    };
  }, [offset, activeComponent, compareSplit, onRegionChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dx = (e.clientX - dragStateRef.current.startX) / rect.width;
    const dy = (e.clientY - dragStateRef.current.startY) / rect.height;

    setOffset({
      x: Math.max(-0.28, Math.min(0.28, dragStateRef.current.originX + dx)),
      y: Math.max(-0.22, Math.min(0.22, dragStateRef.current.originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragStateRef.current.dragging = false;
  };

  const baselineResolved = resolveEffectiveGlass(baselineSettings, a11y);

  const effectiveTextColor =
    a11y.colorScheme === 'light' ? '#0f172a' : settings.textColor;
  const baselineTextColor =
    a11y.colorScheme === 'light' ? '#0f172a' : baselineSettings.textColor;

  // Declarative defaults. During a drag the sidebar overwrites these same
  // properties on the stage node directly, so no React render is needed.
  const stageGlassStyle = buildGlassVars(settings, a11y) as React.CSSProperties;
  const baselineGlassStyle = {
    ...buildGlassVars(baselineSettings, a11y),
    // The "before" panel never applies the increase-contrast glow override.
    '--gc-glow': String(baselineSettings.borderOpacity),
  } as React.CSSProperties;

  const innerRadius = getConcentricInnerRadius(
    settings.outerRadius,
    settings.padding
  );

  const textRgb = hexToRgb(effectiveTextColor);
  const baselineTextRgb = hexToRgb(baselineTextColor);
  const overallPass = metrics.wcagAA && metrics.apcaPass;

  const cardWidthClass =
    activeComponent === 'navbar' ? 'w-[94%] max-w-2xl' : 'w-[92%] max-w-md';

  return (
    <main className="relative flex min-h-[55vh] flex-1 flex-col overflow-hidden bg-[#09090B] text-zinc-100 lg:min-h-0">
      {/* Mobile telemetry directly above the canvas */}
      <div className="shrink-0 border-b border-white/[0.08] bg-[#0D0D0F] px-2 py-2 lg:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <div className="flex min-w-0 flex-1 items-center">
            <div className="flex min-w-0 items-center gap-1">
              <span className="text-[10px] text-white/50">
                WCAG
              </span>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-white">
                {metrics.worstCaseRatio.toFixed(2)}:1
              </span>
              <span
                className={`text-[9px] font-bold uppercase tabular-nums ${
                  metrics.wcagAAA || metrics.wcagAA
                    ? 'text-emerald-400'
                    : 'text-red-400'
                }`}
              >
                {metrics.wcagAAA ? 'AAA' : metrics.wcagAA ? 'AA' : 'FAIL'}
              </span>
            </div>

            <span className="mx-1.5 h-4 w-px shrink-0 bg-white/[0.08]" />

            <div className="flex min-w-0 items-center gap-1">
              <span className="text-[10px] text-white/50">
                APCA
              </span>
              <span className="font-mono text-[13px] font-semibold tabular-nums text-white">
                {Math.abs(metrics.apcaScore).toFixed(1)}
              </span>
              <span
                className={`text-[9px] font-bold uppercase tabular-nums ${
                  metrics.apcaPass ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {metrics.apcaPass ? 'PASS' : 'LOW'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              if (canUndoAutoFix) {
                onUndoAutoFix();
              } else {
                onAutoFix();
              }
            }}
            disabled={!canUndoAutoFix && overallPass}
            title={canUndoAutoFix ? 'Undo Auto-Fix' : 'Auto-Fix Contrast'}
            aria-label={canUndoAutoFix ? 'Undo Auto-Fix' : 'Auto-Fix Contrast'}
            className="p-button p-button-glass p-dark-mode gc-glass-action shrink-0"
          >
            {canUndoAutoFix ? 'Undo' : 'Fix'}
          </button>
        </div>
      </div>

      {/* Center Interactive Desktop Stage */}
      <div
        ref={stageRef}
        style={stageGlassStyle}
        className="relative m-2.5 flex min-h-[400px] flex-1 items-center justify-center overflow-hidden rounded-[20px] border border-white/[0.08] sm:min-h-[460px] lg:m-3 lg:mt-16 lg:min-h-0 lg:rounded-[24px]"
      >
        <img
          src={activeWallpaper.src}
          alt={activeWallpaper.name}
          className="absolute inset-0 h-full w-full select-none object-cover pointer-events-none"
        />

        {includeScrollingText && (
          <div
            ref={scrollCardRef}
            style={{
              top: 0,
              transform: 'translate3d(-50%, 0px, 0)',
              willChange: 'transform',
            }}
            className="absolute left-1/2 w-[56%] max-w-xl space-y-3 rounded-md bg-white p-6 shadow-xl pointer-events-none"
          >
            <div className="h-3.5 w-2/3 rounded bg-zinc-800" />
            <div className="h-2.5 w-full rounded bg-zinc-300" />
            <div className="h-2.5 w-11/12 rounded bg-zinc-300" />
            <div className="h-2.5 w-4/5 rounded bg-zinc-300" />
            <div className="h-2.5 w-full rounded bg-zinc-300" />
            <div className="h-2.5 w-3/4 rounded bg-zinc-300" />
          </div>
        )}

        {/* Side-by-Side Split Compare OR Single Draggable Glass Surface */}
        {compareSplit ? (
          <div className="relative z-10 grid w-[94%] max-w-4xl grid-cols-1 gap-4 p-3 md:grid-cols-2">
            {/* LEFT: Original Unfixed Glass */}
            <div
              style={{
                // Baseline panel pins its own vars so stage-level drag writes
                // never leak into the "before" comparison.
                ...baselineGlassStyle,
                fontFamily: PREVIEW_FONT_STACK,
                fontWeight: baselineSettings.fontWeight,
                backgroundColor: 'rgba(var(--gc-tint-rgb), var(--gc-opacity))',
                backdropFilter: 'var(--gc-backdrop)',
                borderRadius: 'var(--gc-radius)',
                padding: 'var(--gc-padding)',
                border: '1px solid rgba(255, 255, 255, var(--gc-glow))',
                color: 'var(--gc-text)',
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] uppercase tracking-wider opacity-85">
                <span>Before (Raw Glass)</span>
                <span>{Math.round(baselineResolved.effectiveOpacity * 100)}% Tint</span>
              </div>
              <GlassMockupContent
                componentType={activeComponent}
                settings={baselineSettings}
                innerRadius={getConcentricInnerRadius(
                  baselineSettings.outerRadius,
                  baselineSettings.padding
                )}
                textRgb={baselineTextRgb}
              />
            </div>

            {/* RIGHT: Current / Auto-Fixed Glass */}
            <div
              ref={cardRef}
              style={{
                // Isolate preview text layout so live --gc-font-size changes
                // can't nudge the centered glass card during a drag.
                contain: 'layout style',
                fontFamily: PREVIEW_FONT_STACK,
                fontWeight: settings.fontWeight,
                backgroundColor: 'rgba(var(--gc-tint-rgb), var(--gc-opacity))',
                backdropFilter: 'var(--gc-backdrop)',
                borderRadius: 'var(--gc-radius)',
                padding: 'var(--gc-padding)',
                border: '1px solid rgba(255, 255, 255, var(--gc-glow))',
                color: 'var(--gc-text)',
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] uppercase tracking-wider opacity-90">
                <span>After (Current Tuning)</span>
                <span>{metrics.worstCaseRatio.toFixed(2)}:1 WCAG</span>
              </div>
              <GlassMockupContent
                componentType={activeComponent}
                settings={settings}
                innerRadius={innerRadius}
                textRgb={textRgb}
              />
            </div>
          </div>
        ) : (
          <div
            ref={cardRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            style={{
              transform: `translate3d(${offset.x * 100}%, ${offset.y * 100}%, 0)`,
              // Isolate preview text layout so live --gc-font-size changes
              // can't nudge the centered glass card during a drag.
              contain: 'layout style',
              fontFamily: PREVIEW_FONT_STACK,
              fontWeight: settings.fontWeight,
              backgroundColor: 'rgba(var(--gc-tint-rgb), var(--gc-opacity))',
              backdropFilter: 'var(--gc-backdrop)',
              WebkitBackdropFilter: 'var(--gc-backdrop)',
              borderRadius: 'var(--gc-radius)',
              padding: 'var(--gc-padding)',
              border: '1px solid rgba(255, 255, 255, var(--gc-glow))',
              boxShadow:
                'inset 0 1px 0 0 rgba(255, 255, 255, var(--gc-glow-inset)), 0 24px 48px -12px rgba(0, 0, 0, 0.55)',
              color: 'var(--gc-text)',
            }}
            className={`gc-preview-glass relative z-10 ${cardWidthClass} cursor-grab select-none space-y-2 active:cursor-grabbing`}
          >
            {/* Worst-Case Low-Contrast Hotspot Marker */}
            {!overallPass && metrics.worstCasePoint && (
              <div
                style={{
                  left: `${metrics.worstCasePoint.x * 100}%`,
                  top: `${metrics.worstCasePoint.y * 100}%`,
                }}
                title="Worst-case contrast point detected here"
                className="absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-2 border-rose-400 bg-rose-500/35 pointer-events-none"
              />
            )}

            <div className="flex items-center justify-between gap-2 px-2 pt-1">
              <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider opacity-75">
                <GripHorizontal className="h-3.5 w-3.5" />
                Drag Surface
              </span>
              {!overallPass && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-500/25 px-2 py-0.5 text-[11px] text-rose-100">
                  <AlertTriangle className="h-3 w-3" />
                  Low Contrast
                </span>
              )}
            </div>

            <GlassMockupContent
              componentType={activeComponent}
              settings={settings}
              innerRadius={innerRadius}
              textRgb={textRgb}
            />
          </div>
        )}

        {/* Floating Wallpaper Dock */}
        <div className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2">
          <div className="flex items-center gap-0.5 rounded-md border border-white/[0.08] bg-[#111113]/95 p-1 backdrop-blur-sm sm:gap-1.5 sm:p-1.5">
            {wallpapers.map((wp) => {
              const active = wp.id === activeWallpaper.id;
              return (
                <button
                  key={wp.id}
                  type="button"
                  title={wp.name}
                  aria-label={`Wallpaper: ${wp.name}`}
                  aria-pressed={active}
                  onClick={() => onSelectWallpaper(wp)}
                  className={`h-8 w-8 shrink-0 overflow-hidden rounded-[10px] border transition-all sm:h-9 sm:w-9 ${
                    active
                      ? 'border-white/70 ring-1 ring-white'
                      : 'border-white/[0.08] hover:border-white/30'
                  }`}
                >
                  <img src={wp.src} alt="" className="h-full w-full object-cover" />
                </button>
              );
            })}

            <span className="mx-0.5 h-6 w-px shrink-0 bg-white/[0.08]" />

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadWallpaper(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              title="Upload custom wallpaper"
              aria-label="Upload custom wallpaper"
              onClick={() => fileInputRef.current?.click()}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border border-white/[0.08] bg-[#18181B] text-zinc-300 transition-colors hover:bg-[#202024] hover:text-white sm:h-9 sm:w-9"
            >
              <ImagePlus className="h-4 w-4" />
            </button>

            <span className="mx-0.5 h-5 w-px shrink-0 bg-white/[0.14]" />

            <button
              type="button"
              title="Compare Split"
              aria-label="Compare Split"
              aria-pressed={compareSplit}
              onClick={onToggleCompareSplit}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border transition-colors sm:h-9 sm:w-9 ${
                compareSplit
                  ? 'border-[#0A84FF]/40 bg-[#0A84FF]/25 text-[#409CFF]'
                  : 'border-transparent text-white/70 hover:bg-white/[0.10] hover:text-white'
              }`}
            >
              <Columns2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              title="Scroll Test"
              aria-label="Scroll Test"
              aria-pressed={includeScrollingText}
              onClick={() => onToggleScrollingText(!includeScrollingText)}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-[10px] border transition-colors sm:h-9 sm:w-9 ${
                includeScrollingText
                  ? 'border-[#0A84FF]/40 bg-[#0A84FF]/25 text-[#409CFF]'
                  : 'border-transparent text-white/70 hover:bg-white/[0.10] hover:text-white'
              }`}
            >
              <MoveVertical className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
