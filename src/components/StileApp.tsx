import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus } from "lucide-react";
import { HeaderBar } from "@/components/HeaderBar";
import { KeyEditor } from "@/components/KeyEditor";
import { KeyGrid } from "@/components/KeyGrid";
import { PadMenu } from "@/components/PadMenu";
import { SettingsPanel } from "@/components/SettingsPanel";
import { cn } from "@/lib/cn";
import { PAD_OFF_CUE, playDeniedAnimation, unsentCue } from "@/lib/denied-cue";
import { combo, eventToCombo, isTypingTarget } from "@/lib/keys";
import {
  fitDesktop,
  getOpenAtLoginNative,
  getWindowPosition,
  hideDesktop,
  inDesktopApp,
  quitDesktop,
  sendCombo,
  setAlwaysOnTopNative,
  setOpenAtLoginNative,
  setWindowPosition,
  startDrag,
} from "@/lib/native";
import { face, MAX_PADS, type Pad } from "@/lib/pad-data";
import { clampPadPos, clampedPositionUpdate } from "@/lib/pad-pos";
import { usePad, type PadPos } from "@/store/pad-store";

function isControl(target: EventTarget | null): boolean {
  return target instanceof Element && !!target.closest("button, a, input, textarea, select, label");
}

function nativeWidth(columns: 2 | 3 | 4): number {
  if (columns === 4) return 640;
  if (columns === 3) return 496;
  return 360;
}

function clampPos(x: number, y: number, width: number, height: number): PadPos {
  return clampPadPos(x, y, width, height, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

function nextPos(x: number, y: number, width: number, height: number): PadPos | null {
  return clampedPositionUpdate(x, y, width, height, {
    width: window.innerWidth,
    height: window.innerHeight,
  });
}

export function StileApp() {
  const pads = usePad((state) => state.pads);
  const columns = usePad((state) => state.columns);
  const armed = usePad((state) => state.armed);
  const alwaysOnTop = usePad((state) => state.alwaysOnTop);
  const startWithWindows = usePad((state) => state.startWithWindows);
  const editing = usePad((state) => state.editing);
  const selectedId = usePad((state) => state.selectedId);
  const capture = usePad((state) => state.capture);
  const litId = usePad((state) => state.litId);
  const pressSeq = usePad((state) => state.pressSeq);
  const lastFace = usePad((state) => state.lastFace);
  const position = usePad((state) => state.position);
  const toggleArmed = usePad((state) => state.toggleArmed);
  const toggleEditing = usePad((state) => state.toggleEditing);
  const setColumns = usePad((state) => state.setColumns);
  const setAlwaysOnTop = usePad((state) => state.setAlwaysOnTop);
  const setStartWithWindows = usePad((state) => state.setStartWithWindows);
  const setCapture = usePad((state) => state.setCapture);
  const setCombo = usePad((state) => state.setCombo);
  const setText = usePad((state) => state.setText);
  const addPad = usePad((state) => state.addPad);
  const removePad = usePad((state) => state.removePad);
  const movePad = usePad((state) => state.movePad);
  const press = usePad((state) => state.press);
  const reset = usePad((state) => state.reset);
  const setPosition = usePad((state) => state.setPosition);
  const setNativePosition = usePad((state) => state.setNativePosition);
  const editPad = usePad((state) => state.editPad);
  const select = usePad((state) => state.select);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsNote, setSettingsNote] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; padId: string | null } | null>(null);
  const [ready, setReady] = useState(false);
  const [dragPos, setDragPos] = useState<PadPos | null>(null);
  const [liveCue, setLiveCue] = useState<string | null>(null);
  const liveCueTimer = useRef(0);
  const settingsRef = useRef(false);
  settingsRef.current = settingsOpen;
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const dragPosRef = useRef<PadPos | null>(null);
  const suppressClick = useRef(false);
  const selected = pads.find((pad) => pad.id === selectedId) ?? null;
  const shownPos = dragPos ?? position;
  const native = inDesktopApp();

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
    liveCueTimer.current = window.setTimeout(() => setLiveCue(null), 1500);
  };

  useEffect(() => {
    return () => {
      window.clearTimeout(liveCueTimer.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      await usePad.persist.rehydrate();
      if (cancelled) return;
      const state = usePad.getState();
      await setAlwaysOnTopNative(state.alwaysOnTop);
      const realAutostart = await getOpenAtLoginNative();
      if (!cancelled && realAutostart !== null && realAutostart !== state.startWithWindows) {
        usePad.setState({ startWithWindows: realAutostart });
      }
      if (!cancelled && state.nativePosition) {
        await setWindowPosition(state.nativePosition);
      }
      if (!cancelled) setReady(true);
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    if (!ready || native) return;
    const spot = usePad.getState().position;
    const panel = panelRef.current;
    if (!spot || !panel) return;
    const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
    if (next) setPosition(next);
  }, [ready, native, setPosition]);

  useEffect(() => {
    if (!litId) return;
    const timer = window.setTimeout(() => usePad.setState({ litId: null }), 140);
    return () => window.clearTimeout(timer);
  }, [litId, pressSeq]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const state = usePad.getState();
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
    if (native) return;
    const onResize = () => {
      const spot = usePad.getState().position;
      const panel = panelRef.current;
      if (!spot || !panel) return;
      const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
      if (next) setPosition(next);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [native, setPosition]);

  useLayoutEffect(() => {
    const node = menuRef.current;
    if (!menu || !node) return;
    const box = node.getBoundingClientRect();
    const left = Math.min(Math.max(8, menu.x), Math.max(8, window.innerWidth - box.width - 8));
    const top =
      menu.y + box.height > window.innerHeight - 8 ? Math.max(8, menu.y - box.height) : menu.y;
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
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
      if (!native) {
        const spot = usePad.getState().position;
        if (spot) {
          const next = nextPos(spot.x, spot.y, panel.offsetWidth, panel.offsetHeight);
          if (next) setPosition(next);
        }
        return;
      }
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
  }, [native, ready, settingsOpen, pads.length, columns, editing, selectedId, liveCue, setPosition]);

  const handleAlwaysOnTop = (on: boolean) => {
    setSettingsNote(null);
    setAlwaysOnTop(on);
    void setAlwaysOnTopNative(on).then((ok) => {
      if (!ok) {
        setAlwaysOnTop(!on);
        setSettingsNote("Could not update Float setting.");
      }
    });
  };

  const handleStartWithWindows = (on: boolean) => {
    setSettingsNote(null);
    setStartWithWindows(on);
    void setOpenAtLoginNative(on).then((ok) => {
      if (!ok) {
        setStartWithWindows(!on);
        setSettingsNote("Could not update Start with Windows.");
      }
    });
  };

  const handleReset = () => {
    setSettingsNote(null);
    reset();
    void setAlwaysOnTopNative(true);
    void setOpenAtLoginNative(false);
    setSettingsOpen(false);
  };

  const handleKeyClick = (pad: Pad, element: HTMLButtonElement) => {
    if (suppressClick.current) return;
    const shown = face(pad);
    if (editing) {
      select(pad.id);
      return;
    }
    if (!shown) {
      editPad(pad.id);
      return;
    }
    if (!armed) {
      announceDenied(element, PAD_OFF_CUE);
      return;
    }
    void sendCombo(pad.combo).then((ok) => {
      if (ok) {
        press(pad.id);
        setLiveCue(null);
        return;
      }
      announceDenied(element, unsentCue(shown));
    });
  };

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
            void startDrag().then(async () => {
              const pos = await getWindowPosition();
              if (pos) setNativePosition(pos);
            });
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
          ) {
            return;
          }
          event.preventDefault();
          setMenu({ x: event.clientX, y: event.clientY, padId: null });
        }}
        className={cn(
          "stile-pad z-20 flex flex-col rounded-panel p-2 touch-pan-y",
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
        <HeaderBar
          native={native}
          editing={editing}
          armed={armed}
          settingsOpen={settingsOpen}
          clickGuard={suppressClick}
          onToggleEditing={toggleEditing}
          onOpenSettings={() => {
            setMenu(null);
            setCapture(false);
            setSettingsNote(null);
            setSettingsOpen(true);
          }}
          onCloseSettings={() => setSettingsOpen(false)}
          onToggleArmed={toggleArmed}
          onMinimize={hideDesktop}
          onClose={quitDesktop}
        />

        <p className="sr-only" aria-live="polite">
          {liveCue ?? (lastFace ? `Pressed ${lastFace}` : "")}
        </p>

        {!(settingsOpen && native) && (
          <>
            {editing && capture && (
              <p className="px-2 pb-2 text-xs text-muted">Press the shortcut for this key.</p>
            )}

            <KeyGrid
              pads={pads}
              columns={columns}
              native={native}
              armed={armed}
              editing={editing}
              selectedId={selectedId}
              litId={litId}
              capture={capture}
              menuPadId={menu?.padId ?? null}
              onKeyClick={handleKeyClick}
              onKeyContextMenu={(pad, x, y) => {
                select(pad.id);
                setMenu({ x, y, padId: pad.id });
              }}
            />

            {liveCue && (
              <p className="mt-1.5 px-1 text-center text-xs text-muted" aria-hidden="true">
                {liveCue}
              </p>
            )}

            {editing && (
              <div className="mt-3 flex gap-2">
                <div className="flex min-h-10 flex-[1.4] overflow-hidden rounded-key border border-dashed border-line">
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
                  onClick={toggleEditing}
                  className="min-h-10 flex-1 rounded-key bg-fg text-sm font-medium text-desk"
                >
                  Done
                </button>
              </div>
            )}

            {editing && selected && (
              <KeyEditor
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
          <SettingsPanel
            embedded
            columns={columns}
            onColumns={setColumns}
            onReset={handleReset}
            onClose={() => setSettingsOpen(false)}
            onQuit={quitDesktop}
            alwaysOnTop={alwaysOnTop}
            startWithWindows={startWithWindows}
            statusNote={settingsNote}
            onAlwaysOnTop={handleAlwaysOnTop}
            onStartWithWindows={handleStartWithWindows}
          />
        )}
      </div>

      {settingsOpen && !native && (
        <SettingsPanel
          columns={columns}
          onColumns={setColumns}
          onReset={handleReset}
          onClose={() => setSettingsOpen(false)}
          alwaysOnTop={alwaysOnTop}
          startWithWindows={startWithWindows}
          statusNote={settingsNote}
          onAlwaysOnTop={handleAlwaysOnTop}
          onStartWithWindows={handleStartWithWindows}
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
              setSettingsNote(null);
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
