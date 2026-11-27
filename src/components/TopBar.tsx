import { Layers } from 'lucide-react';
import type { GlassPreset } from '../types/glass';

interface TopBarProps {
  presets: GlassPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: GlassPreset) => void;
  onOpenComponentsModal: () => void;
  onOpenGuide: () => void;
  onOpenCodeModal: () => void;
  onDownloadAuditCard: () => void;
}

export function TopBar({
  presets,
  activePresetId,
  onSelectPreset,
  onOpenGuide,
  onOpenCodeModal,
  onDownloadAuditCard,
}: TopBarProps) {
 return (
    <header className="min-h-13 py-2 sm:py-0 sm:h-13 px-2.5 sm:px-4 border-b border-white/10 bg-black/65 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-4 select-none shrink-0">
      {/* Brand */}
      <div className="flex items-center gap-2 shrink-0">
        <Layers className="w-4 h-4 text-zinc-200" />
        <span className="text-sm font-semibold tracking-tight text-zinc-100">
          GlassCheck
        </span>
      </div>

      {/* Flat Preset Switcher */}
      <nav
        aria-label="Glass Presets"
        className="hidden lg:flex items-center gap-1 bg-white/[0.04] backdrop-blur-sm p-0.5 rounded-md border border-white/10 shrink-0"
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
                  ? 'bg-zinc-800 text-white'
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
          onClick={onOpenGuide}
          className="h-7 sm:h-8 px-2 sm:px-2.5 rounded-md text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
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