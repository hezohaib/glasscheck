export type FontWeightOption = 400 | 500 | 600 | 700;

export type PreviewComponentType =
  | 'control-center'
  | 'navbar'
  | 'music-player'
  | 'notifications';

export interface GlassSettings {
  blur: number;          // px (0 - 40)
  tintColor: string;     // hex color e.g. "#ffffff" or "#16181d"
  tintOpacity: number;   // 0 - 1
  saturation: number;    // % (100 - 200)
  borderOpacity: number; // 0 - 1 (specular highlight)
  textColor: string;     // hex color
  fontWeight: FontWeightOption;
  fontSize: number;      // px (13 - 24)
  outerRadius: number;   // px (concentric corner radius)
  padding: number;       // px (concentric corner radius)
}

export interface AccessibilityOverrides {
  colorScheme: 'dark' | 'light';
  reduceTransparency: boolean;
  increaseContrast: boolean;
}

export interface ContrastMetrics {
  averageRatio: number;
  worstCaseRatio: number;
  apcaScore: number;
  wcagAA: boolean;
  wcagAAA: boolean;
  apcaPass: boolean;
  worstCasePoint: { x: number; y: number } | null;
}

/** Optical knobs only. Geometry and typography are never preset-owned. */
export type GlassOptics = Pick<
  GlassSettings,
  'blur' | 'tintColor' | 'tintOpacity' | 'saturation' | 'borderOpacity'
>;

export interface GlassPreset {
  id: string;
  name: string;
  badge: string;
  settings: GlassOptics;
}

export interface WallpaperOption {
  id: string;
  name: string;
  category: 'gradient' | 'stress' | 'custom';
  src: string;
  /** CSS object-position used below the lg breakpoint for landscape wallpapers. */
  mobilePosition?: string;
}