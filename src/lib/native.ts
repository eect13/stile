import type { Combo } from "@/lib/keys";

type Internals = {
  invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
};

function internals(): Internals | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { __TAURI_INTERNALS__?: Internals }).__TAURI_INTERNALS__;
}

export function inDesktopApp(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains("stile-app");
}

/** Presses the shortcut in the app that was focused. No-op in the browser preview. */
export function sendCombo(combo: Combo | null): void {
  if (!combo) return;
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("press_combo", { combo }).catch(() => {});
}

export function hideDesktop(): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("hide_window").catch(() => {});
}

/** Moves the Windows window from the title bar. No-op in the browser preview. */
export function startDrag(): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("plugin:window|start_dragging").catch(() => {});
}

export function quitDesktop(): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("quit_app").catch(() => {});
}
/** Shrinks the Windows window to the pad. No-op in the browser preview. */
export function fitDesktop(width: number, height: number): void {
  const bridge = internals();
  if (!bridge?.invoke || !Number.isFinite(width) || !Number.isFinite(height)) return;
  void bridge.invoke("fit_window", {
    width: Math.round(width),
    height: Math.round(height),
  }).catch(() => {});
}

/** Applies the window switches. No-op in the browser preview. */
export function applyWindow(alwaysOnTop: boolean, startWithWindows: boolean): void {
  const bridge = internals();
  if (!bridge?.invoke) return;
  void bridge.invoke("set_always_on_top", { on: alwaysOnTop }).catch(() => {});
  void bridge.invoke("set_open_at_login", { on: startWithWindows }).catch(() => {});
}
