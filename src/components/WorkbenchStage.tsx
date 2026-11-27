import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Columns2,
  Compass,
  GripHorizontal,
  ImagePlus,
  LayoutGrid,
  MoveVertical,
  Music,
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
import {
  resolveEffectiveGlass,
  type SampleRegion,
} from '../utils/pixelSampler';
import { GlassMockupContent } from './GlassMockupContent';

interface WorkbenchStageProps {
  wallpapers: WallpaperOption[];
  activeWallpaper: WallpaperOption;
  onSelectWallpaper: (wp: WallpaperOption) => void;
  onUploadWallpaper: (file: File) => void;
  settings: GlassSettings;
  baselineSettings: GlassSettings;
  a11y: AccessibilityOverrides;
  metrics: ContrastMetrics;
  activeComponent: PreviewComponentType;
  onSelectComponent: (comp: PreviewComponentType) => void;
  onAutoFix: () => void;
  compareSplit: boolean;
  onToggleCompareSplit: () => void;
  includeScrollingText: boolean;
  onToggleScrollingText: (enabled: boolean) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  onRegionChange: (region: SampleRegion) => void;
}

const COMPONENT_TABS: Array<{
  id: PreviewComponentType;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}> = [
  {
    id: 'control-center',
    label: 'Control Center',
    shortLabel: 'Control',
    icon: LayoutGrid,
  },
  {
    id: 'navbar',
    label: 'Floating Navbar',
    shortLabel: 'Navbar',
    icon: Compass,
  },
  {
    id: 'music-player',
    label: 'Music Widget',
    shortLabel: 'Music',
    icon: Music,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
    icon: Bell,
  },
];

export function WorkbenchStage({
  wallpapers,
  activeWallpaper,
  onSelectWallpaper,
  onUploadWallpaper,
  settings,
  baselineSettings,
  a11y,
  metrics,
  activeComponent,
  onSelectComponent,
  onAutoFix,
  compareSplit,
  onToggleCompareSplit,
  includeScrollingText,
  onToggleScrollingText,
  scrollOffset,
  onScrollOffsetChange,
  onRegionChange,
}: WorkbenchStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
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

    const updateRegion = () => {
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
    };

    updateRegion();

    const observer = new ResizeObserver(updateRegion);
    observer.observe(stageEl);
    observer.observe(cardEl);
    window.addEventListener('resize', updateRegion);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateRegion);
    };
  }, [
    offset,
    settings.padding,
    settings.fontSize,
    activeComponent,
    compareSplit,
    onRegionChange,
  ]);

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

  const { tintRgb, effectiveOpacity, effectiveBlur } = resolveEffectiveGlass(
    settings,
    a11y
  );
  const baselineResolved = resolveEffectiveGlass(baselineSettings, a11y);

  const effectiveTextColor =
    a11y.colorScheme === 'light' ? '#0f172a' : settings.textColor;
  const baselineTextColor =
    a11y.colorScheme === 'light' ? '#0f172a' : baselineSettings.textColor;

  const effectiveBorderOpacity = a11y.increaseContrast
    ? Math.max(settings.borderOpacity, 0.85)
    : settings.borderOpacity;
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
      {/* Mobile component switcher, telemetry, and tools directly above the canvas */}
      <div className="shrink-0 border-b border-white/[0.08] bg-[#0D0D0F] px-2 py-2 lg:hidden">
        <nav
          aria-label="UI component"
          className="flex w-full items-center gap-1 overflow-x-auto rounded-md border border-white/[0.08] bg-[#18181B] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {COMPONENT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeComponent === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                aria-label={tab.label}
                aria-pressed={active}
                onClick={() => onSelectComponent(tab.id)}
                className={`flex h-7 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#27272A] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-2 flex min-w-0 items-center gap-1.5">
          <div className="flex h-8 min-w-0 flex-1 items-center rounded-md border border-white/[0.08] bg-[#18181B] px-2">
            <div className="flex min-w-0 items-center gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                WCAG
              </span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-zinc-100">
                {metrics.worstCaseRatio.toFixed(2)}:1
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase tabular-nums ${
                  metrics.wcagAAA
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : metrics.wcagAA
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {metrics.wcagAAA ? 'AAA' : metrics.wcagAA ? 'AA' : 'FAIL'}
              </span>
            </div>

            <span className="mx-1.5 h-4 w-px shrink-0 bg-white/[0.08]" />

            <div className="flex min-w-0 items-center gap-1">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                APCA
              </span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-zinc-100">
                {Math.abs(metrics.apcaScore).toFixed(1)}
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase tabular-nums ${
                  metrics.apcaPass
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {metrics.apcaPass ? 'PASS' : 'LOW'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onAutoFix}
            title="Auto-Fix Contrast"
            aria-label="Auto-Fix Contrast"
            className={`h-8 shrink-0 rounded-md border px-2 text-[11px] font-semibold transition-colors ${
              overallPass
                ? 'border-white/[0.08] bg-[#18181B] text-zinc-200'
                : 'border-zinc-100 bg-zinc-100 text-zinc-950'
            }`}
          >
            Fix
          </button>

          <button
            type="button"
            onClick={onToggleCompareSplit}
            title="Before / After"
            aria-label="Before / After"
            aria-pressed={compareSplit}
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors ${
              compareSplit
                ? 'border-white/[0.14] bg-[#202024] text-white'
                : 'border-white/[0.08] bg-[#18181B] text-zinc-400'
            }`}
          >
            <Columns2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleScrollingText(!includeScrollingText)}
            title="Scroll Test"
            aria-label="Scroll Test"
            aria-pressed={includeScrollingText}
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors ${
              includeScrollingText
                ? 'border-white/[0.14] bg-[#202024] text-white'
                : 'border-white/[0.08] bg-[#18181B] text-zinc-400'
            }`}
          >
            <MoveVertical className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Interactive Desktop Stage */}
      <div
        ref={stageRef}
        className="relative m-2.5 mb-0 flex min-h-[400px] flex-1 items-center justify-center overflow-hidden rounded-md border border-white/[0.08] sm:min-h-[460px] lg:mb-2.5 lg:min-h-0"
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
                backgroundColor: `rgba(${baselineResolved.tintRgb.r}, ${baselineResolved.tintRgb.g}, ${baselineResolved.tintRgb.b}, ${baselineResolved.effectiveOpacity})`,
                backdropFilter:
                  baselineResolved.effectiveBlur > 0
                    ? `blur(${baselineResolved.effectiveBlur}px) saturate(${baselineSettings.saturation}%)`
                    : 'none',
                borderRadius: `${baselineSettings.outerRadius}px`,
                padding: `${baselineSettings.padding}px`,
                border: `1px solid rgba(255, 255, 255, ${baselineSettings.borderOpacity})`,
                color: baselineTextColor,
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] font-bold uppercase tracking-wider opacity-85">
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
                backgroundColor: `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, ${effectiveOpacity})`,
                backdropFilter:
                  effectiveBlur > 0
                    ? `blur(${effectiveBlur}px) saturate(${settings.saturation}%)`
                    : 'none',
                borderRadius: `${settings.outerRadius}px`,
                padding: `${settings.padding}px`,
                border: `1px solid rgba(255, 255, 255, ${effectiveBorderOpacity})`,
                color: effectiveTextColor,
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] font-bold uppercase tracking-wider opacity-90">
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
              transform: `translate(${offset.x * 100}%, ${offset.y * 100}%)`,
              backgroundColor: `rgba(${tintRgb.r}, ${tintRgb.g}, ${tintRgb.b}, ${effectiveOpacity})`,
              backdropFilter:
                effectiveBlur > 0
                  ? `blur(${effectiveBlur}px) saturate(${settings.saturation}%)`
                  : 'none',
              WebkitBackdropFilter:
                effectiveBlur > 0
                  ? `blur(${effectiveBlur}px) saturate(${settings.saturation}%)`
                  : 'none',
              borderRadius: `${settings.outerRadius}px`,
              padding: `${settings.padding}px`,
              border: `1px solid rgba(255, 255, 255, ${effectiveBorderOpacity})`,
              boxShadow: `inset 0 1px 0 0 rgba(255, 255, 255, ${Math.min(
                1,
                effectiveBorderOpacity + 0.12
              )}), 0 24px 48px -12px rgba(0, 0, 0, 0.55)`,
              color: effectiveTextColor,
            }}
            className={`relative z-10 ${cardWidthClass} cursor-grab select-none space-y-2 active:cursor-grabbing`}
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
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider opacity-75">
                <GripHorizontal className="h-3.5 w-3.5" />
                Drag Surface
              </span>
              {!overallPass && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/50 bg-rose-500/25 px-2 py-0.5 text-[11px] font-semibold text-rose-100">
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
          <div className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#111113]/95 p-1.5 backdrop-blur-sm">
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
                  className={`h-9 w-9 shrink-0 overflow-hidden rounded-lg border transition-all ${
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
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-[#18181B] text-zinc-300 transition-colors hover:bg-[#202024] hover:text-white"
            >
              <ImagePlus className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
