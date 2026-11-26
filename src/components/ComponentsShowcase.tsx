import type { PreviewComponentType } from '../types/glass';

interface ComponentsShowcaseProps {
  onTryComponent: (component: PreviewComponentType) => void;
  onJumpToLab: () => void;
}

const UI_COMPONENTS: Array<{
  id: PreviewComponentType;
  name: string;
  role: string;
  details: string;
}> = [
  {
    id: 'control-center',
    name: 'Control Center',
    role: 'Multi-module glass grid with nested sliders & toggles',
    details:
      'Tests inner concentric radius math and thin white slider tracks against bright backgrounds where low-opacity fills disappear.',
  },
  {
    id: 'navbar',
    name: 'Floating Navbar',
    role: 'Full-width sticky navigation bar over scrolling pages',
    details:
      'Simulates header links and action buttons floating over mixed-luminance photography and white document scroll.',
  },
  {
    id: 'music-player',
    name: 'Music Widget',
    role: 'Compact media card with primary & secondary text hierarchy',
    details:
      'Checks whether muted track subtitles and playback controls hold WCAG AA/APCA contrast when dragged across light areas.',
  },
  {
    id: 'notifications',
    name: 'Notification Stack',
    role: 'Layered alert banners with high-density body copy',
    details:
      'Validates small 13px–14px alert timestamps and message text where subtle blur alone fails readability.',
  },
];

const ENGINE_MODULES = [
  {
    name: 'Worst-Case Pixel Sampler',
    details:
      'Samples a grid across the glass surface in real time and flags the exact (X, Y) coordinate with the lowest WCAG 2.1 & APCA Lc score.',
  },
  {
    name: 'Auto-Fix Contrast Solver',
    details:
      'Computes the minimum tint opacity required to pass AA/AAA readability without turning frosted glass into a solid block.',
  },
  {
    name: 'macOS Accessibility Simulator',
    details:
      'Previews Reduce Transparency and Increase Contrast overrides live and outputs matching CSS media queries.',
  },
  {
    name: 'CSS & SwiftUI Code Exporter',
    details:
      'Generates copy-paste backdrop-filter CSS, SwiftUI .ultraThinMaterial modifiers, and 2x Retina Audit PNG reports.',
  },
];

export function ComponentsShowcase({
  onTryComponent,
  onJumpToLab,
}: ComponentsShowcaseProps) {
  return (
    <section
      id="components"
      className="border-t border-zinc-900 bg-[#000000] py-16"
    >
      <div className="max-w-6xl mx-auto px-6 space-y-14">
        {/* Part 1: Testable UI Components */}
        <div className="space-y-6">
          <div className="space-y-1.5">
            <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              UI Components
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
              Testable Translucent Surfaces
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {UI_COMPONENTS.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-md bg-[#050505] border border-zinc-900 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-zinc-100">
                      {item.name}
                    </h3>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {item.id}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-300">
                    {item.role}
                  </p>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {item.details}
                  </p>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => onTryComponent(item.id)}
                    className="h-8 px-3 rounded-md bg-[#0a0a0a] hover:bg-[#141414] border border-zinc-900 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                  >
                    Load in Workbench
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Part 2: Core Audit Tools */}
        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">
                Core Tools
              </p>
              <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
                Built-In Contrast &amp; Export Modules
              </h2>
            </div>

            <button
              type="button"
              onClick={onJumpToLab}
              className="h-8 px-3 rounded-md bg-[#0a0a0a] hover:bg-[#141414] border border-zinc-900 text-xs font-medium text-zinc-300 transition-colors cursor-pointer shrink-0"
            >
              Open Lab
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ENGINE_MODULES.map((mod) => (
              <div
                key={mod.name}
                className="p-4 rounded-md bg-[#050505] border border-zinc-900 space-y-2"
              >
                <h3 className="text-xs font-semibold text-zinc-100">
                  {mod.name}
                </h3>
                <p className="text-xs text-zinc-500 leading-relaxed">
                  {mod.details}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}