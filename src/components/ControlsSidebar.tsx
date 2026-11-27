import { useState } from 'react';
import { ChevronDown, Moon, Sun } from 'lucide-react';
import type {
  AccessibilityOverrides,
  FontWeightOption,
  GlassPreset,
  GlassSettings,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';

interface ControlsSidebarProps {
  presets: GlassPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: GlassPreset) => void;
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  onChangeSettings: (patch: Partial<GlassSettings>) => void;
  onChangeA11y: (patch: Partial<AccessibilityOverrides>) => void;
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
const TEXT_SWATCHES = ['#ffffff', '#fafafa', '#18181b', '#000000'];
const FONT_WEIGHTS: Array<{ label: string; value: FontWeightOption }> = [
  { label: 'Regular', value: 400 },
  { label: 'Medium', value: 500 },
  { label: 'Semi', value: 600 },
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
}: ControlsSidebarProps) {
  const [mobileTab, setMobileTab] = useState<MobileTab>('physics');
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
    <aside className="w-full shrink-0 overflow-y-auto border-t border-white/[0.08] bg-[#111113] text-zinc-100 lg:w-[320px] lg:border-t-0 lg:border-l">
      {/* Mobile-only inspector tabs */}
      <div className="sticky top-[52px] z-20 flex gap-1 border-b border-white/[0.08] bg-[#111113] p-2 lg:hidden">
        {MOBILE_TABS.map((tab) => {
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`h-8 flex-1 rounded-md border text-[11px] font-semibold transition-colors ${
                active
                  ? 'border-white/[0.14] bg-[#202024] text-white'
                  : 'border-white/[0.08] bg-[#18181B] text-zinc-400'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-0 p-4">
        {/* Presets */}
        <div className={visibility('presets')}>
          <section className="space-y-3">
            <SectionLabel>Presets</SectionLabel>
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((preset) => {
                const active = preset.id === activePresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.name}
                    aria-pressed={active}
                    onClick={() => onSelectPreset(preset)}
                    className={`min-w-0 rounded-md border px-2 py-2 text-left transition-colors ${
                      active
                        ? 'border-white/[0.18] bg-[#202024] text-white'
                        : 'border-white/[0.08] bg-[#18181B] text-zinc-300 hover:bg-[#1D1D20] hover:text-white'
                    }`}
                  >
                    <span className="block truncate text-[11px] font-semibold">
                      {PRESET_LABELS[preset.id] ?? preset.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-zinc-500">
                      {preset.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
          <Divider />
        </div>

        {/* Glass Physics + preserved typography/radius controls */}
        <div className={visibility('physics')}>
          <section className="space-y-4">
            <SectionLabel>Glass Physics</SectionLabel>

            <SliderRow
              label="Backdrop Blur"
              value={settings.blur}
              min={0}
              max={40}
              step={1}
              unit="px"
              onChange={(blur) => onChangeSettings({ blur })}
            />

            <SliderRow
              label="Tint Opacity"
              value={Math.round(settings.tintOpacity * 100)}
              min={0}
              max={95}
              step={1}
              unit="%"
              onChange={(pct) => onChangeSettings({ tintOpacity: pct / 100 })}
            />

            <SliderRow
              label="Backdrop Saturation"
              value={settings.saturation}
              min={100}
              max={200}
              step={5}
              unit="%"
              onChange={(saturation) => onChangeSettings({ saturation })}
            />

            <SliderRow
              label="Specular Edge Glow"
              value={Math.round(settings.borderOpacity * 100)}
              min={0}
              max={100}
              step={1}
              unit="%"
              onChange={(pct) => onChangeSettings({ borderOpacity: pct / 100 })}
            />

            {/* Glass Tint Color */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-zinc-300">Glass Tint</span>
                <input
                  type="text"
                  value={tintInputValue}
                  maxLength={7}
                  aria-label="Glass tint hex value"
                  onChange={(e) =>
                    setTintDraft({ value: e.target.value, source: settings.tintColor })
                  }
                  onBlur={() => commitHex(tintInputValue, 'tintColor')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitHex(tintInputValue, 'tintColor');
                  }}
                  className="w-20 rounded-md border border-white/[0.08] bg-[#18181B] px-2 py-0.5 text-right font-mono text-[11px] uppercase tabular-nums text-zinc-200 focus:border-white/20 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={settings.tintColor}
                  onChange={(e) =>
                    onChangeSettings({ tintColor: e.target.value })
                  }
                  aria-label="Custom glass tint color"
                  className="h-6 w-7 shrink-0 cursor-pointer rounded-md border border-white/[0.08] bg-[#18181B]"
                />
                {TINT_SWATCHES.map((hex) => {
                  const selected =
                    settings.tintColor.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => onChangeSettings({ tintColor: hex })}
                      style={{ backgroundColor: hex }}
                      aria-label={`Set tint color ${hex}`}
                      className={`h-6 w-6 rounded-md border transition-colors ${
                        selected
                          ? 'border-white ring-1 ring-white'
                          : 'border-white/[0.08] hover:border-white/30'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          <Divider />

          {/* Advanced controls retained without changing their math or callbacks */}
          <details open className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 [&::-webkit-details-marker]:hidden">
              Typography &amp; Geometry
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>

            <div className="mt-4 space-y-4">
              {/* Foreground Text */}
              <section className="space-y-3">
                <SectionLabel>Foreground Text</SectionLabel>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-zinc-300">Text Color</span>
                    <input
                      type="text"
                      value={textInputValue}
                      maxLength={7}
                      aria-label="Text color hex value"
                      onChange={(e) =>
                        setTextDraft({
                          value: e.target.value,
                          source: settings.textColor,
                        })
                      }
                      onBlur={() => commitHex(textInputValue, 'textColor')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitHex(textInputValue, 'textColor');
                      }}
                      className="w-20 rounded-md border border-white/[0.08] bg-[#18181B] px-2 py-0.5 text-right font-mono text-[11px] uppercase tabular-nums text-zinc-200 focus:border-white/20 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={settings.textColor}
                      onChange={(e) =>
                        onChangeSettings({ textColor: e.target.value })
                      }
                      aria-label="Custom text color"
                      className="h-6 w-7 shrink-0 cursor-pointer rounded-md border border-white/[0.08] bg-[#18181B]"
                    />
                    {TEXT_SWATCHES.map((hex) => {
                      const selected =
                        settings.textColor.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => onChangeSettings({ textColor: hex })}
                          style={{ backgroundColor: hex }}
                          aria-label={`Set text color ${hex}`}
                          className={`h-6 w-6 rounded-md border transition-colors ${
                            selected
                              ? 'border-white ring-1 ring-white'
                              : 'border-white/[0.08] hover:border-white/30'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <SliderRow
                  label="Font Size"
                  value={settings.fontSize}
                  min={13}
                  max={24}
                  step={1}
                  unit="px"
                  onChange={(fontSize) => onChangeSettings({ fontSize })}
                />

                <div className="space-y-1.5">
                  <span className="block text-xs text-zinc-300">Font Weight</span>
                  <div className="grid grid-cols-4 gap-1 rounded-md border border-white/[0.08] bg-[#18181B] p-1">
                    {FONT_WEIGHTS.map((fw) => {
                      const active = settings.fontWeight === fw.value;
                      return (
                        <button
                          key={fw.value}
                          type="button"
                          onClick={() =>
                            onChangeSettings({ fontWeight: fw.value })
                          }
                          className={`rounded-md border py-1 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-white/[0.12] bg-[#27272A] text-white'
                              : 'border-transparent text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {fw.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <Divider />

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
                />

                <SliderRow
                  label="Container Padding"
                  value={settings.padding}
                  min={8}
                  max={32}
                  step={1}
                  unit="px"
                  onChange={(padding) => onChangeSettings({ padding })}
                />
              </section>
            </div>
          </details>

          <Divider />
        </div>

        {/* macOS Accessibility */}
        <div className={visibility('accessibility')}>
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

            <div className="space-y-2">
              <ToggleRow
                label="Reduce Transparency"
                description="Simulates solid fallback backdrop"
                checked={a11y.reduceTransparency}
                onChange={(checked) =>
                  onChangeA11y({ reduceTransparency: checked })
                }
              />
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

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
      {children}
    </h2>
  );
}

function Divider() {
  return <div className="h-px bg-white/[0.08]" />;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: SliderRowProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-zinc-400">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={
          {
            '--slider-pct': `${((value - min) / Math.max(1, max - min)) * 100}%`,
          } as React.CSSProperties
        }
        className="gc-pp-slider w-full"
      />
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex w-full items-center justify-between gap-3 rounded-md border border-white/[0.08] bg-[#18181B] p-2.5 text-left transition-colors hover:bg-[#1D1D20]">
      <div className="min-w-0">
        <div className="text-xs font-medium text-zinc-100">{label}</div>
        <div className="truncate text-[11px] text-zinc-500">{description}</div>
      </div>
      <label className="gc-switch shrink-0 origin-right scale-75">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="gc-slider" />
      </label>
    </div>
  );
}
