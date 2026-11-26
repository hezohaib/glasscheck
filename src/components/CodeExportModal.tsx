import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { GlassSettings } from '../types/glass';
import {
  generateCssSnippet,
  generateSwiftUiSnippet,
} from '../utils/codeGenerator';

interface CodeExportModalProps {
  isOpen: boolean;
  settings: GlassSettings;
  onClose: () => void;
}

export function CodeExportModal({
  isOpen,
  settings,
  onClose,
}: CodeExportModalProps) {
  const [activeTab, setActiveTab] = useState<'css' | 'swiftui'>('css');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const snippet =
    activeTab === 'css'
      ? generateCssSnippet(settings)
      : generateSwiftUiSnippet(settings);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback if clipboard permission is blocked
      const textarea = document.createElement('textarea');
      textarea.value = snippet;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#121214] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('css')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'css'
                  ? 'bg-sky-500/20 text-zinc-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              CSS + A11y Queries
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('swiftui')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'swiftui'
                  ? 'bg-sky-500/20 text-zinc-200 border border-sky-400/35'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              SwiftUI Material
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="h-8 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Code</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Code Viewer */}
        <pre className="p-5 overflow-auto text-xs font-mono leading-relaxed text-slate-200 bg-[#0a0d14] select-all">
          <code>{snippet}</code>
        </pre>
      </div>
    </div>
  );
}