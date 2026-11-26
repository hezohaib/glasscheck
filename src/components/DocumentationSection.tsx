import {
  CheckCircle2,
  Compass,
  Eye,
  Layers,
  ShieldAlert,
  Sliders,
  Sparkles,
} from 'lucide-react';

export function DocumentationSection() {
  return (
    <section
      id="docs"
      className="border-t border-white/10 bg-[#000000] py-16 md:py-20"
    >
      <div className="max-w-6xl mx-auto px-6 space-y-14">
        {/* Section Header */}
       <div className="max-w-2xl space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-zinc-500">
            Reference
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
            How GlassCheck Audits Translucent UI
          </h2>
          <p className="text-sm text-zinc-400 leading-relaxed">
            Methodology for testing frosted glass surfaces against photography,
            scrolling pages, and macOS accessibility overrides.
          </p>
        </div>

        {/* 1. 4-Step Workflow */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Compass className="w-4 h-4 text-zinc-300" />
            <span>1. Four-Step Audit Workflow</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <WorkflowCard
              step="01"
              title="Choose UI & Backdrop"
              description="Switch between Control Center, Floating Navbar, Music Widget, or Notifications. Test on the 50/50 split or upload your own wallpaper."
            />
            <WorkflowCard
              step="02"
              title="Drag & Scroll Stress-Test"
              description="Drag the glass card over bright highlights or enable 'Scroll Test' to simulate white document content scrolling underneath."
            />
            <WorkflowCard
              step="03"
              title="Spot the Red Hotspot"
              description="A pulsing red marker pinpoints the exact coordinate where background brightness washes out text below WCAG or APCA thresholds."
            />
            <WorkflowCard
              step="04"
              title="Auto-Fix & Export"
              description="Click 'Auto-Fix Contrast' to compute the minimum readable tint opacity, compare Before/After, and copy CSS or SwiftUI code."
            />
          </div>
        </div>

        {/* 2. Contrast Metrics Table */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-zinc-300" />
            <span>2. Worst-Case WCAG 2.1 vs. APCA Metrics</span>
          </h3>

          <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
            If half a navbar sits over dark shadows (12:1) and the other half sits over
            bright snow (1.1:1), the average ratio looks like a passing 6.5:1—even
            though half the labels are invisible. GlassCheck samples a dense grid
            across your entire glass surface and grades the single weakest point.
          </p>

          <div className="overflow-x-auto rounded-lg border border-white/10 bg-[#121214]">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-white/[0.03] text-slate-200 border-b border-white/10">
                <tr>
                  <th className="py-3 px-4 font-semibold">Metric</th>
                  <th className="py-3 px-4 font-semibold">Target Threshold</th>
                  <th className="py-3 px-4 font-semibold">Engineering Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-slate-300">
                <tr>
                  <td className="py-3.5 px-4 font-mono text-zinc-200 whitespace-nowrap">
                    Worst-Case WCAG
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-emerald-300 whitespace-nowrap">
                    &ge; 4.5:1 (AA) &bull; &ge; 7.0:1 (AAA)
                  </td>
                  <td className="py-3.5 px-4">
                    Lowest luminance contrast ratio found anywhere behind the glass.
                    Large bold text (&ge;18px, weight 600+) passes AA at 3.0:1.
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-mono text-zinc-200 whitespace-nowrap">
                    APCA Score (Lc)
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-emerald-300 whitespace-nowrap">
                    Lc &ge; 60 (Body) &bull; Lc &ge; 45 (Large)
                  </td>
                  <td className="py-3.5 px-4">
                    Accessible Perceptual Contrast Algorithm (WCAG 3 draft). Models
                    human visual adaptation and light-on-dark vs. dark-on-light polarity.
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 px-4 font-mono text-rose-300 whitespace-nowrap">
                    Hotspot Marker
                  </td>
                  <td className="py-3.5 px-4 text-slate-200 whitespace-nowrap">
                    Disappears when passing
                  </td>
                  <td className="py-3.5 px-4">
                    Highlights the exact (X, Y) pixel coordinate where foreground ink
                    loses legibility against the composited glass backdrop.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Glass Physics & Concentric Radius */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-zinc-300" />
            <span>3. Glass Physics &amp; Concentric Geometry</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SpecCard
              title="Backdrop Blur (0px – 40px)"
              body="Softens high-frequency background edges (text, foliage, sharp geometry) so foreground letterforms stay crisp without visual interference."
            />
            <SpecCard
              title="Tint Opacity & Polarity"
              body="Controls the translucent pigment layer over the blur. Increasing tint opacity is the primary lever for rescuing failing contrast over bright scenes."
            />
            <SpecCard
              title="Backdrop Saturation (100% – 200%)"
              body="Preserves color vibrancy behind frosted surfaces so underlying imagery looks luminous rather than washed-out gray."
            />
            <SpecCard
              title="Specular Edge Glow"
              body="Simulates light refracting along the outer rim of a physical glass sheet, keeping container edges distinct in dark mode."
            />
          </div>

          <div className="p-5 rounded-lg bg-zinc-900 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Concentric Corner Radius Formula</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300">
                Nested cards inside padded glass containers look optically pinched when
                sharing the same border radius. Keep curves mathematically parallel:
              </p>
            </div>
            <code className="px-3.5 py-2 rounded-md bg-[#000000] border border-white/10 text-xs font-mono text-zinc-200 shrink-0">
              R_inner = max(0, R_outer - Padding)
            </code>
          </div>
        </div>

        {/* 4. macOS System Accessibility */}
        <div className="space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Eye className="w-4 h-4 text-zinc-300" />
            <span>4. Built-In macOS Accessibility Overrides</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-lg bg-[#121214] border border-white/10 space-y-2">
              <div className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Reduce Transparency</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Simulates <code className="text-slate-200">@media (prefers-reduced-transparency: reduce)</code>{' '}
                by replacing translucent blur with a 96% opaque surface fallback for
                users sensitive to visual noise.
              </p>
            </div>

            <div className="p-5 rounded-lg bg-[#121214] border border-white/10 space-y-2">
              <div className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Increase Contrast</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Simulates <code className="text-slate-200">@media (prefers-contrast: more)</code>{' '}
                by boosting tint fill density and strengthening specular edge hairlines
                to 85%+ opacity.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function WorkflowCard({
  step,
  title,
  description,
}: {
  step: string;
  title: string;
  description: string;
}) {
  return (
    <div className="p-5 rounded-lg bg-[#121214] border border-white/10 space-y-2.5">
      <span className="inline-block text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-zinc-800 text-zinc-200 border border-zinc-800">
        STEP {step}
      </span>
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
    </div>
  );
}

function SpecCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="p-5 rounded-lg bg-[#121214] border border-white/10 space-y-1.5">
      <h4 className="text-sm font-semibold text-white">{title}</h4>
      <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{body}</p>
    </div>
  );
}