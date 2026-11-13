import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyPadCombo, clampWidgetPos, clampedPositionUpdate } from "./widget-pos.ts";

describe("clampWidgetPos", () => {
  const view = { width: 400, height: 500 };

  it("leaves a pad that already fits where it is", () => {
    assert.deepEqual(clampWidgetPos(20, 40, 300, 200, view), { x: 20, y: 40 });
  });

  it("uses the real pad height so a tall pad cannot sit past the bottom", () => {
    // Old clamp used a hardcoded 72px height, which allowed y up to 428
    // in a 500px-tall window — a 484px pad would overflow.
    const pos = clampWidgetPos(32, 84, 360, 484, view);
    assert.equal(pos.x, 32);
    assert.equal(pos.y, 8);
    assert.ok(pos.y + 484 <= view.height + 0.5);
  });

  it("clamps a pad that overflows the right edge", () => {
    assert.deepEqual(clampWidgetPos(200, 20, 360, 200, view), { x: 32, y: 20 });
  });

  it("keeps the margin when the pad is larger than the viewport", () => {
    assert.deepEqual(clampWidgetPos(0, 0, 800, 900, view), { x: 8, y: 8 });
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
    // Already at the margin after a previous clamp.
    assert.equal(clampedPositionUpdate(8, 8, 360, 484, view), null);
  });
});
