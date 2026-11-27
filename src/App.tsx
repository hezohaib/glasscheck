import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodeExportModal } from './components/CodeExportModal';
import { ControlsSidebar } from './components/ControlsSidebar';
import { ComponentsShowcase } from './components/ComponentsShowcase';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { GuidePage } from './components/GuidePage';
import { TopBar } from './components/TopBar';
import { WorkbenchStage } from './components/WorkbenchStage';
import { BUILTIN_WALLPAPERS, GLASS_PRESETS } from './data/presets';
import type {
  AccessibilityOverrides,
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

export function App() {
  const [settings, setSettings] = useState<GlassSettings>(
    GLASS_PRESETS[0].settings
  );
  const [baselineSettings, setBaselineSettings] = useState<GlassSettings>(
    GLASS_PRESETS[0].settings
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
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

  const [includeScrollingText, setIncludeScrollingText] = useState(false);
  const [scrollOffset, setScrollOffset] = useState(120);
  const [sampleRegion, setSampleRegion] = useState<SampleRegion>({
    x: 0.28,
    y: 0.34,
    width: 0.44,
    height: 0.32,
  });

  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [showGuidePage, setShowGuidePage] = useState(false);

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

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleChangeSettings = useCallback((patch: Partial<GlassSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    setActivePresetId(null);
  }, []);

  const handleSelectPreset = useCallback(
    (preset: GlassPreset) => {
      setSettings(preset.settings);
      setBaselineSettings(preset.settings);
      setActivePresetId(preset.id);
      setA11y((prev) => ({
        ...prev,
        colorScheme: preset.id === 'solar-light' ? 'light' : 'dark',
      }));
      scrollToSection('lab');
    },
    [scrollToSection]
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
  }, [
    settings,
    loadedImage,
    a11y,
    sampleRegion,
    includeScrollingText,
    scrollOffset,
  ]);

  // Real-time WCAG 2.1 + APCA contrast calculation
  const metrics = useMemo(() => {
    return sampleGlassContrast({
      imageSource: loadedImage,
      settings,
      a11y,
      region: sampleRegion,
      includeScrollingText,
      scrollOffset,
    });
  }, [
    loadedImage,
    settings,
    a11y,
    sampleRegion,
    includeScrollingText,
    scrollOffset,
  ]);

  const handleDownloadAuditCard = useCallback(() => {
    downloadAuditCardPng({
      imageSource: loadedImage,
      wallpaperName: activeWallpaper.name,
      settings,
      a11y,
      metrics,
    });
  }, [loadedImage, activeWallpaper.name, settings, a11y, metrics]);

 if (showGuidePage) {
    return (
      <div
      data-theme={themeMode}
        className={`min-h-screen w-full flex flex-col transition-colors ${
          themeMode === 'light'
            ? 'bg-zinc-100 text-zinc-900'
            : 'bg-[#000000] text-zinc-100'
        }`}
      >
        <TopBar
          presets={GLASS_PRESETS}
          activePresetId={activePresetId}
          themeMode={themeMode}
          onToggleTheme={() =>
            setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))
          }
          onSelectPreset={handleSelectPreset}
          onOpenComponentsModal={() => scrollToSection('components')}
          onOpenGuide={() => setShowGuidePage(true)}
          onOpenCodeModal={() => setIsCodeModalOpen(true)}
          onDownloadAuditCard={handleDownloadAuditCard}
        />
        <GuidePage
          themeMode={themeMode}
          onToggleTheme={() =>
            setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))
          }
          onBackToWorkbench={() => setShowGuidePage(false)}
        />
      </div>
    );
  }

  return (
    <div
    data-theme={themeMode}
      className={`min-h-screen w-full flex flex-col transition-colors ${
        themeMode === 'light'
          ? 'bg-zinc-100 text-zinc-900'
          : 'bg-[#000000] text-zinc-100'
      }`}
    >
      {/* Sticky Top Navigation Bar */}
      <div className="sticky top-0 z-40">
        <TopBar
          presets={GLASS_PRESETS}
          activePresetId={activePresetId}
          themeMode={themeMode}
          onToggleTheme={() =>
            setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'))
          }
          onSelectPreset={handleSelectPreset}
          onOpenComponentsModal={() => scrollToSection('components')}
          onOpenGuide={() => setShowGuidePage(true)}
          onOpenCodeModal={() => setIsCodeModalOpen(true)}
          onDownloadAuditCard={handleDownloadAuditCard}
        />
      </div>

      {/* Hero Section */}
      <HeroSection
        onJumpToLab={() => scrollToSection('lab')}
        onJumpToDocs={() => scrollToSection('components')}
      />

      {/* Interactive Liquid Glass Workbench Section */}
      <section
        id="lab"
        className="scroll-mt-14 h-auto lg:h-[84vh] lg:min-h-[680px] lg:max-h-[920px] flex flex-col lg:flex-row border-b border-zinc-900 overflow-visible lg:overflow-hidden"
      >
        <WorkbenchStage
        themeMode={themeMode}
          wallpapers={wallpapers}
          activeWallpaper={activeWallpaper}
          onSelectWallpaper={setActiveWallpaper}
          onUploadWallpaper={handleUploadWallpaper}
          settings={settings}
          baselineSettings={baselineSettings}
          a11y={a11y}
          metrics={metrics}
          activeComponent={activeComponent}
          onSelectComponent={setActiveComponent}
          onAutoFix={handleAutoFix}
          includeScrollingText={includeScrollingText}
          onToggleScrollingText={setIncludeScrollingText}
          scrollOffset={scrollOffset}
          onScrollOffsetChange={setScrollOffset}
          onRegionChange={setSampleRegion}
        />

        <ControlsSidebar
        themeMode={themeMode}
          settings={settings}
          a11y={a11y}
          onChangeSettings={handleChangeSettings}
          onChangeA11y={handleChangeA11y}
        />
      </section>

      {/* Detailed On-Page Documentation Section */}
      <ComponentsShowcase
        onTryComponent={(comp) => {
          setActiveComponent(comp);
          scrollToSection('lab');
        }}
        onJumpToLab={() => scrollToSection('lab')}
      />

      {/* Product Footer */}
      <Footer
        onJumpToTop={scrollToTop}
        onJumpToLab={() => scrollToSection('lab')}
        onJumpToDocs={() => scrollToSection('components')}
        onOpenCodeModal={() => setIsCodeModalOpen(true)}
        
      />

      <CodeExportModal
        isOpen={isCodeModalOpen}
        settings={settings}
        onClose={() => setIsCodeModalOpen(false)}
      />
    </div>
  );
}

export default App;