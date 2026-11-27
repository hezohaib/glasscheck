import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

interface DocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'workflow' | 'contrast' | 'physics' | 'accessibility' | 'about';

const GUIDE_TABS: Array<{ id: GuideTab; label: string }> = [
  { id: 'workflow', label: 'Workflow' },
  { id: 'contrast', label: 'Contrast Math' },
  { id: 'physics', label: 'Glass Physics' },
  { id: 'accessibility', label: 'Accessibility' },
  { id: 'about', label: 'About' },
];

export function DocsModal({ isOpen, onClose }: DocsModalProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('workflow');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-black/75"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-xl flex-col border-l border-white/[0.08] bg-[#111113] text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/[0.08] bg-[#18181B]">
              <BookOpen className="h-4 w-4 text-zinc-300" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-white">Guide</h2>
              <p className="truncate text-[11px] text-zinc-500">
                Studio workflow, contrast math, and export notes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.08] px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {GUIDE_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-8 shrink-0 rounded-md border px-3 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-white/[0.14] bg-[#202024] text-white'
                    : 'border-white/[0.08] bg-[#18181B] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs leading-relaxed text-zinc-300">
          {activeTab === 'workflow' && (
            <>
              <GuideBlock title="01 / Backdrop & component">
                Choose a wallpaper from the dock, switch the UI component in the
                toolbar, then drag the glass surface across bright and dark regions.
                Use the + button in the wallpaper dock to upload a custom image.
              </GuideBlock>
              <GuideBlock title="02 / Live contrast check">
                Watch the WCAG 2.1 ratio and APCA Lc score in the top toolbar. Weak
                regions are marked with a pulsing hotspot directly on the surface.
              </GuideBlock>
              <GuideBlock title="03 / Fine tuning">
                Use Auto-Fix for a fast readable tint, or tune blur, tint opacity,
                saturation, specular edge glow, typography, and concentric radius in
                the inspector.
              </GuideBlock>
              <GuideBlock title="04 / Stress test & export">
                Compare Before / After, enable Scroll Test for moving content, then
                open Export to copy CSS/SwiftUI or download an Audit PNG.
              </GuideBlock>
            </>
          )}

          {activeTab === 'contrast' && (
            <>
              <GuideBlock title="Why worst-case matters">
                Averages hide failures. A surface can average 6.5:1 while half of it
                sits over a bright highlight at 1.1:1. GlassCheck samples a grid
                across the actual glass rectangle and reports the weakest point.
              </GuideBlock>
              <GuideBlock title="WCAG 2.1 luminance ratio">
                sRGB channels are linearized, relative luminance is computed, and
                the ratio is `(L_light + 0.05) / (L_dark + 0.05)`. AA targets 4.5:1
                for body text and 3.0:1 for large bold text; AAA targets 7.0:1.
              </GuideBlock>
              <GuideBlock title="APCA perceptual contrast (Lc)">
                APCA models human adaptation and polarity rather than simple
                luminance. The studio treats Lc ≥ 60 as body-text pass and Lc ≥ 45
                as large-text pass.
              </GuideBlock>
              <GuideBlock title="Live sampling">
                Pixel data comes from an offscreen Canvas 2D pass over the selected
                wallpaper, composite settings, and scrolling stress layer. No image
                data leaves the browser.
              </GuideBlock>
            </>
          )}

          {activeTab === 'physics' && (
            <>
              <GuideBlock title="Backdrop blur">
                Diffuses high-frequency details behind the glass so letterforms
                remain crisp over photography and UI noise.
              </GuideBlock>
              <GuideBlock title="Tint opacity & tint color">
                Controls the translucent pigment layer composited over the blurred
                backdrop. Raising tint opacity is the fastest way to rescue failing
                contrast.
              </GuideBlock>
              <GuideBlock title="Saturation">
                Boosting saturation keeps colored wallpapers rich through frosted
                glass instead of washing them into flat gray.
              </GuideBlock>
              <GuideBlock title="Concentric radius rule">
                Nested items should stay optically parallel to their container:
                `Inner Radius = max(0, Outer Radius − Container Padding)`.
              </GuideBlock>
            </>
          )}

          {activeTab === 'accessibility' && (
            <>
              <GuideBlock title="Reduce Transparency">
                Simulates `prefers-reduced-transparency: reduce` by replacing
                translucent blur with a high-opacity solid surface.
              </GuideBlock>
              <GuideBlock title="Increase Contrast">
                Simulates `prefers-contrast: more` by strengthening tint density and
                the outer border hairline.
              </GuideBlock>
              <GuideBlock title="Dark / Light appearance">
                Switches foreground ink polarity so readability can be verified in
                both system appearances.
              </GuideBlock>
              <GuideBlock title="Exported fallbacks">
                Generated CSS includes the corresponding accessibility media queries
                so production styles match the simulated states.
              </GuideBlock>
            </>
          )}

          {activeTab === 'about' && (
            <>
              <GuideBlock title="Privacy">
                GlassCheck is 100% client-side. Wallpaper uploads, pixel sampling,
                and PNG generation run entirely in your browser. No images are
                uploaded to any server.
              </GuideBlock>
              <GuideBlock title="License">
                Open source under the MIT License.
              </GuideBlock>
              <GuideBlock title="Standards">
                Built around WCAG 2.1 AA/AAA luminance ratios, APCA-W3 perceptual
                contrast, and macOS Human Interface accessibility behavior.
              </GuideBlock>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function GuideBlock({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-1.5 rounded-md border border-white/[0.08] bg-[#18181B] p-3.5">
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
        {title}
      </h3>
      <p className="text-xs text-zinc-300">{children}</p>
    </section>
  );
}
