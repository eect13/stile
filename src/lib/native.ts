import type { Combo } from "@/lib/keys";
import type { PadPos } from "@/lib/pad-pos";

type Internals = {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
};

function internals(): Internals | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { __TAURI_INTERNALS__?: Internals }).__TAURI_INTERNALS__;
}

export function hasTauriBridge(): boolean {
  return typeof internals()?.invoke === "function";
}

export function inDesktopApp(): boolean {
  return (
    hasTauriBridge() ||
    (typeof document !== "undefined" && document.documentElement.classList.contains("stile-app"))
  );
}

/** Presses the shortcut in the focused app. Resolves true on success or in the preview. */
export function sendCombo(combo: Combo | null): Promise<boolean> {
  return invokePress(combo, internals()?.invoke);
}

/** Same as sendCombo, with an injected invoke so unit tests can cover rejection. */
export function invokePress(
  combo: Combo | null,
  invoke: Internals["invoke"],
): Promise<boolean> {
  if (!combo || !invoke) return Promise.resolve(true);
  return invoke("press_combo", { combo }).then(
    () => true,
    () => false,
  );
}

export function hideDesktop(): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("hide_window").catch(() => {});
}

/** Moves the Windows window from the drag surface. No-op in the browser preview. */
export function startDrag(): Promise<void> {
  const bridge = internals();
  if (!bridge?.invoke) return Promise.resolve();
  return bridge.invoke("plugin:window|start_dragging").then(
    () => undefined,
    () => undefined,
  );
}

export function quitDesktop(): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("quit_app").catch(() => {});
}

/** Shrinks or expands the Windows window to fit the pad. No-op in the browser preview. */
export function fitDesktop(width: number, height: number): void {
  const bridge = internals();
  if (!bridge?.invoke || !Number.isFinite(width) || !Number.isFinite(height)) return;
  void bridge
    .invoke("fit_window", {
      width: Math.round(width),
      height: Math.round(height),
    })
    .catch(() => {});
}

export function setAlwaysOnTopNative(on: boolean): Promise<boolean> {
  const bridge = internals();
  if (!bridge?.invoke) return Promise.resolve(true);
  return bridge.invoke("set_always_on_top", { on }).then(
    () => true,
    () => false,
  );
}

export function setOpenAtLoginNative(on: boolean): Promise<boolean> {
  const bridge = internals();
  if (!bridge?.invoke) return Promise.resolve(true);
  return bridge.invoke("set_open_at_login", { on }).then(
    () => true,
    () => false,
  );
}

export function getOpenAtLoginNative(): Promise<boolean | null> {
  const bridge = internals();
  if (!bridge?.invoke) return Promise.resolve(null);
  return bridge.invoke("get_open_at_login").then(
    (value) => (typeof value === "boolean" ? value : null),
    () => null,
  );
}

export function getWindowPosition(): Promise<PadPos | null> {
  const bridge = internals();
  if (!bridge?.invoke) return Promise.resolve(null);
  return bridge.invoke("get_window_position").then(
    (value) => {
      if (!value || typeof value !== "object") return null;
      const pos = value as Partial<PadPos>;
      if (typeof pos.x !== "number" || typeof pos.y !== "number") return null;
      return { x: pos.x, y: pos.y };
    },
    () => null,
  );
}

export function setWindowPosition(pos: PadPos): Promise<void> {
  const bridge = internals();
  if (!bridge?.invoke || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return Promise.resolve();
  }
  return bridge
    .invoke("set_window_position", {
      x: Math.round(pos.x),
      y: Math.round(pos.y),
    })
    .then(
      () => undefined,
      () => undefined,
    );
}
