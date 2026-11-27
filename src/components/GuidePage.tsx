import { ArrowLeft, CheckCircle2, Layers, Moon, Sliders, Sparkles, Sun } from 'lucide-react';

interface GuidePageProps {
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
  onBackToWorkbench: () => void;
}

export function GuidePage({
  themeMode,
  onToggleTheme,
  onBackToWorkbench,
}: GuidePageProps) {
  return (
    <div
      className={`min-h-screen transition-colors ${
        themeMode === 'light'
          ? 'bg-zinc-100 text-zinc-900'
          : 'bg-[#000000] text-zinc-100'
      }`}
    >
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {/* Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 border-b pb-6 ${
            themeMode === 'light' ? 'border-zinc-200' : 'border-zinc-900'
          }`}
        >
          <div className="space-y-1.5">
            <div
              className={`text-[11px] font-semibold uppercase tracking-wider ${
                themeMode === 'light' ? 'text-zinc-500' : 'text-zinc-400'
              }`}
            >
              GlassCheck Documentation
            </div>
            <h1
              className={`text-2xl sm:text-3xl font-semibold tracking-tight ${
                themeMode === 'light' ? 'text-zinc-950' : 'text-white'
              }`}
            >
              How to Use GlassCheck
            </h1>
            <p
              className={`text-sm max-w-2xl ${
                themeMode === 'light' ? 'text-zinc-600' : 'text-zinc-400'
              }`}
            >
              A practical guide to testing live contrast over translucent surfaces, inspecting macOS accessibility states, and exporting production code and audit cards.
            </p>
          </div>

        <button
            type="button"
            onClick={onBackToWorkbench}
            className="uiverse-btn h-9 px-4 text-xs font-semibold"
          >
            <span className="uiverse-btn-content">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Workbench</span>
            </span>
          </button>

        </div>

        {/* Step-by-Step Workflow */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-zinc-400" />
            Step-by-Step Workflow
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-1.5">
              <div className="text-xs font-mono text-zinc-400">01 / BACKDROP &amp; COMPONENT</div>
              <h3 className="text-sm font-semibold text-white">Choose a Wallpaper and UI Component</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Pick a built-in wallpaper from the bottom bar or upload your own via <strong>Custom Wallpaper</strong>. Switch between <em>Control Center</em>, <em>Floating Navbar</em>, <em>Music Widget</em>, or <em>Notifications</em>, and drag the surface across bright and dark areas.
              </p>
            </div>

            <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-1.5">
              <div className="text-xs font-mono text-zinc-400">02 / LIVE CONTRAST CHECK</div>
              <h3 className="text-sm font-semibold text-white">Inspect WCAG and APCA Scores</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Monitor the live <strong>Worst-Case WCAG</strong> ratio and <strong>APCA Score (Lc)</strong> in the top HUD. Weak contrast regions are highlighted on the card with a <em>Low Contrast</em> badge.
              </p>
            </div>

            <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-1.5">
              <div className="text-xs font-mono text-zinc-400">03 / FINE TUNING</div>
              <h3 className="text-sm font-semibold text-white">Use Auto-Fix or Sidebar Controls</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Click <strong>Auto-Fix Contrast</strong> for a quick readability adjustment, or customize blur, tint opacity, saturation, specular edge glow, foreground text, and concentric radius from the sidebar.
              </p>
            </div>

            <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-1.5">
              <div className="text-xs font-mono text-zinc-400">04 / STRESS TEST &amp; EXPORT</div>
              <h3 className="text-sm font-semibold text-white">Compare, Scroll Test, and Export</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Use <strong>Before / After</strong> to compare against the baseline and <strong>Scroll Test</strong> to inspect blur over moving content. Export final styles via <strong>Export Code</strong> or download an <strong>Audit PNG</strong>.
              </p>
            </div>
          </div>
        </section>

        {/* Controls & Metrics Reference */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-2.5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-zinc-400" />
              What Sidebar Controls Do
            </h2>
            <ul className="text-xs text-zinc-400 space-y-2 leading-relaxed">
              <li><strong className="text-zinc-200">macOS Accessibility:</strong> Simulates dark or light appearance, <em>Reduce Transparency</em>, and <em>Increase Contrast</em>.</li>
              <li><strong className="text-zinc-200">Glass Physics:</strong> Controls backdrop blur, tint opacity, saturation, specular border, and tint color.</li>
              <li><strong className="text-zinc-200">Foreground Text:</strong> Adjusts text color, font size, and font weight.</li>
              <li><strong className="text-zinc-200">Concentric Radius:</strong> Calculates the inner corner radius from outer radius and padding.</li>
            </ul>
          </div>

          <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 space-y-2.5">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-zinc-400" />
              Checklist Before Shipping
            </h2>
            <ul className="text-xs text-zinc-400 space-y-2 leading-relaxed">
              <li><strong className="text-zinc-200">Bright &amp; Dark Backdrops:</strong> Drag the card across both light and dark regions of your wallpaper.</li>
              <li><strong className="text-zinc-200">Scroll Stress:</strong> Enable scrolling content to verify contrast holds up during motion.</li>
              <li><strong className="text-zinc-200">Accessibility Modes:</strong> Toggle <em>Reduce Transparency</em> and <em>Increase Contrast</em> to verify fallbacks.</li>
              <li><strong className="text-zinc-200">Export:</strong> Copy generated code and download an Audit PNG for handoff.</li>
            </ul>
          </div>
        </section>

        {/* Bottom CTA */}
        <div className="p-4 rounded-md bg-[#0a0a0a] border border-zinc-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-zinc-300">
            <Layers className="w-4 h-4 text-zinc-400" />
            <span>Ready to test your glass surface live?</span>
          </div>
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="uiverse-btn h-8 px-4 text-xs font-medium"
          >
            <span className="uiverse-btn-content">Open Workbench</span>
          </button>
        </div>
      </div>
    </div>
  );
}