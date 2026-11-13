export type WidgetPos = { x: number; y: number };

/** Keeps the pad fully inside the viewport, with a small margin. */
export function clampWidgetPos(
  x: number,
  y: number,
  width: number,
  height: number,
  viewport: { width: number; height: number },
  margin = 8,
): WidgetPos {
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
): WidgetPos | null {
  const next = clampWidgetPos(x, y, width, height, viewport, margin);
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
