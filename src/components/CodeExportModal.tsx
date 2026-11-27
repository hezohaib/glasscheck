import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { GlassSettings } from '../types/glass';
import {
  generateCssSnippet,
  generateSwiftUiSnippet,
} from '../utils/codeGenerator';

interface CodeExportModalProps {
  isOpen: boolean;
  settings: GlassSettings;
  onClose: () => void;
  onDownloadAuditCard: () => void;
}

type CopyKind = 'css' | 'swiftui';

export function CodeExportModal({
  isOpen,
  settings,
  onClose,
  onDownloadAuditCard,
}: CodeExportModalProps) {
  const [copied, setCopied] = useState<CopyKind | null>(null);

  if (!isOpen) return null;

  const copySnippet = async (kind: CopyKind) => {
    const snippet =
      kind === 'css'
        ? generateCssSnippet(settings)
        : generateSwiftUiSnippet(settings);

    try {
      await navigator.clipboard.writeText(snippet);
    } catch {
      // Fallback if clipboard permission is blocked
      const textarea = document.createElement('textarea');
      textarea.value = snippet;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-md border border-white/[0.08] bg-[#111113]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Export</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Generated locally from the current glass settings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export"
            className="grid h-8 w-8 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1 p-2">
          <ExportAction
            title="Copy CSS"
            description="Includes a11y media-query fallbacks"
            icon={Copy}
            done={copied === 'css'}
            onClick={() => void copySnippet('css')}
          />
          <ExportAction
            title="Copy SwiftUI"
            description="Material mapping for Apple platforms"
            icon={Copy}
            done={copied === 'swiftui'}
            onClick={() => void copySnippet('swiftui')}
          />
          <ExportAction
            title="Download Audit PNG"
            description="2x Retina WCAG + APCA summary card"
            icon={Download}
            onClick={() => {
              onDownloadAuditCard();
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}

interface ExportActionProps {
  title: string;
  description: string;
  icon: typeof Copy;
  done?: boolean;
  onClick: () => void;
}

function ExportAction({
  title,
  description,
  icon: Icon,
  done = false,
  onClick,
}: ExportActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-md border border-transparent px-3 py-2.5 text-left transition-colors hover:border-white/[0.08] hover:bg-[#18181B]"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/[0.08] bg-[#18181B] text-zinc-300">
        {done ? (
          <Check className="h-4 w-4 text-emerald-400" />
        ) : (
          <Icon className="h-4 w-4" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-zinc-100">
          {done ? 'Copied!' : title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-zinc-500">
          {description}
        </span>
      </span>
    </button>
  );
}
