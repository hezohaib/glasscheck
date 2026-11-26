import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  Layers,
  ShieldAlert,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';

interface DocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DocTab = 'quickstart' | 'contrast' | 'physics' | 'accessibility';

const DOC_TABS: Array<{ id: DocTab; label: string; icon: typeof BookOpen }> = [
  { id: 'quickstart', label: '1. Quick Start & Workflow', icon: Compass },
  { id: 'contrast', label: '2. WCAG & APCA Metrics', icon: ShieldAlert },
  { id: 'physics', label: '3. Glass Physics & Radius', icon: Sliders },
  { id: 'accessibility', label: '4. macOS Accessibility', icon: Eye },
];

export function DocsModal({ isOpen, onClose }: DocsModalProps) {
  const [activeTab, setActiveTab] = useState<DocTab>('quickstart');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-[#121214] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#121214]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-zinc-800 border border-zinc-800 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-zinc-300" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                GlassCheck Documentation &amp; Design Guide
              </h2>
              <p className="text-xs text-slate-400">
                Everything you need to design, test, and ship readable translucent UI
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close documentation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-2.5 border-b border-white/10 bg-[#121214]/60 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {DOC_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500/20 text-zinc-200 border border-sky-400/35'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="p-6 overflow-y-auto space-y-6 text-sm text-slate-300 leading-relaxed">
          {activeTab === 'quickstart' && (
            <>
              <div className="p-4 rounded-md bg-white/[0.03] border border-white/10 space-y-2">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-zinc-300" />
                  What is GlassCheck &amp; Why Does It Exist?
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Translucent &ldquo;Liquid Glass&rdquo; interfaces look great on dark wallpapers,
                  but text often becomes completely unreadable when a bright image, white
                  window, or scrolling document passes behind the glass. Traditional contrast
                  checkers only test two flat hex colors—they cannot measure live{' '}
                  <code className="text-zinc-200">backdrop-filter: blur()</code> over real
                  photography. GlassCheck samples every pixel underneath your glass surface in
                  real time to catch hidden contrast failures before you ship.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  4-Step Workflow for Designers &amp; Developers
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <StepCard
                    step="Step 01"
                    title="Pick a UI Component & Wallpaper"
                    body="Switch between Control Center, Floating Navbar, Music Widget, or Notifications. Test against the 50/50 Split, bright alpine skies, or upload your own app wallpaper."
                  />
                  <StepCard
                    step="Step 02"
                    title="Drag Glass & Run Scroll Stress-Test"
                    body="Drag the glass surface across bright and dark areas. Turn on 'Scroll Test' to simulate a white document page scrolling underneath your floating UI."
                  />
                  <StepCard
                    step="Step 03"
                    title="Inspect the Red Hotspot & Scores"
                    body="If a pulsing red dot appears on your glass, that exact coordinate fails readability. Check the Worst-Case WCAG ratio and APCA Lc score in the top-left HUD."
                  />
                  <StepCard
                    step="Step 04"
                    title="Auto-Fix & Export Production Code"
                    body="Click 'Auto-Fix Contrast' to compute the minimum tint needed to pass AA/AAA without losing glass aesthetics, compare Before/After, and export CSS or SwiftUI."
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'contrast' && (
            <div className="space-y-4">
              <div className="p-4 rounded-md bg-white/[0.03] border border-white/10 space-y-2">
                <h3 className="text-base font-semibold text-white">
                  Why &ldquo;Worst-Case&rdquo; Matters More Than Average Contrast
                </h3>
                <p className="text-xs text-slate-300">
                  If half your navbar sits over a dark mountain (12:1 contrast) and the other
                  half sits over bright snow (1.1:1 contrast), the average ratio looks like a
                  passing 6.5:1—yet half your text is invisible. GlassCheck divides your glass
                  into a high-resolution sampling grid and reports the single weakest point.
                </p>
              </div>

              <div className="overflow-x-auto rounded-md border border-white/10">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white/[0.04] text-slate-200 border-b border-white/10">
                    <tr>
                      <th className="py-2.5 px-3.5 font-semibold">Metric</th>
                      <th className="py-2.5 px-3.5 font-semibold">Passing Target</th>
                      <th className="py-2.5 px-3.5 font-semibold">What It Measures</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    <tr>
                      <td className="py-2.5 px-3.5 font-mono text-zinc-200">
                        Worst-Case WCAG
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-emerald-300">
                        &ge; 4.5:1 (AA) / &ge; 7.0:1 (AAA)
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-300">
                        Lowest luminance contrast ratio found anywhere beneath the glass card.
                        Large bold text (&ge;18px, 600+) passes AA at 3.0:1.
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3.5 font-mono text-zinc-200">
                        APCA Score (Lc)
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-emerald-300">
                        Lc &ge; 60 (Body) / Lc &ge; 45 (Large)
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-300">
                        Accessible Perceptual Contrast Algorithm (WCAG 3 draft). Models human eye
                        adaptation and polarity (light-on-dark vs. dark-on-light).
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 px-3.5 font-mono text-rose-300">
                        Pulsing Red Dot
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-200">Hidden when passing</td>
                      <td className="py-2.5 px-3.5 text-slate-300">
                        Pinpoints the exact (X, Y) pixel coordinate where background brightness
                        washes out your foreground text.
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'physics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <InfoBlock
                  title="Backdrop Blur (0px – 40px)"
                  desc="Diffuses high-frequency background details (like sharp text or tree branches) behind the panel so letterforms stay crisp."
                />
                <InfoBlock
                  title="Tint Opacity & Tint Color"
                  desc="Controls the translucent pigment layer composited over the blurred backdrop. Raising tint opacity is the fastest way to rescue failing contrast."
                />
                <InfoBlock
                  title="Backdrop Saturation (100% – 200%)"
                  desc="Apple's vibrancy technique: boosting saturation keeps colored wallpapers looking rich and luminous through frosted glass instead of muddy gray."
                />
                <InfoBlock
                  title="Specular Edge Glow"
                  desc="Simulates physical light catching the chamfered top and outer edge of a glass sheet, separating the panel from dark backgrounds."
                />
              </div>

              <div className="p-4 rounded-md bg-sky-500/10 border border-zinc-800 space-y-1.5">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Concentric Corner Radius Rule
                </h4>
                <p className="text-xs text-slate-200">
                  When a nested card sits inside a padded glass container, using the same border
                  radius makes the corners look pinched. Keep corners optically parallel using:{' '}
                  <code className="px-1.5 py-0.5 rounded bg-black/40 text-zinc-200">
                    Inner Radius = Outer Radius &minus; Container Padding
                  </code>
                  .
                </p>
              </div>
            </div>
          )}

          {activeTab === 'accessibility' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                Production macOS and web applications must respect system-level visual
                accessibility preferences. GlassCheck lets you preview both overrides live and
                automatically includes their media queries in your exported CSS:
              </p>

              <div className="space-y-3">
                <div className="p-4 rounded-md bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-xs font-semibold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Reduce Transparency (prefers-reduced-transparency: reduce)
                  </div>
                  <p className="text-xs text-slate-300">
                    Replaces translucent blur with a high-opacity solid surface (96% fill) for
                    users with visual processing or astigmatism sensitivities.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-xs font-semibold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Increase Contrast (prefers-contrast: more)
                  </div>
                  <p className="text-xs text-slate-300">
                    Boosts glass tint density and strengthens the outer border hairline to 85%+
                    opacity so interactive boundaries remain unmistakable.
                  </p>
                </div>

                <div className="p-4 rounded-md bg-white/[0.03] border border-white/10 space-y-1">
                  <div className="text-xs font-semibold text-white flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Dark / Light Appearance Switcher
                  </div>
                  <p className="text-xs text-slate-300">
                    Switches foreground ink polarity between light-on-dark and dark-on-light so
                    you can verify readability across both system themes.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StepCard({
  step,
  title,
  body,
}: {
  step: string;
  title: string;
  body: string;
}) {
  return (
    <div className="p-3.5 rounded-md bg-white/[0.025] border border-white/10 space-y-1.5">
      <span className="inline-block text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-800 text-zinc-200">
        {step}
      </span>
      <h5 className="text-xs font-semibold text-white">{title}</h5>
      <p className="text-xs text-slate-400 leading-relaxed">{body}</p>
    </div>
  );
}

function InfoBlock({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="p-3.5 rounded-md bg-white/[0.025] border border-white/10 space-y-1">
      <h5 className="text-xs font-semibold text-white">{title}</h5>
      <p className="text-xs text-slate-400 leading-relaxed">{desc}</p>
    </div>
  );
}