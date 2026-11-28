import {
  Bell,
  BookOpen,
  CheckCircle2,
  Columns2,
  Compass,
  LayoutGrid,
  Layers,
  MoveVertical,
  Music,
  ShieldAlert,
} from 'lucide-react';
import {
  LiquidTabBar,
  type LiquidTabItem,
} from './LiquidTabBar';
import type { ContrastMetrics, PreviewComponentType } from '../types/glass';

interface TopBarProps {
  activeComponent: PreviewComponentType;
  onSelectComponent: (component: PreviewComponentType) => void;
  metrics: ContrastMetrics;
  onAutoFix: () => void;
  canUndoAutoFix: boolean;
  onUndoAutoFix: () => void;
  compareSplit: boolean;
  onToggleCompareSplit: () => void;
  includeScrollingText: boolean;
  onToggleScrollingText: (enabled: boolean) => void;
  onOpenGuide: () => void;
  onOpenExport: () => void;
}

const COMPONENT_TABS: Array<{
  id: PreviewComponentType;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}> = [
  {
    id: 'control-center',
    label: 'Control Center',
    shortLabel: 'Control',
    icon: LayoutGrid,
  },
  {
    id: 'navbar',
    label: 'Floating Navbar',
    shortLabel: 'Navbar',
    icon: Compass,
  },
  {
    id: 'music-player',
    label: 'Music Widget',
    shortLabel: 'Music',
    icon: Music,
  },
  {
    id: 'notifications',
    label: 'Notifications',
    shortLabel: 'Alerts',
    icon: Bell,
  },
];

const COMPONENT_TAB_ITEMS: LiquidTabItem<PreviewComponentType>[] =
  COMPONENT_TABS.map((tab) => {
    const Icon = tab.icon;
    return {
      id: tab.id,
      label: tab.shortLabel,
      icon: <Icon className="h-3.5 w-3.5 shrink-0" />,
    };
  });

export function TopBar({
  activeComponent,
  onSelectComponent,
  metrics,
  onAutoFix,
  canUndoAutoFix,
  onUndoAutoFix,
  compareSplit,
  onToggleCompareSplit,
  includeScrollingText,
  onToggleScrollingText,
  onOpenGuide,
  onOpenExport,
}: TopBarProps) {
  const overallPass = metrics.wcagAA && metrics.apcaPass;

  return (
    <header className="sticky top-0 z-40 flex h-auto shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5 border-b border-white/[0.08] bg-[#111113] px-2 py-2 text-zinc-100 sm:px-3 lg:h-[52px] lg:flex-nowrap lg:gap-3 lg:py-0">
      {/* Brand */}
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-white/[0.08] bg-[#18181B]">
          <Layers className="h-3.5 w-3.5 text-zinc-200" />
        </div>
        <span className="hidden text-sm font-semibold tracking-tight sm:inline">
          GlassCheck
        </span>
        <span className="text-sm font-semibold tracking-tight sm:hidden">GC</span>
      </div>

      {/* Mobile component switcher */}
      <div className="order-last w-full min-w-0 lg:hidden">
        <LiquidTabBar
          items={COMPONENT_TAB_ITEMS}
          activeId={activeComponent}
          onChange={onSelectComponent}
        />
      </div>

      {/* Desktop switcher + live telemetry */}
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:gap-3">
        <LiquidTabBar
          items={COMPONENT_TAB_ITEMS}
          activeId={activeComponent}
          onChange={onSelectComponent}
          className="hidden min-w-0 shrink-0 lg:flex lg:w-auto lg:[&>button]:flex-none"
        />

        <div className="hidden min-w-0 flex-1 items-center justify-center gap-1.5 lg:flex">
          <div className="flex h-8 min-w-0 items-center rounded-md border border-white/[0.08] bg-[#18181B] px-1.5">
            <div className="flex min-w-0 items-center gap-1.5 px-1">
              {metrics.wcagAA ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              )}
              <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-zinc-500 xl:inline">
                WCAG 2.1
              </span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-zinc-100">
                {metrics.worstCaseRatio.toFixed(2)}:1
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase tabular-nums ${
                  metrics.wcagAAA
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : metrics.wcagAA
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {metrics.wcagAAA ? 'AAA' : metrics.wcagAA ? 'AA' : 'FAIL'}
              </span>
            </div>

            <span className="mx-0.5 h-4 w-px shrink-0 bg-white/[0.08]" />

            <div className="flex min-w-0 items-center gap-1.5 px-1">
              <span className="hidden text-[10px] font-semibold uppercase tracking-wider text-zinc-500 xl:inline">
                APCA Lc
              </span>
              <span className="font-mono text-[11px] font-semibold tabular-nums text-zinc-100">
                {Math.abs(metrics.apcaScore).toFixed(1)}
              </span>
              <span
                className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase tabular-nums ${
                  metrics.apcaPass
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {metrics.apcaPass ? 'PASS' : 'LOW'}
              </span>
            </div>
          </div>

          <div className="hidden shrink-0 lg:block">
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
              className="p-button p-button-glass p-dark-mode gc-glass-action"
            >
              {canUndoAutoFix ? 'Undo Fix' : 'Auto-Fix'}
            </button>
          </div>
        </div>
      </div>

      {/* Right-side tools: split/scroll live only in the mobile telemetry row */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="hidden items-center gap-1 lg:flex">
          <ToolButton
            label="Before / After"
            icon={Columns2}
            active={compareSplit}
            onClick={onToggleCompareSplit}
          />
          <ToolButton
            label="Scroll Test"
            icon={MoveVertical}
            active={includeScrollingText}
            onClick={() => onToggleScrollingText(!includeScrollingText)}
          />
        </div>
        <ToolButton label="Guide" icon={BookOpen} onClick={onOpenGuide} />

        <button
          type="button"
          onClick={onOpenExport}
          className="p-button p-button-glass-prominent p-dark-mode gc-glass-action ml-0.5 shrink-0"
        >
          Export
        </button>
      </div>
    </header>
  );
}

interface ToolButtonProps {
  label: string;
  icon: typeof Columns2;
  active?: boolean;
  onClick: () => void;
}

function ToolButton({ label, icon: Icon, active = false, onClick }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active ? true : undefined}
      onClick={onClick}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors 2xl:w-auto 2xl:gap-1.5 2xl:px-2.5 ${
        active
          ? 'border-white/[0.14] bg-[#202024] text-white'
          : 'border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="hidden text-[11px] font-medium 2xl:inline">{label}</span>
    </button>
  );
}
