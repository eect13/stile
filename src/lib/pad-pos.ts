export type PadPos = { x: number; y: number };

/** Keeps the pad fully inside the viewport, with a small margin. */
export function clampPadPos(
  x: number,
  y: number,
  width: number,
  height: number,
  viewport: { width: number; height: number },
  margin = 8,
): PadPos {
  const maxX = Math.max(margin, viewport.width - width - margin);
  const maxY = Math.max(margin, viewport.height - height - margin);
  return {
    x: Math.min(Math.max(margin, x), maxX),
    y: Math.min(Math.max(margin, y), maxY),
  };
}

/** Clamped position, or null when x/y would not change. Used to skip setPosition. */
export function clampedPositionUpdate(
  x: number,
  y: number,
  width: number,
  height: number,
  viewport: { width: number; height: number },
  margin = 8,
): PadPos | null {
  const next = clampPadPos(x, y, width, height, viewport, margin);
  if (next.x === x && next.y === y) return null;
  return next;
}

/** Assign a shortcut without touching a custom label. */
export function applyPadCombo<T extends { combo: unknown; text: string }>(
  pad: T,
  combo: T["combo"] | null,
): T & { combo: T["combo"] | null } {
  return { ...pad, combo };
}

export const STORAGE_KEY = "stile-pad";
export const LEGACY_STORAGE_KEY = "key-widget";

/** One-time migration from the legacy `key-widget` storage key to `stile-pad`. */
export function migrateStorageKey(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">): void {
  try {
    if (storage.getItem(STORAGE_KEY) !== null) return;
    const legacy = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    storage.setItem(STORAGE_KEY, legacy);
    storage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}
