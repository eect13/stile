import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyPadCombo,
  clampPadPos,
  clampedPositionUpdate,
  LEGACY_STORAGE_KEY,
  migrateStorageKey,
  STORAGE_KEY,
} from "./pad-pos.ts";

describe("clampPadPos", () => {
  const view = { width: 400, height: 500 };

  it("leaves a pad that already fits where it is", () => {
    assert.deepEqual(clampPadPos(20, 40, 300, 200, view), { x: 20, y: 40 });
  });

  it("uses the real pad height so a tall pad cannot sit past the bottom", () => {
    const pos = clampPadPos(32, 84, 360, 484, view);
    assert.equal(pos.x, 32);
    assert.equal(pos.y, 8);
    assert.ok(pos.y + 484 <= view.height + 0.5);
  });

  it("clamps a pad that overflows the right edge", () => {
    assert.deepEqual(clampPadPos(200, 20, 360, 200, view), { x: 32, y: 20 });
  });

  it("keeps the margin when the pad is larger than the viewport", () => {
    assert.deepEqual(clampPadPos(0, 0, 800, 900, view), { x: 8, y: 8 });
  });
});

describe("applyPadCombo", () => {
  const pad = {
    id: "slot-1",
    combo: { code: "KeyC", ctrl: true, shift: false, alt: false, meta: false },
    text: "Copy",
  };

  it("keeps a custom label when a new shortcut is recorded", () => {
    const next = applyPadCombo(pad, {
      code: "KeyV",
      ctrl: true,
      shift: false,
      alt: false,
      meta: false,
    });
    assert.equal(next.text, "Copy");
    assert.equal(next.combo?.code, "KeyV");
    assert.equal(pad.text, "Copy");
    assert.equal(pad.combo.code, "KeyC");
  });

  it("keeps a custom label when the shortcut is cleared", () => {
    const next = applyPadCombo(pad, null);
    assert.equal(next.text, "Copy");
    assert.equal(next.combo, null);
  });
});

describe("clampedPositionUpdate", () => {
  const view = { width: 400, height: 500 };

  it("returns null when the pad is already inside the viewport", () => {
    assert.equal(clampedPositionUpdate(20, 40, 300, 200, view), null);
  });

  it("returns the clamped position when the pad is out of bounds", () => {
    assert.deepEqual(clampedPositionUpdate(32, 84, 360, 484, view), { x: 32, y: 8 });
    assert.deepEqual(clampedPositionUpdate(200, 20, 360, 200, view), { x: 32, y: 20 });
  });

  it("returns null when clamp would produce the same x and y", () => {
    assert.equal(clampedPositionUpdate(8, 8, 360, 484, view), null);
  });
});

describe("migrateStorageKey", () => {
  it("moves legacy key-widget data into stile-pad without losing state", () => {
    const map = new Map<string, string>([[LEGACY_STORAGE_KEY, '{"state":{"columns":3}}']]);
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    };
    migrateStorageKey(storage);
    assert.equal(map.get(STORAGE_KEY), '{"state":{"columns":3}}');
    assert.equal(map.has(LEGACY_STORAGE_KEY), false);
  });

  it("does not overwrite existing stile-pad data", () => {
    const map = new Map<string, string>([
      [LEGACY_STORAGE_KEY, '{"state":{"columns":3}}'],
      [STORAGE_KEY, '{"state":{"columns":4}}'],
    ]);
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    };
    migrateStorageKey(storage);
    assert.equal(map.get(STORAGE_KEY), '{"state":{"columns":4}}');
  });
});
