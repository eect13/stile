import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Minus, Pencil, Plus, Power, Settings, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { face, MAX_PADS, type Pad } from "@/lib/deck-data";
import { useDeck, type WidgetPos } from "@/lib/deck-store";
import { combo, eventToCombo, formatCombo, isTypingTarget } from "@/lib/keys";
import {
  applyWindow,
  fitDesktop,
  hideDesktop,
  inDesktopApp,
  quitDesktop,
  sendCombo,
  startDrag,
} from "@/lib/native";
import { clampWidgetPos, clampedPositionUpdate } from "@/lib/widget-pos";
import { PAD_OFF_CUE, playDeniedAnimation, unsentCue } from "@/lib/denied-cue";

function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("button, a, input, textarea, select, label");
}

function nativeWidth(columns: 2 | 3 | 4): number {
  if (columns === 4) return 640;
  if (columns === 3) return 496;
  return 360;
}

function clampPos(x: number, y: number, width: number, height: number): WidgetPos {
  return clampWidgetPos(x, y, width, height, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

function nextPos(x: number, y: number, width: number, height: number): WidgetPos | null {
  return clampedPositionUpdate(x, y, width, height, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

function menuItems(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)")];
}

function dialogFocusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return [
    ...root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
    ),
  ];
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
  const select = useDeck((state) => state.select);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; padId: string | null } | null>(null);
  const [ready, setReady] = useState(false);
  const [dragPos, setDragPos] = useState<WidgetPos | null>(null);
  const [liveCue, setLiveCue] = useState<string | null>(null);
  const liveCueTimer = useRef(0);
  const settingsRef = useRef(false);
  settingsRef.current = settingsOpen;
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const dragPosRef = useRef<WidgetPos | null>(null);
  const suppressClick = useRef(false);
  const selected = pads.find((pad) => pad.id === selectedId) ?? null;
  const shownPos = dragPos ?? position;

  const finishDrag = () => {
    if (dragPosRef.current) setPosition(dragPosRef.current);
    dragRef.current = null;
    dragPosRef.current = null;
    setDragPos(null);
  };

  const announceDenied = (key: HTMLElement, message: string) => {
    playDeniedAnimation(key);
    setLiveCue("");
    window.requestAnimationFrame(() => setLiveCue(message));
    window.clearTimeout(liveCueTimer.current);
    liveCueTimer.current = window.setTimeout(() => setLiveCue(""), 1000);
  };

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await useDeck.persist.rehydrate();
      if (cancelled) return;
      const state = useDeck.getState();
      applyWindow(state.alwaysOnTop, state.startWithWindows);
      setReady(true);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (!ready) return;
    const spot = useDeck.getState().position;
    const panel = panelRef.current;
    if (!spot || !panel) return;
    const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
    if (next) setPosition(next);
  }, [ready, setPosition]);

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
      if (
        event.target instanceof Element &&
        event.target.closest("[data-capture-pass]") &&
        (event.code === "Enter" || event.code === "NumpadEnter" || event.code === "Space") &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey
      ) {
        return;
      }
      event.preventDefault();
      if (event.code === "Escape") {
        state.setCapture(false);
        return;
      }
      if (
        event.code === "Backspace" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        !event.metaKey
      ) {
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
      const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
      if (next) setPosition(next);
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
    const node = menuRef.current;
    if (!menu || !node) return;
    const box = node.getBoundingClientRect();
    const left = Math.min(Math.max(8, menu.x), Math.max(8, window.innerWidth - box.width - 8));
    const top =
      menu.y + box.height > window.innerHeight - 8 ? Math.max(8, menu.y - box.height) : menu.y;
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
    menuItems(node)[0]?.focus();
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onPointer = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setMenu(null);
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.code === "Escape" || event.code === "Tab") setMenu(null);
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  useLayoutEffect(() => {
    if (!ready) return;
    const panel = panelRef.current;
    if (!panel) return;
    let lastFit = "";
    const measure = () => {
      const spot = useDeck.getState().position;
      if (spot) {
        const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
        if (next) setPosition(next);
      }
      if (!native) return;
      const width = Math.ceil(Math.max(panel.scrollWidth, panel.offsetWidth));
      const height = Math.ceil(Math.max(panel.scrollHeight, panel.offsetHeight));
      const key = `${width}x${height}`;
      if (key === lastFit || width < 1 || height < 1) return;
      lastFit = key;
      fitDesktop(width, height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [native, ready, settingsOpen, pads.length, columns, editing, selectedId, setPosition]);

  if (!ready) {
    return <div className={cn(native ? "bg-surface text-fg" : "min-h-dvh bg-desk text-fg")} />;
  }

  return (
    <div
      className={cn(
        native
          ? "h-full max-h-full overflow-hidden bg-surface text-fg"
          : "min-h-dvh bg-desk text-fg",
      )}
    >
      <div
        ref={panelRef}
        onPointerDown={(event) => {
          if (event.button !== 0 || isControl(event.target)) return;
          if (native) {
            if (event.pointerType === "touch") return;
            startDrag();
            return;
          }
          const panel = panelRef.current;
          if (!panel) return;
          const rect = panel.getBoundingClientRect();
          dragRef.current = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
          const next = clampPos(rect.left, rect.top, rect.width, rect.height);
          dragPosRef.current = next;
          setDragPos(next);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!dragRef.current || !panelRef.current) return;
          const next = clampPos(
            event.clientX - dragRef.current.dx,
            event.clientY - dragRef.current.dy,
            panelRef.current.offsetWidth,
            panelRef.current.offsetHeight,
          );
          dragPosRef.current = next;
          setDragPos(next);
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onContextMenu={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("input, textarea, [data-key]")
          )
            return;
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, padId: null });
        }}
        className={cn(
          "widget z-20 flex cursor-grab flex-col rounded-panel p-2 touch-pan-y active:cursor-grabbing",
          native ? "relative overflow-y-auto" : "fixed overflow-y-auto",
        )}
        style={
          native
            ? { width: nativeWidth(columns) }
            : shownPos
              ? { left: shownPos.x, top: shownPos.y }
              : { left: "50%", top: 24, transform: "translateX(-50%)" }
        }
      >
        <div
          aria-label="Drag"
          data-tauri-drag-region={native ? true : undefined}
          className={cn(
            "flex min-h-11 items-center gap-2 rounded-key pl-2 touch-none",
            native ? "pr-48" : "pr-36",
          )}
        >
          <StileMark className="pointer-events-none size-5 shrink-0 text-fg" />
          <span className="pointer-events-none text-sm font-medium tracking-tight">Stile</span>
        </div>

        <div className="absolute top-2 right-2 z-10 flex">
          <IconButton
            clickGuard={suppressClick}
            label={editing ? "Done editing" : "Edit keys"}
            pressed={editing}
            onClick={toggleEditing}
          >
            <Pencil className="size-4" strokeWidth={1.75} />
          </IconButton>
          <IconButton
            clickGuard={suppressClick}
            label="Settings"
            onClick={() => {
              setMenu(null);
              setCapture(false);
              setSettingsOpen(true);
            }}
          >
            <Settings className="size-4" strokeWidth={1.75} />
          </IconButton>
          <IconButton
            clickGuard={suppressClick}
            label={armed ? "Turn pad off" : "Turn pad on"}
            pressed={armed}
            onClick={toggleArmed}
          >
            <Power className="size-4" strokeWidth={1.75} />
          </IconButton>
          {native && (
            <IconButton clickGuard={suppressClick} label="Minimize" onClick={hideDesktop}>
              <Minus className="size-4" strokeWidth={1.75} />
            </IconButton>
          )}
        </div>

        <p className="sr-only" aria-live="polite">
          {liveCue ?? (lastFace ? `Pressed ${lastFace}` : "")}
        </p>

        {!(settingsOpen && native) && (
          <>
            {editing && capture && (
              <p className="px-2 pb-2 text-sm text-muted">Press the shortcut for this key.</p>
            )}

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
                    data-key
                    aria-pressed={editing && pad.id === selectedId}
                    aria-label={shown || "Blank"}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      select(pad.id);
                      setMenu({ x: event.clientX, y: event.clientY, padId: pad.id });
                    }}
                    onClick={(event) => {
                      if (suppressClick.current) return;
                      if (editing) {
                        select(pad.id);
                        return;
                      }
                      if (!shown) {
                        editPad(pad.id);
                        return;
                      }
                      if (!armed) {
                        announceDenied(event.currentTarget, PAD_OFF_CUE);
                        return;
                      }
                      const key = event.currentTarget;
                      void sendCombo(pad.combo).then((ok) => {
                        if (ok) {
                          press(pad.id);
                          setLiveCue(null);
                          return;
                        }
                        announceDenied(key, unsentCue(shown));
                      });
                    }}
                    className={cn(
                      "grid min-h-14 w-full place-items-center rounded-key border px-2 text-center text-sm text-fg transition-colors",
                      litId === pad.id ? "border-fg bg-key-2" : "border-line bg-key hover:bg-key-2",
                      editing && pad.id === selectedId && "border-fg",
                      menu?.padId === pad.id && "border-fg",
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
                <div className="flex min-h-11 flex-[1.4] overflow-hidden rounded-key border border-dashed border-line">
                  <button
                    type="button"
                    onClick={addPad}
                    disabled={pads.length >= MAX_PADS}
                    className="flex flex-1 items-center justify-center gap-1.5 text-sm whitespace-nowrap text-muted enabled:hover:bg-key enabled:hover:text-fg disabled:opacity-40"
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
                    onClick={() => {
                      if (selectedId) removePad(selectedId);
                    }}
                    disabled={!selectedId || pads.length <= 1}
                    className="flex flex-1 items-center justify-center gap-1.5 border-l border-dashed border-line text-sm whitespace-nowrap text-muted enabled:hover:bg-key enabled:hover:text-fg disabled:opacity-40"
                  >
                    <Minus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    Remove
                  </button>
                </div>
                <button
                  type="button"
                  onClick={save}
                  aria-live="polite"
                  className="min-h-11 flex-1 rounded-key bg-fg text-sm text-desk"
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
                onCapture={() => setCapture(!capture)}
                onText={(value) => setText(selected.id, value)}
                onClear={() => {
                  setCombo(selected.id, null);
                  setText(selected.id, "");
                }}
                onAssign={(code) => setCombo(selected.id, combo(code))}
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
      {menu &&
        createPortal(
          <PadMenu
            menuRef={menuRef}
            x={menu.x}
            y={menu.y}
            pad={pads.find((pad) => pad.id === menu.padId) ?? null}
            index={pads.findIndex((pad) => pad.id === menu.padId)}
            count={pads.length}
            editing={editing}
            armed={armed}
            onEdit={() => {
              const id = menu.padId;
              setMenu(null);
              if (!id) return;
              editPad(id);
              setCapture(false);
            }}
            onRecord={() => {
              const id = menu.padId;
              setMenu(null);
              if (id) editPad(id);
            }}
            onClear={() => {
              const id = menu.padId;
              setMenu(null);
              if (!id) return;
              setCombo(id, null);
              setText(id, "");
            }}
            onMove={(dir) => {
              const id = menu.padId;
              setMenu(null);
              if (id) movePad(id, dir);
            }}
            onAdd={() => {
              setMenu(null);
              addPad();
            }}
            onRemove={() => {
              const id = menu.padId;
              setMenu(null);
              if (id) removePad(id);
            }}
            onToggleEdit={() => {
              setMenu(null);
              toggleEditing();
            }}
            onSettings={() => {
              setMenu(null);
              setCapture(false);
              setSettingsOpen(true);
            }}
            onToggleArmed={() => {
              setMenu(null);
              toggleArmed();
            }}
          />,
          document.body,
        )}
    </div>
  );
}

function MenuItem({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-9 w-full items-center rounded-key px-3 text-left text-sm enabled:hover:bg-key disabled:opacity-40"
    >
      {label}
    </button>
  );
}

function PadMenu({
  menuRef,
  x,
  y,
  pad,
  index,
  count,
  editing,
  armed,
  onEdit,
  onRecord,
  onClear,
  onMove,
  onAdd,
  onRemove,
  onToggleEdit,
  onSettings,
  onToggleArmed,
}: {
  menuRef: RefObject<HTMLDivElement | null>;
  x: number;
  y: number;
  pad: Pad | null;
  index: number;
  count: number;
  editing: boolean;
  armed: boolean;
  onEdit: () => void;
  onRecord: () => void;
  onClear: () => void;
  onMove: (dir: -1 | 1) => void;
  onAdd: () => void;
  onRemove: () => void;
  onToggleEdit: () => void;
  onSettings: () => void;
  onToggleArmed: () => void;
}) {
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={pad ? face(pad) || "Blank" : "Stile"}
      className="pad-menu"
      style={{ left: x, top: y }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        const items = menuItems(event.currentTarget);
        if (items.length === 0) return;
        const index = items.indexOf(document.activeElement as HTMLElement);
        let next = index;
        if (event.code === "ArrowDown") next = (Math.max(index, -1) + 1) % items.length;
        else if (event.code === "ArrowUp") next = (index - 1 + items.length) % items.length;
        else if (event.code === "Home") next = 0;
        else if (event.code === "End") next = items.length - 1;
        else return;
        event.preventDefault();
        items[next]?.focus();
      }}
    >
      {pad ? (
        <>
          <MenuItem label="Edit" onClick={onEdit} />
          <MenuItem label="Record" onClick={onRecord} />
          <MenuItem label="Clear" onClick={onClear} />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label="Move earlier" disabled={index <= 0} onClick={() => onMove(-1)} />
          <MenuItem
            label="Move later"
            disabled={index < 0 || index >= count - 1}
            onClick={() => onMove(1)}
          />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label="Add" disabled={count >= MAX_PADS} onClick={onAdd} />
          <MenuItem label="Remove" disabled={count <= 1} onClick={onRemove} />
        </>
      ) : (
        <>
          <MenuItem label="Add key" disabled={count >= MAX_PADS} onClick={onAdd} />
          <MenuItem label={editing ? "Done editing" : "Edit keys"} onClick={onToggleEdit} />
          <MenuItem label="Settings" onClick={onSettings} />
          <div className="my-1 h-px bg-line" role="separator" />
          <MenuItem label={armed ? "Turn pad off" : "Turn pad on"} onClick={onToggleArmed} />
        </>
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  pressed,
  children,
  clickGuard,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
  clickGuard?: { current: boolean };
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={() => {
        if (clickGuard?.current) return;
        onClick();
      }}
      className={cn(
        "flex size-11 items-center justify-center rounded-key transition-colors",
        pressed
          ? "text-fg hover:bg-key active:bg-key-2"
          : "text-muted hover:bg-key hover:text-fg active:bg-key-2 active:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function StileMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="14"
        height="14"
        rx="3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M8 1v14" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function Editor({
  pad,
  capture,
  atStart,
  atEnd,
  onCapture,
  onText,
  onClear,
  onAssign,
  onMove,
}: {
  pad: Pad;
  capture: boolean;
  atStart: boolean;
  atEnd: boolean;
  onCapture: () => void;
  onText: (value: string) => void;
  onClear: () => void;
  onAssign: (code: string) => void;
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
        <button
          type="button"
          onClick={onClear}
          className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted"
        >
          Clear
        </button>
        <button
          type="button"
          data-capture-pass
          aria-label="Assign Esc key"
          onClick={() => onAssign("Escape")}
          className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted"
        >
          Assign Esc key
        </button>
        <button
          type="button"
          data-capture-pass
          aria-label="Assign Backspace key"
          onClick={() => onAssign("Backspace")}
          className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted"
        >
          Assign Backspace key
        </button>
      </div>
      {capture && (
        <p className="text-sm text-muted">
          Press the shortcut. Esc cancels. Backspace clears. Use Assign Esc key or Assign
          Backspace key to assign those keys.
        </p>
      )}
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setConfirmReset(false);
  }, [columns, alwaysOnTop, startWithWindows, saved]);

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
          Drag anywhere that is not a key. Right-click a key to edit, clear, or remove it.
        </p>
        <div className="mt-5 flex gap-2">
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
            onToggle={() => {
              setConfirmReset(false);
              onAlwaysOnTop(!alwaysOnTop);
            }}
          />
          <PrefRow
            label="Start with Windows"
            hint="Opens when you sign in"
            on={startWithWindows}
            onToggle={() => {
              setConfirmReset(false);
              onStartWithWindows(!startWithWindows);
            }}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              onSave();
            }}
            className="min-h-11 rounded-key bg-fg px-3 text-sm text-desk"
          >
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
            <button
              type="button"
              onClick={onQuit}
              className="min-h-11 rounded-lg border border-line px-3 text-sm text-muted"
            >
              Quit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
