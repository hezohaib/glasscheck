import { Layers, Moon, Sun } from 'lucide-react';

import type { GlassPreset } from '../types/glass';

interface TopBarProps {
  presets: GlassPreset[];
  activePresetId: string | null;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
  onSelectPreset: (preset: GlassPreset) => void;
  onOpenComponentsModal: () => void;
  onOpenGuide: () => void;
  onOpenCodeModal: () => void;
  onDownloadAuditCard: () => void;
}

export function TopBar({
  presets,
  activePresetId,
  themeMode,
  onToggleTheme,
  onSelectPreset,
  onOpenGuide,
  onOpenCodeModal,
  onDownloadAuditCard,
}: TopBarProps) {
 return (
    <header
      className={`min-h-13 py-2 sm:py-0 sm:h-13 px-2.5 sm:px-4 border-b backdrop-blur-md flex items-center justify-between gap-2 sm:gap-4 select-none shrink-0 transition-colors ${
        themeMode === 'light'
          ? 'border-zinc-200 bg-white/85 text-zinc-900'
          : 'border-white/10 bg-black/65 text-zinc-100'
      }`}
    >
      
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <Layers
          className={`w-4 h-4 ${
            themeMode === 'light' ? 'text-zinc-800' : 'text-zinc-200'
          }`}
        />
        <span
          className={`text-sm font-semibold tracking-tight ${
            themeMode === 'light' ? 'text-zinc-900' : 'text-zinc-100'
          }`}
        >
          GlassCheck
        </span>
      </div>

      {/* Flat Preset Switcher */}
      <nav
        aria-label="Glass Presets"
        className={`hidden lg:flex items-center gap-1 backdrop-blur-sm p-0.5 rounded-md border shrink-0 ${
          themeMode === 'light'
            ? 'bg-zinc-100 border-zinc-200'
            : 'bg-white/[0.04] border-white/10'
        }`}
      >
        {presets.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? themeMode === 'light'
                    ? 'bg-white text-zinc-900 shadow-xs'
                    : 'bg-zinc-800 text-white'
                  : themeMode === 'light'
                    ? 'text-zinc-600 hover:text-zinc-900'
                    : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </nav>

      {/* Clean Text Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle dark or light theme"
          className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-md border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
            themeMode === 'light'
              ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-300 text-zinc-800'
              : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-200'
          }`}
        >
          {themeMode === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-zinc-300" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-zinc-700" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenGuide}
          className={`h-7 sm:h-8 px-2 sm:px-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            themeMode === 'light'
              ? 'text-zinc-700 hover:text-zinc-950'
              : 'text-zinc-300 hover:text-white'
          }`}
        >
          Guide
        </button>

        <button
          type="button"
          onClick={onOpenCodeModal}
          className="uiverse-btn h-7 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-medium"
        >
          <span className="uiverse-btn-content">Export</span>
        </button>

        <button
          type="button"
          onClick={onDownloadAuditCard}
          className="uiverse-btn h-7 px-2.5 sm:px-3.5 text-[11px] sm:text-xs font-semibold"
        >
          <span className="uiverse-btn-content">Audit PNG</span>
        </button>
      </div>
    </header>
  );
}