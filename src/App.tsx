import { useCallback, useEffect, useRef, useState } from 'react';
import { CodeExportModal, parseShareParams } from './components/CodeExportModal';
import { ControlsSidebar } from './components/ControlsSidebar';
import { TopBar } from './components/TopBar';
import { WorkbenchStage } from './components/WorkbenchStage';
import {
  BUILTIN_WALLPAPERS,
  DEFAULT_WALLPAPER,
  GLASS_PRESETS,
  LG_VIEWPORT_QUERY,
  getGlassOptics,
  getWallpaperFocalPoint,
  isMobileWallpaperViewport,
  matchesPresetOptics,
} from './data/presets';
import type {
  AccessibilityOverrides,
  ContrastMetrics,
  GlassOptics,
  GlassPreset,
  GlassSettings,
  PreviewComponentType,
  WallpaperOption,
} from './types/glass';
import { downloadAuditCardPng } from './utils/auditCardExport';
import { computeAutoFixedSettings } from './utils/autoFixContrast';
import {
  sampleGlassContrast,
  type SampleRegion,
} from './utils/pixelSampler';

type PresetId = GlassPreset['id'];

/** Optical state captured before a preset takes over the stage. */
type OpticsSnapshot = GlassOptics & {
  colorScheme: AccessibilityOverrides['colorScheme'];
};

/**
 * Canvas-free telemetry for the server render and the first client render.
 * The sampler needs a decoded image, which only exists after the wallpaper
 * load effect runs; keeping this deterministic avoids SSR document access and
 * hydration mismatches. Once loaded, the real sampler takes over immediately.
 */
const PENDING_METRICS: ContrastMetrics = {
  averageRatio: 1,
  worstCaseRatio: 1,
  apcaScore: 0,
  wcagAA: false,
  wcagAAA: false,
  apcaPass: false,
  worstCasePoint: null,
};

/** Canvas sampling is expensive; cap it during continuous range-slider drags. */
const SAMPLING_THROTTLE_MS = 70;

/** Settings reach React at most this often during a drag; live paint is DOM-only. */
const SLIDER_COMMIT_THROTTLE_MS = 120;

/**
 * Manual-only geometry/typography defaults. Only the dedicated Outer Radius,
 * Container Padding, Font Size and Font Weight controls may write these.
 * 40px outer - 14px padding = 26px concentric inner radius.
 */
const DEFAULT_MANUAL_SETTINGS: Pick<
  GlassSettings,
  'fontSize' | 'fontWeight' | 'outerRadius' | 'padding'
> = {
  fontSize: 15,
  fontWeight: 500,
  outerRadius: 40,
  padding: 14,
};

// Liquid Clear stays active at launch: its thin translucent tint keeps live
// contrast telemetry and Auto-Fix meaningful from the first frame. Geometry
// and typography come from the manual-only defaults, never from a preset.
const DEFAULT_PRESET =
  GLASS_PRESETS.find((preset) => preset.id === 'liquid-clear') ??
  GLASS_PRESETS[0];
const DEFAULT_SETTINGS: GlassSettings = {
  ...DEFAULT_MANUAL_SETTINGS,
  ...DEFAULT_PRESET.settings,
  textColor: '#ffffff',
};
const DEFAULT_COMPONENT: PreviewComponentType = 'control-center';

function getInitialShareState(): {
  settings: GlassSettings;
  activeComponent: PreviewComponentType;
} {
  if (typeof window === 'undefined') {
    return { settings: DEFAULT_SETTINGS, activeComponent: DEFAULT_COMPONENT };
  }

  try {
    const parsed = parseShareParams(window.location.search);
    if (!parsed) {
      return { settings: DEFAULT_SETTINGS, activeComponent: DEFAULT_COMPONENT };
    }
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      activeComponent: parsed.activeComponent ?? DEFAULT_COMPONENT,
    };
  } catch {
    return { settings: DEFAULT_SETTINGS, activeComponent: DEFAULT_COMPONENT };
  }
}

export function App() {
  const [initialShareState] = useState(getInitialShareState);
  const [settings, setSettings] = useState<GlassSettings>(
    initialShareState.settings
  );
  const [baselineSettings, setBaselineSettings] = useState<GlassSettings>(
    initialShareState.settings
  );
  // Pre-Auto-Fix settings are kept only until the user changes a setting or
  // preset, so undo can never discard newer manual work.
  const [autoFixSnapshot, setAutoFixSnapshot] = useState<GlassSettings | null>(
    null
  );
  const [activePresetId, setActivePresetId] = useState<PresetId | null>(
    () =>
      GLASS_PRESETS.find((preset) =>
        matchesPresetOptics(initialShareState.settings, preset)
      )?.id ?? null
  );
  const [activeComponent, setActiveComponent] = useState<PreviewComponentType>(
    initialShareState.activeComponent
  );

  const [a11y, setA11y] = useState<AccessibilityOverrides>({
    colorScheme: 'dark',
    reduceTransparency: false,
    increaseContrast: false,
  });

  // Snapshot of the user's glass optics, taken before ANY preset toggle is
  // activated. Preset -> preset previews keep the original snapshot; toggling
  // the active preset OFF restores only optics — geometry stays manual.
  const previousPhysicsRef = useRef<OpticsSnapshot | null>({
    ...getGlassOptics(initialShareState.settings),
    colorScheme: a11y.colorScheme,
  });
  // Bumped on preset/auto-fix transitions so the sidebar can immediately
  // re-sync stage --gc-* vars and every slider's --p-slider-fill.
  const [physicsSyncToken, setPhysicsSyncToken] = useState(0);

  const [wallpapers, setWallpapers] =
    useState<WallpaperOption[]>(BUILTIN_WALLPAPERS);
  const [activeWallpaper, setActiveWallpaper] =
    useState<WallpaperOption>(DEFAULT_WALLPAPER);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const customBlobUrlRef = useRef<string | null>(null);

  const [includeScrollingText, setIncludeScrollingText] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(120);
  const [sampleRegion, setSampleRegion] = useState<SampleRegion>({
    x: 0.28,
    y: 0.34,
    width: 0.44,
    height: 0.32,
  });

  const [compareSplit, setCompareSplit] = useState(false);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);

  // Shared by the sidebar (imperative drag writes) and the stage (declarative
  // defaults). CSS custom properties live on this node and inherit into the
  // glass card, so the heaviest sliders never need a React render per tick.
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Telemetry is sampled outside render so touch drags never block visual updates.
  const [metrics, setMetrics] = useState<ContrastMetrics>(PENDING_METRICS);
  const lastSampleTimeRef = useRef(0);
  const throttleTimerRef = useRef<number | null>(null);
  const commitFrameRef = useRef<number | null>(null);
  const pendingSliderPatchRef = useRef<Partial<GlassSettings> | null>(null);
  const sliderCommitTimerRef = useRef<number | null>(null);

  // Latest sampling inputs are refreshed in the effect below, so any delayed
  // throttled commit always samples the final values.
  const sampleInputRef = useRef({
    imageSource: loadedImage,
    settings,
    a11y,
    region: sampleRegion,
    includeScrollingText,
    scrollOffset,
    focalPoint: getWallpaperFocalPoint(
      DEFAULT_WALLPAPER,
      isMobileWallpaperViewport()
    ),
  });

  const sampleNow = useCallback(() => {
    const input = sampleInputRef.current;
    if (typeof window === 'undefined' || !input.imageSource) {
      setMetrics(PENDING_METRICS);
      return;
    }
    setMetrics(sampleGlassContrast(input));
  }, []);

  const runThrottledSample = useCallback(() => {
    if (throttleTimerRef.current !== null) return;
    const elapsed = performance.now() - lastSampleTimeRef.current;
    if (elapsed >= SAMPLING_THROTTLE_MS) {
      lastSampleTimeRef.current = performance.now();
      sampleNow();
      return;
    }
    throttleTimerRef.current = window.setTimeout(() => {
      throttleTimerRef.current = null;
      lastSampleTimeRef.current = performance.now();
      sampleNow();
    }, SAMPLING_THROTTLE_MS - elapsed);
  }, [sampleNow]);

  const applySliderPatch = useCallback(() => {
    const patch = pendingSliderPatchRef.current;
    pendingSliderPatchRef.current = null;
    if (!patch) return;
    setSettings((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
    setAutoFixSnapshot(null);
    // A manual edit becomes the new baseline for the next preset activation.
    previousPhysicsRef.current = null;
  }, []);

  /** Drop any throttled slider commit before applying a discrete transition. */
  const cancelPendingSliderCommit = useCallback(() => {
    if (sliderCommitTimerRef.current !== null) {
      window.clearTimeout(sliderCommitTimerRef.current);
      sliderCommitTimerRef.current = null;
    }
    pendingSliderPatchRef.current = null;
  }, []);

  const markPhysicsSync = useCallback(() => {
    setPhysicsSyncToken((token) => token + 1);
  }, []);

  const capturePreviousPhysics = useCallback(() => {
    if (previousPhysicsRef.current) return;
    previousPhysicsRef.current = {
      ...getGlassOptics({ ...settings, ...pendingSliderPatchRef.current }),
      colorScheme: a11y.colorScheme,
    };
  }, [settings, a11y.colorScheme]);

  /**
   * Slider ticks never call setState directly. The sidebar paints the glass
   * through --gc-* variables in its own rAF; this only keeps the sampler's
   * inputs fresh and commits to React on a light throttle (WCAG/APCA readout).
   */
  const handleSliderChange = useCallback(
    (patch: Partial<GlassSettings>) => {
      pendingSliderPatchRef.current = {
        ...pendingSliderPatchRef.current,
        ...patch,
      };
      // Sampling runs outside render; keep its inputs at the newest tick so
      // the release sample can never read a frame-old value.
      sampleInputRef.current = {
        ...sampleInputRef.current,
        settings: { ...sampleInputRef.current.settings, ...patch },
      };
      if (sliderCommitTimerRef.current !== null) return;
      sliderCommitTimerRef.current = window.setTimeout(() => {
        sliderCommitTimerRef.current = null;
        applySliderPatch();
      }, SLIDER_COMMIT_THROTTLE_MS);
    },
    [applySliderPatch]
  );

  // Slider release/key commit: flush the newest value synchronously, cancel
  // any pending throttle tick, then sample the final value next frame.
  const commitSampling = useCallback(() => {
    if (sliderCommitTimerRef.current !== null) {
      window.clearTimeout(sliderCommitTimerRef.current);
      sliderCommitTimerRef.current = null;
    }
    applySliderPatch();
    if (throttleTimerRef.current !== null) {
      window.clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    if (commitFrameRef.current !== null) {
      cancelAnimationFrame(commitFrameRef.current);
    }
    commitFrameRef.current = requestAnimationFrame(() => {
      commitFrameRef.current = null;
      lastSampleTimeRef.current = performance.now();
      sampleNow();
    });
  }, [sampleNow, applySliderPatch]);

  useEffect(() => {
    sampleInputRef.current = {
      ...sampleInputRef.current,
      imageSource: loadedImage,
      settings,
      a11y,
      region: sampleRegion,
      includeScrollingText,
      scrollOffset,
    };
    if (!loadedImage) {
      sampleNow();
      return;
    }
    runThrottledSample();
  }, [
    loadedImage,
    settings,
    a11y,
    sampleRegion,
    includeScrollingText,
    scrollOffset,
    sampleNow,
    runThrottledSample,
  ]);

  useEffect(() => {
    return () => {
      if (throttleTimerRef.current !== null) {
        window.clearTimeout(throttleTimerRef.current);
      }
      if (commitFrameRef.current !== null) {
        cancelAnimationFrame(commitFrameRef.current);
      }
      if (sliderCommitTimerRef.current !== null) {
        window.clearTimeout(sliderCommitTimerRef.current);
      }
    };
  }, []);

  // Keep canvas cover framing in lockstep with the DOM at the lg breakpoint.
  useEffect(() => {
    const mediaQuery = window.matchMedia(LG_VIEWPORT_QUERY);
    const syncFocalPoint = () => {
      sampleInputRef.current = {
        ...sampleInputRef.current,
        focalPoint: getWallpaperFocalPoint(activeWallpaper, !mediaQuery.matches),
      };
      sampleNow();
    };
    syncFocalPoint();
    mediaQuery.addEventListener('change', syncFocalPoint);
    return () => mediaQuery.removeEventListener('change', syncFocalPoint);
  }, [activeWallpaper, sampleNow]);

  // Decode active wallpaper into an HTMLImageElement for instant Canvas sampling
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      sampleInputRef.current = {
        ...sampleInputRef.current,
        imageSource: img,
        focalPoint: getWallpaperFocalPoint(
          activeWallpaper,
          isMobileWallpaperViewport()
        ),
      };
      setLoadedImage(img);
      // sampleGlassContrast redraws the offscreen canvas with the active
      // object-position cover geometry, so scores match the stage immediately.
      sampleNow();
    };
    img.onerror = () => {
      if (!cancelled) {
        setLoadedImage(null);
      }
    };
    img.src = activeWallpaper.src;

    return () => {
      cancelled = true;
    };
  }, [activeWallpaper, sampleNow]);

  // Revoke any custom uploaded object URL on unmount
  useEffect(() => {
    return () => {
      if (customBlobUrlRef.current) {
        URL.revokeObjectURL(customBlobUrlRef.current);
      }
    };
  }, []);

  const handleChangeSettings = useCallback((patch: Partial<GlassSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
    previousPhysicsRef.current = null;
    setAutoFixSnapshot(null);
  }, []);

  // Text Color is presentation-only: changing it must leave the glass physics,
  // presets and color scheme untouched. Only settings.textColor changes here.
  const handleChangeTextColor = useCallback((textColor: string) => {
    setSettings((prev) =>
      prev.textColor === textColor ? prev : { ...prev, textColor }
    );
  }, []);

  const handleSelectPreset = useCallback(
    (preset: GlassPreset | null) => {
      setAutoFixSnapshot(null);

      if (!preset) {
        // Toggling an active preset OFF restores the manual state captured
        // before it was applied; a throttled slider tick cannot win the race.
        cancelPendingSliderCommit();
        setActivePresetId(null);
        const snapshot = previousPhysicsRef.current;
        if (snapshot) {
          const { colorScheme, ...optics } = snapshot;
          setSettings((prev) => ({ ...prev, ...optics }));
          setBaselineSettings((prev) => ({ ...prev, ...optics }));
          setA11y((prev) => ({ ...prev, colorScheme }));
          previousPhysicsRef.current = null;
        }
        markPhysicsSync();
        return;
      }

      // Capture once before the first preset activation. Preset -> preset
      // previews keep the original manual snapshot.
      capturePreviousPhysics();
      cancelPendingSliderCommit();

      // Apply optics only; the card's size, padding, corners and type stay put.
      setSettings((prev) => ({ ...prev, ...preset.settings }));
      setBaselineSettings((prev) => ({ ...prev, ...preset.settings }));
      setActivePresetId(preset.id);
      setA11y((prev) => ({
        ...prev,
        colorScheme: preset.id === 'solar-light' ? 'light' : 'dark',
      }));
      markPhysicsSync();
    },
    [cancelPendingSliderCommit, capturePreviousPhysics, markPhysicsSync]
  );

  const handleChangeA11y = useCallback(
    (patch: Partial<AccessibilityOverrides>) => {
      setA11y((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const handleUploadWallpaper = useCallback((file: File) => {
    if (customBlobUrlRef.current) {
      URL.revokeObjectURL(customBlobUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    customBlobUrlRef.current = objectUrl;

    const cleanName =
      file.name.replace(/\.[^/.]+$/, '').slice(0, 24) || 'Custom';
    const customOption: WallpaperOption = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      category: 'custom',
      src: objectUrl,
    };

    setWallpapers((prev) => {
      const withoutOldCustom = prev.filter((item) => item.category !== 'custom');
      return [customOption, ...withoutOldCustom];
    });
    setActiveWallpaper(customOption);
  }, []);

  // 1-Click Auto-Fix Contrast handler
  const handleAutoFix = useCallback(() => {
    cancelPendingSliderCommit();
    setBaselineSettings(settings);
    setAutoFixSnapshot({ ...settings });
    const fixed = computeAutoFixedSettings({
      imageSource: loadedImage,
      settings,
      a11y,
      region: sampleRegion,
      includeScrollingText,
      scrollOffset,
      focalPoint: sampleInputRef.current.focalPoint,
    });
    // Auto-Fix returns optics only; geometry/typography remain untouched.
    setSettings((prev) => ({ ...prev, ...fixed }));
    setActivePresetId(null);
    previousPhysicsRef.current = null;
    markPhysicsSync();
  }, [
    settings,
    loadedImage,
    a11y,
    sampleRegion,
    includeScrollingText,
    scrollOffset,
    cancelPendingSliderCommit,
    markPhysicsSync,
  ]);

  const handleUndoAutoFix = useCallback(() => {
    if (!autoFixSnapshot) return;
    cancelPendingSliderCommit();
    // Undo restores only the pre-fix optics, so any geometry edited since the
    // fix is preserved as well.
    const restored = getGlassOptics(autoFixSnapshot);
    setSettings((prev) => ({ ...prev, ...restored }));
    setBaselineSettings((prev) => ({ ...prev, ...restored }));
    setActivePresetId(null);
    setAutoFixSnapshot(null);
    markPhysicsSync();
  }, [autoFixSnapshot, cancelPendingSliderCommit, markPhysicsSync]);

  const handleDownloadAuditCard = useCallback(() => {
    downloadAuditCardPng({
      imageSource: loadedImage,
      wallpaperName: activeWallpaper.name,
      settings,
      a11y,
      metrics,
    });
  }, [loadedImage, activeWallpaper.name, settings, a11y, metrics]);

  const toggleCompareSplit = useCallback(() => {
    setCompareSplit((prev) => !prev);
  }, []);

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#09090B] text-zinc-100 lg:h-dvh lg:overflow-clip">
      <TopBar
        activeComponent={activeComponent}
        onSelectComponent={setActiveComponent}
        metrics={metrics}
        onAutoFix={handleAutoFix}
        canUndoAutoFix={autoFixSnapshot !== null}
        onUndoAutoFix={handleUndoAutoFix}
        onOpenExport={() => setIsCodeModalOpen(true)}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <WorkbenchStage
          stageRef={stageRef}
          wallpapers={wallpapers}
          activeWallpaper={activeWallpaper}
          onSelectWallpaper={setActiveWallpaper}
          onUploadWallpaper={handleUploadWallpaper}
          settings={settings}
          baselineSettings={baselineSettings}
          a11y={a11y}
          metrics={metrics}
          activeComponent={activeComponent}
          onAutoFix={handleAutoFix}
          canUndoAutoFix={autoFixSnapshot !== null}
          onUndoAutoFix={handleUndoAutoFix}
          compareSplit={compareSplit}
          onToggleCompareSplit={toggleCompareSplit}
          includeScrollingText={includeScrollingText}
          onToggleScrollingText={setIncludeScrollingText}
          scrollOffset={scrollOffset}
          onScrollOffsetChange={setScrollOffset}
          onRegionChange={setSampleRegion}
        />

        <ControlsSidebar
          stageRef={stageRef}
          presets={GLASS_PRESETS}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          settings={settings}
          a11y={a11y}
          externalSyncToken={physicsSyncToken}
          onChangeSettings={handleChangeSettings}
          onChangeTextColor={handleChangeTextColor}
          onSliderChange={handleSliderChange}
          onChangeA11y={handleChangeA11y}
          onCommitSampling={commitSampling}
        />
      </div>

      <CodeExportModal
        isOpen={isCodeModalOpen}
        settings={settings}
        activeComponent={activeComponent}
        onClose={() => setIsCodeModalOpen(false)}
        onDownloadAuditCard={handleDownloadAuditCard}
      />
    </div>
  );
}

export default App;
