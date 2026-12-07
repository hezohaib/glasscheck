import '@codedgar/puppertino/css/segmented-controls.css';
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ContrastMetrics, PreviewComponentType } from '../types/glass';

interface TopBarProps {
  activeComponent: PreviewComponentType;
  onSelectComponent: (component: PreviewComponentType) => void;
  metrics: ContrastMetrics;
  onAutoFix: () => void;
  canUndoAutoFix: boolean;
  onUndoAutoFix: () => void;
  onOpenExport: () => void;
}

const COMPONENT_TABS: Array<{
  id: PreviewComponentType;
  label: string;
  shortLabel: string;
}> = [
  {
    id: 'control-center',
    label: 'Control Center',
    shortLabel: 'Control',
  },
  {
    id: 'navbar',
    label: 'Floating Navbar',
    shortLabel: 'Navbar',
  },
  {
    id: 'music-player',
    label: 'Music Widget',
    shortLabel: 'Music',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
  },
];

interface SurfaceSegmentedControlProps {
  name: string;
  activeComponent: PreviewComponentType;
  onSelectComponent: (component: PreviewComponentType) => void;
  className?: string;
  segmentClassName?: string;
}

const TOPBAR_SEGMENTED_CSS = `
.gc-sliding-segmented::before {
  content: none !important;
  display: none !important;
}
.gc-sliding-segmented .p-segment {
  position: relative;
  z-index: 1;
}
.gc-sliding-segmented .p-segment > span {
  background: transparent !important;
  transition: color 0.15s ease-out, transform 160ms ease-out, opacity 0.15s ease-out;
}
.gc-sliding-segmented .p-segment > input:checked + span,
.gc-sliding-segmented .p-segment:active > input:checked:not(:disabled) + span,
.gc-sliding-segmented .p-segment:active > input:not(:checked):not(:disabled) + span {
  background: transparent !important;
}
.gc-sliding-segmented .p-segment:active > span {
  transform: scale(0.96);
  transition: transform 120ms ease-out;
}
.gc-sliding-segmented .gc-seg-thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 0;
  z-index: 0;
  border-radius: 9999px;
  pointer-events: none;
  background: var(--p-segmented-touch-pill);
  box-shadow: 0 2px 20px rgba(0, 0, 0, 0.06);
  will-change: transform, width;
  transition:
    transform 360ms cubic-bezier(0.22, 1.10, 0.36, 1),
    width 340ms cubic-bezier(0.22, 1.10, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .gc-sliding-segmented .gc-seg-thumb,
  .gc-sliding-segmented .p-segment > span {
    transition: none;
  }
}
`;

function SurfaceSegmentedControl({
  name,
  activeComponent,
  onSelectComponent,
  className = '',
  segmentClassName = '',
}: SurfaceSegmentedControlProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Record<string, HTMLLabelElement | null>>({});
  const activeRef = useRef(activeComponent);
  const prevActiveRef = useRef<PreviewComponentType | null>(null);
  const jiggleAnimRef = useRef<Animation | null>(null);
  activeRef.current = activeComponent;

  useLayoutEffect(() => {
    const thumb = thumbRef.current;
    const activeEl = tabRefs.current[activeComponent];
    if (!thumb || !activeEl) return;

    const isInitial = prevActiveRef.current === null;
    const changed = prevActiveRef.current !== activeComponent;
    prevActiveRef.current = activeComponent;

    if (isInitial) {
      thumb.style.transition = 'none';
      thumb.style.transform = `translateX(${activeEl.offsetLeft}px)`;
      thumb.style.width = `${activeEl.offsetWidth}px`;
      void thumb.offsetWidth;
      thumb.style.transition = '';
      return;
    }

    thumb.style.transform = `translateX(${activeEl.offsetLeft}px)`;
    thumb.style.width = `${activeEl.offsetWidth}px`;

    if (
      changed &&
      typeof thumb.animate === 'function' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      jiggleAnimRef.current?.cancel();
      jiggleAnimRef.current = thumb.animate(
        [
          { scale: '1 1' },
          { scale: '1.055 0.945', offset: 0.4 },
          { scale: '1 1' },
        ],
        { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
  }, [activeComponent]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const syncGeometry = () => {
      const thumb = thumbRef.current;
      const activeEl = tabRefs.current[activeRef.current];
      if (!thumb || !activeEl || activeEl.offsetWidth === 0) return;

      const wasHidden = thumb.style.width === '0px' || thumb.style.width === '';
      if (wasHidden) {
        thumb.style.transition = 'none';
      }
      thumb.style.transform = `translateX(${activeEl.offsetLeft}px)`;
      thumb.style.width = `${activeEl.offsetWidth}px`;
      if (wasHidden) {
        void thumb.offsetWidth;
        thumb.style.transition = '';
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(syncGeometry);
      observer.observe(container);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', syncGeometry);
    return () => window.removeEventListener('resize', syncGeometry);
  }, []);

  return (
    <div
      ref={containerRef}
      className={`p-segmented p-segmented-touch p-dark-mode gc-sliding-segmented !my-0 ${className}`}
      role="radiogroup"
      aria-label="Preview surface"
    >
      <span ref={thumbRef} aria-hidden="true" className="gc-seg-thumb" />
      {COMPONENT_TABS.map((tab) => (
        <label
          className="p-segment"
          key={tab.id}
          ref={(el) => {
            tabRefs.current[tab.id] = el;
          }}
        >
          <input
            type="radio"
            name={name}
            value={tab.id}
            aria-label={tab.label}
            checked={activeComponent === tab.id}
            onChange={() => onSelectComponent(tab.id)}
          />
          <span
            className={`inline-flex items-center justify-center whitespace-nowrap ${segmentClassName}`}
          >
            {tab.shortLabel}
          </span>
        </label>
      ))}
    </div>
  );
}

export function TopBar({
  activeComponent,
  onSelectComponent,
  metrics,
  onAutoFix,
  canUndoAutoFix,
  onUndoAutoFix,
  onOpenExport,
}: TopBarProps) {
  const overallPass = metrics.wcagAA && metrics.apcaPass;

  return (
    <header className="sticky top-0 z-30 flex h-auto shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-white/[0.12] bg-[#121214]/72 px-2 py-2 text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl backdrop-saturate-150 [text-shadow:0_1px_2px_rgba(0,0,0,0.45)] sm:px-3 lg:h-[52px] lg:flex-nowrap lg:gap-3 lg:-mb-[52px] lg:z-40 lg:py-0">
      <style>{TOPBAR_SEGMENTED_CSS}</style>
      {/* Brand */}
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M12 3A9 9 0 0 0 12 21V3Z"
            fill="#FFFFFF"
            fill-opacity="0.22"
          />
          <path
            d="M12 3A9 9 0 0 1 12 21V3Z"
            fill="#FFFFFF"
          />
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="#FFFFFF"
            stroke-width="1.8"
          />
        </svg>
        <span
          className="hidden text-sm tracking-[-0.02em] sm:inline"
          aria-label="GlassCheck"
        >
          <span className="font-semibold text-white">Glass</span>
          <span className="font-medium text-zinc-400">Check</span>
        </span>
        <span className="text-sm font-semibold tracking-[-0.02em] sm:hidden">
          GC
        </span>
      </div>

      {/* Mobile component switcher */}
      <div className="order-last w-full min-w-0 lg:hidden">
        <SurfaceSegmentedControl
          name="surface-tab-mobile"
          activeComponent={activeComponent}
          onSelectComponent={onSelectComponent}
          className="w-full"
          segmentClassName="!px-0.5 sm:!px-2"
        />
      </div>

      {/* Desktop switcher + live telemetry */}
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-3">
        <span
          aria-hidden="true"
          className="hidden shrink-0 lg:block"
          style={{
            height: '16px',
            width: '1px',
            background: 'rgba(255,255,255,0.1)',
            margin: '0 6px',
          }}
        />
        <div className="hidden shrink-0 lg:flex">
          <SurfaceSegmentedControl
            name="surface-tab-desktop"
            activeComponent={activeComponent}
            onSelectComponent={onSelectComponent}
            segmentClassName="!px-2"
          />
        </div>

        <div className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 lg:flex">
          <div className="flex min-w-0 items-center gap-2 leading-none">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[10px] font-medium text-white/50">
                WCAG
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {metrics.worstCaseRatio.toFixed(2)}:1
              </span>
              <span
                className={`text-[11px] font-bold uppercase tabular-nums ${
                  metrics.wcagAAA || metrics.wcagAA
                    ? 'text-emerald-400'
                    : 'text-red-400'
                }`}
              >
                {metrics.wcagAAA ? 'AAA' : metrics.wcagAA ? 'AA' : 'FAIL'}
              </span>
            </div>

            <span className="mx-0.5 h-4 w-px shrink-0 bg-white/[0.08]" />

            <div className="flex min-w-0 items-center gap-1.5">
              <span className="text-[10px] font-medium text-white/50">
                APCA
              </span>
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {Math.abs(metrics.apcaScore).toFixed(1)}
              </span>
              <span
                className={`text-[11px] font-bold uppercase tabular-nums ${
                  metrics.apcaPass ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {metrics.apcaPass ? 'PASS' : 'LOW'}
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 items-center lg:flex">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                if (canUndoAutoFix) {
                  onUndoAutoFix();
                } else {
                  onAutoFix();
                }
              }}
              disabled={!canUndoAutoFix && overallPass}
              className="p-button p-button-glass p-dark-mode gc-glass-action !my-0 inline-flex items-center justify-center leading-none"
            >
              {canUndoAutoFix ? 'Undo Fix' : 'Auto-Fix'}
            </button>
          </div>
        </div>
      </div>

      {/* Right-side actions */}
      <div className="flex shrink-0 items-center gap-1">
        <a
          href="/guide"
          className="p-button p-button-touch p-button-secondary p-dark-mode !h-[34px] !min-h-[34px] !min-w-[76px] !px-3.5 !py-0 !my-0 box-border inline-flex items-center justify-center leading-none text-[14px] font-medium border-0 no-underline"
        >
          Guide
        </a>

        <button
          type="button"
          onClick={onOpenExport}
          className="p-button p-button-touch p-button-primary p-dark-mode !h-[34px] !min-h-[34px] !min-w-[76px] !px-3.5 !py-0 !my-0 box-border inline-flex items-center justify-center leading-none text-[14px] font-medium border-0"
        >
          Export
        </button>
      </div>
    </header>
  );
}
