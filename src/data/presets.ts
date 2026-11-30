import type {
  GlassOptics,
  GlassPreset,
  WallpaperOption,
} from '../types/glass';

/**
 * Presets carry glass optics only. Toggling one must never resize the card or
 * change its concentric corners, padding, or typography.
 */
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
    },
  },
  {
    id: 'balanced-frosted',
    name: 'Balanced Frosted',
    badge: 'AA Safe',
    settings: {
      blur: 22,
      tintColor: '#18181b',
      tintOpacity: 0.18,
      saturation: 180,
      borderOpacity: 0.28,
    },
  },
  {
    id: 'aaa-obsidian',
    name: 'Obsidian High-Contrast',
    badge: 'AAA Safe',
    settings: {
      blur: 28,
      tintColor: '#09090b',
      tintOpacity: 0.82,
      saturation: 140,
      borderOpacity: 0.32,
    },
  },
  {
    id: 'solar-light',
    name: 'Daylight Frost',
    badge: 'Light Glass',
    settings: {
      blur: 22,
      tintColor: '#fafafa',
      tintOpacity: 0.76,
      saturation: 140,
      borderOpacity: 0.45,
    },
  },
];

/** Extract the preset-owned slice of a full settings object. */
export function getGlassOptics(settings: GlassOptics): GlassOptics {
  return {
    blur: settings.blur,
    tintColor: settings.tintColor,
    tintOpacity: settings.tintOpacity,
    saturation: settings.saturation,
    borderOpacity: settings.borderOpacity,
  };
}

/** Preset activation is detected from optics alone, never from geometry. */
export function matchesPresetOptics(
  settings: GlassOptics,
  preset: GlassPreset
): boolean {
  const optics = getGlassOptics(settings);
  return (Object.keys(preset.settings) as Array<keyof GlassOptics>).every(
    (key) => optics[key] === preset.settings[key]
  );
}

const toSvgUri = (svg: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;

export const BUILTIN_WALLPAPERS: WallpaperOption[] = [
  {
    id: 'macos-26',
    name: 'macOS 26',
    category: 'gradient',
    src: '/wallpapers/macos-26.png',
    mobilePosition: '35% center',
  },
  {
    id: 'macos-26-light',
    name: 'macOS 26 Light',
    category: 'gradient',
    src: '/wallpapers/macos26.1.jpg',
    mobilePosition: '55% 62%',
  },
  {
    id: 'macos-26-alt',
    name: 'macOS 26 Alt',
    category: 'gradient',
    src: '/wallpapers/macos-26.2.png',
    mobilePosition: '40% center',
  },
  {
    id: 'macos-26-mint',
    name: 'macOS 26 Mint',
    category: 'gradient',
    src: '/wallpapers/macos.26.5.jpg',
    mobilePosition: '45% center',
  },
  {
    id: 'split-stress',
    name: '50/50 Dark & White Split',
    category: 'stress',
    src: toSvgUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800">
        <rect width="600" height="800" fill="#09090b"/>
        <rect x="600" width="600" height="800" fill="#fafafa"/>
        <circle cx="600" cy="400" r="190" fill="#3b82f6" opacity="0.85"/>
      </svg>
    `),
  },
];

export const DEFAULT_WALLPAPER = BUILTIN_WALLPAPERS[0];

/** Mirrors Tailwind's `lg` breakpoint so DOM framing and canvas sampling agree. */
export const LG_VIEWPORT_QUERY = '(min-width: 1024px)';
const DESKTOP_WALLPAPER_POSITION = 'center center';

export function isMobileWallpaperViewport(): boolean {
  // Server and hydration start from the desktop framing, then the matchMedia
  // effects below apply the mobile focal point without a markup mismatch.
  return (
    typeof window !== 'undefined' && !window.matchMedia(LG_VIEWPORT_QUERY).matches
  );
}

export function resolveWallpaperPosition(
  wallpaper: WallpaperOption,
  isMobile: boolean
): string {
  return isMobile && wallpaper.mobilePosition
    ? wallpaper.mobilePosition
    : DESKTOP_WALLPAPER_POSITION;
}

const POSITION_KEYWORDS: Record<string, number> = {
  left: 0,
  top: 0,
  center: 0.5,
  right: 1,
  bottom: 1,
};

function parsePositionToken(token: string): number {
  const value = token.trim().toLowerCase();
  if (value in POSITION_KEYWORDS) return POSITION_KEYWORDS[value];

  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return 0.5;
  const normalized = value.endsWith('%') ? parsed / 100 : parsed;
  return Math.max(0, Math.min(1, normalized));
}

/** Converts CSS object-position to normalized cover-crop focal coordinates. */
export function parseObjectPosition(position: string): { x: number; y: number } {
  const tokens = position.trim().split(/\s+/).filter(Boolean);
  const first = tokens[0] ?? 'center';
  const second = tokens[1];
  const firstLower = first.toLowerCase();
  const secondLower = second?.toLowerCase();

  // CSS allows vertical keywords first; normalize those before parsing.
  if (second && (firstLower === 'top' || firstLower === 'bottom')) {
    const secondIsVertical =
      secondLower === 'top' || secondLower === 'bottom';
    return secondIsVertical
      ? { x: parsePositionToken(first), y: parsePositionToken(second) }
      : { x: parsePositionToken(second), y: parsePositionToken(first) };
  }
  if (tokens.length === 1 && (firstLower === 'top' || firstLower === 'bottom')) {
    return { x: 0.5, y: parsePositionToken(first) };
  }

  return {
    x: parsePositionToken(first),
    y: second ? parsePositionToken(second) : 0.5,
  };
}

export function getWallpaperFocalPoint(
  wallpaper: WallpaperOption,
  isMobile: boolean
): { x: number; y: number } {
  return parseObjectPosition(resolveWallpaperPosition(wallpaper, isMobile));
}