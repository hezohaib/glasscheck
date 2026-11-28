import { X } from 'lucide-react';

interface DocsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[12px] text-white/90">
      {children}
    </code>
  );
}

export function DocsModal({ isOpen, onClose }: DocsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-title"
        className="flex max-h-[min(720px,calc(100dvh-2rem))] w-full max-w-[588px] flex-col overflow-hidden rounded-[28px] border border-white/[0.22] bg-[#161618]/58 shadow-[0_28px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl backdrop-saturate-180"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <h2 id="guide-title" className="text-[15px] font-semibold text-white">
            Guide
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.10] text-zinc-300 transition-colors hover:bg-white/[0.18] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          <div className="mx-auto max-w-[540px]">
            <p className="text-[13.5px] leading-relaxed text-white/75">
              Translucent glass looks great on dark mockups, then fails the
              moment bright content scrolls behind it. GlassCheck lets you
              stress-test and fix readability before you ship.
            </p>

            <div className="mt-6 border-t border-white/[0.08] pt-6">
              <h3 className="text-[15px] font-semibold text-white">
                How to use GlassCheck
              </h3>
              <ol className="mt-4 space-y-4">
                <li className="flex gap-3 text-[13.5px] leading-relaxed text-white/75">
                  <span className="w-5 shrink-0 font-medium text-white/45">
                    1.
                  </span>
                  <span>
                    <span className="font-medium text-white/90">
                      Stress-test the backdrop:
                    </span>{' '}
                    Drag the glass surface across the 50/50 black-and-white
                    split, switch presets, or upload your own wallpaper to catch
                    worst-case contrast spots.
                  </span>
                </li>
                <li className="flex gap-3 text-[13.5px] leading-relaxed text-white/75">
                  <span className="w-5 shrink-0 font-medium text-white/45">
                    2.
                  </span>
                  <span>
                    <span className="font-medium text-white/90">
                      Read the live scores:
                    </span>{' '}
                    Aim for <Code>4.5:1+</Code> on <Code>WCAG</Code> (standard
                    ratio) and <Code>Lc 60+</Code> on <Code>APCA</Code>{' '}
                    (perceptual readability). Both update live from the pixels
                    directly behind the card.
                  </span>
                </li>
                <li className="flex gap-3 text-[13.5px] leading-relaxed text-white/75">
                  <span className="w-5 shrink-0 font-medium text-white/45">
                    3.
                  </span>
                  <span>
                    <span className="font-medium text-white/90">
                      Tune physics or use Auto-Fix:
                    </span>{' '}
                    Adjust Blur, Tint Opacity, Saturation, and Text Color
                    manually — or hit <Code>Auto-Fix</Code> to snap into a
                    readable state and <Code>Undo Fix</Code> to compare
                    before/after.
                  </span>
                </li>
                <li className="flex gap-3 text-[13.5px] leading-relaxed text-white/75">
                  <span className="w-5 shrink-0 font-medium text-white/45">
                    4.
                  </span>
                  <span>
                    <span className="font-medium text-white/90">
                      Verify accessibility &amp; geometry:
                    </span>{' '}
                    Toggle <Code>Reduce Transparency</Code> and{' '}
                    <Code>Increase Contrast</Code> to preview macOS fallbacks,
                    and use <Code>Outer Radius</Code> +{' '}
                    <Code>Container Padding</Code> to keep inner corners
                    concentric.
                  </span>
                </li>
                <li className="flex gap-3 text-[13.5px] leading-relaxed text-white/75">
                  <span className="w-5 shrink-0 font-medium text-white/45">
                    5.
                  </span>
                  <span>
                    <span className="font-medium text-white/90">
                      Export or share:
                    </span>{' '}
                    Open <Code>Export</Code> to grab production CSS (with{' '}
                    <Code>prefers-reduced-transparency</Code> fallbacks),
                    SwiftUI material code, an Audit PNG, or a shareable link
                    with your exact settings.
                  </span>
                </li>
              </ol>
            </div>

            <div className="mt-6 border-t border-white/[0.08] pt-6">
              <p className="text-[13px] leading-relaxed text-white/45">
                Everything runs locally in your browser. No uploads, no tracking.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
