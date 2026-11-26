import type { GlassPreset, WallpaperOption } from '../types/glass';

export const GLASS_PRESETS: GlassPreset[] = [
  {
    id: 'liquid-clear',
    name: 'Liquid Clear (Risky)',
    badge: 'Low Tint',
    settings: {
      blur: 18,
      tintColor: '#ffffff',
      tintOpacity: 0.14,
      saturation: 160,
      borderOpacity: 0.35,
      textColor: '#ffffff',
      fontWeight: 500,
      fontSize: 15,
      outerRadius: 20,
      padding: 8,
    },
  },
  {
    id: 'balanced-frosted',
    name: 'Balanced Frosted',
    badge: 'AA Safe',
    settings: {
      blur: 24,
      tintColor: '#111827',
      tintOpacity: 0.56,
      saturation: 150,
      borderOpacity: 0.28,
      textColor: '#f8fafc',
      fontWeight: 500,
      fontSize: 15,
      outerRadius: 20,
      padding: 8,
    },
  },
  {
    id: 'aaa-obsidian',
    name: 'Obsidian High-Contrast',
    badge: 'AAA Safe',
    settings: {
      blur: 28,
      tintColor: '#090d16',
      tintOpacity: 0.82,
      saturation: 140,
      borderOpacity: 0.32,
      textColor: '#ffffff',
      fontWeight: 600,
      fontSize: 15,
      outerRadius: 18,
      padding: 6,
    },
  },
  {
    id: 'solar-light',
    name: 'Daylight Frost',
    badge: 'Light Glass',
    settings: {
      blur: 22,
      tintColor: '#f8fafc',
      tintOpacity: 0.76,
      saturation: 140,
      borderOpacity: 0.45,
      textColor: '#0f172a',
      fontWeight: 600,
      fontSize: 15,
      outerRadius: 20,
      padding: 8,
    },
  },
];

const toSvgUri = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const BUILTIN_WALLPAPERS: WallpaperOption[] = [
  {
    id: 'split-stress',
    name: '50/50 Dark & White Split',
    category: 'stress',
    src: toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
        <rect width="600" height="800" fill="#090d16"/>
        <rect x="600" width="600" height="800" fill="#f8fafc"/>
        <circle cx="600" cy="400" r="190" fill="#3b82f6" opacity="0.85"/>
      </svg>
    `),
  },
  {
    id: 'bright-sky',
    name: 'Bright Alpine Noon',
    category: 'stress',
    src: toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="50%" stop-color="#ffffff"/>
            <stop offset="100%" stop-color="#bae6fd"/>
          </linearGradient>
        </defs>
        <rect width="1200" height="800" fill="url(#sky)"/>
        <circle cx="880" cy="220" r="140" fill="#fef08a" opacity="0.9"/>
        <polygon points="0,800 380,460 760,800" fill="#cbd5e1"/>
        <polygon points="460,800 860,420 1200,800" fill="#94a3b8"/>
      </svg>
    `),
  },
  {
    id: 'macos-aurora',
    name: 'macOS Sequoia Aurora',
    category: 'gradient',
    src: toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#0f172a"/>
            <stop offset="45%" stop-color="#1e1b4b"/>
            <stop offset="100%" stop-color="#311042"/>
          </linearGradient>
          <radialGradient id="glow1" cx="30%" cy="35%" r="55%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.75"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="glow2" cx="75%" cy="65%" r="55%">
            <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.7"/>
            <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1200" height="800" fill="url(#bg)"/>
        <rect width="1200" height="800" fill="url(#glow1)"/>
        <rect width="1200" height="800" fill="url(#glow2)"/>
      </svg>
    `),
  },
  {
    id: 'checker-noise',
    name: 'High-Contrast Grid',
    category: 'stress',
    src: toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
        <defs>
          <pattern id="grid" width="80" height="80" patternUnits="userSpaceOnUse">
            <rect width="40" height="40" fill="#0f172a"/>
            <rect x="40" width="40" height="40" fill="#f1f5f9"/>
            <rect y="40" width="40" height="40" fill="#f1f5f9"/>
            <rect x="40" y="40" width="40" height="40" fill="#0f172a"/>
          </pattern>
        </defs>
        <rect width="1200" height="800" fill="url(#grid)"/>
      </svg>
    `),
  },
];