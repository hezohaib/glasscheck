import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

type Hsv = { h: number; s: number; v: number };
type PopoverPosition = { top: number; left: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const POPOVER_WIDTH = 228;
const POPOVER_HEIGHT = 224;
const VIEWPORT_MARGIN = 12;
const ANCHOR_GAP = 8;

function clampToViewport(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function getPopoverPosition(
  rect: DOMRect,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number
): PopoverPosition {
  // Align the card's right edge with the swatch so it opens inward to the left.
  const left = clampToViewport(
    rect.right - width,
    VIEWPORT_MARGIN,
    viewportWidth - width - VIEWPORT_MARGIN
  );

  // Prefer below the swatch, flipping above when the bottom would be clipped.
  const below = rect.bottom + ANCHOR_GAP;
  const above = rect.top - ANCHOR_GAP - height;
  const top = clampToViewport(
    below + height <= viewportHeight - VIEWPORT_MARGIN ? below : above,
    VIEWPORT_MARGIN,
    viewportHeight - height - VIEWPORT_MARGIN
  );

  return { top, left };
}

function normalizeHex(raw: string): string | null {
  const trimmed = raw.trim();
  const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-f]{6}$/i.test(candidate)) return candidate.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(candidate)) {
    const [, r, g, b] = candidate;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return null;
}

function hexToHsv(hex: string): Hsv {
  const normalized = normalizeHex(hex) ?? '#000000';
  const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
  const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
  const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }

  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

function hsvToHex({ h, s, v }: Hsv): string {
  const hue = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;

  switch (Math.floor(hue / 60)) {
    case 0:
      r = c;
      g = x;
      break;
    case 1:
      r = x;
      g = c;
      break;
    case 2:
      g = c;
      b = x;
      break;
    case 3:
      g = x;
      b = c;
      break;
    case 4:
      r = x;
      b = c;
      break;
    default:
      r = c;
      b = x;
      break;
  }

  const channel = (value: number) =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(r)}${channel(g)}${channel(b)}`;
}

export interface ColorPickerPopoverProps {
  value: string;
  /** Label used for the dialog and its controls. */
  label: string;
  /** Rainbow swatch button that anchors the fixed-position card. */
  anchorRef: RefObject<HTMLElement | null>;
  /** Fires on every pointer tick and every complete typed hex value. */
  onChange: (hex: string) => void;
  onClose: () => void;
}

/**
 * Self-contained color popover portaled to `document.body` so no sibling card
 * or swatch can paint over it. It opens inward from the trigger's right edge.
 */
export function ColorPickerPopover({
  value,
  label,
  anchorRef,
  onChange,
  onClose,
}: ColorPickerPopoverProps) {
  const [hsv, setHsvState] = useState<Hsv>(() => hexToHsv(value));
  const hsvRef = useRef(hsv);
  const [hexDraft, setHexDraft] = useState(() => normalizeHex(value) ?? value);
  const lastEmittedRef = useRef<string | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);
  const hueRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<PopoverPosition>(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    return rect
      ? getPopoverPosition(
          rect,
          POPOVER_WIDTH,
          POPOVER_HEIGHT,
          window.innerWidth,
          window.innerHeight
        )
      : { top: VIEWPORT_MARGIN, left: VIEWPORT_MARGIN };
  });
  const areaDraggingRef = useRef(false);
  const hueDraggingRef = useRef(false);

  const applyHsv = useCallback(
    (next: Hsv) => {
      hsvRef.current = next;
      setHsvState(next);
      const hex = hsvToHex(next);
      lastEmittedRef.current = hex;
      setHexDraft(hex);
      onChange(hex);
    },
    [onChange]
  );

  // Adopt external values (presets, shared links, sibling picker) but never
  // fight the echo of a color this popover just emitted.
  useEffect(() => {
    const normalized = normalizeHex(value);
    if (!normalized || normalized === lastEmittedRef.current) return;
    const next = hexToHsv(normalized);
    hsvRef.current = next;
    setHsvState(next);
    setHexDraft(normalized);
  }, [value]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const measurePosition = useCallback(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const next = getPopoverPosition(
      rect,
      popoverRef.current?.offsetWidth || POPOVER_WIDTH,
      popoverRef.current?.offsetHeight || POPOVER_HEIGHT,
      window.innerWidth,
      window.innerHeight
    );
    setPosition((current) =>
      current.top === next.top && current.left === next.left ? current : next
    );
  }, [anchorRef]);

  useLayoutEffect(() => {
    measurePosition();
    // Capture also catches scrolling inside the sidebar's own scroll container.
    window.addEventListener('scroll', measurePosition, true);
    window.addEventListener('resize', measurePosition);
    return () => {
      window.removeEventListener('scroll', measurePosition, true);
      window.removeEventListener('resize', measurePosition);
    };
  }, [measurePosition]);

  useEffect(() => {
    const handleOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [anchorRef, onClose]);

  const updateArea = useCallback(
    (clientX: number, clientY: number) => {
      const rect = areaRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      applyHsv({
        ...hsvRef.current,
        s: clamp01((clientX - rect.left) / rect.width),
        v: 1 - clamp01((clientY - rect.top) / rect.height),
      });
    },
    [applyHsv]
  );

  const updateHue = useCallback(
    (clientX: number) => {
      const rect = hueRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      applyHsv({
        ...hsvRef.current,
        h: clamp01((clientX - rect.left) / rect.width) * 360,
      });
    },
    [applyHsv]
  );

  const onAreaDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    areaDraggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateArea(event.clientX, event.clientY);
  };
  const onAreaMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (areaDraggingRef.current) updateArea(event.clientX, event.clientY);
  };
  const onAreaEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    areaDraggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onHueDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    hueDraggingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    updateHue(event.clientX);
  };
  const onHueMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (hueDraggingRef.current) updateHue(event.clientX);
  };
  const onHueEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    hueDraggingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onHexChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    setHexDraft(raw);
    // A bare three-digit string is usually half of a six-digit code being
    // typed; only commit it once the full #RRGGBB value is present.
    if (/^[0-9a-f]{3}$/i.test(raw.trim())) return;
    const normalized = normalizeHex(raw);
    if (!normalized) return;
    const next = hexToHsv(normalized);
    hsvRef.current = next;
    setHsvState(next);
    lastEmittedRef.current = normalized;
    onChange(normalized);
  };

  const onHexBlur = () => {
    const normalized = normalizeHex(value);
    if (normalized) setHexDraft(normalized);
  };

  const previewHex = hsvToHex(hsv);

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={`${label} color picker`}
      className="fixed z-[9999] w-[228px] rounded-[22px] border border-white/20 bg-[#161922] p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
      style={{ top: position.top, left: position.left }}
    >
      <div
        ref={areaRef}
        aria-label={`${label} saturation and brightness`}
        className="relative h-32 w-full cursor-crosshair touch-none select-none rounded-[14px] ring-1 ring-inset ring-white/20"
        style={{
          backgroundColor: `hsl(${hsv.h} 100% 50%)`,
          backgroundImage:
            'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
        }}
        onPointerDown={onAreaDown}
        onPointerMove={onAreaMove}
        onPointerUp={onAreaEnd}
        onPointerCancel={onAreaEnd}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            transform: 'translate(-50%, -50%)',
            backgroundColor: previewHex,
          }}
        />
      </div>

      <div
        ref={hueRef}
        aria-label={`${label} hue`}
        className="relative mt-3 h-3.5 w-full cursor-crosshair touch-none select-none rounded-full ring-1 ring-inset ring-white/20"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ff0000 0%, #ffff00 16.66%, #00ff00 33.33%, #00ffff 50%, #0000ff 66.66%, #ff00ff 83.33%, #ff0000 100%)',
        }}
        onPointerDown={onHueDown}
        onPointerMove={onHueMove}
        onPointerUp={onHueEnd}
        onPointerCancel={onHueEnd}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
          style={{
            left: `clamp(7px, ${(hsv.h / 360) * 100}%, calc(100% - 7px))`,
            transform: 'translate(-50%, -50%)',
            backgroundColor: `hsl(${hsv.h} 100% 50%)`,
          }}
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-7 w-7 shrink-0 rounded-[8px] border border-white/20 shadow-[0_1px_3px_rgba(0,0,0,0.5)]"
          style={{ backgroundColor: previewHex }}
        />
        <input
          type="text"
          value={hexDraft}
          maxLength={7}
          spellCheck={false}
          aria-label={`${label} hex value`}
          onChange={onHexChange}
          onBlur={onHexBlur}
          className="h-7 w-full min-w-0 rounded-md border border-white/10 bg-black/30 px-2 font-mono text-[11px] uppercase tabular-nums text-zinc-100 focus:border-white/30 focus:outline-none"
        />
      </div>
    </div>,
    document.body
  );
}
