import { useEffect, useRef, useState } from 'react';
import { Braces, Check, Command, Copy, Download, ImageDown, Link2, X } from 'lucide-react';
import type { GlassSettings, PreviewComponentType } from '../types/glass';
import {
  generateCssSnippet,
  generateSwiftUiSnippet,
} from '../utils/codeGenerator';

export const SHARE_PARAM_KEYS = {
  blur: 'blur',
  opacity: 'opacity',
  saturation: 'saturation',
  glow: 'glow',
  tint: 'tint',
  text: 'text',
  tab: 'tab',
} as const;

const PREVIEW_COMPONENTS: PreviewComponentType[] = [
  'control-center',
  'navbar',
  'music-player',
  'notifications',
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const normalizeHex = (value: string | null): string | null => {
  if (!value) return null;
  const raw = value.trim();
  const hex = raw.startsWith('#') ? raw : `#${raw}`;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex) ? hex.toLowerCase() : null;
};

const parseNumberParam = (value: string | null): number | null => {
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export function parseShareParams(
  search: string
): { settings?: Partial<GlassSettings>; activeComponent?: PreviewComponentType } | null {
  const params = new URLSearchParams(search);
  const hasAny = Object.values(SHARE_PARAM_KEYS).some((key) => params.has(key));
  if (!hasAny) return null;

  const settings: Partial<GlassSettings> = {};

  const blur = parseNumberParam(params.get(SHARE_PARAM_KEYS.blur));
  if (blur !== null) settings.blur = Math.round(clamp(blur, 0, 40));

  const opacity = parseNumberParam(params.get(SHARE_PARAM_KEYS.opacity));
  if (opacity !== null) settings.tintOpacity = clamp(opacity, 0, 1);

  const saturation = parseNumberParam(params.get(SHARE_PARAM_KEYS.saturation));
  if (saturation !== null)
    settings.saturation = Math.round(clamp(saturation, 100, 200));

  const glow = parseNumberParam(params.get(SHARE_PARAM_KEYS.glow));
  if (glow !== null) settings.borderOpacity = clamp(glow, 0, 1);

  const tint = normalizeHex(params.get(SHARE_PARAM_KEYS.tint));
  if (tint) settings.tintColor = tint;

  const text = normalizeHex(params.get(SHARE_PARAM_KEYS.text));
  if (text) settings.textColor = text;

  const tab = params.get(SHARE_PARAM_KEYS.tab);
  const activeComponent = PREVIEW_COMPONENTS.includes(tab as PreviewComponentType)
    ? (tab as PreviewComponentType)
    : undefined;

  return {
    settings: Object.keys(settings).length > 0 ? settings : undefined,
    activeComponent,
  };
}

export function buildShareUrl(
  settings: GlassSettings,
  activeComponent: PreviewComponentType
): string {
  const params = new URLSearchParams();
  params.set(SHARE_PARAM_KEYS.blur, String(settings.blur));
  params.set(SHARE_PARAM_KEYS.opacity, settings.tintOpacity.toFixed(2));
  params.set(SHARE_PARAM_KEYS.saturation, String(settings.saturation));
  params.set(SHARE_PARAM_KEYS.glow, settings.borderOpacity.toFixed(2));
  params.set(SHARE_PARAM_KEYS.tint, settings.tintColor);
  params.set(SHARE_PARAM_KEYS.text, settings.textColor);
  params.set(SHARE_PARAM_KEYS.tab, activeComponent);
  return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
}

interface CodeExportModalProps {
  isOpen: boolean;
  settings: GlassSettings;
  activeComponent: PreviewComponentType;
  onClose: () => void;
  onDownloadAuditCard: () => void;
}

type CopyKind = 'css' | 'swiftui' | 'link';

export function CodeExportModal({
  isOpen,
  settings,
  activeComponent,
  onClose,
  onDownloadAuditCard,
}: CodeExportModalProps) {
  const [copied, setCopied] = useState<CopyKind | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Dialog behaviour: move focus in on open, close on Escape, and hand focus
  // back to the button that opened the modal when it goes away.
  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const copyText = async (text: string, kind: CopyKind) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback if clipboard permission is blocked
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(kind);
    setTimeout(() => setCopied(null), 1800);
  };

  const copySnippet = async (kind: 'css' | 'swiftui') => {
    const snippet =
      kind === 'css'
        ? generateCssSnippet(settings)
        : generateSwiftUiSnippet(settings);
    await copyText(snippet, kind);
  };

  const copyShareLink = async () => {
    await copyText(buildShareUrl(settings, activeComponent), 'link');
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gc-export-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-[28px] border border-white/[0.22] bg-[#161618]/58 p-4 shadow-[0_28px_70px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl backdrop-saturate-180 sm:rounded-[32px] sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.10] pb-3">
          <div className="min-w-0">
            <h2 id="gc-export-title" className="text-sm font-semibold text-white">
              Export
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-400">
              Generated locally from the current glass settings
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close export"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.10] text-zinc-300 transition-colors hover:bg-white/[0.18] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1 pt-3">
          <ExportAction
            title="Copy CSS"
            description="Includes a11y media-query fallbacks"
            icon={Braces}
            trailingIcon={Copy}
            done={copied === 'css'}
            onClick={() => void copySnippet('css')}
          />
          <ExportAction
            title="Copy SwiftUI"
            description="Material mapping for Apple platforms"
            icon={Command}
            trailingIcon={Copy}
            done={copied === 'swiftui'}
            onClick={() => void copySnippet('swiftui')}
          />
          <ExportAction
            title="Download Audit PNG"
            description="2x Retina WCAG + APCA summary card"
            icon={ImageDown}
            trailingIcon={Download}
            onClick={() => {
              onDownloadAuditCard();
              onClose();
            }}
          />
          <ExportAction
            title="Copy Share Link"
            description="Shareable URL with current glass settings"
            icon={Link2}
            trailingIcon={Copy}
            done={copied === 'link'}
            onClick={() => void copyShareLink()}
          />
        </div>
      </div>
    </div>
  );
}

interface ExportActionProps {
  title: string;
  description: string;
  icon: typeof Copy;
  trailingIcon: typeof Copy;
  done?: boolean;
  onClick: () => void;
}

function ExportAction({
  title,
  description,
  icon: Icon,
  trailingIcon: TrailingIcon,
  done = false,
  onClick,
}: ExportActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-[18px] border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-white/[0.10]"
    >
      <Icon
        className="h-[18px] w-[18px] shrink-0 text-white/75 transition-colors group-hover:text-white"
        strokeWidth={1.65}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-zinc-100">
          {done ? 'Copied!' : title}
        </span>
        <span className="mt-0.5 block truncate text-[11px] text-zinc-400">
          {description}
        </span>
      </span>
      {done ? (
        <Check
          className="h-[18px] w-[18px] shrink-0 text-emerald-400"
          strokeWidth={2}
          aria-hidden="true"
        />
      ) : (
        <TrailingIcon
          className="h-[18px] w-[18px] shrink-0 text-white/30 transition-colors group-hover:text-white/70"
          strokeWidth={1.65}
          aria-hidden="true"
        />
      )}
    </button>
  );
}
