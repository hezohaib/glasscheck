import { ArrowUp, Layers } from 'lucide-react';

interface FooterProps {
  onJumpToTop: () => void;
  onJumpToLab: () => void;
  onJumpToDocs: () => void;
  onOpenCodeModal: () => void;
}

export function Footer({
  onJumpToTop,
  onJumpToLab,
  onJumpToDocs,
  onOpenCodeModal,
}: FooterProps) {
  return (
    <footer className="border-t border-white/10 bg-[#000000] text-slate-400">
      <div className="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        {/* Left: Brand & Purpose */}
        <div className="space-y-2 max-w-md">
          <div className="flex items-center gap-2 text-white font-semibold text-sm">
            <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-800 flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-zinc-300" />
            </div>
            <span>GlassCheck</span>
            <span className="text-xs font-normal text-slate-500">
              • Liquid Glass Readability Lab
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Real-time pixel-sampling contrast engine for translucent UI. Built
            with WCAG 2.1 luminance math, APCA perceptual contrast, and macOS
            accessibility media queries.
          </p>
        </div>

        {/* Right: Quick Links & Back to Top */}
        <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
          <button
            type="button"
            onClick={onJumpToLab}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Interactive Lab
          </button>
          <button
            type="button"
            onClick={onJumpToDocs}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Components
          </button>
          <button
            type="button"
            onClick={onOpenCodeModal}
            className="hover:text-white transition-colors cursor-pointer"
          >
            CSS &amp; SwiftUI Export
          </button>
          <button
            type="button"
            onClick={onJumpToTop}
            className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Legal / Tech Strip */}
      <div className="border-t border-white/5 py-4 px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            Open-Source MIT License • Client-side Canvas 2D pixel analysis (zero
            images uploaded to any server)
          </span>
          <span>WCAG 2.1 AA/AAA • APCA-W3 • macOS HIG</span>
        </div>
      </div>
    </footer>
  );
}