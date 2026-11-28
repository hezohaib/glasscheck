import { useCallback, useEffect, useRef, useState } from 'react';
import { CodeExportModal } from './components/CodeExportModal';
import { ControlsSidebar } from './components/ControlsSidebar';
import { DocsModal } from './components/DocsModal';
import { TopBar } from './components/TopBar';
import { WorkbenchStage } from './components/WorkbenchStage';
import { BUILTIN_WALLPAPERS, GLASS_PRESETS } from './data/presets';
import type {
  AccessibilityOverrides,
  ContrastMetrics,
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

export function App() {
  const [settings, setSettings] = useState<GlassSettings>(
    GLASS_PRESETS[0].settings
  );
  const [baselineSettings, setBaselineSettings] = useState<GlassSettings>(
    GLASS_PRESETS[0].settings
  );
  // Pre-Auto-Fix settings are kept only until the user changes a setting or
  // preset, so undo can never discard newer manual work.
  const [autoFixSnapshot, setAutoFixSnapshot] = useState<GlassSettings | null>(
    null
  );
  const [activePresetId, setActivePresetId] = useState<PresetId | null>(
    GLASS_PRESETS[0].id
  );
  const [activeComponent, setActiveComponent] =
    useState<PreviewComponentType>('control-center');

  const [a11y, setA11y] = useState<AccessibilityOverrides>({
    colorScheme: 'dark',
    reduceTransparency: false,
    increaseContrast: false,
  });

  const [wallpapers, setWallpapers] =
    useState<WallpaperOption[]>(BUILTIN_WALLPAPERS);
  const [activeWallpaper, setActiveWallpaper] = useState<WallpaperOption>(
    BUILTIN_WALLPAPERS[0]
  );
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const customBlobUrlRef = useRef<string | null>(null);
  // GlassSettings contains only preset-controlled fields; Accessibility lives
  // in separate state and is deliberately never captured in this snapshot.
  const customSnapshotRef = useRef<GlassSettings | null>(null);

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
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  // Telemetry is sampled outside render so touch drags never block visual updates.
  const [metrics, setMetrics] = useState<ContrastMetrics>(PENDING_METRICS);
  const lastSampleTimeRef = useRef(0);
  const throttleTimerRef = useRef<number | null>(null);
  const commitFrameRef = useRef<number | null>(null);

  // Latest sampling inputs are refreshed in the effect below, so any delayed
  // throttled commit always samples the final values.
  const sampleInputRef = useRef({
    imageSource: loadedImage,
    settings,
    a11y,
    region: sampleRegion,
    includeScrollingText,
    scrollOffset,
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

  // Slider release/key commit: cancel any pending throttle tick and sample
  // the final value on the next frame (after React has committed it).
  const commitSampling = useCallback(() => {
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
  }, [sampleNow]);

  useEffect(() => {
    sampleInputRef.current = {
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
    };
  }, []);

  // Decode active wallpaper into an HTMLImageElement for instant Canvas sampling
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!cancelled) {
        setLoadedImage(img);
      }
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
  }, [activeWallpaper.src]);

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
    customSnapshotRef.current = null;
    setAutoFixSnapshot(null);
  }, []);

  const handleSelectPreset = useCallback(
    (preset: GlassPreset | null) => {
      setAutoFixSnapshot(null);
      if (!preset) {
        // Toggling OFF restores the user's pre-preset work when it exists.
        // With no snapshot, keep the current settings exactly as they are.
        setActivePresetId(null);
        const snapshot = customSnapshotRef.current;
        if (snapshot) {
          setSettings({ ...snapshot });
          customSnapshotRef.current = null;
        }
        return;
      }

      // Custom -> preset: save once. Preset -> preset keeps the original
      // snapshot so several presets can be previewed without losing custom work.
      if (activePresetId === null) {
        customSnapshotRef.current = { ...settings };
      }

      setSettings(preset.settings);
      setBaselineSettings(preset.settings);
      setActivePresetId(preset.id);
      setA11y((prev) => ({
        ...prev,
        colorScheme: preset.id === 'solar-light' ? 'light' : 'dark',
      }));
    },
    [activePresetId, settings]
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
    setBaselineSettings(settings);
    setAutoFixSnapshot({ ...settings });
    const fixed = computeAutoFixedSettings({
      imageSource: loadedImage,
      settings,
      a11y,
      region: sampleRegion,
      includeScrollingText,
      scrollOffset,
    });
    setSettings(fixed);
    setActivePresetId(null);
    customSnapshotRef.current = null;
  }, [
    settings,
    loadedImage,
    a11y,
    sampleRegion,
    includeScrollingText,
    scrollOffset,
  ]);

  const handleUndoAutoFix = useCallback(() => {
    if (!autoFixSnapshot) return;
    const restored = { ...autoFixSnapshot };
    setSettings(restored);
    setBaselineSettings(restored);
    setActivePresetId(null);
    setAutoFixSnapshot(null);
  }, [autoFixSnapshot]);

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
        compareSplit={compareSplit}
        onToggleCompareSplit={toggleCompareSplit}
        includeScrollingText={includeScrollingText}
        onToggleScrollingText={setIncludeScrollingText}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenExport={() => setIsCodeModalOpen(true)}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <WorkbenchStage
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
          presets={GLASS_PRESETS}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          settings={settings}
          a11y={a11y}
          onChangeSettings={handleChangeSettings}
          onChangeA11y={handleChangeA11y}
          onCommitSampling={commitSampling}
        />
      </div>

      <CodeExportModal
        isOpen={isCodeModalOpen}
        settings={settings}
        onClose={() => setIsCodeModalOpen(false)}
        onDownloadAuditCard={handleDownloadAuditCard}
      />

      <DocsModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </div>
  );
}

export default App;
