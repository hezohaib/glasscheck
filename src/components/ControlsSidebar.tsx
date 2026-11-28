import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Moon, Sun } from 'lucide-react';
import type {
  AccessibilityOverrides,
  FontWeightOption,
  GlassPreset,
  GlassSettings,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';

type PresetId = GlassPreset['id'];

type PuppertinoWindow = Window & {
  PuppertinoSliders?: { syncAll: () => void };
  PuppertinoLiquidGlass?: { enhance: (root?: ParentNode | null) => void };
};

interface ControlsSidebarProps {
  presets: GlassPreset[];
  activePresetId: PresetId | null;
  onSelectPreset: (preset: GlassPreset | null) => void;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  onChangeSettings: (patch: Partial<GlassSettings>) => void;
  onChangeA11y: (patch: Partial<AccessibilityOverrides>) => void;
  onCommitSampling: () => void;
}

const MOBILE_TABS = [
  { id: 'presets', label: 'Presets' },
  { id: 'physics', label: 'Physics' },
  { id: 'accessibility', label: 'Accessibility' },
] as const;

type MobileTab = (typeof MOBILE_TABS)[number]['id'];

const PRESET_LABELS: Record<string, string> = {
  'liquid-clear': 'Liquid Clear',
  'balanced-frosted': 'Balanced Frosted',
  'aaa-obsidian': 'Obsidian High-Contrast',
  'solar-light': 'Daylight Frost',
};

const TINT_SWATCHES = ['#000000', '#121214', '#18181b', '#f4f4f5', '#ffffff'];
const TEXT_SWATCHES = ['#ffffff', '#fafafa', '#a1a1aa', '#18181b', '#000000'];
const FONT_WEIGHTS: Array<{ label: string; value: FontWeightOption }> = [
  { label: 'Regular', value: 400 },
  { label: 'Medium', value: 500 },
  { label: 'SemiBold', value: 600 },
  { label: 'Bold', value: 700 },
];

const HEX_PATTERN = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function ControlsSidebar({
  presets,
  activePresetId,
  onSelectPreset,
  settings,
  a11y,
  onChangeSettings,
  onChangeA11y,
  onCommitSampling,
}: ControlsSidebarProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>('physics');
  const sidebarRef = useRef<HTMLElement | null>(null);
  const [tintDraft, setTintDraft] = useState({
    value: settings.tintColor,
    source: settings.tintColor,
  });
  const [textDraft, setTextDraft] = useState({
    value: settings.textColor,
    source: settings.textColor,
  });

  const tintInputValue =
    tintDraft.source === settings.tintColor
      ? tintDraft.value
      : settings.tintColor;
  const textInputValue =
    textDraft.source === settings.textColor
      ? textDraft.value
      : settings.textColor;

  useEffect(() => {
    let disposed = false;

    const loadPuppertino = async () => {
      const puppertinoWindow = window as PuppertinoWindow;

      if (!puppertinoWindow.PuppertinoSliders) {
        await import('@codedgar/puppertino/js/sliders.js');
      }
      if (!puppertinoWindow.PuppertinoLiquidGlass) {
        await import('@codedgar/puppertino/js/liquid_glass.js');
      }
      if (disposed) return;

      // Slider lenses use delegated pointer listeners, so sliders revealed
      // later (e.g. the mobile Physics tab) work without extra setup. Re-sync
      // fills and re-scan any controls added after the scripts first loaded.
      puppertinoWindow.PuppertinoSliders?.syncAll();
      puppertinoWindow.PuppertinoLiquidGlass?.enhance(
        sidebarRef.current ?? document
      );
    };

    void loadPuppertino().catch(() => {});
    return () => {
      disposed = true;
    };
  }, [mobileTab]);

  const innerRadius = getConcentricInnerRadius(
    settings.outerRadius,
    settings.padding
  );

  const commitHex = (raw: string, key: 'tintColor' | 'textColor') => {
    const normalized = raw.trim().startsWith('#')
      ? raw.trim()
      : `#${raw.trim()}`;
    if (HEX_PATTERN.test(normalized)) {
      onChangeSettings({ [key]: normalized.toLowerCase() });
    } else if (key === 'tintColor') {
      setTintDraft({ value: settings.tintColor, source: settings.tintColor });
    } else {
      setTextDraft({ value: settings.textColor, source: settings.textColor });
    }
  };

  const visibility = (tab: MobileTab) =>
    mobileTab === tab ? 'block' : 'hidden lg:block';

  return (
    <aside
      ref={sidebarRef}
      className="p-dark-mode w-full shrink-0 overflow-x-hidden overflow-y-auto overscroll-x-none border-t border-white/[0.08] bg-[#111113] text-zinc-100 lg:w-[320px] lg:border-t-0 lg:border-l"
    >
      {/* Mobile-only inspector tabs */}
      <div className="border-b border-white/[0.08] bg-[#111113] px-4 py-2.5 lg:hidden">
        <MobileTabSegmented value={mobileTab} onChange={setMobileTab} />
      </div>

      <div className="space-y-0 px-4 pt-3.5 pb-6 lg:p-4">
        {/* Presets */}
        <div className={visibility('presets')}>
          <section className="space-y-3 lg:space-y-0">
            <SectionLabel className="lg:mb-3.5">Presets</SectionLabel>
            <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.05]">
              {presets.map((preset, index) => (
                <Fragment key={preset.id}>
                  <ToggleRow
                    compact
                    label={PRESET_LABELS[preset.id] ?? preset.name}
                    description={preset.badge}
                    checked={preset.id === activePresetId}
                    onChange={(next) => onSelectPreset(next ? preset : null)}
                  />
                  {index < presets.length - 1 && (
                    <div className="mx-3.5 h-px bg-white/[0.08]" />
                  )}
                </Fragment>
              ))}
            </div>
          </section>
          <Divider className="mt-5 mb-4 lg:hidden" />
        </div>

        {/* Glass Physics + preserved typography/radius controls */}
        <div
          className={`${visibility('physics')} lg:mt-6 lg:pt-6 lg:border-t lg:border-white/[0.08]`}
        >
          <section className="space-y-5 lg:space-y-0 lg:[&>*:nth-child(n+3)]:mt-4">
            <SectionLabel className="lg:mb-3.5">Glass Physics</SectionLabel>

            <SliderRow
              label="Backdrop Blur"
              value={settings.blur}
              min={0}
              max={40}
              step={1}
              unit="px"
              onChange={(blur) => onChangeSettings({ blur })}
              onCommit={onCommitSampling}
            />

            <SliderRow
              label="Tint Opacity"
              value={Math.round(settings.tintOpacity * 100)}
              min={0}
              max={95}
              step={1}
              unit="%"
              onChange={(pct) => onChangeSettings({ tintOpacity: pct / 100 })}
              onCommit={onCommitSampling}
            />

            <SliderRow
              label="Backdrop Saturation"
              value={settings.saturation}
              min={100}
              max={200}
              step={5}
              unit="%"
              onChange={(saturation) => onChangeSettings({ saturation })}
              onCommit={onCommitSampling}
            />

            <SliderRow
              label="Specular Edge Glow"
              value={Math.round(settings.borderOpacity * 100)}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(pct) => onChangeSettings({ borderOpacity: pct / 100 })}
              onCommit={onCommitSampling}
            />

            <GlassTintWell
              value={settings.tintColor}
              inputValue={tintInputValue}
              onInputChange={(value) =>
                setTintDraft({ value, source: settings.tintColor })
              }
              onCommit={() => commitHex(tintInputValue, 'tintColor')}
              onChangeColor={(hex) => onChangeSettings({ tintColor: hex })}
            />
          </section>

          <Divider className="mt-5 mb-4 lg:hidden" />

          {/* Advanced controls retained without changing their math or callbacks */}
          <details
            open
            className="group lg:mt-1 lg:border-t lg:border-white/[0.08] lg:pt-6"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 [&::-webkit-details-marker]:hidden">
              Typography &amp; Geometry
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>

            <div className="mt-4 space-y-5 lg:space-y-4">
              {/* Foreground Text */}
              <section className="space-y-3">
                <SectionLabel>Foreground Text</SectionLabel>

                <div className="relative rounded-2xl bg-[#2C2C2E] p-3 ring-1 ring-white/[0.06]">
                  <TextColorWell
                    value={settings.textColor}
                    inputValue={textInputValue}
                    onInputChange={(value) =>
                      setTextDraft({ value, source: settings.textColor })
                    }
                    onCommit={() => commitHex(textInputValue, 'textColor')}
                    onChangeColor={(hex) => onChangeSettings({ textColor: hex })}
                  />

                  <div className="my-3 h-px bg-white/[0.08]" />

                  <SliderRow
                    label="Font Size"
                    value={settings.fontSize}
                    min={13}
                    max={24}
                    step={1}
                    unit="px"
                    onChange={(fontSize) => onChangeSettings({ fontSize })}
                    onCommit={onCommitSampling}
                  />

                  <div className="my-3 h-px bg-white/[0.08]" />

                  <FontWeightSegmented
                    value={settings.fontWeight}
                    onChange={(fontWeight) => onChangeSettings({ fontWeight })}
                  />
                </div>
              </section>

              <Divider className="mt-5 mb-4 lg:mt-4 lg:mb-4" />

              {/* Concentric Radius */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <SectionLabel>Concentric Radius</SectionLabel>
                  <span className="rounded-md border border-white/[0.08] bg-[#18181B] px-2 py-0.5 font-mono text-[11px] tabular-nums text-zinc-300">
                    Inner: {innerRadius}px
                  </span>
                </div>

                <SliderRow
                  label="Outer Radius"
                  value={settings.outerRadius}
                  min={8}
                  max={40}
                  step={1}
                  unit="px"
                  onChange={(outerRadius) => onChangeSettings({ outerRadius })}
                  onCommit={onCommitSampling}
                />

                <SliderRow
                  label="Container Padding"
                  value={settings.padding}
                  min={8}
                  max={32}
                  step={1}
                  unit="px"
                  onChange={(padding) => onChangeSettings({ padding })}
                  onCommit={onCommitSampling}
                />
              </section>
            </div>
          </details>

          <Divider className="mt-5 mb-4 lg:hidden" />
        </div>

        {/* macOS Accessibility */}
        <div
          className={`${visibility('accessibility')} lg:mt-6 lg:border-t lg:border-white/[0.08] lg:pt-6`}
        >
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <SectionLabel>macOS Accessibility</SectionLabel>
              <button
                type="button"
                onClick={() => {
                  const nextScheme =
                    a11y.colorScheme === 'dark' ? 'light' : 'dark';
                  onChangeA11y({ colorScheme: nextScheme });
                  onChangeSettings({
                    textColor: nextScheme === 'light' ? '#000000' : '#fafafa',
                  });
                }}
                className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#18181B] px-2 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:bg-[#202024]"
              >
                {a11y.colorScheme === 'dark' ? (
                  <>
                    <Moon className="h-3 w-3" />
                    <span>Dark Mode</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3 w-3" />
                    <span>Light Mode</span>
                  </>
                )}
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl bg-[#1C1C1E] ring-1 ring-white/[0.05]">
              <ToggleRow
                label="Reduce Transparency"
                description="Simulates solid fallback backdrop"
                checked={a11y.reduceTransparency}
                onChange={(checked) =>
                  onChangeA11y({ reduceTransparency: checked })
                }
              />
              <div className="mx-3.5 h-px bg-white/[0.08]" />
              <ToggleRow
                label="Increase Contrast"
                description="Boosts tint opacity & border edge"
                checked={a11y.increaseContrast}
                onChange={(checked) => onChangeA11y({ increaseContrast: checked })}
              />
            </div>
          </section>
        </div>
      </div>
    </aside>
  );
}

function SectionLabel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`text-[11px] font-semibold uppercase tracking-wider text-zinc-400 ${className}`}
    >
      {children}
    </h2>
  );
}

function Divider({ className = '' }: { className?: string }) {
  return <div className={`h-px bg-white/[0.08] ${className}`} />;
}

interface GlassTintWellProps {
  value: string;
  inputValue: string;
  onInputChange: (value: string) => void;
  onCommit: () => void;
  onChangeColor: (hex: string) => void;
}

function tintIsLight(hex: string) {
  const raw = hex.replace('#', '');
  const full = raw.length === 3
    ? raw.split('').map((char) => char + char).join('')
    : raw;
  if (full.length !== 6) return false;
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return false;

  const channel = (shift: number) => {
    const component = ((parsed >> shift) & 0xff) / 255;
    return component <= 0.04045
      ? component / 12.92
      : ((component + 0.055) / 1.055) ** 2.4;
  };
  const luminance =
    0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
  return luminance > 0.42;
}

function GlassTintWell({
  value,
  inputValue,
  onInputChange,
  onCommit,
  onChangeColor,
}: GlassTintWellProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([]);
  const tintColorInputRef = useRef<HTMLInputElement | null>(null);
  const [indicatorX, setIndicatorX] = useState<number | null>(null);

  const presetIndex = TINT_SWATCHES.findIndex(
    (hex) => hex.toLowerCase() === value.toLowerCase()
  );
  const activeIndex = presetIndex === -1 ? TINT_SWATCHES.length : presetIndex;
  const customActive = presetIndex === -1;

  // Anchor the native picker at the card's left edge so Chromium/Brave on
  // Linux opens it fully inside the viewport instead of clipping on the right.
  const openTintPicker = () => {
    // Mobile taps hit the native input layered over the swatch; never fall
    // back to programmatic click/showPicker below the desktop breakpoint.
    if (window.matchMedia?.('(min-width: 1024px)').matches === false) return;
    const input = tintColorInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
      input.click();
    } catch {
      input.click();
    }
  };

  useEffect(() => {
    const measure = () => {
      const grid = gridRef.current;
      const slot = slotRefs.current[activeIndex];
      if (!grid || !slot) return;
      const gridRect = grid.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const centerX = slotRect.left - gridRect.left + slotRect.width / 2;
      setIndicatorX(centerX - 6);
    };

    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    if (gridRef.current) observer.observe(gridRef.current);
    slotRefs.current.forEach((slot) => {
      if (slot) observer.observe(slot);
    });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex]);

  return (
    <div className="pt-4 lg:pt-1 lg:pb-5">
      <div className="relative rounded-2xl bg-[#2C2C2E] p-3 pb-4 ring-1 ring-white/[0.06]">
        <input
          ref={tintColorInputRef}
          type="color"
          value={value}
          onChange={(event) => onChangeColor(event.currentTarget.value)}
          onInput={(event) => onChangeColor(event.currentTarget.value)}
          aria-label="Custom glass tint color picker"
          aria-hidden="true"
          tabIndex={-1}
          style={{
            position: 'absolute',
            left: 0,
            bottom: 0,
            width: '1px',
            height: '1px',
            opacity: 0,
            pointerEvents: 'none',
          }}
        />
        <div className="mb-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="text-zinc-200">Glass Tint</span>
          <input
            type="text"
            value={inputValue}
            maxLength={7}
            aria-label="Glass tint hex value"
            onChange={(event) => onInputChange(event.target.value)}
            onBlur={onCommit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onCommit();
            }}
            className="w-20 rounded-md border border-white/[0.06] bg-black/20 px-2 py-0.5 text-right font-mono text-[11px] uppercase tabular-nums text-zinc-200 focus:border-white/20 focus:outline-none"
          />
        </div>

        <div ref={gridRef} className="relative grid grid-cols-6 gap-2 w-full">
          {TINT_SWATCHES.map((hex, index) => {
            const selected = presetIndex === index;
            return (
              <button
                key={hex}
                ref={(node) => {
                  slotRefs.current[index] = node;
                }}
                type="button"
                onClick={() => onChangeColor(hex)}
                aria-label={`Set tint color ${hex}`}
                aria-pressed={selected}
                className={`gc-color-swatch relative z-10 aspect-square w-full min-w-0 rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] motion-reduce:transition-none ${
                  selected ? 'scale-[1.04]' : ''
                }`}
                style={{ backgroundColor: hex }}
              >
                <span
                  aria-hidden="true"
                  className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 motion-reduce:transition-none ${
                    selected ? 'scale-100' : 'scale-0'
                  }`}
                  style={{ backgroundColor: tintIsLight(hex) ? '#111113' : '#FFFFFF' }}
                />
              </button>
            );
          })}

          <div
            ref={(node) => {
              slotRefs.current[TINT_SWATCHES.length] = node;
            }}
            className={`group relative z-10 aspect-square w-full min-w-0 ${
              customActive ? 'scale-[1.04]' : ''
            }`}
          >
            <button
              type="button"
              onClick={openTintPicker}
              aria-label="Custom glass tint color"
              className="relative z-10 h-full w-full cursor-pointer overflow-hidden rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] group-active:scale-[0.94] motion-reduce:transition-none"
            >
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[8px]"
                style={{
                  background:
                    'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
                }}
              />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 top-1/2 h-1/2 w-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[5px] shadow-[0_1px_3px_rgba(0,0,0,0.55)] transition-transform duration-150 motion-reduce:transition-none ${
                  customActive ? 'scale-100' : 'scale-0'
                }`}
                style={{ backgroundColor: value }}
              />
            </button>
            <input
              type="color"
              value={value}
              onChange={(event) => onChangeColor(event.currentTarget.value)}
              onInput={(event) => onChangeColor(event.currentTarget.value)}
              aria-label="Custom glass tint color picker"
              className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0 lg:hidden"
            />
          </div>
        </div>

        <div className="relative mt-2 h-[3px] w-full" aria-hidden="true">
          <div
            className="absolute left-0 top-0 h-[3px] w-3 rounded-full bg-[var(--p-sys-green,#30D158)] shadow-[0_0_6px_rgba(48,209,88,0.55)] transition-transform duration-300 ease-[cubic-bezier(0.22,1.28,0.36,1)] motion-reduce:transition-none"
            style={{
              opacity: indicatorX === null ? 0 : 1,
              transform: `translateX(${indicatorX ?? 0}px)`,
            }}
          />
        </div>
      </div>
    </div>
  );
}

interface TextColorWellProps {
  value: string;
  inputValue: string;
  onInputChange: (value: string) => void;
  onCommit: () => void;
  onChangeColor: (hex: string) => void;
}

function TextColorWell({
  value,
  inputValue,
  onInputChange,
  onCommit,
  onChangeColor,
}: TextColorWellProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([]);
  const textColorInputRef = useRef<HTMLInputElement | null>(null);
  const [indicatorX, setIndicatorX] = useState<number | null>(null);

  const presetIndex = TEXT_SWATCHES.findIndex(
    (hex) => hex.toLowerCase() === value.toLowerCase()
  );
  const activeIndex = presetIndex === -1 ? TEXT_SWATCHES.length : presetIndex;
  const customActive = presetIndex === -1;

  // Keep the native picker away from the right edge of the viewport.
  const openTextPicker = () => {
    // Mobile taps hit the native input layered over the swatch; never fall
    // back to programmatic click/showPicker below the desktop breakpoint.
    if (window.matchMedia?.('(min-width: 1024px)').matches === false) return;
    const input = textColorInputRef.current;
    if (!input) return;
    try {
      if (typeof input.showPicker === 'function') {
        input.showPicker();
        return;
      }
      input.click();
    } catch {
      input.click();
    }
  };

  useEffect(() => {
    const measure = () => {
      const grid = gridRef.current;
      const slot = slotRefs.current[activeIndex];
      if (!grid || !slot) return;
      const gridRect = grid.getBoundingClientRect();
      const slotRect = slot.getBoundingClientRect();
      const centerX = slotRect.left - gridRect.left + slotRect.width / 2;
      setIndicatorX(centerX - 6);
    };

    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    if (gridRef.current) observer.observe(gridRef.current);
    slotRefs.current.forEach((slot) => {
      if (slot) observer.observe(slot);
    });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex]);

  return (
    <div>
      <input
        ref={textColorInputRef}
        type="color"
        value={value}
        onChange={(event) => onChangeColor(event.currentTarget.value)}
        onInput={(event) => onChangeColor(event.currentTarget.value)}
        aria-label="Custom text color picker"
        aria-hidden="true"
        tabIndex={-1}
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      <div className="mb-2.5 flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-200">Text Color</span>
        <input
          type="text"
          value={inputValue}
          maxLength={7}
          aria-label="Text color hex value"
          onChange={(event) => onInputChange(event.target.value)}
          onBlur={onCommit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onCommit();
          }}
          className="w-20 rounded-md border border-white/[0.06] bg-black/20 px-2 py-0.5 text-right font-mono text-[11px] uppercase tabular-nums text-zinc-200 focus:border-white/20 focus:outline-none"
        />
      </div>

      <div ref={gridRef} className="relative grid grid-cols-6 gap-2 w-full">
        {TEXT_SWATCHES.map((hex, index) => {
          const selected = presetIndex === index;
          return (
            <button
              key={hex}
              ref={(node) => {
                slotRefs.current[index] = node;
              }}
              type="button"
              onClick={() => onChangeColor(hex)}
              aria-label={`Set text color ${hex}`}
              aria-pressed={selected}
              className={`gc-color-swatch relative z-10 aspect-square w-full min-w-0 rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] motion-reduce:transition-none ${
                selected ? 'scale-[1.04]' : ''
              }`}
              style={{ backgroundColor: hex }}
            >
              <span
                aria-hidden="true"
                className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-150 motion-reduce:transition-none ${
                  selected ? 'scale-100' : 'scale-0'
                }`}
                style={{ backgroundColor: tintIsLight(hex) ? '#111113' : '#FFFFFF' }}
              />
            </button>
          );
        })}

        <div
          ref={(node) => {
            slotRefs.current[TEXT_SWATCHES.length] = node;
          }}
          className={`group relative z-10 aspect-square w-full min-w-0 ${
            customActive ? 'scale-[1.04]' : ''
          }`}
        >
          <button
            type="button"
            onClick={openTextPicker}
            aria-label="Custom text color"
            className="relative z-10 h-full w-full cursor-pointer overflow-hidden rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] group-active:scale-[0.94] motion-reduce:transition-none"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[8px]"
              style={{
                background:
                  'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
              }}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 top-1/2 h-1/2 w-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[5px] shadow-[0_1px_3px_rgba(0,0,0,0.55)] transition-transform duration-150 motion-reduce:transition-none ${
                customActive ? 'scale-100' : 'scale-0'
              }`}
              style={{ backgroundColor: value }}
            />
          </button>
          <input
            type="color"
            value={value}
            onChange={(event) => onChangeColor(event.currentTarget.value)}
            onInput={(event) => onChangeColor(event.currentTarget.value)}
            aria-label="Custom text color picker"
            className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0 lg:hidden"
          />
        </div>
      </div>

      <div className="relative mt-2 h-[3px] w-full" aria-hidden="true">
        <div
          className="absolute left-0 top-0 h-[3px] w-3 rounded-full bg-[var(--p-sys-green,#30D158)] shadow-[0_0_6px_rgba(48,209,88,0.55)] transition-transform duration-300 ease-[cubic-bezier(0.22,1.28,0.36,1)] motion-reduce:transition-none"
          style={{
            opacity: indicatorX === null ? 0 : 1,
            transform: `translateX(${indicatorX ?? 0}px)`,
          }}
        />
      </div>
    </div>
  );
}

function MobileTabSegmented({
  value,
  onChange,
}: {
  value: MobileTab;
  onChange: (value: MobileTab) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [frame, setFrame] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const activeIndex = Math.max(
    0,
    MOBILE_TABS.findIndex((tab) => tab.id === value)
  );

  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const option = optionRefs.current[activeIndex];
      if (!track || !option) return;
      const trackRect = track.getBoundingClientRect();
      const optionRect = option.getBoundingClientRect();
      setFrame({
        x: optionRect.left - trackRect.left,
        y: optionRect.top - trackRect.top,
        width: optionRect.width,
        height: optionRect.height,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    optionRefs.current.forEach((option) => {
      if (option) observer.observe(option);
    });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex]);

  return (
    <div
      ref={trackRef}
      className="relative grid grid-cols-3 rounded-xl bg-black/35 p-1"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 rounded-[9px] bg-[#3A3A3C] shadow-[0_1px_3px_rgba(0,0,0,0.4)] transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1.28,0.36,1)] motion-reduce:transition-none"
        style={{
          width: frame?.width ?? 0,
          height: frame?.height ?? 0,
          opacity: frame ? 1 : 0,
          transform: `translate(${frame?.x ?? 0}px, ${frame?.y ?? 0}px)`,
        }}
      />
      {MOBILE_TABS.map((tab, index) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(node) => {
              optionRefs.current[index] = node;
            }}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative z-10 py-1.5 text-[11px] font-medium ${
              active ? 'text-[#0A84FF]' : 'text-white'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function FontWeightSegmented({
  value,
  onChange,
}: {
  value: FontWeightOption;
  onChange: (value: FontWeightOption) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [frame, setFrame] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const activeIndex = Math.max(
    0,
    FONT_WEIGHTS.findIndex((fw) => fw.value === value)
  );

  useEffect(() => {
    const measure = () => {
      const track = trackRef.current;
      const option = optionRefs.current[activeIndex];
      if (!track || !option) return;
      const trackRect = track.getBoundingClientRect();
      const optionRect = option.getBoundingClientRect();
      setFrame({
        x: optionRect.left - trackRect.left,
        y: optionRect.top - trackRect.top,
        width: optionRect.width,
        height: optionRect.height,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    optionRefs.current.forEach((option) => {
      if (option) observer.observe(option);
    });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [activeIndex]);

  return (
    <div className="space-y-1.5">
      <span className="block text-xs text-zinc-300">Font Weight</span>
      <div
        ref={trackRef}
        className="relative grid grid-cols-4 rounded-xl bg-black/35 p-1"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 rounded-[9px] bg-[#3A3A3C] shadow-[0_1px_3px_rgba(0,0,0,0.4)] transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1.28,0.36,1)] motion-reduce:transition-none"
          style={{
            width: frame?.width ?? 0,
            height: frame?.height ?? 0,
            opacity: frame ? 1 : 0,
            transform: `translate(${frame?.x ?? 0}px, ${frame?.y ?? 0}px)`,
          }}
        />
        {FONT_WEIGHTS.map((fw, index) => (
          <button
            key={fw.value}
            ref={(node) => {
              optionRefs.current[index] = node;
            }}
            type="button"
            onClick={() => onChange(fw.value)}
            className={`relative z-10 py-1 text-[11px] font-medium ${
              fw.value === value ? 'text-[#0A84FF]' : 'text-white'
            }`}
          >
            {fw.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
  onCommit: () => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  onCommit,
}: SliderRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const percent = ((value - min) / (max - min)) * 100;

  // Native `change` fires once on commit; React's onChange fires per input tick.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const handleCommitChange = () => onCommit();
    el.addEventListener('change', handleCommitChange);
    return () => el.removeEventListener('change', handleCommitChange);
  }, [onCommit]);

  return (
    <div className="gc-pp-slider-row touch-none select-none space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-zinc-400">
          {value}
          {unit}
        </span>
      </div>
      <input
        ref={inputRef}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onPointerCancel={onCommit}
        onTouchEnd={onCommit}
        onKeyUp={onCommit}
        onBlur={onCommit}
        style={
          {
            '--p-slider-fill': `${percent}%`,
          } as React.CSSProperties
        }
        data-p-lens="clear"
        className="p-sys-green p-slider w-full"
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  compact?: boolean;
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
  compact = false,
}: ToggleRowProps) {
  const inputId = useId();

  return (
    <div
      className={`flex w-full items-center justify-between gap-3 px-3.5 text-left ${compact ? 'py-2' : 'py-2.5'}`}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest('label')) return;
        onChange(!checked);
      }}
    >
      <label htmlFor={inputId} className="min-w-0 flex-1 cursor-pointer">
        <span className="block text-[13px] font-medium text-zinc-100">
          {label}
        </span>
        <span className="mt-0.5 block text-[11px] leading-snug text-zinc-400">
          {description}
        </span>
      </label>
      <label className="gc-a11y-switch p-switch p-sys-green shrink-0" data-p-lens="clear">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-label={label}
        />
        <span />
      </label>
    </div>
  );
}
