import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { Moon, Sun } from 'lucide-react';
import { ColorPickerPopover } from './ColorPickerPopover';
import type {
  AccessibilityOverrides,
  FontWeightOption,
  GlassPreset,
  GlassSettings,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';
import { applyGlassVars } from '../utils/liveGlassVars';

type PresetId = GlassPreset['id'];
type PickerId = 'tint' | 'text';

type PuppertinoWindow = Window & {
  PuppertinoSliders?: { syncAll: () => void };
  PuppertinoLiquidGlass?: { enhance: (root?: ParentNode | null) => void };
};

interface ControlsSidebarProps {
  /** Stage node that owns the --gc-* variables the preview reads. */
  stageRef: RefObject<HTMLDivElement | null>;
  presets: GlassPreset[];
  activePresetId: PresetId | null;
  onSelectPreset: (preset: GlassPreset | null) => void;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  /** Incremented on preset/auto-fix transitions to force a one-shot DOM sync. */
  externalSyncToken: number;
  onChangeSettings: (patch: Partial<GlassSettings>) => void;
  /** Text Color-only update; never touches glass state, presets or scheme. */
  onChangeTextColor: (textColor: string) => void;
  onSliderChange: (patch: Partial<GlassSettings>) => void;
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

// Stable transforms keep the zero-rerender slider rows memoized. Container
// Padding rounds to whole pixels; Font Size has its own sub-pixel row so the
// thumb can glide while the readout and state stay on exact integer steps.
const identityValue = (value: number) => value;
const roundWholeValue = (value: number) => Math.round(value);

export function ControlsSidebar({
  stageRef,
  presets,
  activePresetId,
  onSelectPreset,
  settings,
  a11y,
  externalSyncToken,
  onChangeSettings,
  onChangeTextColor,
  onSliderChange,
  onChangeA11y,
  onCommitSampling,
}: ControlsSidebarProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>('physics');
  // Only one custom color popover can be open at a time.
  const [openPicker, setOpenPicker] = useState<PickerId | null>(null);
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
  const innerRadiusRef = useRef<HTMLSpanElement | null>(null);

  // Latest values for imperative drag writes. React commits catch up on a
  // light throttle, but the visual update must never wait for a render.
  const liveSettingsRef = useRef(settings);
  const a11yRef = useRef(a11y);
  useEffect(() => {
    liveSettingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    a11yRef.current = a11y;
  }, [a11y]);

  const applyLiveSetting = useCallback(
    (patch: Partial<GlassSettings>) => {
      liveSettingsRef.current = { ...liveSettingsRef.current, ...patch };
      const stage = stageRef.current;
      if (!stage) return;
      applyGlassVars(stage, liveSettingsRef.current, a11yRef.current);

      if ('outerRadius' in patch || 'padding' in patch) {
        const nextInner = getConcentricInnerRadius(
          liveSettingsRef.current.outerRadius,
          liveSettingsRef.current.padding
        );
        const node = innerRadiusRef.current?.firstChild;
        if (node) node.nodeValue = `${nextInner}px`;
      }
    },
    [stageRef]
  );

  // One-shot sync for discrete transitions (preset on/off, auto-fix, undo).
  // Drag ticks keep their own rAF path; this only fires when the container
  // signals that React state just changed outside a drag.
  const lastSyncTokenRef = useRef(externalSyncToken);
  useEffect(() => {
    if (lastSyncTokenRef.current === externalSyncToken) return;
    lastSyncTokenRef.current = externalSyncToken;

    const stage = stageRef.current;
    if (stage) applyGlassVars(stage, settings, a11y);

    const root = sidebarRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLInputElement>('input[type="range"]').forEach((input) => {
      paintSliderFill(
        input,
        Number(input.value),
        Number(input.min),
        Number(input.max)
      );
    });
  }, [externalSyncToken, settings, a11y, stageRef]);

  const liveBlur = useCallback(
    (v: number) => applyLiveSetting({ blur: v }),
    [applyLiveSetting]
  );
  const liveTintOpacity = useCallback(
    (v: number) => applyLiveSetting({ tintOpacity: v / 100 }),
    [applyLiveSetting]
  );
  const liveSaturation = useCallback(
    (v: number) => applyLiveSetting({ saturation: v }),
    [applyLiveSetting]
  );
  const liveBorderOpacity = useCallback(
    (v: number) => applyLiveSetting({ borderOpacity: v / 100 }),
    [applyLiveSetting]
  );
  const liveFontSize = useCallback(
    (v: number) => applyLiveSetting({ fontSize: v }),
    [applyLiveSetting]
  );
  const liveOuterRadius = useCallback(
    (v: number) => applyLiveSetting({ outerRadius: v }),
    [applyLiveSetting]
  );
  const livePadding = useCallback(
    (v: number) => applyLiveSetting({ padding: v }),
    [applyLiveSetting]
  );

  // Stable identities keep memoized sibling rows out of the drag path: only
  // the row whose value actually changed has to re-render.
  const setBlur = useCallback(
    (blur: number) => onSliderChange({ blur }),
    [onSliderChange]
  );
  const setTintOpacity = useCallback(
    (pct: number) => onSliderChange({ tintOpacity: pct / 100 }),
    [onSliderChange]
  );
  const setSaturation = useCallback(
    (saturation: number) => onSliderChange({ saturation }),
    [onSliderChange]
  );
  const setBorderOpacity = useCallback(
    (pct: number) => onSliderChange({ borderOpacity: pct / 100 }),
    [onSliderChange]
  );
  const setFontSize = useCallback(
    (fontSize: number) => onSliderChange({ fontSize }),
    [onSliderChange]
  );
  const setOuterRadius = useCallback(
    (outerRadius: number) => onSliderChange({ outerRadius }),
    [onSliderChange]
  );
  const setPadding = useCallback(
    (padding: number) => onSliderChange({ padding }),
    [onSliderChange]
  );

  // Glass Tint is a surface color, so paint --gc-tint-rgb on the stage in the
  // same tick as the state update. Swatches and the custom picker both go
  // through here, on desktop and mobile, with no render wait or white fill.
  const handleTintColor = useCallback(
    (tintColor: string) => {
      applyLiveSetting({ tintColor });
      onChangeSettings({ tintColor });
    },
    [applyLiveSetting, onChangeSettings]
  );

  const commitHex = (
    raw: string,
    key: 'tintColor' | 'textColor',
    commit: (hex: string) => void
  ) => {
    const normalized = raw.trim().startsWith('#')
      ? raw.trim()
      : `#${raw.trim()}`;
    if (HEX_PATTERN.test(normalized)) {
      commit(normalized.toLowerCase());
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
      style={{ contain: 'layout style' }}
      className="p-dark-mode w-full shrink-0 overflow-x-hidden overflow-y-auto overscroll-x-none border-t border-white/[0.08] bg-[#111113] text-zinc-100 lg:w-[320px] lg:border-t-0 lg:border-l lg:pt-4"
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
              onChange={setBlur}
              onLiveValue={liveBlur}
              onCommit={onCommitSampling}
            />

            <SliderRow
              label="Tint Opacity"
              value={Math.round(settings.tintOpacity * 100)}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={setTintOpacity}
              onLiveValue={liveTintOpacity}
              onCommit={onCommitSampling}
            />

            <JitterFreeSliderRow
              label="Backdrop Saturation"
              value={settings.saturation}
              min={100}
              max={200}
              step={1}
              unit="%"
              onLiveValue={liveSaturation}
              onCommitValue={setSaturation}
              onCommit={onCommitSampling}
            />

            <SliderRow
              label="Specular Edge Glow"
              value={Math.round(settings.borderOpacity * 100)}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={setBorderOpacity}
              onLiveValue={liveBorderOpacity}
              onCommit={onCommitSampling}
            />

            <GlassTintWell
              value={settings.tintColor}
              inputValue={tintInputValue}
              onInputChange={(value) =>
                setTintDraft({ value, source: settings.tintColor })
              }
              onCommit={() => commitHex(tintInputValue, 'tintColor', handleTintColor)}
              onChangeColor={handleTintColor}
              isOpen={openPicker === 'tint'}
              onOpenPickerChange={setOpenPicker}
            />
          </section>

          <Divider className="mt-5 mb-4 lg:hidden" />

          {/* Typography and concentric geometry controls */}
          <div className="space-y-5 lg:mt-1 lg:space-y-4 lg:border-t lg:border-white/[0.08] lg:pt-6">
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
                  onCommit={() =>
                    commitHex(textInputValue, 'textColor', onChangeTextColor)
                  }
                  onChangeColor={onChangeTextColor}
                  isOpen={openPicker === 'text'}
                  onOpenPickerChange={setOpenPicker}
                />

                <div className="my-3 h-px bg-white/[0.08]" />

                <FontSizeSliderRow
                  value={settings.fontSize}
                  min={13}
                  max={24}
                  unit="px"
                  stageRef={stageRef}
                  onLiveValue={liveFontSize}
                  onCommitValue={setFontSize}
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
                <span className="font-mono text-[11px] tabular-nums text-white/60">
                  Inner:{' '}
                  <span ref={innerRadiusRef}>{`${innerRadius}px`}</span>
                </span>
              </div>

              <SliderRow
                label="Outer Radius"
                value={settings.outerRadius}
                min={8}
                max={40}
                step={1}
                unit="px"
                onChange={setOuterRadius}
                onLiveValue={liveOuterRadius}
                onCommit={onCommitSampling}
              />

              <JitterFreeSliderRow
                label="Container Padding"
                value={settings.padding}
                min={8}
                max={32}
                step={0.25}
                unit="px"
                onLiveValue={livePadding}
                onCommitValue={setPadding}
                onCommit={onCommitSampling}
                formatValue={roundWholeValue}
                commitValue={roundWholeValue}
              />
            </section>
          </div>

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
                aria-label={a11y.colorScheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                title={a11y.colorScheme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                onClick={() => {
                  const nextScheme =
                    a11y.colorScheme === 'dark' ? 'light' : 'dark';
                  onChangeA11y({ colorScheme: nextScheme });
                  onChangeSettings({
                    textColor: nextScheme === 'light' ? '#000000' : '#fafafa',
                  });
                }}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center bg-transparent border-0 text-white/55 hover:bg-white/[0.12] hover:text-white active:bg-white/[0.18] active:scale-95 transition-all duration-150 cursor-pointer"
              >
                {a11y.colorScheme === 'dark' ? (
                  <Moon className="w-[15px] h-[15px]" strokeWidth={1.7} fill="none" stroke="currentColor" />
                ) : (
                  <Sun className="w-[15px] h-[15px]" strokeWidth={1.7} fill="none" stroke="currentColor" />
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
  isOpen: boolean;
  onOpenPickerChange: (id: PickerId | null) => void;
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
  isOpen,
  onOpenPickerChange,
}: GlassTintWellProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([]);
  const [indicatorX, setIndicatorX] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closePicker = useCallback(
    () => onOpenPickerChange(null),
    [onOpenPickerChange]
  );
  const togglePicker = () => {
    onOpenPickerChange(isOpen ? null : 'tint');
  };

  const presetIndex = TINT_SWATCHES.findIndex(
    (hex) => hex.toLowerCase() === value.toLowerCase()
  );
  const activeIndex = presetIndex === -1 ? TINT_SWATCHES.length : presetIndex;
  const customActive = presetIndex === -1;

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
        <div className="mb-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="text-zinc-200">Glass Tint</span>
          <span className="font-mono text-[11px] tabular-nums text-white/60">
            <input
              type="text"
              value={inputValue}
              maxLength={7}
              size={7}
              aria-label="Glass tint hex value"
              onChange={(event) => onInputChange(event.target.value)}
              onBlur={onCommit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') onCommit();
              }}
              className="m-0 w-[7ch] appearance-none border-0 bg-transparent p-0 text-center uppercase focus:outline-none"
            />
          </span>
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
            className={`relative z-10 aspect-square w-full min-w-0 ${
              customActive ? 'scale-[1.04]' : ''
            }`}
          >
            <button
              ref={triggerRef}
              type="button"
              onClick={togglePicker}
              aria-label="Custom glass tint color picker"
              aria-expanded={isOpen}
              className="absolute inset-0 h-full w-full cursor-pointer overflow-hidden rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] motion-reduce:transition-none"
            >
              <span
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
            {isOpen && (
              <ColorPickerPopover
                value={value}
                label="Glass Tint"
                anchorRef={triggerRef}
                onChange={onChangeColor}
                onClose={closePicker}
              />
            )}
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
  isOpen: boolean;
  onOpenPickerChange: (id: PickerId | null) => void;
}

function TextColorWell({
  value,
  inputValue,
  onInputChange,
  onCommit,
  onChangeColor,
  isOpen,
  onOpenPickerChange,
}: TextColorWellProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLElement | null>>([]);
  const [indicatorX, setIndicatorX] = useState<number | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const closePicker = useCallback(
    () => onOpenPickerChange(null),
    [onOpenPickerChange]
  );
  const togglePicker = () => {
    onOpenPickerChange(isOpen ? null : 'text');
  };

  const presetIndex = TEXT_SWATCHES.findIndex(
    (hex) => hex.toLowerCase() === value.toLowerCase()
  );
  const activeIndex = presetIndex === -1 ? TEXT_SWATCHES.length : presetIndex;
  const customActive = presetIndex === -1;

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
      <div className="mb-2.5 flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-200">Text Color</span>
        <span className="font-mono text-[11px] tabular-nums text-white/60">
          <input
            type="text"
            value={inputValue}
            maxLength={7}
            size={7}
            aria-label="Text color hex value"
            onChange={(event) => onInputChange(event.target.value)}
            onBlur={onCommit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onCommit();
            }}
            className="m-0 w-[7ch] appearance-none border-0 bg-transparent p-0 text-center uppercase focus:outline-none"
          />
        </span>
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
          className={`relative z-10 aspect-square w-full min-w-0 ${
            customActive ? 'scale-[1.04]' : ''
          }`}
        >
          <button
            ref={triggerRef}
            type="button"
            onClick={togglePicker}
            aria-label="Custom text color picker"
            aria-expanded={isOpen}
            className="absolute inset-0 h-full w-full cursor-pointer overflow-hidden rounded-[8px] p-0 shadow-[0_1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 active:scale-[0.94] motion-reduce:transition-none"
          >
            <span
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
          {isOpen && (
            <ColorPickerPopover
              value={value}
              label="Text Color"
              anchorRef={triggerRef}
              onChange={onChangeColor}
              onClose={closePicker}
            />
          )}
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
  /** Throttled React-state commit + sampler input update. */
  onChange: (val: number) => void;
  /** Zero-render DOM write of the matching --gc-* variables. */
  onLiveValue?: (val: number) => void;
  onCommit: () => void;
}

/** Puppertino's fill geometry: keep the accent edge under the thumb center. */
function sliderFill(value: number, min: number, max: number) {
  const ratio = max === min ? 0 : (value - min) / (max - min);
  return {
    ratio,
    fill: `calc(var(--p-slider-thumb-w) / 2 + ${ratio} * (100% - var(--p-slider-thumb-w)))`,
  };
}

function sliderFillStyle(
  value: number,
  min: number,
  max: number
): React.CSSProperties {
  const { ratio, fill } = sliderFill(value, min, max);
  return {
    '--p-slider-fill': fill,
    '--p-slider-ratio': ratio,
  } as React.CSSProperties;
}

function paintSliderFill(
  input: HTMLInputElement,
  value: number,
  min: number,
  max: number
) {
  const { ratio, fill } = sliderFill(value, min, max);
  input.style.setProperty('--p-slider-ratio', String(ratio));
  input.style.setProperty('--p-slider-fill', fill);
}

interface JitterFreeSliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  /** DOM-only write of the matching --gc-* variable during a drag. */
  onLiveValue: (val: number) => void;
  /** React state commit, called once when the drag/release ends. */
  onCommitValue: (val: number) => void;
  onCommit: () => void;
  /** Live readout transform (Font Size rounds to whole px while gliding). */
  formatValue?: (val: number) => number;
  /** Final value written to React state on release. */
  commitValue?: (val: number) => number;
}

/**
 * Zero-rerender range row used by Backdrop Saturation and Font Size. Every
 * input tick is painted straight to the DOM in one frame; React state and the
 * canvas sampler are only touched once, on release. The same handler covers
 * desktop pointer drags and mobile touch drags.
 */
const JitterFreeSliderRow = memo(function JitterFreeSliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onLiveValue,
  onCommitValue,
  onCommit,
  formatValue = identityValue,
  commitValue = identityValue,
}: JitterFreeSliderRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const draggingRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const pendingValueRef = useRef(value);
  const dirtyRef = useRef(false);
  // Last value React actually owns. Our own commit claims it before setState,
  // so the echoing prop cannot repaint the DOM with a frame-old value.
  const stateValueRef = useRef(value);
  // Written once. React never repaints the fill while a drag is active.
  const initialStyleRef = useRef<React.CSSProperties>(
    sliderFillStyle(value, min, max)
  );
  const [touchSlider, setTouchSlider] = useState(false);

  // Puppertino's touch variant is a class, not a Tailwind utility, so opt in
  // below the desktop breakpoint without changing the slider markup.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setTouchSlider(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  // One frame owns all visual work for a tick: track fill, numeric readout and
  // the stage's --gc-* variables. No setState and no contrast sampling here.
  const paintLiveFrame = useCallback(() => {
    frameRef.current = null;
    const next = pendingValueRef.current;
    const el = inputRef.current;
    if (el) paintSliderFill(el, next, min, max);
    // Mutate the existing text node so React can still own it on later commits.
    const textNode = readoutRef.current?.firstChild;
    if (textNode) textNode.nodeValue = `${formatValue(next)}${unit}`;
    onLiveValue(next);
  }, [min, max, unit, formatValue, onLiveValue]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Use the browser's stepped value, never a raw pointer percentage that can
    // sit one step behind the DOM on the final tick before release.
    pendingValueRef.current =
      Math.round(Number(e.currentTarget.value) * 100) / 100;
    dirtyRef.current = true;
    if (frameRef.current === null) {
      frameRef.current = requestAnimationFrame(paintLiveFrame);
    }
  };

  // Flush queued visual work instead of discarding it: the last input tick
  // before a release must still reach the fill, readout and live glass vars.
  const flushPendingFrame = useCallback(() => {
    if (frameRef.current === null) return;
    cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    paintLiveFrame();
  }, [paintLiveFrame]);

  // Single idempotent commit path for pointerup, pointercancel, touchend,
  // keyup, blur and the browser's final native `change` (which may arrive
  // after pointerup with a fresher stepped DOM value). Every visual surface
  // is painted from the exact value handed to React and the sampler.
  const commitFinalValue = useCallback(() => {
    flushPendingFrame();
    const el = inputRef.current;
    if (!el) return;
    const domValue = Number(el.value);
    const finalValue = commitValue(
      Number.isFinite(domValue) ? domValue : pendingValueRef.current
    );
    pendingValueRef.current = finalValue;
    dirtyRef.current = false;
    draggingRef.current = false;
    if (el.value !== String(finalValue)) el.value = String(finalValue);
    const previousStateValue = stateValueRef.current;
    stateValueRef.current = finalValue;
    paintLiveFrame();
    if (finalValue !== previousStateValue) {
      onCommitValue(finalValue);
      onCommit();
    }
  }, [commitValue, flushPendingFrame, onCommit, onCommitValue, paintLiveFrame]);

  // Native `change` is the browser's own commit signal for range inputs.
  // Listening on the element keeps it independent of React's input-event
  // onChange, so a late final step can never be left only in the DOM.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.addEventListener('change', commitFinalValue);
    return () => el.removeEventListener('change', commitFinalValue);
  }, [commitFinalValue]);

  // External changes (presets, undo, auto-fix) sync the uncontrolled input.
  // Our own committed value is already on the DOM, so skip that echo: a stale
  // React render from one frame earlier must never reset the thumb/readout.
  useEffect(() => {
    const el = inputRef.current;
    if (!el || value === stateValueRef.current) return;
    stateValueRef.current = value;
    if (draggingRef.current) return;
    pendingValueRef.current = value;
    dirtyRef.current = false;
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (el.value !== String(value)) el.value = String(value);
    paintSliderFill(el, value, min, max);
    const textNode = readoutRef.current?.firstChild;
    if (textNode) textNode.nodeValue = `${formatValue(value)}${unit}`;
  }, [value, min, max, unit, formatValue]);

  const startDrag = () => {
    draggingRef.current = true;
  };

  const finishDrag = () => {
    if (!draggingRef.current && !dirtyRef.current && frameRef.current === null) {
      return;
    }
    commitFinalValue();
  };

  return (
    <div className="gc-pp-slider-row touch-none select-none space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span
          ref={readoutRef}
          className="font-mono text-[11px] tabular-nums text-zinc-400"
        >
          {`${formatValue(value)}${unit}`}
        </span>
      </div>
      <input
        ref={inputRef}
        type="range"
        min={min}
        max={max}
        step={step}
        defaultValue={value}
        onChange={handleInput}
        onPointerDown={startDrag}
        onTouchStart={startDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onMouseUp={finishDrag}
        onTouchEnd={finishDrag}
        onKeyUp={finishDrag}
        onBlur={finishDrag}
        style={initialStyleRef.current}
        data-p-lens="clear"
        className={`p-sys-green p-slider touch-none${
          touchSlider ? ' p-slider-touch' : ''
        } w-full`}
      />
    </div>
  );
});

interface FontSizeSliderRowProps {
  value: number;
  min: number;
  max: number;
  unit: string;
  /** Stage node that owns --gc-font-size; written imperatively during a drag. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** DOM-only glass write, including --gc-font-size, on the newest integer. */
  onLiveValue: (val: number) => void;
  /** Deduped React state commit, only for a new whole-pixel value. */
  onCommitValue: (val: number) => void;
  /** Flushes the throttled commit and samples the final value. */
  onCommit: () => void;
}

/**
 * Whole-pixel typography slider with a continuously gliding thumb. The range
 * advances in 0.05px increments, but the readout, preview text and React state
 * always use Math.round(rawVal). Every drag tick paints the fill, readout and
 * --gc-font-size straight to the DOM; React never re-renders per raw tick.
 */
const FontSizeSliderRow = memo(function FontSizeSliderRow({
  value,
  min,
  max,
  unit,
  stageRef,
  onLiveValue,
  onCommitValue,
  onCommit,
}: FontSizeSliderRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const isDraggingRef = useRef(false);
  // Last whole-pixel value handed to React. Guards against repeat commits.
  const lastCommittedRef = useRef(value);
  const snappedRef = useRef(value);
  const syncedValueRef = useRef(value);
  // Guards the native `change` echo that follows pointerup/touchend.
  const flushedSnapRef = useRef<number | null>(null);
  // Written once. React never repaints the fill while a drag is active.
  const initialStyleRef = useRef<React.CSSProperties>(
    sliderFillStyle(value, min, max)
  );
  const [touchSlider, setTouchSlider] = useState(false);

  // Puppertino's touch variant is a class, not a Tailwind utility, so opt in
  // below the desktop breakpoint without changing the slider markup.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setTouchSlider(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const paintSnapped = useCallback(
    (snapped: number) => {
      const el = inputRef.current;
      if (el) {
        if (el.value !== String(snapped)) el.value = String(snapped);
        paintSliderFill(el, snapped, min, max);
      }
      const textNode = readoutRef.current?.firstChild;
      if (textNode) textNode.nodeValue = `${snapped}${unit}`;
      stageRef.current?.style.setProperty('--gc-font-size', `${snapped}px`);
      onLiveValue(snapped);
    },
    [min, max, unit, stageRef, onLiveValue]
  );

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = Number(e.currentTarget.value);
    const snapped = Math.round(rawVal);
    snappedRef.current = snapped;
    flushedSnapRef.current = null;

    // Same-frame DOM writes: the fill follows the raw sub-pixel thumb while
    // the readout and preview text stay on exact whole pixels. No setState.
    paintSliderFill(e.currentTarget, rawVal, min, max);
    const textNode = readoutRef.current?.firstChild;
    if (textNode) textNode.nodeValue = `${snapped}${unit}`;
    stageRef.current?.style.setProperty('--gc-font-size', `${snapped}px`);
    onLiveValue(snapped);

    if (snapped !== lastCommittedRef.current) {
      lastCommittedRef.current = snapped;
      onCommitValue(snapped);
    }
  };

  // One idempotent release path: snap the thumb/fill to the exact integer,
  // paint every visual surface from it, then flush React state and sampling.
  const finishDrag = useCallback(() => {
    if (!isDraggingRef.current && flushedSnapRef.current !== null) return;
    const el = inputRef.current;
    const rawVal = el ? Number(el.value) : snappedRef.current;
    const snapped = Math.round(
      Number.isFinite(rawVal) ? rawVal : snappedRef.current
    );
    snappedRef.current = snapped;
    flushedSnapRef.current = snapped;
    isDraggingRef.current = false;
    paintSnapped(snapped);
    if (snapped !== lastCommittedRef.current) {
      lastCommittedRef.current = snapped;
      onCommitValue(snapped);
    }
    onCommit();
  }, [paintSnapped, onCommitValue, onCommit]);

  // Native `change` is the browser's own commit signal for range inputs. It
  // may arrive after pointerup with a fresher stepped DOM value, so it uses
  // the same snapping path instead of restoring the raw sub-pixel position.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.addEventListener('change', finishDrag);
    return () => el.removeEventListener('change', finishDrag);
  }, [finishDrag]);

  // React echoes from throttled commits are already painted on the DOM. Only
  // adopt a genuinely different external value, and never while dragging.
  useEffect(() => {
    const el = inputRef.current;
    if (!el || isDraggingRef.current) return;
    if (value === syncedValueRef.current) return;
    syncedValueRef.current = value;
    if (value === lastCommittedRef.current) return;
    lastCommittedRef.current = value;
    snappedRef.current = value;
    flushedSnapRef.current = null;
    if (el.value !== String(value)) el.value = String(value);
    paintSliderFill(el, value, min, max);
    const textNode = readoutRef.current?.firstChild;
    if (textNode) textNode.nodeValue = `${value}${unit}`;
    stageRef.current?.style.setProperty('--gc-font-size', `${value}px`);
    onLiveValue(value);
  }, [value, min, max, unit, stageRef, onLiveValue]);

  const startDrag = () => {
    isDraggingRef.current = true;
    flushedSnapRef.current = null;
  };

  return (
    <div className="gc-pp-slider-row touch-none select-none space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">Font Size</span>
        <span
          ref={readoutRef}
          className="font-mono text-[11px] tabular-nums text-zinc-400"
        >
          {`${value}${unit}`}
        </span>
      </div>
      <input
        ref={inputRef}
        type="range"
        min={min}
        max={max}
        step={0.05}
        defaultValue={value}
        onChange={handleInput}
        onPointerDown={startDrag}
        onTouchStart={startDrag}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onTouchEnd={finishDrag}
        onKeyUp={finishDrag}
        onBlur={finishDrag}
        style={initialStyleRef.current}
        data-p-lens="clear"
        className={`p-sys-green p-slider touch-none${
          touchSlider ? ' p-slider-touch' : ''
        } w-full`}
      />
    </div>
  );
});

const SliderRow = memo(function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  onLiveValue,
  onCommit,
}: SliderRowProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const draggingRef = useRef(false);
  const frameRef = useRef<number | null>(null);
  const pendingValueRef = useRef(value);
  // Written once. React never rewrites the fill while dragging, so the
  // imperative paint below is the sole owner of the track during input ticks.
  const initialStyleRef = useRef<React.CSSProperties>(
    sliderFillStyle(value, min, max)
  );
  const [touchSlider, setTouchSlider] = useState(false);

  // Puppertino's touch variant is a class, not a Tailwind utility, so opt in
  // below the desktop breakpoint without changing the pointer slider markup.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setTouchSlider(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Native `change` fires once on commit; React's onChange fires per input tick.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const handleCommitChange = () => onCommit();
    el.addEventListener('change', handleCommitChange);
    return () => el.removeEventListener('change', handleCommitChange);
  }, [onCommit]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  // All visual work for one input tick happens in a single frame: track fill,
  // numeric readout and the stage's --gc-* variables. No setState in here.
  const flushLiveFrame = useCallback(() => {
    const next = pendingValueRef.current;
    const el = inputRef.current;
    if (el) paintSliderFill(el, next, min, max);
    // Mutate the existing text node in place so React can still update it on
    // later commits (presets, undo, auto-fix) without a detached node.
    const textNode = readoutRef.current?.firstChild;
    if (textNode) textNode.nodeValue = `${next}${unit}`;
    onLiveValue?.(next);
    onChange(next);
  }, [min, max, unit, onLiveValue, onChange]);

  // The state commit is throttled, so keep the DOM value authoritative during
  // a drag. External changes (presets, undo, keyboard) sync it here.
  useEffect(() => {
    const el = inputRef.current;
    if (!el || draggingRef.current) return;
    if (el.value !== String(value)) el.value = String(value);
    paintSliderFill(el, value, min, max);
  }, [value, min, max]);

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    pendingValueRef.current = Number(e.currentTarget.value);
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      flushLiveFrame();
    });
  };

  const finishDrag = () => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      flushLiveFrame();
    }
    draggingRef.current = false;
    onCommit();
  };

  const handleKeyUp = () => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      flushLiveFrame();
    }
    onCommit();
  };

  return (
    <div className="gc-pp-slider-row touch-none select-none space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span
          ref={readoutRef}
          className="font-mono text-[11px] tabular-nums text-zinc-400"
        >
          {`${value}${unit}`}
        </span>
      </div>
      <input
        ref={inputRef}
        type="range"
        min={min}
        max={max}
        step={step}
        defaultValue={value}
        onChange={handleInput}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onTouchStart={() => {
          draggingRef.current = true;
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onTouchEnd={finishDrag}
        onKeyUp={handleKeyUp}
        onBlur={finishDrag}
        style={initialStyleRef.current}
        data-p-lens="clear"
        className={`p-sys-green p-slider touch-none${
          touchSlider ? ' p-slider-touch' : ''
        } w-full`}
      />
    </div>
  );
});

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
