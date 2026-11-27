import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from 'react';

export interface LiquidTabItem<T extends string | number> {
  id: T;
  label: string;
  icon?: ReactNode;
}

interface LiquidTabBarProps<T extends string | number> {
  items: readonly LiquidTabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

interface PillGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface PillMotion {
  x: number;
  vx: number;
  width: number;
  vw: number;
}

const SPRING_STIFFNESS = 210;
const SPRING_DAMPING = 24;
const SPRING_MASS = 1.15;
const MAX_DELTA = 0.032;
const SETTLE_THRESHOLD = 0.05;

const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Measured liquid-glass pill switcher. The active pill is driven directly by
 * an rAF spring solver (no per-frame React renders); layout changes snap.
 */
export function LiquidTabBar<T extends string | number>({
  items,
  activeId,
  onChange,
  className = '',
}: LiquidTabBarProps<T>) {
  const containerRef = useRef<HTMLElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const buttonRefs = useRef(new Map<T, HTMLButtonElement>());

  const activeIdRef = useRef(activeId);

  const targetRef = useRef<PillGeometry | null>(null);
  const motionRef = useRef<PillMotion>({ x: 0, vx: 0, width: 0, vw: 0 });
  const stretchRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const initializedRef = useRef(false);
  const lastMeasuredIdRef = useRef<T | null>(null);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTimeRef.current = null;
  }, []);

  const applyPill = useCallback(() => {
    const pill = pillRef.current;
    const target = targetRef.current;
    if (!pill || !target) return;

    const motion = motionRef.current;
    const stretch = stretchRef.current;
    const scaleX = 1 + stretch;
    const scaleY = 1 - stretch * 0.42;
    const brightness = 1 + stretch * 1.15;

    pill.style.top = `${target.top}px`;
    pill.style.height = `${target.height}px`;
    pill.style.width = `${motion.width}px`;
    pill.style.transform = `translate3d(${motion.x}px, 0, 0) scaleX(${scaleX}) scaleY(${scaleY})`;
    pill.style.filter = `brightness(${brightness})`;
    pill.style.opacity = '1';
  }, []);

  const tick = useCallback(
    function tick(now: number) {
      const target = targetRef.current;
      if (!target) {
        rafRef.current = null;
        return;
      }

      const last = lastTimeRef.current;
      const dt =
        last === null ? 0 : Math.min(Math.max((now - last) / 1000, 0), MAX_DELTA);
      lastTimeRef.current = now;

      const motion = motionRef.current;

      if (dt > 0) {
        const ax =
          (-SPRING_STIFFNESS * (motion.x - target.left) -
            SPRING_DAMPING * motion.vx) /
          SPRING_MASS;
        motion.vx += ax * dt;
        motion.x += motion.vx * dt;

        const aw =
          (-SPRING_STIFFNESS * (motion.width - target.width) -
            SPRING_DAMPING * motion.vw) /
          SPRING_MASS;
        motion.vw += aw * dt;
        motion.width += motion.vw * dt;
      }

      const targetStretch = Math.min(Math.abs(motion.vx) * 0.00013, 0.08);
      stretchRef.current +=
        (targetStretch - stretchRef.current) * (1 - Math.exp(-12 * dt));

      applyPill();

      const settled =
        Math.abs(motion.x - target.left) < SETTLE_THRESHOLD &&
        Math.abs(motion.vx) < SETTLE_THRESHOLD &&
        Math.abs(motion.width - target.width) < SETTLE_THRESHOLD &&
        Math.abs(motion.vw) < SETTLE_THRESHOLD &&
        Math.abs(stretchRef.current) < 0.0008;

      if (settled) {
        motion.x = target.left;
        motion.width = target.width;
        motion.vx = 0;
        motion.vw = 0;
        stretchRef.current = 0;
        applyPill();
        stopLoop();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    },
    [applyPill, stopLoop]
  );

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = null;
    rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  const measure = useCallback(
    (options: { snap?: boolean } = {}) => {
      const container = containerRef.current;
      const button = buttonRefs.current.get(activeIdRef.current);
      if (!container || !button) return;

      const containerRect = container.getBoundingClientRect();
      const buttonRect = button.getBoundingClientRect();
      if (buttonRect.width === 0 || buttonRect.height === 0) return;

      const containerStyle = window.getComputedStyle(container);
      const borderLeft = Number.parseFloat(containerStyle.borderLeftWidth) || 0;
      const borderTop = Number.parseFloat(containerStyle.borderTopWidth) || 0;

      const next: PillGeometry = {
        left: buttonRect.left - containerRect.left - borderLeft,
        top: buttonRect.top - containerRect.top - borderTop,
        width: buttonRect.width,
        height: buttonRect.height,
      };

      targetRef.current = next;
      lastMeasuredIdRef.current = activeIdRef.current;

      const shouldSnap =
        options.snap === true || !initializedRef.current || prefersReducedMotion();

      if (shouldSnap) {
        stopLoop();
        motionRef.current = {
          x: next.left,
          vx: 0,
          width: next.width,
          vw: 0,
        };
        stretchRef.current = 0;
        applyPill();
        initializedRef.current = true;
        return;
      }

      initializedRef.current = true;
      startLoop();
    },
    [applyPill, startLoop, stopLoop]
  );

  // Keep the latest active id available to stable layout callbacks.
  useIsomorphicLayoutEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  // First mount and any item/layout change snap directly into place.
  useIsomorphicLayoutEffect(() => {
    measure({ snap: true });
  }, [measure, items]);

  // Active tab changes spring; this effect does not run on the first mount.
  useIsomorphicLayoutEffect(() => {
    if (lastMeasuredIdRef.current === activeId) return;
    measure();
  }, [activeId, measure]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const remeasure = () => measure({ snap: true });
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(remeasure);

    observer?.observe(container);
    for (const button of buttonRefs.current.values()) {
      observer?.observe(button);
    }

    return () => observer?.disconnect();
  }, [measure, items]);

  useEffect(() => {
    let cancelled = false;
    const remeasure = () => {
      if (!cancelled) measure({ snap: true });
    };

    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(remeasure);
      document.fonts.addEventListener('loadingdone', remeasure);
    }
    window.addEventListener('resize', remeasure);

    return () => {
      cancelled = true;
      if (typeof document !== 'undefined' && 'fonts' in document) {
        document.fonts.removeEventListener('loadingdone', remeasure);
      }
      window.removeEventListener('resize', remeasure);
    };
  }, [measure]);

  useEffect(() => stopLoop, [stopLoop]);

  const setButtonRef = (id: T) => (node: HTMLButtonElement | null) => {
    if (node) {
      buttonRefs.current.set(id, node);
    } else {
      buttonRefs.current.delete(id);
    }
  };

  const classes = [
    'relative isolate flex w-full items-center rounded-full border border-white/[0.07] bg-white/[0.03] p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <nav ref={containerRef} aria-label="UI component" className={classes}>
      <span
        ref={pillRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-0 rounded-full opacity-0"
        style={{
          left: 0,
          top: 0,
          width: 0,
          height: 0,
          opacity: 0,
          transform: 'translate3d(0px, 0, 0) scaleX(1) scaleY(1)',
          transformOrigin: 'center center',
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.06) 100%)',
          boxShadow:
            'inset 0 1px 0.5px rgba(255,255,255,0.20), inset 0 -1px 0.5px rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.45)',
          border: '1px solid rgba(255,255,255,0.08)',
          willChange: 'transform, width, filter',
        }}
      />

      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            ref={setButtonRef(item.id)}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`relative z-10 flex h-7 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-full px-1 text-xs font-medium transition-colors sm:px-2 ${
              active ? 'text-[#FAFAFA]' : 'text-[#A1A1AA] hover:text-zinc-200'
            }`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
