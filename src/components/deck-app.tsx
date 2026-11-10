import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Pencil, Plus, Power, Settings, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { face, MAX_PADS, type Pad } from "@/lib/deck-data";
import { useDeck, type WidgetPos } from "@/lib/deck-store";
import { eventToCombo, formatCombo, isTypingTarget } from "@/lib/keys";
import { applyWindow, fitDesktop, hideDesktop, inDesktopApp, quitDesktop, sendCombo, startDrag } from "@/lib/native";

function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("button, a, input, textarea, select, label");
}

function nativeWidth(columns: 2 | 3 | 4): number {
  if (columns === 4) return 640;
  if (columns === 3) return 496;
  return 360;
}

function clampPos(x: number, y: number, width: number): WidgetPos {
  const maxX = Math.max(8, window.innerWidth - width - 8);
  const maxY = Math.max(8, window.innerHeight - 72);
  return {
    x: Math.min(Math.max(8, x), maxX),
    y: Math.min(Math.max(8, y), maxY),
  };
}

export function DeckApp() {
  const pads = useDeck((state) => state.pads);
  const columns = useDeck((state) => state.columns);
  const armed = useDeck((state) => state.armed);
  const alwaysOnTop = useDeck((state) => state.alwaysOnTop);
  const startWithWindows = useDeck((state) => state.startWithWindows);
  const editing = useDeck((state) => state.editing);
  const selectedId = useDeck((state) => state.selectedId);
  const capture = useDeck((state) => state.capture);
  const litId = useDeck((state) => state.litId);
  const pressSeq = useDeck((state) => state.pressSeq);
  const lastFace = useDeck((state) => state.lastFace);
  const toggleArmed = useDeck((state) => state.toggleArmed);
  const toggleEditing = useDeck((state) => state.toggleEditing);
  const setColumns = useDeck((state) => state.setColumns);
  const setAlwaysOnTop = useDeck((state) => state.setAlwaysOnTop);
  const setStartWithWindows = useDeck((state) => state.setStartWithWindows);
  const setCapture = useDeck((state) => state.setCapture);
  const setCombo = useDeck((state) => state.setCombo);
  const setText = useDeck((state) => state.setText);
  const addPad = useDeck((state) => state.addPad);
  const removePad = useDeck((state) => state.removePad);
  const movePad = useDeck((state) => state.movePad);
  const press = useDeck((state) => state.press);
  const reset = useDeck((state) => state.reset);
  const position = useDeck((state) => state.position);
  const setPosition = useDeck((state) => state.setPosition);
  const editPad = useDeck((state) => state.editPad);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const settingsRef = useRef(false);
  settingsRef.current = settingsOpen;
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const selected = pads.find((pad) => pad.id === selectedId) ?? null;

  useEffect(() => {
    const run = async () => {
      await useDeck.persist.rehydrate();
      const state = useDeck.getState();
      applyWindow(state.alwaysOnTop, state.startWithWindows);
      const spot = state.position;
      const panel = panelRef.current;
      if (!spot || !panel) return;
      setPosition(clampPos(spot.x, spot.y, panel.offsetWidth));
    };
    void run();
  }, [setPosition]);

  useEffect(() => {
    if (!litId) return;
    const timer = window.setTimeout(() => useDeck.setState({ litId: null }), 140);
    return () => window.clearTimeout(timer);
  }, [litId, pressSeq]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const state = useDeck.getState();
      if (!state.capture || !state.selectedId || settingsRef.current) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.code === "Escape") {
        state.setCapture(false);
        return;
      }
      if (event.code === "Backspace" && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.metaKey) {
        state.setCombo(state.selectedId, null);
        state.setText(state.selectedId, "");
        return;
      }
      const next = eventToCombo(event);
      if (!next) return;
      state.setCombo(state.selectedId, next);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onResize = () => {
      const spot = useDeck.getState().position;
      const panel = panelRef.current;
      if (!spot || !panel) return;
      setPosition(clampPos(spot.x, spot.y, panel.offsetWidth));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [setPosition]);

  const save = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  };

  const native = inDesktopApp();

  useLayoutEffect(() => {
    if (!native) return;
    const panel = panelRef.current;
    if (!panel) return;
    let last = "";
    const measure = () => {
      const width = Math.ceil(panel.offsetWidth);
      const height = Math.ceil(panel.offsetHeight);
      const key = `${width}x${height}`;
      if (key === last || width < 1 || height < 1) return;
      last = key;
      fitDesktop(width, height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [native, settingsOpen, pads.length, columns, editing, selectedId]);

  return (
    <div className={cn(native ? "bg-surface text-fg" : "min-h-dvh bg-desk text-fg")}>
      <div
        ref={panelRef}
        data-tauri-drag-region={native ? true : undefined}
        onPointerDown={(event) => {
          if (isControl(event.target)) return;
          if (native) {
            startDrag();
            return;
          }
          const panel = panelRef.current;
          if (!panel) return;
          const rect = panel.getBoundingClientRect();
          dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
          setPosition(clampPos(rect.left, rect.top, rect.width));
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!dragRef.current || !panelRef.current) return;
          setPosition(
            clampPos(
              event.clientX - dragRef.current.dx,
              event.clientY - dragRef.current.dy,
              panelRef.current.offsetWidth,
            ),
          );
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        className={cn(
          "widget z-20 flex cursor-grab flex-col rounded-panel p-2 touch-none active:cursor-grabbing",
          native ? "relative overflow-hidden" : "fixed overflow-y-auto",
        )}
        style={
          native
            ? { width: nativeWidth(columns) }
            : position
              ? { left: position.x, top: position.y }
              : { left: "50%", top: 24, transform: "translateX(-50%)" }
        }
      >
        <div
          aria-label="Drag"
          data-tauri-drag-region={native ? true : undefined}
          className={cn("flex min-h-11 items-center gap-2 rounded-key pl-2", native ? "pr-48" : "pr-36")}
        >
          <StileMark className="pointer-events-none size-5 shrink-0 text-fg" />
          <span className="pointer-events-none text-sm font-medium tracking-tight">Stile</span>
        </div>

        <div className="absolute top-2 right-2 z-10 flex">
          <IconButton
            label={editing ? "Done editing" : "Edit keys"}
            pressed={editing}
            onClick={toggleEditing}
          >
            <Pencil className="size-4" strokeWidth={1.75} />
          </IconButton>
          <IconButton
            label="Settings"
            onClick={() => {
              setCapture(false);
              setSettingsOpen(true);
            }}
          >
            <Settings className="size-4" strokeWidth={1.75} />
          </IconButton>
          <IconButton label={armed ? "Turn pad off" : "Turn pad on"} pressed={armed} onClick={toggleArmed}>
            <Power className="size-4" strokeWidth={1.75} />
          </IconButton>
          {native && (
            <IconButton label="Minimize" onClick={hideDesktop}>
              <X className="size-4" strokeWidth={1.75} />
            </IconButton>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {lastFace ? `Pressed ${lastFace}` : ""}
        </p>

        {!(settingsOpen && native) && (
          <>
        {editing && <p className="px-2 pb-2 text-sm text-muted">Press the shortcut for this key.</p>}

        <div
          className={cn(
            "grid gap-2",
            columns === 2 && "grid-cols-2",
            columns === 3 && (native ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"),
            columns === 4 && (native ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4"),
            !armed && "opacity-40",
          )}
        >
          {pads.map((pad) => {
            const shown = face(pad);
            return (
              <button
                key={pad.id}
                type="button"
                aria-pressed={editing && pad.id === selectedId}
                aria-label={shown || "Blank"}
                onClick={() => {
                  if (editing || !shown) {
                    editPad(pad.id);
                    return;
                  }
                  if (!armed) return;
                  press(pad.id);
                  sendCombo(pad.combo);
                }}
                className={cn(
                  "grid min-h-14 w-full place-items-center rounded-key border px-2 text-center text-sm text-fg transition-colors",
                  "focus-visible:outline-none",
                  litId === pad.id ? "border-fg bg-key-2" : "border-line bg-key hover:bg-key-2",
                  editing && pad.id === selectedId && "border-fg",
                  capture && pad.id === selectedId && "listen",
                )}
              >
                <span className="key-face">{shown}</span>
              </button>
            );
          })}
        </div>

        {editing && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={addPad}
              disabled={pads.length >= MAX_PADS}
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-key border border-dashed border-line text-sm text-muted enabled:hover:border-fg enabled:hover:text-fg disabled:opacity-40"
            >
              {pads.length >= MAX_PADS ? (
                `${MAX_PADS} max`
              ) : (
                <>
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  Add
                </>
              )}
            </button>
            <button
              type="button"
              onClick={save}
              aria-live="polite"
              className="min-h-11 flex-1 rounded-key border border-line text-sm text-muted hover:border-fg hover:text-fg"
            >
              {saved ? "Saved" : "Save"}
            </button>
          </div>
        )}

        {editing && selected && (
          <Editor
            pad={selected}
            capture={capture}
            atStart={pads[0]?.id === selected.id}
            atEnd={pads[pads.length - 1]?.id === selected.id}
            canRemove={pads.length > 1}
            onCapture={() => setCapture(!capture)}
            onText={(value) => setText(selected.id, value)}
            onClear={() => {
              setCombo(selected.id, null);
              setText(selected.id, "");
            }}
            onRemove={() => removePad(selected.id)}
            onMove={(dir) => movePad(selected.id, dir)}
          />
        )}
          </>
        )}

        {settingsOpen && native && (
          <SettingsDialog
            embedded
            columns={columns}
            onColumns={setColumns}
            onSave={save}
            saved={saved}
            onReset={() => {
              reset();
              applyWindow(true, false);
              setSettingsOpen(false);
            }}
            onClose={() => setSettingsOpen(false)}
            onQuit={quitDesktop}
            alwaysOnTop={alwaysOnTop}
            startWithWindows={startWithWindows}
            onAlwaysOnTop={(on) => {
              setAlwaysOnTop(on);
              applyWindow(on, useDeck.getState().startWithWindows);
            }}
            onStartWithWindows={(on) => {
              setStartWithWindows(on);
              applyWindow(useDeck.getState().alwaysOnTop, on);
            }}
          />
        )}
      </div>

      {settingsOpen && !native && (
        <SettingsDialog
          columns={columns}
          onColumns={setColumns}
          onSave={save}
          saved={saved}
          onReset={() => {
            reset();
            applyWindow(true, false);
            setSettingsOpen(false);
          }}
          onClose={() => setSettingsOpen(false)}
          alwaysOnTop={alwaysOnTop}
          startWithWindows={startWithWindows}
          onAlwaysOnTop={(on) => {
            setAlwaysOnTop(on);
            applyWindow(on, useDeck.getState().startWithWindows);
          }}
          onStartWithWindows={(on) => {
            setStartWithWindows(on);
            applyWindow(useDeck.getState().alwaysOnTop, on);
          }}
        />
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex size-11 items-center justify-center rounded-key transition-colors",
        pressed ? "text-fg" : "text-muted hover:bg-key hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function StileMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 1v14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function Editor({
  pad,
  capture,
  atStart,
  atEnd,
  canRemove,
  onCapture,
  onText,
  onClear,
  onRemove,
  onMove,
}: {
  pad: Pad;
  capture: boolean;
  atStart: boolean;
  atEnd: boolean;
  canRemove: boolean;
  onCapture: () => void;
  onText: (value: string) => void;
  onClear: () => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const shown = face(pad) || "Blank";
  return (
    <div className="mt-2 flex flex-col gap-3 rounded-key bg-key p-3">
      <p className="text-sm font-medium leading-none">{shown}</p>
      {pad.combo && <p className="text-sm text-muted">Presses {formatCombo(pad.combo)}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onCapture}
          className={cn(
            "min-h-11 rounded-lg border px-3 text-sm",
            capture ? "border-fg text-fg" : "border-line text-muted",
          )}
        >
          {capture ? "Listening" : "Record key"}
        </button>
        <button type="button" onClick={onClear} className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted">
          Clear
        </button>
      </div>
      {capture && <p className="text-sm text-muted">Press the shortcut. Esc cancels. Backspace clears.</p>}
      <label className="flex flex-col gap-2 text-sm">
        <span className="text-muted">Label</span>
        <input
          value={pad.text}
          maxLength={48}
          placeholder={formatCombo(pad.combo) || "Label"}
          onFocus={() => {
            if (capture) onCapture();
          }}
          onChange={(event) => onText(event.target.value)}
          className="rounded-key border border-line bg-desk px-3 py-2.5 outline-none focus:border-fg"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={atStart}
          onClick={() => onMove(-1)}
          className="min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-40"
        >
          Move left
        </button>
        <button
          type="button"
          disabled={atEnd}
          onClick={() => onMove(1)}
          className="min-h-11 rounded-lg border border-line px-3 text-sm disabled:opacity-40"
        >
          Move right
        </button>
        <button
          type="button"
          disabled={!canRemove}
          onClick={onRemove}
          className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted disabled:opacity-40"
        >
          Remove
        </button>
      </div>
    </div>
  );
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
      <div className="min-w-0 py-1">
        <p className="text-sm text-fg">{label}</p>
        <p className="text-sm text-pretty text-muted">{hint}</p>
      </div>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={onToggle}
        className={cn(
          "min-h-11 shrink-0 rounded-lg border px-3 text-sm",
          on ? "border-fg text-fg" : "border-line text-muted",
        )}
      >
        {on ? "On" : "Off"}
      </button>
    </div>
  );
}

function SettingsDialog({
  embedded = false,
  columns,
  onColumns,
  onSave,
  saved,
  onReset,
  onClose,
  onQuit,
  alwaysOnTop,
  startWithWindows,
  onAlwaysOnTop,
  onStartWithWindows,
}: {
  embedded?: boolean;
  columns: 2 | 3 | 4;
  onColumns: (columns: 2 | 3 | 4) => void;
  onSave: () => void;
  saved: boolean;
  onReset: () => void;
  onClose: () => void;
  onQuit?: () => void;
  alwaysOnTop: boolean;
  startWithWindows: boolean;
  onAlwaysOnTop: (on: boolean) => void;
  onStartWithWindows: (on: boolean) => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={cn(!embedded && "fixed inset-0 z-40 flex items-end justify-center bg-desk/80 p-3 sm:items-center")}
      onClick={embedded ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pad-settings"
        onClick={(event) => event.stopPropagation()}
        className="max-h-dialog w-full max-w-sm overflow-y-auto rounded-panel bg-surface p-4 shadow-widget"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="pad-settings" className="text-sm font-medium tracking-tight">
            Stile
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex size-11 items-center justify-center rounded-key text-muted hover:bg-key hover:text-fg"
          >
            <X className="size-5" />
          </button>
        </div>
        <p className="mt-2 text-sm text-pretty text-muted">
          Drag anywhere that is not a key. Save keeps the keys on this PC. Reset clears them.
        </p>
        <div className="mt-5 flex gap-2">
          {([2, 3, 4] as const).map((count) => (
            <button
              key={count}
              type="button"
              aria-pressed={columns === count}
              onClick={() => onColumns(count)}
              className={cn(
                "min-h-11 flex-1 rounded-lg border text-sm",
                columns === count ? "border-fg text-fg" : "border-line text-muted",
              )}
            >
              {count} columns
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <PrefRow
            label="Float"
            hint="Stays above other windows. Turn it off and it sits with normal apps."
            on={alwaysOnTop}
            onToggle={() => onAlwaysOnTop(!alwaysOnTop)}
          />
          <PrefRow
            label="Start with Windows"
            hint="Opens when you sign in"
            on={startWithWindows}
            onToggle={() => onStartWithWindows(!startWithWindows)}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onSave} className="min-h-11 rounded-key bg-fg px-3 text-sm text-desk">
            {saved ? "Saved" : "Save"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              onReset();
            }}
            className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted"
          >
            {confirmReset ? "Confirm reset" : "Reset settings"}
          </button>
          {onQuit && (
            <button type="button" onClick={onQuit} className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted">
              Quit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
