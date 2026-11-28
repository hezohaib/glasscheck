import {
  Bell,
  Bluetooth,
  Compass,
  Folder,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Sun,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useState } from 'react';
import type { GlassSettings, PreviewComponentType } from '../types/glass';
import type { RGB } from '../utils/contrast';

interface GlassMockupContentProps {
  componentType: PreviewComponentType;
  settings: GlassSettings;
  innerRadius: number;
  textRgb: RGB;
}

export function GlassMockupContent({
  componentType,
  settings,
  innerRadius,
  textRgb,
}: GlassMockupContentProps) {
  const [wifiOn, setWifiOn] = useState(true);
  const [btOn, setBtOn] = useState(true);
  const [playing, setPlaying] = useState(true);

  const subtleBg = `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.1)`;
  const subtleBorder = `1px solid rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.18)`;
  const activePillBg = `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, 0.22)`;

  // fallbacks keep server/first renders identical; the stage owns these vars
  // during a slider drag so text geometry can update without a React render.
  const titleStyle = {
    fontSize: `var(--gc-font-size, ${settings.fontSize}px)`,
    fontWeight: settings.fontWeight,
  };

  const bodyStyle = {
    fontSize: `max(12px, calc(var(--gc-font-size, ${settings.fontSize}px) - 2px))`,
  };

  // Applied at each mockup root so secondary labels inherit the selected weight.
  const previewWeightStyle = { fontWeight: settings.fontWeight };

  if (componentType === 'navbar') {
    return (
      <div
        style={{
          ...previewWeightStyle,
          borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
          border: subtleBorder,
        }}
        className="px-3.5 py-2.5 flex items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div
            style={{ backgroundColor: activePillBg }}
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
          style={{ backgroundColor: subtleBg, border: subtleBorder }}
          className="px-2.5 py-1 rounded-lg flex items-center gap-1.5 opacity-85"
        >
          <Search className="w-3.5 h-3.5" />
          <span style={bodyStyle}>Quick Search...</span>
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
          border: subtleBorder,
        }}
        className="p-3.5 space-y-3"
      >
        <div className="flex items-center gap-3">
          <div
            style={previewWeightStyle}
            className="w-12 h-12 rounded-md bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center text-white text-xs shadow-md shrink-0"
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
            style={{ backgroundColor: subtleBg }}
            className="h-1.5 w-full rounded-full overflow-hidden"
          >
            <div
              style={{
                backgroundColor: `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`,
              }}
              className="h-full w-2/3 rounded-full opacity-85"
            />
          </div>
          <div className="flex justify-between text-[10px] font-mono opacity-70">
            <span>2:14</span>
            <span>-1:08</span>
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
            style={{ backgroundColor: activePillBg }}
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
              backgroundColor: subtleBg,
              border: subtleBorder,
            }}
            className="p-3 space-y-1"
          >
            <div className="flex items-center justify-between text-[11px] opacity-75">
              <span
                style={previewWeightStyle}
                className="flex items-center gap-1.5 uppercase tracking-wide"
              >
                <Bell className="w-3 h-3" />
                {item.app}
              </span>
              <span>{item.time}</span>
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
    <div className="space-y-2.5" style={previewWeightStyle}>
      <div className="grid grid-cols-2 gap-2">
        {/* Connectivity Tile */}
        <div
          style={{
            borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
            backgroundColor: subtleBg,
            border: subtleBorder,
          }}
          className="p-3 space-y-2.5"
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
              style={{ backgroundColor: wifiOn ? activePillBg : subtleBg }}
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
              style={{ backgroundColor: btOn ? activePillBg : subtleBg }}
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

        {/* Display & Sound Sliders Tile */}
        <div
          style={{
            borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
            backgroundColor: subtleBg,
            border: subtleBorder,
          }}
          className="p-3 flex flex-col justify-between gap-2.5"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] opacity-80">
              <span className="flex items-center gap-1">
                <Sun className="w-3.5 h-3.5" /> Display
              </span>
              <span className="font-mono">82%</span>
            </div>
            <div
              style={{ backgroundColor: subtleBg }}
              className="h-2 rounded-full overflow-hidden"
            >
              <div
                style={{
                  backgroundColor: `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`,
                }}
                className="h-full w-4/5 rounded-full opacity-85"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] opacity-80">
              <span className="flex items-center gap-1">
                <Volume2 className="w-3.5 h-3.5" /> Sound
              </span>
              <span className="font-mono">64%</span>
            </div>
            <div
              style={{ backgroundColor: subtleBg }}
              className="h-2 rounded-full overflow-hidden"
            >
              <div
                style={{
                  backgroundColor: `rgb(${textRgb.r}, ${textRgb.g}, ${textRgb.b})`,
                }}
                className="h-full w-2/3 rounded-full opacity-85"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Finder Dock Strip */}
      <div
        style={{
          borderRadius: `var(--gc-inner-radius, ${innerRadius}px)`,
          backgroundColor: subtleBg,
          border: subtleBorder,
        }}
        className="px-3 py-2 flex items-center justify-between"
      >
        <span className="flex items-center gap-2" style={bodyStyle}>
          <Folder className="w-3.5 h-3.5 opacity-80" />
          <span className="opacity-90">Concentric Inner Radius: {innerRadius}px</span>
        </span>
        <span className="text-[11px] font-mono opacity-75">macOS UI</span>
      </div>
    </div>
  );
}