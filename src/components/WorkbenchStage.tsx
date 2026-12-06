import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Columns2, ImagePlus, MoveVertical } from 'lucide-react';
import {
  LG_VIEWPORT_QUERY,
  getWallpaperFocalPoint,
  resolveWallpaperPosition,
} from '../data/presets';
import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassSettings,
  PreviewComponentType,
  WallpaperOption,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';
import { buildGlassVars } from '../utils/liveGlassVars';
import { blendOverBackdrop, type RGB } from '../utils/contrast';
import {
  extractBlurredBackdropSamples,
  getRequiredApcaLc,
  resolveEffectiveGlass,
  type SampleRegion,
} from '../utils/pixelSampler';
import { GlassMockupContent } from './GlassMockupContent';

// Apple's system stack (SF Pro on Apple platforms) for the preview cards, so
// their type matches the Workbench shell instead of a webfont fallback.
const PREVIEW_FONT_STACK =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", system-ui, sans-serif';

/** Local hex formatter for the hotspot readout; contrast math stays untouched. */
function rgbToHex({ r, g, b }: RGB): string {
  const channel = (value: number) =>
    Math.round(Math.max(0, Math.min(255, value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase();
}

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

// Drag offsets are stage pixels, not fractions of the card, so the card can
// travel the whole wallpaper canvas instead of a fixed center box.
const DRAG_EDGE_MARGIN = 8;
const clampDragOffset = (value: number, stageSize: number, cardSize: number) => {
  const travel = Math.max(0, (stageSize - cardSize) / 2 - DRAG_EDGE_MARGIN);
  return Math.max(-travel, Math.min(travel, value));
};

// Underdamped liquid-glass spring (zeta ~= 0.56) — a soft 1-2 beat settle.
const SPRING_STIFFNESS = 260;
const SPRING_DAMPING = 18;
// Hard clamps keep the jiggle refined: ~1.8% squash/stretch, ~1.2deg tilt.
const MAX_STRETCH = 0.0175;
const MAX_TILT_DEG = 1.2;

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

  // Stage-relative geometry of the sampled card, used to anchor the hotspot
  // readout outside the card so its popover is never clipped by glass overflow.
  const [cardBox, setCardBox] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    stageWidth: number;
    stageHeight: number;
  } | null>(null);
  const regionRef = useRef<SampleRegion | null>(null);
  const hotspotRef = useRef<HTMLDivElement | null>(null);
  const hotspotTooltipRef = useRef<HTMLDivElement | null>(null);
  const hotspotPointerTypeRef = useRef<string>('mouse');
  const [hotspotTooltipOpen, setHotspotTooltipOpen] = useState(false);

  // Drag physics lives entirely in refs. The rAF loop writes the composited
  // transform straight to the card and beacon overlay, so pointer movement
  // never waits on a React render (zero re-render jitter at 60/120fps).
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const targetRef = useRef({ x: 0, y: 0 });
  const motionRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    grab: 0,
    stretch: 0,
    tilt: 0,
  });
  const motionStartRef = useRef<() => void>(() => {});
  const motionStopRef = useRef<() => void>(() => {});
  const beaconOverlayRef = useRef<HTMLDivElement | null>(null);

  const scrollCardRef = useRef<HTMLDivElement | null>(null);
  const liveScrollRef = useRef(scrollOffset);
  const [mobileFraming, setMobileFraming] = useState(false);

  useEffect(() => {
    liveScrollRef.current = scrollOffset;
  }, [scrollOffset]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(LG_VIEWPORT_QUERY);
    const syncFraming = () => setMobileFraming(!mediaQuery.matches);
    syncFraming();
    mediaQuery.addEventListener('change', syncFraming);
    return () => mediaQuery.removeEventListener('change', syncFraming);
  }, []);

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

        // The live rect keeps telemetry accurate even if geometry changes
        // mid-motion; the rAF spring loop also republishes this while dragging.
        const region: SampleRegion = {
          x: Math.max(0, Math.min(1, (cRect.left - sRect.left) / sRect.width)),
          y: Math.max(0, Math.min(1, (cRect.top - sRect.top) / sRect.height)),
          width: Math.max(0.05, Math.min(1, cRect.width / sRect.width)),
          height: Math.max(0.05, Math.min(1, cRect.height / sRect.height)),
          stageWidth: sRect.width,
          stageHeight: sRect.height,
        };
        regionRef.current = region;
        onRegionChange(region);

        // Anchor the beacon overlay to the card's *untransformed* layout box.
        // The same rAF transform is applied to both nodes, so this resting
        // geometry keeps the dot locked to the exact sampled point.
        const m = motionRef.current;
        const onStage = cardEl.offsetParent === stageEl;
        const left = onStage
          ? stageEl.clientLeft + cardEl.offsetLeft
          : cRect.left - sRect.left - m.x;
        const top = onStage
          ? stageEl.clientTop + cardEl.offsetTop
          : cRect.top - sRect.top - m.y;
        setCardBox({
          left,
          top,
          width: cardEl.offsetWidth || cRect.width,
          height: cardEl.offsetHeight || cRect.height,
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
  }, [activeComponent, compareSplit, onRegionChange]);

  // --- Liquid-glass drag spring ------------------------------------------
  // A single rAF loop integrates the position spring and derives a soft,
  // velocity-coupled jiggle. It stops completely once everything settles.
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    let frameId = 0;
    let lastTime = 0;
    let lastSample = 0;

    const applyTransform = (x: number, y: number, sx: number, sy: number, rot: number) => {
      // One identical string for both nodes — the beacon can never drift.
      const transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ` +
        `scale(${sx.toFixed(5)}, ${sy.toFixed(5)}) rotate(${rot.toFixed(3)}deg)`;
      if (cardRef.current) cardRef.current.style.transform = transform;
      if (beaconOverlayRef.current) {
        beaconOverlayRef.current.style.transform = transform;
      }
    };

    const publishRegion = (now: number, force = false) => {
      // Sampling is telemetry, not the animation clock — ~30fps keeps the
      // offscreen canvas work from stealing frames from the liquid motion.
      if (!force && now - lastSample < 33) return;
      lastSample = now;
      const cardEl = cardRef.current;
      if (!cardEl) return;
      const sRect = stageEl.getBoundingClientRect();
      const cRect = cardEl.getBoundingClientRect();
      if (sRect.width === 0 || sRect.height === 0) return;
      const region: SampleRegion = {
        x: Math.max(0, Math.min(1, (cRect.left - sRect.left) / sRect.width)),
        y: Math.max(0, Math.min(1, (cRect.top - sRect.top) / sRect.height)),
        width: Math.max(0.05, Math.min(1, cRect.width / sRect.width)),
        height: Math.max(0.05, Math.min(1, cRect.height / sRect.height)),
        stageWidth: sRect.width,
        stageHeight: sRect.height,
      };
      regionRef.current = region;
      onRegionChange(region);
    };

    const tick = (now: number) => {
      const dtMs = Math.min(Math.max(now - lastTime, 0), 32);
      lastTime = now;
      const dt = dtMs / 1000;
      const m = motionRef.current;
      const target = targetRef.current;

      // Sub-stepped semi-implicit Euler: identical feel at 60 and 120fps.
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 120);
        m.vx += (SPRING_STIFFNESS * (target.x - m.x) - SPRING_DAMPING * m.vx) * step;
        m.vy += (SPRING_STIFFNESS * (target.y - m.y) - SPRING_DAMPING * m.vy) * step;
        m.x += m.vx * step;
        m.y += m.vy * step;
        remaining -= step;
      }

      // Grab micro-lift eases in/out instead of popping on pointer events.
      const grabTarget = dragStateRef.current.dragging ? 1 : 0;
      m.grab += (grabTarget - m.grab) * (1 - Math.exp(-dt / 0.085));

      // Squash/stretch follows the velocity direction (cos 2-theta) so fast
      // horizontal moves stretch X while vertical moves stretch Y.
      const speed = Math.hypot(m.vx, m.vy);
      const heading =
        speed > 1 ? (m.vx * m.vx - m.vy * m.vy) / (speed * speed) : 0;
      const stretchTarget = Math.min(1, speed / 1800) * MAX_STRETCH * heading;
      m.stretch += (stretchTarget - m.stretch) * (1 - Math.exp(-dt / 0.07));

      // Feather-light inertial lean, mostly from horizontal velocity.
      const tiltTarget =
        Math.max(-1, Math.min(1, m.vx / 2400)) * MAX_TILT_DEG;
      m.tilt += (tiltTarget - m.tilt) * (1 - Math.exp(-dt / 0.09));

      const lift = 1 + 0.014 * m.grab;
      const sx = Math.max(
        0.982,
        Math.min(1.018, lift * (1 + m.stretch))
      );
      const sy = Math.max(
        0.982,
        Math.min(1.018, lift * (1 - m.stretch))
      );
      const rot = Math.max(-MAX_TILT_DEG, Math.min(MAX_TILT_DEG, m.tilt));

      applyTransform(m.x, m.y, sx, sy, rot);
      publishRegion(now);

      const settled =
        !dragStateRef.current.dragging &&
        Math.abs(target.x - m.x) < 0.08 &&
        Math.abs(target.y - m.y) < 0.08 &&
        Math.abs(m.vx) < 0.6 &&
        Math.abs(m.vy) < 0.6 &&
        Math.abs(m.grab - grabTarget) < 0.004 &&
        Math.abs(m.stretch) < 0.0004 &&
        Math.abs(rot) < 0.01;

      if (settled) {
        m.x = target.x;
        m.y = target.y;
        m.vx = 0;
        m.vy = 0;
        m.grab = 0;
        m.stretch = 0;
        m.tilt = 0;
        applyTransform(m.x, m.y, 1, 1, 0);
        publishRegion(now, true);
        frameId = 0;
        return;
      }

      frameId = requestAnimationFrame(tick);
    };

    motionStartRef.current = () => {
      if (frameId !== 0) return;
      lastTime = performance.now();
      lastSample = 0;
      frameId = requestAnimationFrame(tick);
    };

    motionStopRef.current = () => {
      if (frameId !== 0) cancelAnimationFrame(frameId);
      frameId = 0;
      const m = motionRef.current;
      m.x = targetRef.current.x;
      m.y = targetRef.current.y;
      m.vx = 0;
      m.vy = 0;
      m.grab = 0;
      m.stretch = 0;
      m.tilt = 0;
      if (cardRef.current) cardRef.current.style.transform = '';
      if (beaconOverlayRef.current) beaconOverlayRef.current.style.transform = '';
    };

    return () => {
      if (frameId !== 0) cancelAnimationFrame(frameId);
      frameId = 0;
      motionStartRef.current = () => {};
      motionStopRef.current = () => {};
    };
  }, [onRegionChange, stageRef]);

  // Split view reuses cardRef for a non-draggable panel; drop any live motion
  // so the beacon overlay can't inherit a stale transform across the toggle.
  useEffect(() => {
    if (!compareSplit) return;
    targetRef.current = { x: 0, y: 0 };
    dragStateRef.current.dragging = false;
    motionStopRef.current();
  }, [compareSplit]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Let the mockup's own controls and the beacon stay clickable instead of
    // starting a card drag from them.
    if (
      (e.target as HTMLElement).closest(
        'button, input, select, textarea, a, [role="button"]'
      )
    ) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    try {
      navigator.vibrate?.(4);
    } catch {
      // Optional mobile micro-haptic; unsupported browsers simply ignore it.
    }
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: targetRef.current.x,
      originY: targetRef.current.y,
    };
    motionStartRef.current();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStateRef.current.dragging) return;
    const stageEl = stageRef.current;
    const cardEl = cardRef.current;
    if (!stageEl || !cardEl) return;
    const stageRect = stageEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    if (stageRect.width === 0 || stageRect.height === 0) return;

    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;

    // Target is clamped across the whole wallpaper with the same 8px safety
    // margin; the spring catches up smoothly on the animation frame.
    targetRef.current = {
      x: clampDragOffset(
        dragStateRef.current.originX + dx,
        stageRect.width,
        cardRect.width
      ),
      y: clampDragOffset(
        dragStateRef.current.originY + dy,
        stageRect.height,
        cardRect.height
      ),
    };
    motionStartRef.current();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current.dragging = false;
    try {
      navigator.vibrate?.(4);
    } catch {
      // Optional mobile micro-haptic; unsupported browsers simply ignore it.
    }
    // Keep the loop alive briefly so the micro-lift settles and the velocity
    // jiggle plays out before the loop parks itself.
    motionStartRef.current();
  };

  const baselineResolved = resolveEffectiveGlass(baselineSettings, a11y);
  const wallpaperPosition = resolveWallpaperPosition(
    activeWallpaper,
    mobileFraming
  );

  // Foreground text color comes straight from settings; glass vars never read it.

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

  // Every glass surface reads the four live physics vars directly: blur and
  // saturation from the backdrop, tint alpha from --gc-opacity, and a hairline
  // specular rim. The always-on 0.22 base keeps a crisp white edge instead of
  // the flat grey band a fully variable-alpha border produces.
  const liveBackdrop = 'blur(var(--gc-blur)) saturate(var(--gc-sat))';
  const liveRimBorder =
    '1px solid rgba(255, 255, 255, calc(0.22 + var(--gc-glow, 0.35) * 0.48))';
  // Concentric bevel: bright top-left highlight, restrained bottom-right
  // reflection. Both insets follow --gc-radius, so every corner stays clean.
  const liveRimShadow = [
    'inset 1px 1px 0 rgba(255, 255, 255, calc(0.1 + var(--gc-glow, 0.35) * 0.42))',
    'inset -1px -1px 0 rgba(255, 255, 255, calc(var(--gc-glow, 0.35) * 0.2))',
  ].join(', ');

  // Shared surface recipe: the tint is the only fill, and white appears just
  // in the hairline specular rim/bevel. No opaque or gradient wash on top.
  const glassSurfaceStyle = {
    backgroundColor: 'rgba(var(--gc-tint-rgb), var(--gc-opacity))',
    backdropFilter: liveBackdrop,
    WebkitBackdropFilter: liveBackdrop,
    borderRadius: 'var(--gc-radius)',
    padding: 'var(--gc-padding)',
    overflow: 'hidden',
    border: liveRimBorder,
    boxShadow: liveRimShadow,
  } satisfies React.CSSProperties;

  const overallPass = metrics.wcagAA && metrics.apcaPass;

  // --- Live contrast hotspot beacon -------------------------------------
  // The sampler already finds the exact worst sample; mirror that normalized
  // point into card-local coordinates so the beacon (and its popover) can live
  // outside the glass card's clipped surface.
  const hotspotPoint = metrics.worstCasePoint;
  // Only surface the beacon once text genuinely starts fading into the glass.
  const hotspotVisible =
    (metrics.worstCaseRatio < 3.5 || Math.abs(metrics.apcaScore) < 45) &&
    !!hotspotPoint &&
    !!cardBox;
  const clampToCard = (value: number, size: number, topInset = 24) =>
    size <= 52 ? size / 2 : Math.max(topInset, Math.min(size - 24, value));
  const hotspotX =
    cardBox && hotspotPoint
      ? clampToCard(hotspotPoint.x * cardBox.width, cardBox.width)
      : 0;
  const hotspotY =
    cardBox && hotspotPoint
      ? clampToCard(hotspotPoint.y * cardBox.height, cardBox.height, 26)
      : 0;

  // Thresholds mirror the sampler / TopBar so the readout never disagrees.
  const isLargeText =
    settings.fontSize >= 24 ||
    (settings.fontSize >= 19 && settings.fontWeight >= 700);
  const wcagTarget = isLargeText ? 3 : 4.5;
  const apcaTarget = getRequiredApcaLc(settings.fontSize, settings.fontWeight);

  useEffect(() => {
    if (!hotspotVisible) setHotspotTooltipOpen(false);
  }, [hotspotVisible]);

  useEffect(() => {
    if (!hotspotTooltipOpen) return;
    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        hotspotRef.current?.contains(target) ||
        hotspotTooltipRef.current?.contains(target)
      ) {
        return;
      }
      setHotspotTooltipOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () =>
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [hotspotTooltipOpen]);

  // Re-derive the composited glass pixel at the worst sample only while the
  // readout is open, reusing the exact offscreen path behind the telemetry.
  const sampledGlassHex = useMemo(() => {
    if (!hotspotTooltipOpen || !hotspotPoint) return '#000000';
    const region = regionRef.current;
    const imageSource = stageRef.current?.querySelector('img') ?? null;
    if (!region || !imageSource) return '#000000';

    const samples = extractBlurredBackdropSamples({
      imageSource,
      settings,
      a11y,
      region,
      includeScrollingText,
      scrollOffset,
      focalPoint: getWallpaperFocalPoint(activeWallpaper, mobileFraming),
    });
    if (samples.length === 0) return '#000000';

    let closest = samples[0];
    let closestDistance = Infinity;
    for (const sample of samples) {
      const distance =
        (sample.nx - hotspotPoint.x) ** 2 + (sample.ny - hotspotPoint.y) ** 2;
      if (distance < closestDistance) {
        closestDistance = distance;
        closest = sample;
      }
    }
    const { tintRgb, effectiveOpacity } = resolveEffectiveGlass(settings, a11y);
    return rgbToHex(blendOverBackdrop(closest.rgb, tintRgb, effectiveOpacity));
  }, [
    hotspotTooltipOpen,
    hotspotPoint,
    settings,
    a11y,
    includeScrollingText,
    scrollOffset,
    activeWallpaper,
    mobileFraming,
    stageRef,
  ]);

  const hotspotStageX = cardBox ? cardBox.left + hotspotX : 0;
  const hotspotStageY = cardBox ? cardBox.top + hotspotY : 0;
  const tooltipLeft = cardBox
    ? Math.max(
        8,
        Math.min(cardBox.stageWidth - 228, hotspotStageX - 110)
      ) - cardBox.left
    : 0;
  const tooltipBelow = cardBox ? hotspotStageY + 170 < cardBox.stageHeight : true;
  const hotspotTooltipStyle: React.CSSProperties = tooltipBelow
    ? { left: tooltipLeft, top: hotspotY + 14 }
    : {
        left: tooltipLeft,
        bottom: (cardBox?.height ?? 0) - hotspotY + 14,
      };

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
          style={
            { '--gc-wallpaper-position': wallpaperPosition } as React.CSSProperties
          }
          className="absolute inset-0 h-full w-full select-none object-cover [object-position:var(--gc-wallpaper-position)] lg:object-center pointer-events-none"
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
                ...glassSurfaceStyle,
                fontFamily: PREVIEW_FONT_STACK,
                fontWeight: baselineSettings.fontWeight,
                color: baselineSettings.textColor,
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] uppercase tracking-wider opacity-85">
                <span>Before (Raw Glass)</span>
                <span>{Math.round(baselineResolved.effectiveOpacity * 100)}% Tint</span>
              </div>
              <GlassMockupContent
                componentType={activeComponent}
                fontSize={baselineSettings.fontSize}
                fontWeight={baselineSettings.fontWeight}
                innerRadius={getConcentricInnerRadius(
                  baselineSettings.outerRadius,
                  baselineSettings.padding
                )}
              />
            </div>

            {/* RIGHT: Current / Auto-Fixed Glass */}
            <div
              ref={cardRef}
              style={{
                // Isolate preview text layout so live --gc-font-size changes
                // can't nudge the centered glass card during a drag.
                contain: 'layout style',
                ...glassSurfaceStyle,
                fontFamily: PREVIEW_FONT_STACK,
                fontWeight: settings.fontWeight,
                color: settings.textColor,
              }}
              className="space-y-2 shadow-2xl"
            >
              <div className="flex items-center justify-between px-2 pt-1 text-[11px] uppercase tracking-wider opacity-90">
                <span>After (Current Tuning)</span>
                <span>{metrics.worstCaseRatio.toFixed(2)}:1 WCAG</span>
              </div>
              <GlassMockupContent
                componentType={activeComponent}
                fontSize={settings.fontSize}
                fontWeight={settings.fontWeight}
                innerRadius={innerRadius}
              />
            </div>
          </div>
        ) : (
          <div
            ref={cardRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              // The spring loop owns `transform` imperatively — leaving it out
              // of React's style object prevents renders from snapping it back.
              willChange: 'transform',
              transformOrigin: 'center center',
              // Isolate preview text layout so live --gc-font-size changes
              // can't nudge the centered glass card during a drag.
              contain: 'layout style',
              ...glassSurfaceStyle,
              fontFamily: PREVIEW_FONT_STACK,
              fontWeight: settings.fontWeight,
              boxShadow: `${liveRimShadow}, 0 20px 45px -12px rgba(0, 0, 0, 0.35)`,
              color: settings.textColor,
            }}
            className={`gc-preview-glass relative z-10 ${cardWidthClass} cursor-grab touch-none select-none active:cursor-grabbing`}
          >
            {/* Minimal native drag pill; white glass alpha driven by the specular glow var */}
            <div
              aria-hidden="true"
              style={{
                backgroundColor:
                  'rgba(255, 255, 255, calc(var(--gc-glow) * 0.55))',
              }}
              className="pointer-events-none absolute left-1/2 top-2 z-20 h-1 w-8 -translate-x-1/2 rounded-full"
            />

            <div className="relative z-10 pt-2">
              <GlassMockupContent
                componentType={activeComponent}
                fontSize={settings.fontSize}
                fontWeight={settings.fontWeight}
                innerRadius={innerRadius}
              />
            </div>
          </div>
        )}

        {/* Live worst-case contrast beacon — exact sampler point, unclipped overlay */}
        <style>{`
          @keyframes gc-hotspot-pulse {
            0%, 100% {
              box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.5), 0 0 7px 1px rgba(255, 59, 48, 0.35);
            }
            50% {
              box-shadow: 0 0 0 5px rgba(255, 59, 48, 0), 0 0 10px 2px rgba(255, 59, 48, 0.55);
            }
          }
          .gc-hotspot-core {
            animation: gc-hotspot-pulse 2.2s ease-in-out infinite;
          }
        `}</style>
        {hotspotPoint && cardBox && (
          <div
            ref={beaconOverlayRef}
            className="pointer-events-none absolute z-20"
            style={{
              left: cardBox.left,
              top: cardBox.top,
              width: cardBox.width,
              height: cardBox.height,
              // Receives the exact same rAF transform as the glass card.
              willChange: 'transform',
              transformOrigin: 'center center',
            }}
          >
            <div
              ref={hotspotRef}
              aria-hidden={!hotspotVisible}
              className={`absolute transition-[left,top,opacity] duration-300 ease-out ${
                hotspotVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
              }`}
              style={{ left: hotspotX - 10, top: hotspotY - 10 }}
            >
              <button
                type="button"
                aria-label="Low Contrast Spot"
                tabIndex={hotspotVisible ? 0 : -1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  hotspotPointerTypeRef.current = e.pointerType;
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHotspotTooltipOpen(true);
                }}
                onPointerLeave={(e) => {
                  if (e.pointerType === 'mouse') setHotspotTooltipOpen(false);
                }}
                onClick={() => {
                  if (hotspotPointerTypeRef.current === 'mouse') {
                    setHotspotTooltipOpen(true);
                  } else {
                    setHotspotTooltipOpen((open) => !open);
                  }
                }}
                className={`relative grid h-5 w-5 place-items-center rounded-full border border-[#FF3B30]/45 bg-[#FF3B30]/15 backdrop-blur-sm outline-none ${
                  hotspotVisible ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              >
                <span className="gc-hotspot-core relative h-2 w-2 rounded-full bg-[#FF3B30]" />
              </button>
            </div>

            {hotspotVisible && hotspotTooltipOpen && (
              <div
                ref={hotspotTooltipRef}
                role="status"
                style={{
                  ...hotspotTooltipStyle,
                  borderRadius: 'clamp(20px, var(--gc-radius, 28px), 28px)',
                }}
                className="pointer-events-auto absolute z-40 w-[220px] max-w-[calc(100%-16px)] border border-white/20 bg-[#14171F]/88 px-4 py-3.5 text-zinc-100 shadow-[0_20px_45px_-12px_rgba(0,0,0,0.6),inset_0_1px_0.5px_rgba(255,255,255,0.25)] backdrop-blur-xl"
              >
                <div className="mb-2 flex items-center gap-1.5 border-b border-white/10 pb-1.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF3B30] shadow-[0_0_6px_rgba(255,59,48,0.7)]" />
                  <span className="text-[11px] font-semibold text-white">
                    Low Contrast Spot
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 text-[10px] text-white/50">
                      WCAG 2.1
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-white">
                      {metrics.worstCaseRatio.toFixed(2)}:1
                      <span className="ml-1 font-sans text-[9px] font-normal text-white/45">
                        needs {wcagTarget}:1
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 text-[10px] text-white/50">
                      APCA
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-white">
                      Lc {Math.abs(metrics.apcaScore).toFixed(1)}
                      <span className="ml-1 font-sans text-[9px] font-normal text-white/45">
                        needs Lc {apcaTarget}+
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 border-t border-white/10 pt-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 text-[9px] text-white/45">
                        Sampled Glass
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-[6px] border border-white/20"
                          style={{ backgroundColor: sampledGlassHex }}
                        />
                        <span className="font-mono text-[9px] text-white/80">
                          {sampledGlassHex}
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 text-[9px] text-white/45">
                        Text
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 rounded-[6px] border border-white/20"
                          style={{ backgroundColor: settings.textColor }}
                        />
                        <span className="font-mono text-[9px] text-white/80">
                          {settings.textColor.toUpperCase()}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Floating Wallpaper Dock */}
        <div className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2">
          <div className="flex max-w-full flex-nowrap items-center justify-center gap-0.5 rounded-md border border-white/[0.08] bg-[#111113]/95 p-1 backdrop-blur-sm sm:gap-1.5 sm:p-1.5">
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
                  className={`h-7 w-7 shrink-0 overflow-hidden rounded-[10px] border transition-all sm:h-9 sm:w-9 ${
                    active
                      ? 'border-white/70 ring-1 ring-white'
                      : 'border-white/[0.08] hover:border-white/30'
                  }`}
                >
                  <img src={wp.src} alt="" className="object-cover w-full h-full" />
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
              className="grid h-7 w-7 shrink-0 place-items-center rounded-[10px] border border-white/[0.08] bg-[#18181B] text-zinc-300 transition-colors hover:bg-[#202024] hover:text-white sm:h-9 sm:w-9"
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
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-[10px] border transition-colors sm:h-9 sm:w-9 ${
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
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-[10px] border transition-colors sm:h-9 sm:w-9 ${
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
