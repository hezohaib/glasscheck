import {
  Bell,
  Bluetooth,
  Compass,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FontWeightOption, PreviewComponentType } from '../types/glass';

interface GlassMockupContentProps {
  componentType: PreviewComponentType;
  /** Typography only. Glass physics and foreground color live on the stage. */
  fontSize: number;
  fontWeight: FontWeightOption;
  innerRadius: number;
}

// Module-level glass recipes: no render-time value — least of all Text Color —
// can reach a surface, border, shadow, filter or blend mode in here. The only
// inputs are the stage-owned physics vars inherited from the card.
const INNER_GLASS_BG =
  'rgba(255, 255, 255, calc(0.08 + var(--gc-opacity, 0.16) * 0.22))';
const INNER_GLASS_BORDER =
  '1px solid rgba(255, 255, 255, calc(0.14 + var(--gc-glow, 0.5) * 0.18))';
// Hairline specular bevel shared by every inner surface, so nested tiles read
// as concentric glass instead of flat grey panels at any radius.
const INNER_GLASS_SHADOW =
  'inset 0 1px 0 rgba(255, 255, 255, calc(0.1 + var(--gc-glow, 0.35) * 0.22))';
const INNER_PILL_BG =
  'rgba(255, 255, 255, calc(0.12 + var(--gc-glow, 0.5) * 0.28))';
const CONTROL_TILE_BG =
  'rgba(255, 255, 255, calc(0.1 + var(--gc-opacity, 0.16) * 0.18))';
const CONTROL_TILE_SHADOW =
  'inset 0 1px 0 rgba(255, 255, 255, calc(0.12 + var(--gc-glow, 0.5) * 0.3))';
const PROGRESS_FILL_BG =
  'rgba(255, 255, 255, calc(0.5 + var(--gc-glow, 0.5) * 0.35))';
const APPLE_BLUE = '#007AFF';

export function GlassMockupContent({
  componentType,
  fontSize,
  fontWeight,
  innerRadius,
}: GlassMockupContentProps) {
  const [wifiOn, setWifiOn] = useState(true);
  const [btOn, setBtOn] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [displayValue, setDisplayValue] = useState(82);
  const [soundValue, setSoundValue] = useState(64);
  const [touchSlider, setTouchSlider] = useState(false);

  // Puppertino's touch variant is opt-in; match the sidebar breakpoint so
  // desktop keeps the pointer slider and mobile gets the capsule thumb.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 1023px)');
    const sync = () => setTouchSlider(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Fallbacks keep server/first renders identical; the stage owns these vars
  // during a slider drag so text geometry can update without a React render.
  const titleStyle = {
    fontSize: `var(--gc-font-size, ${fontSize}px)`,
    fontWeight,
  };

  const bodyStyle = {
    fontSize: `max(12px, calc(var(--gc-font-size, ${fontSize}px) - 2px))`,
  };

  // Applied at each mockup root so secondary labels inherit the selected weight.
  const previewWeightStyle = { fontWeight };

  if (componentType === 'navbar') {
    return (
      <div
        style={{
          ...previewWeightStyle,
          borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
          border: INNER_GLASS_BORDER,
          boxShadow: INNER_GLASS_SHADOW,
        }}
        className="px-3.5 py-2.5 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: INNER_PILL_BG }}
            className="w-7 h-7 rounded-lg flex items-center justify-center"
          >
            <Compass className="w-4 h-4" />
          </div>
          <nav className="flex items-center gap-3" style={titleStyle}>
            <span className="opacity-100">Overview</span>
            <span className="opacity-70">Projects</span>
            <span className="opacity-70">Analytics</span>
          </nav>
        </div>

        <div
          style={{ backgroundColor: INNER_GLASS_BG, border: INNER_GLASS_BORDER }}
          className="px-2.5 py-1 rounded-lg flex items-center gap-1.5"
        >
          <Search className="w-3.5 h-3.5 opacity-80" />
          <span style={bodyStyle} className="opacity-80">
            Quick Search...
          </span>
        </div>
      </div>
    );
  }

  if (componentType === 'music-player') {
    return (
      <div
        style={{
          ...previewWeightStyle,
          borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
          border: INNER_GLASS_BORDER,
          boxShadow: INNER_GLASS_SHADOW,
        }}
        className="p-3.5 space-y-3"
      >
        <div className="flex items-center gap-3">
          <div
            style={previewWeightStyle}
            className="w-12 h-12 rounded-md bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center text-xs shadow-md shrink-0"
          >
            LO-FI
          </div>
          <div className="min-w-0 flex-1">
            <div style={titleStyle} className="truncate">
              Midnight Cupertino
            </div>
            <div style={bodyStyle} className="opacity-75 truncate">
              Spatial Audio • Lossless 24-bit
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div
            style={{ backgroundColor: INNER_GLASS_BG }}
            className="h-1.5 w-full rounded-full overflow-hidden"
          >
            <div
              style={{ backgroundColor: PROGRESS_FILL_BG }}
              className="h-full w-2/3 rounded-full"
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono">
            <span className="opacity-70">2:14</span>
            <span className="opacity-70">-1:08</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-center gap-5 pt-0.5">
          <SkipBack className="w-4 h-4 opacity-80" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPlaying(!playing);
            }}
            style={{ backgroundColor: INNER_PILL_BG }}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
          >
            {playing ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 ml-0.5" />
            )}
          </button>
          <SkipForward className="w-4 h-4 opacity-80" />
        </div>
      </div>
    );
  }

  if (componentType === 'notifications') {
    const items = [
      {
        app: 'Calendar',
        time: 'now',
        title: 'Design System Review',
        desc: 'Starts in 10 minutes • Conference Room B',
      },
      {
        app: 'Messages',
        time: '4m ago',
        title: 'Sara Ahmed',
        desc: 'Can you verify contrast on the bright wallpaper?',
      },
    ];

    return (
      <div className="space-y-2" style={previewWeightStyle}>
        {items.map((item) => (
          <div
            key={item.title}
            style={{
              borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
              backgroundColor: INNER_GLASS_BG,
              border: INNER_GLASS_BORDER,
              boxShadow: INNER_GLASS_SHADOW,
            }}
            className="p-3 space-y-1"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span
                style={previewWeightStyle}
                className="flex items-center gap-1.5 uppercase tracking-wide"
              >
                <Bell className="w-3 h-3 opacity-75" />
                <span className="opacity-75">{item.app}</span>
              </span>
              <span className="opacity-75">{item.time}</span>
            </div>
            <div style={titleStyle}>{item.title}</div>
            <div style={bodyStyle} className="opacity-85 leading-snug">
              {item.desc}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Default: macOS Control Center
  return (
    <div
      className="gc-control-sliders grid grid-cols-2 gap-2"
      style={previewWeightStyle}
    >
      {/* Connectivity Tile */}
      <div
        style={{
          borderRadius: 'var(--gc-inner-radius)',
          backgroundColor: CONTROL_TILE_BG,
          border: INNER_GLASS_BORDER,
          boxShadow: CONTROL_TILE_SHADOW,
        }}
        className="row-span-2 p-3 space-y-2.5"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setWifiOn(!wifiOn);
          }}
          className="w-full flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div
            style={{ backgroundColor: wifiOn ? APPLE_BLUE : INNER_GLASS_BG }}
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          >
            <Wifi className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div style={titleStyle} className="leading-tight truncate">
              Wi-Fi
            </div>
            <div style={bodyStyle} className="opacity-75 truncate">
              {wifiOn ? 'Studio-5G' : 'Off'}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setBtOn(!btOn);
          }}
          className="w-full flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div
            style={{ backgroundColor: btOn ? APPLE_BLUE : INNER_GLASS_BG }}
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
          >
            <Bluetooth className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div style={titleStyle} className="leading-tight truncate">
              Bluetooth
            </div>
            <div style={bodyStyle} className="opacity-75 truncate">
              {btOn ? 'AirPods Pro' : 'Off'}
            </div>
          </div>
        </button>
      </div>

      {/* Display Tile */}
      <div
        style={{
          borderRadius: 'var(--gc-inner-radius)',
          backgroundColor: CONTROL_TILE_BG,
          border: INNER_GLASS_BORDER,
          boxShadow: CONTROL_TILE_SHADOW,
        }}
        className="flex min-h-0 flex-col justify-between gap-2 p-3"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="flex min-w-0 items-center gap-1.5">
            <Sun className="h-3.5 w-3.5 shrink-0 opacity-80" />
            <span className="opacity-80">Display</span>
          </span>
          <span className="font-mono tabular-nums opacity-80">
            {displayValue}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={displayValue}
          onChange={(e) => setDisplayValue(Number(e.currentTarget.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{ '--p-slider-fill': `${displayValue}%` } as React.CSSProperties}
          data-p-lens="clear"
          aria-label="Display brightness"
          className={`p-slider touch-none select-none w-full${
            touchSlider ? ' p-slider-touch' : ''
          }`}
        />
      </div>

      {/* Sound Tile */}
      <div
        style={{
          borderRadius: 'var(--gc-inner-radius)',
          backgroundColor: CONTROL_TILE_BG,
          border: INNER_GLASS_BORDER,
          boxShadow: CONTROL_TILE_SHADOW,
        }}
        className="flex min-h-0 flex-col justify-between gap-2 p-3"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="flex min-w-0 items-center gap-1.5">
            <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-80" />
            <span className="opacity-80">Sound</span>
          </span>
          <span className="font-mono tabular-nums opacity-80">
            {soundValue}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={soundValue}
          onChange={(e) => setSoundValue(Number(e.currentTarget.value))}
          onPointerDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          style={{ '--p-slider-fill': `${soundValue}%` } as React.CSSProperties}
          data-p-lens="clear"
          aria-label="Sound volume"
          className={`p-slider touch-none select-none w-full${
            touchSlider ? ' p-slider-touch' : ''
          }`}
        />
      </div>
    </div>
  );
}
