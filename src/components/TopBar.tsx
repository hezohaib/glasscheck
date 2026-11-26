import { Layers } from 'lucide-react';
import type { GlassPreset } from '../types/glass';

interface TopBarProps {
  presets: GlassPreset[];
  activePresetId: string | null;
  onSelectPreset: (preset: GlassPreset) => void;
  onOpenComponentsModal: () => void;
  onOpenCodeModal: () => void;
  onDownloadAuditCard: () => void;
}

export function TopBar({
  presets,
  activePresetId,
  onSelectPreset,
  onOpenComponentsModal,
  onOpenCodeModal,
  onDownloadAuditCard,
}: TopBarProps) {
  return (
    <header className="h-13 px-4 border-b border-zinc-800 bg-[#000000] flex items-center justify-between gap-4 select-none shrink-0">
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
        className="hidden lg:flex items-center gap-1 bg-zinc-900 p-0.5 rounded-md border border-zinc-800 shrink-0"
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
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenComponentsModal}
          className="h-8 px-2.5 rounded-md text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          Components
        </button>

        <button
          type="button"
          onClick={onOpenCodeModal}
          className="h-8 px-3 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
        >
          Export Code
        </button>

        <button
          type="button"
          onClick={onDownloadAuditCard}
          className="h-8 px-3 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
        >
          Audit PNG
        </button>
      </div>
    </header>
  );
}