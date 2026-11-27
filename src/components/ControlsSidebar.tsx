import { useEffect, useState } from 'react';
import {
  CornerUpLeft,
  Eye,
  Moon,
  Paintbrush,
  Sliders,
  Sun,
  Type,
} from 'lucide-react';
import type {
  AccessibilityOverrides,
  FontWeightOption,
  GlassSettings,
} from '../types/glass';
import { getConcentricInnerRadius } from '../utils/codeGenerator';

interface ControlsSidebarProps {
  themeMode: 'dark' | 'light';
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  onChangeSettings: (patch: Partial<GlassSettings>) => void;
  onChangeA11y: (patch: Partial<AccessibilityOverrides>) => void;
}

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
  themeMode,
  settings,
  a11y,
  onChangeSettings,
  onChangeA11y,
}: ControlsSidebarProps) {
  const isLight = themeMode === 'light';
  const [tintDraft, setTintDraft] = useState(settings.tintColor);
  const [textDraft, setTextDraft] = useState(settings.textColor);

  useEffect(() => {
    setTintDraft(settings.tintColor);
  }, [settings.tintColor]);

  useEffect(() => {
    setTextDraft(settings.textColor);
  }, [settings.textColor]);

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
      setTintDraft(settings.tintColor);
    } else {
      setTextDraft(settings.textColor);
    }
  };

  return (
    <aside
      className={`w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l flex flex-col shrink-0 overflow-y-auto transition-colors ${
        isLight
          ? 'border-zinc-200 bg-white text-zinc-900'
          : 'border-zinc-900 bg-[#000000] text-zinc-100'
      }`}
    >
      <div className="p-4 space-y-6">
        {/* Section 1: macOS System Accessibility Simulation */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              <Eye
                className={`w-3.5 h-3.5 ${
                  isLight ? 'text-zinc-600' : 'text-zinc-300'
                }`}
              />
              macOS Accessibility
            </h2>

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
              className={`px-2.5 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isLight
                  ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-300 text-zinc-800'
                  : 'bg-[#0a0a0a] hover:bg-[#141414] border-zinc-900 text-zinc-200'
              }`}
            >
              {a11y.colorScheme === 'dark' ? (
                <>
                  <Moon className="w-3 h-3" />
                  <span>Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="w-3 h-3" />
                  <span>Light Mode</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-2">
            <ToggleRow
              isLight={isLight}
              label="Reduce Transparency"
              description="Simulates solid fallback backdrop"
              checked={a11y.reduceTransparency}
              onChange={(checked) =>
                onChangeA11y({ reduceTransparency: checked })
              }
            />
            <ToggleRow
              isLight={isLight}
              label="Increase Contrast"
              description="Boosts tint opacity & border edge"
              checked={a11y.increaseContrast}
              onChange={(checked) => onChangeA11y({ increaseContrast: checked })}
            />
          </div>
        </section>

        <div className={`h-px ${isLight ? 'bg-zinc-200' : 'bg-zinc-900'}`} />

        {/* Section 2: Glass Optical Properties */}
        <section className="space-y-4">
          <h2
            className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isLight ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            <Sliders
              className={`w-3.5 h-3.5 ${
                isLight ? 'text-zinc-600' : 'text-zinc-300'
              }`}
            />
            Glass Physics
          </h2>

          <SliderRow
            isLight={isLight}
            label="Backdrop Blur"
            value={settings.blur}
            min={0}
            max={40}
            step={1}
            unit="px"
            onChange={(blur) => onChangeSettings({ blur })}
          />

          <SliderRow
            isLight={isLight}
            label="Tint Opacity"
            value={Math.round(settings.tintOpacity * 100)}
            min={0}
            max={95}
            step={1}
            unit="%"
            onChange={(pct) => onChangeSettings({ tintOpacity: pct / 100 })}
          />

          <SliderRow
            isLight={isLight}
            label="Backdrop Saturation"
            value={settings.saturation}
            min={100}
            max={200}
            step={5}
            unit="%"
            onChange={(saturation) => onChangeSettings({ saturation })}
          />

          <SliderRow
            isLight={isLight}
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
            <div className="flex items-center justify-between text-xs">
              <span
                className={`flex items-center gap-1.5 ${
                  isLight ? 'text-zinc-700' : 'text-zinc-300'
                }`}
              >
                <Paintbrush
                  className={`w-3.5 h-3.5 ${
                    isLight ? 'text-zinc-500' : 'text-zinc-400'
                  }`}
                />
                Glass Tint
              </span>
              <input
                type="text"
                value={tintDraft}
                maxLength={7}
                aria-label="Glass tint hex value"
                onChange={(e) => setTintDraft(e.target.value)}
                onBlur={() => commitHex(tintDraft, 'tintColor')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHex(tintDraft, 'tintColor');
                }}
                className={`w-20 px-2 py-0.5 rounded-md border font-mono text-[11px] uppercase text-right focus:outline-none ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-300 text-zinc-900 focus:border-zinc-400'
                    : 'bg-[#0a0a0a] border-zinc-900 text-zinc-200 focus:border-zinc-700'
                }`}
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
                className={`w-7 h-6 rounded-md border cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-300'
                    : 'bg-[#0a0a0a] border-zinc-900'
                }`}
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
                    className={`w-6 h-6 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? isLight
                          ? 'border-zinc-900 ring-1 ring-zinc-900'
                          : 'border-zinc-100 ring-1 ring-zinc-100'
                        : isLight
                          ? 'border-zinc-300 hover:border-zinc-500'
                          : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        <div className={`h-px ${isLight ? 'bg-zinc-200' : 'bg-zinc-900'}`} />

        {/* Section 3: Foreground Typography */}
        <section className="space-y-4">
          <h2
            className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              isLight ? 'text-zinc-500' : 'text-zinc-400'
            }`}
          >
            <Type
              className={`w-3.5 h-3.5 ${
                isLight ? 'text-zinc-600' : 'text-zinc-300'
              }`}
            />
            Foreground Text
          </h2>

          {/* Text Color */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className={isLight ? 'text-zinc-700' : 'text-zinc-300'}>
                Text Color
              </span>
              <input
                type="text"
                value={textDraft}
                maxLength={7}
                aria-label="Text color hex value"
                onChange={(e) => setTextDraft(e.target.value)}
                onBlur={() => commitHex(textDraft, 'textColor')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitHex(textDraft, 'textColor');
                }}
                className={`w-20 px-2 py-0.5 rounded-md border font-mono text-[11px] uppercase text-right focus:outline-none ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-300 text-zinc-900 focus:border-zinc-400'
                    : 'bg-[#0a0a0a] border-zinc-900 text-zinc-200 focus:border-zinc-700'
                }`}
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
                className={`w-7 h-6 rounded-md border cursor-pointer shrink-0 ${
                  isLight
                    ? 'bg-zinc-100 border-zinc-300'
                    : 'bg-[#0a0a0a] border-zinc-900'
                }`}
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
                    className={`w-6 h-6 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? isLight
                          ? 'border-zinc-900 ring-1 ring-zinc-900'
                          : 'border-zinc-100 ring-1 ring-zinc-100'
                        : isLight
                          ? 'border-zinc-300 hover:border-zinc-500'
                          : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <SliderRow
            isLight={isLight}
            label="Font Size"
            value={settings.fontSize}
            min={13}
            max={24}
            step={1}
            unit="px"
            onChange={(fontSize) => onChangeSettings({ fontSize })}
          />

          {/* Font Weight Segmented Control */}
          <div className="space-y-1.5">
            <span
              className={`text-xs block ${
                isLight ? 'text-zinc-700' : 'text-zinc-300'
              }`}
            >
              Font Weight
            </span>
            <div
              className={`grid grid-cols-4 gap-1 p-1 rounded-md border ${
                isLight
                  ? 'bg-zinc-100 border-zinc-200'
                  : 'bg-[#0a0a0a] border-zinc-900'
              }`}
            >
              {FONT_WEIGHTS.map((fw) => {
                const active = settings.fontWeight === fw.value;
                return (
                  <button
                    key={fw.value}
                    type="button"
                    onClick={() => onChangeSettings({ fontWeight: fw.value })}
                    className={`py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? isLight
                          ? 'bg-white text-zinc-900 border border-zinc-300 shadow-2xs'
                          : 'bg-[#141414] text-zinc-100 border border-zinc-800'
                        : isLight
                          ? 'text-zinc-600 hover:text-zinc-950 border border-transparent'
                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                    }`}
                  >
                    {fw.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <div className={`h-px ${isLight ? 'bg-zinc-200' : 'bg-zinc-900'}`} />

        {/* Section 4: Concentric Corner Radius */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                isLight ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              <CornerUpLeft
                className={`w-3.5 h-3.5 ${
                  isLight ? 'text-zinc-600' : 'text-zinc-300'
                }`}
              />
              Concentric Radius
            </h2>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded-md border ${
                isLight
                  ? 'text-zinc-800 bg-zinc-100 border-zinc-200'
                  : 'text-zinc-300 bg-[#0a0a0a] border-zinc-900'
              }`}
            >
              Inner: {innerRadius}px
            </span>
          </div>

          <SliderRow
            isLight={isLight}
            label="Outer Radius"
            value={settings.outerRadius}
            min={8}
            max={40}
            step={1}
            unit="px"
            onChange={(outerRadius) => onChangeSettings({ outerRadius })}
          />

          <SliderRow
            isLight={isLight}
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
    </aside>
  );
}

interface SliderRowProps {
  isLight?: boolean;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
}

function SliderRow({
  isLight = false,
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
      <div className="flex items-center justify-between text-xs">
        <span className={isLight ? 'text-zinc-700' : 'text-zinc-300'}>
          {label}
        </span>
        <span
          className={`font-mono text-[11px] ${
            isLight ? 'text-zinc-500' : 'text-zinc-400'
          }`}
        >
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
        className="gc-pp-slider"
      />
    </div>
  );
}

interface ToggleRowProps {
  isLight?: boolean;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({
  isLight = false,
  label,
  description,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <div
      className={`w-full p-2.5 rounded-md border flex items-center justify-between gap-3 text-left transition-colors ${
        isLight
          ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200'
          : 'bg-[#0a0a0a] hover:bg-[#141414] border-zinc-900'
      }`}
    >
      <div>
        <div
          className={`text-xs font-medium ${
            isLight ? 'text-zinc-900' : 'text-zinc-100'
          }`}
        >
          {label}
        </div>
        <div className="text-[11px] text-zinc-500">{description}</div>
      </div>
      <label className="gc-switch scale-75 origin-right">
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