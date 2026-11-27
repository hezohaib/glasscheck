import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Columns2,
  Compass,
  GripHorizontal,
  ImagePlus,
  LayoutGrid,
  MoveVertical,
  Music,
  ShieldAlert,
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
  themeMode: 'dark' | 'light';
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
  includeScrollingText: boolean;
  onToggleScrollingText: (enabled: boolean) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  onRegionChange: (region: SampleRegion) => void;
}

const COMPONENT_TABS: Array<{
  id: PreviewComponentType;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'control-center', label: 'Control Center', icon: LayoutGrid },
  { id: 'navbar', label: 'Floating Navbar', icon: Compass },
  { id: 'music-player', label: 'Music Widget', icon: Music },
  { id: 'notifications', label: 'Notifications', icon: Bell },
];

export function WorkbenchStage({
  themeMode,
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
  includeScrollingText,
  onToggleScrollingText,
  scrollOffset,
  onScrollOffsetChange,
  onRegionChange,
}: WorkbenchStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [compareSplit, setCompareSplit] = useState(false);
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
  const scrollPercent = ((scrollOffset % 900) / 900) * 140 - 45;

  const cardWidthClass =
    activeComponent === 'navbar' ? 'w-[94%] max-w-2xl' : 'w-[92%] max-w-md';

  return (
    <main
      className={`flex-1 flex flex-col min-w-0 relative overflow-hidden transition-colors ${
        themeMode === 'light'
          ? 'bg-zinc-100 text-zinc-900'
          : 'bg-[#000000] text-zinc-100'
      }`}
    >
      {/* Top Floating Contrast Telemetry & Component Switcher HUD */}
      <div className="px-2.5 sm:px-4 pt-2.5 sm:pt-3 pb-2 flex flex-wrap items-center justify-between gap-2 z-20">
        {/* Left: Live WCAG + APCA + Auto-Fix Action */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Worst-Case WCAG Badge */}
          <div
            className={`px-3 py-1.5 rounded-md border flex items-center gap-2 ${
              themeMode === 'light'
                ? 'bg-white border-zinc-200'
                : 'bg-zinc-900 border-zinc-800'
            }`}
          >
            {metrics.wcagAA ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            <div>
              <div
                className={`text-[10px] font-semibold uppercase tracking-wider ${
                  themeMode === 'light' ? 'text-zinc-500' : 'text-zinc-400'
                }`}
              >
                Worst-Case WCAG
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-sm font-mono font-bold ${
                    themeMode === 'light' ? 'text-zinc-900' : 'text-zinc-100'
                  }`}
                >
                  {metrics.worstCaseRatio.toFixed(2)}:1
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 rounded ${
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
            </div>
          </div>

          {/* APCA Perceptual Score Badge */}
          <div
            className={`px-3 py-1.5 rounded-md border flex items-center gap-2 ${
              themeMode === 'light'
                ? 'bg-white border-zinc-200'
                : 'bg-zinc-900 border-zinc-800'
            }`}
          >
            <div>
              <div
                className={`text-[10px] font-semibold uppercase tracking-wider ${
                  themeMode === 'light' ? 'text-zinc-500' : 'text-zinc-400'
                }`}
              >
                APCA Score
              </div>
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`text-sm font-mono font-bold ${
                    themeMode === 'light' ? 'text-zinc-900' : 'text-zinc-100'
                  }`}
                >
                  Lc {Math.abs(metrics.apcaScore).toFixed(1)}
                </span>
                <span
                  className={`text-[10px] font-bold px-1.5 rounded ${
                    metrics.apcaPass
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {metrics.apcaPass ? 'PASS' : 'LOW'}
                </span>
              </div>
            </div>
          </div>

          {/* 1-Click Auto-Fix Contrast Engine Button */}
          <button
            type="button"
            onClick={onAutoFix}
            className="uiverse-btn h-9 px-4 text-xs font-semibold"
          >
            <span className="uiverse-btn-content">Auto-Fix Contrast</span>
          </button>
        </div>

        {/* Right: Split Compare & Scroll Stress Toggles */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareSplit(!compareSplit)}
            className="uiverse-btn h-9 px-4 text-xs font-medium"
          >
            <span className="uiverse-btn-content">
              <Columns2 className="w-3.5 h-3.5" />
              <span>Before / After</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleScrollingText(!includeScrollingText)}
            className="uiverse-btn h-9 px-4 text-xs font-medium"
          >
            <span className="uiverse-btn-content">
              <MoveVertical className="w-3.5 h-3.5" />
              <span>{includeScrollingText ? 'Scrolling: ON' : 'Scroll Test'}</span>
            </span>
          </button>
        </div>
      </div>

      {/* macOS UI Component Switcher Strip */}
      <div className="px-2.5 sm:px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {COMPONENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeComponent === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectComponent(tab.id)}
              className={`px-3 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? themeMode === 'light'
                    ? 'bg-zinc-900 border-zinc-900 text-white'
                    : 'bg-zinc-800 border-zinc-700 text-white'
                  : themeMode === 'light'
                    ? 'bg-white hover:bg-zinc-200/70 border-zinc-200 text-zinc-700 hover:text-zinc-950'
                    : 'bg-zinc-900 hover:bg-zinc-800/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Center Interactive Desktop Stage */}
      <div
        ref={stageRef}
        className={`flex-1 min-h-[400px] sm:min-h-[460px] mx-2.5 sm:mx-4 mb-2.5 sm:mb-3 rounded-md border relative overflow-hidden flex items-center justify-center ${
          themeMode === 'light' ? 'border-zinc-200' : 'border-zinc-900'
        }`}
      >
        <img
          src={activeWallpaper.src}
          alt={activeWallpaper.name}
          className="absolute inset-0 w-full h-full object-cover select-none pointer-events-none"
        />

        {includeScrollingText && (
          <div
            ref={scrollCardRef}
            style={{
              top: 0,
              transform: `translate3d(-50%, ${((scrollPercent / 100) * (stageRef.current?.clientHeight ?? 460)).toFixed(2)}px, 0)`,
              willChange: 'transform',
            }}
            className="absolute left-1/2 w-[56%] max-w-xl bg-white rounded-md p-6 shadow-xl pointer-events-none space-y-3"
          >
            <div className="h-3.5 w-2/3 bg-zinc-800 rounded" />
            <div className="h-2.5 w-full bg-zinc-300 rounded" />
            <div className="h-2.5 w-11/12 bg-zinc-300 rounded" />
            <div className="h-2.5 w-4/5 bg-zinc-300 rounded" />
            <div className="h-2.5 w-full bg-zinc-300 rounded" />
            <div className="h-2.5 w-3/4 bg-zinc-300 rounded" />
          </div>
        )}

        {/* Side-by-Side Split Compare OR Single Draggable Glass Surface */}
        {compareSplit ? (
          <div className="relative z-10 w-[94%] max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-4 p-3">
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
              className="shadow-2xl space-y-2"
            >
              <div className="px-2 pt-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-85">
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
              className="shadow-2xl space-y-2"
            >
              <div className="px-2 pt-1 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-90">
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
            className={`relative z-10 ${cardWidthClass} cursor-grab active:cursor-grabbing select-none space-y-2`}
          >
            {/* Worst-Case Low-Contrast Hotspot Marker */}
            {!overallPass && metrics.worstCasePoint && (
              <div
                style={{
                  left: `${metrics.worstCasePoint.x * 100}%`,
                  top: `${metrics.worstCasePoint.y * 100}%`,
                }}
                title="Worst-case contrast point detected here"
                className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-rose-500/35 border-2 border-rose-400 animate-pulse pointer-events-none z-20"
              />
            )}

            <div className="px-2 pt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
                <GripHorizontal className="w-3.5 h-3.5" />
                Drag Surface
              </span>
              {!overallPass && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-rose-500/25 text-rose-100 border border-rose-400/50">
                  <AlertTriangle className="w-3 h-3" />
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
      </div>

      {/* Bottom Wallpaper Switcher & Custom Image Upload Bar */}
      <div className="px-2.5 sm:px-4 pb-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {wallpapers.map((wp) => {
            const active = wp.id === activeWallpaper.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelectWallpaper(wp)}
                className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                  active
                    ? themeMode === 'light'
                      ? 'bg-zinc-900 border-zinc-900 text-white'
                      : 'bg-zinc-800 border-zinc-700 text-white'
                    : themeMode === 'light'
                      ? 'bg-white hover:bg-zinc-200/70 border-zinc-200 text-zinc-700 hover:text-zinc-950'
                      : 'bg-zinc-900 hover:bg-zinc-800/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <img
                  src={wp.src}
                  alt=""
                  className="w-4 h-4 rounded object-cover border border-zinc-700 shrink-0"
                />
                <span>{wp.name}</span>
              </button>
            );
          })}
        </div>

        <div className="shrink-0">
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
            onClick={() => fileInputRef.current?.click()}
            className="uiverse-btn h-8 px-4 text-xs font-medium whitespace-nowrap"
          >
            <span className="uiverse-btn-content">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Custom Wallpaper</span>
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}