import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

function dialogFocusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return [
    ...root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ];
}

function PrefRow({
  label,
  hint,
  on,
  onToggle,
}: {
  label: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-key bg-key px-3 py-2">
      <div className="min-w-0 py-0.5">
        <p className="text-sm text-fg">{label}</p>
        <p className="text-xs text-pretty text-muted">{hint}</p>
      </div>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={onToggle}
        className={cn(
          "min-h-9 shrink-0 rounded-lg border px-3 text-sm transition-colors",
          on ? "border-fg text-fg" : "border-line text-muted hover:text-fg",
        )}
      >
        {on ? "On" : "Off"}
      </button>
    </div>
  );
}

type SettingsPanelProps = {
  embedded?: boolean;
  columns: 2 | 3 | 4;
  onColumns: (columns: 2 | 3 | 4) => void;
  onReset: () => void;
  onClose: () => void;
  onQuit?: () => void;
  alwaysOnTop: boolean;
  startWithWindows: boolean;
  statusNote?: string | null;
  onAlwaysOnTop: (on: boolean) => void;
  onStartWithWindows: (on: boolean) => void;
};

export function SettingsPanel({
  embedded = false,
  columns,
  onColumns,
  onReset,
  onClose,
  onQuit,
  alwaysOnTop,
  startWithWindows,
  statusNote,
  onAlwaysOnTop,
  onStartWithWindows,
}: SettingsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setConfirmReset(false);
  }, [columns, alwaysOnTop, startWithWindows]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogFocusables(dialogRef.current)[0]?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.code !== "Tab") return;
      const items = dialogFocusables(dialogRef.current);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, []);

  return (
    <div
      className={cn(
        !embedded &&
          "fixed inset-0 z-40 flex items-end justify-center bg-desk/80 p-3 sm:items-center",
      )}
      onClick={embedded ? undefined : onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pad-settings"
        onClick={(event) => event.stopPropagation()}
        className={cn(
          "w-full overflow-y-auto",
          embedded
            ? "px-1 pt-1 pb-2"
            : "max-h-dialog max-w-sm rounded-panel bg-surface p-4 shadow-widget",
        )}
      >
        {!embedded && (
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="pad-settings" className="text-sm font-medium tracking-tight">
              Settings
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex size-9 items-center justify-center rounded-key text-muted hover:bg-key hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>
        )}
        {embedded && (
          <h2 id="pad-settings" className="sr-only">
            Settings
          </h2>
        )}

        <p className="text-xs text-pretty text-muted">
          Drag the top bar or any empty space to move Stile. Right-click a key to edit, clear, or
          remove it.
        </p>

        <div className="mt-3 flex gap-2">
          {([2, 3, 4] as const).map((count) => (
            <button
              key={count}
              type="button"
              aria-pressed={columns === count}
              onClick={() => {
                setConfirmReset(false);
                onColumns(count);
              }}
              className={cn(
                "min-h-10 flex-1 rounded-lg border text-sm transition-colors",
                columns === count ? "border-fg text-fg" : "border-line text-muted hover:text-fg",
              )}
            >
              {count} cols
            </button>
          ))}
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <PrefRow
            label="Float"
            hint="Stays above other windows."
            on={alwaysOnTop}
            onToggle={() => {
              setConfirmReset(false);
              onAlwaysOnTop(!alwaysOnTop);
            }}
          />
          <PrefRow
            label="Start with Windows"
            hint="Opens when you sign in."
            on={startWithWindows}
            onToggle={() => {
              setConfirmReset(false);
              onStartWithWindows(!startWithWindows);
            }}
          />
        </div>

        {statusNote && <p className="mt-2 text-xs text-muted">{statusNote}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                onReset();
              }}
              className={cn(
                "min-h-9 rounded-lg border px-3 text-sm transition-colors",
                confirmReset
                  ? "border-fg text-fg"
                  : "border-line text-muted hover:text-fg",
              )}
            >
              {confirmReset ? "Confirm reset" : "Reset settings"}
            </button>
            {onQuit && (
              <button
                type="button"
                onClick={onQuit}
                className="min-h-9 rounded-lg border border-line px-3 text-sm text-muted hover:text-fg"
              >
                Quit
              </button>
            )}
          </div>
          <span className="text-xs text-muted">Auto-saved</span>
        </div>
      </div>
    </div>
  );
}
