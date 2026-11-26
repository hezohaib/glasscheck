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
  settings: GlassSettings;
  a11y: AccessibilityOverrides;
  onChangeSettings: (patch: Partial<GlassSettings>) => void;
  onChangeA11y: (patch: Partial<AccessibilityOverrides>) => void;
}

const TINT_SWATCHES = ['#ffffff', '#121214', '#18181b', '#f4f4f5', '#27272a'];
const TEXT_SWATCHES = ['#ffffff', '#fafafa', '#18181b', '#000000'];
const FONT_WEIGHTS: Array<{ label: string; value: FontWeightOption }> = [
  { label: 'Regular', value: 400 },
  { label: 'Medium', value: 500 },
  { label: 'Semi', value: 600 },
  { label: 'Bold', value: 700 },
];

export function ControlsSidebar({
  settings,
  a11y,
  onChangeSettings,
  onChangeA11y,
}: ControlsSidebarProps) {
  const innerRadius = getConcentricInnerRadius(
    settings.outerRadius,
    settings.padding
  );

  return (
    <aside className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-zinc-800 bg-[#000000] flex flex-col shrink-0 overflow-y-auto">
      <div className="p-4 space-y-6">
        {/* Section 1: macOS System Accessibility Simulation */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-zinc-300" />
              macOS Accessibility
            </h2>

            {/* Dark / Light System Appearance Toggle */}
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
              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {a11y.colorScheme === 'dark' ? (
                <>
                  <Moon className="w-3 h-3 text-zinc-300" />
                  <span>Dark Mode</span>
                </>
              ) : (
                <>
                  <Sun className="w-3 h-3 text-zinc-300" />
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

        <div className="h-px bg-zinc-800/80" />

        {/* Section 2: Glass Optical Properties */}
        <section className="space-y-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5 text-zinc-300" />
            Glass Physics
          </h2>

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
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 flex items-center gap-1.5">
                <Paintbrush className="w-3.5 h-3.5 text-zinc-400" />
                Glass Tint
              </span>
              <span className="font-mono text-[11px] text-zinc-500 uppercase">
                {settings.tintColor}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {TINT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChangeSettings({ tintColor: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={`Set tint color ${hex}`}
                  className={`w-6 h-6 rounded-full border transition-transform cursor-pointer ${
                    settings.tintColor.toLowerCase() === hex.toLowerCase()
                      ? 'scale-110 border-white ring-2 ring-white/30'
                      : 'border-zinc-700 hover:scale-105'
                  }`}
                />
              ))}
              <input
                type="color"
                value={settings.tintColor}
                onChange={(e) =>
                  onChangeSettings({ tintColor: e.target.value })
                }
                aria-label="Custom glass tint color"
                className="w-7 h-6 rounded bg-transparent border border-zinc-700 cursor-pointer ml-auto"
              />
            </div>
          </div>
        </section>

        <div className="h-px bg-zinc-800/80" />

        {/* Section 3: Foreground Typography */}
        <section className="space-y-4">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5 text-zinc-300" />
            Foreground Text
          </h2>

          {/* Text Color */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-300">Text Color</span>
            <div className="flex items-center gap-1.5">
              {TEXT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChangeSettings({ textColor: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={`Set text color ${hex}`}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${
                    settings.textColor.toLowerCase() === hex.toLowerCase()
                      ? 'border-white ring-2 ring-white/30'
                      : 'border-zinc-700'
                  }`}
                />
              ))}
              <input
                type="color"
                value={settings.textColor}
                onChange={(e) =>
                  onChangeSettings({ textColor: e.target.value })
                }
                aria-label="Custom text color"
                className="w-6 h-5 rounded bg-transparent border border-zinc-700 cursor-pointer"
              />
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

          {/* Font Weight Segmented Control */}
          <div className="space-y-1.5">
            <span className="text-xs text-zinc-300 block">Font Weight</span>
            <div className="grid grid-cols-4 gap-1 bg-zinc-900 p-1 rounded-lg border border-zinc-800">
              {FONT_WEIGHTS.map((fw) => {
                const active = settings.fontWeight === fw.value;
                return (
                  <button
                    key={fw.value}
                    type="button"
                    onClick={() => onChangeSettings({ fontWeight: fw.value })}
                    className={`py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-zinc-800 text-white border border-zinc-700'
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

        <div className="h-px bg-zinc-800/80" />

        {/* Section 4: Concentric Corner Radius */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <CornerUpLeft className="w-3.5 h-3.5 text-zinc-300" />
              Concentric Radius
            </h2>
            <span className="text-[11px] font-mono text-zinc-300 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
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
    </aside>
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
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-300">{label}</span>
        <span className="font-mono text-[11px] text-zinc-400">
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
        className="w-full h-1.5 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-zinc-100"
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
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full p-2.5 rounded-md bg-zinc-900 hover:bg-zinc-800/80 border border-zinc-800 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
    >
      <div>
        <div className="text-xs font-medium text-zinc-100">{label}</div>
        <div className="text-[11px] text-zinc-500">{description}</div>
      </div>
      <span
        className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-zinc-100' : 'bg-zinc-700'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full transition-transform ${
            checked ? 'translate-x-4 bg-zinc-950' : 'translate-x-0 bg-zinc-300'
          }`}
        />
      </span>
    </button>
  );
}