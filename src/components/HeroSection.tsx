interface HeroSectionProps {
  onJumpToLab: () => void;
  onJumpToDocs: () => void;
}

export function HeroSection({ onJumpToLab, onJumpToDocs }: HeroSectionProps) {
  return (
    <section className="border-b border-zinc-800 bg-[#000000]">
      <div className="max-w-6xl mx-auto px-6 py-14 md:py-18">
        <div className="max-w-2xl space-y-5">
          <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">
            GlassCheck v1.0 &mdash; MIT Open Source
          </p>

          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-100 leading-[1.18]">
            Pixel-level contrast testing for translucent UI.
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Flat hex contrast checkers cannot measure live{' '}
            <code className="text-xs font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-200">
              backdrop-filter: blur()
            </code>{' '}
            surfaces over real imagery. Drag frosted components across bright and
            dark backdrops to find worst-case WCAG 2.1 and APCA failures before
            shipping.
          </p>

          {/* Clean Flat Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onJumpToLab}
              className="h-9 px-4 rounded-md bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
            >
              Open Workbench
            </button>

            <button
              type="button"
              onClick={onJumpToDocs}
              className="h-9 px-4 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              Components
            </button>
          </div>

          {/* Minimal Spec Strip */}
          <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-mono text-zinc-500">
            <span>WCAG 2.1 AA/AAA</span>
            <span>APCA Lc</span>
            <span>Concentric Radius Math</span>
            <span>CSS &amp; SwiftUI Output</span>
          </div>
        </div>
      </div>
    </section>
  );
}