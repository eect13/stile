import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { eventToCombo, isModifierCode, keyLabel } from "./keys.ts";

function keyEvent(code: string, mods: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return {
    repeat: false,
    code,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    ...mods,
  } as KeyboardEvent;
}

const RECORDED = [
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "PrintScreen",
  "Pause",
  "Insert",
  "ContextMenu",
  "F13",
  "F24",
  "MediaPlayPause",
  "MediaTrackNext",
  "MediaTrackPrevious",
  "MediaStop",
  "AudioVolumeMute",
  "AudioVolumeUp",
  "AudioVolumeDown",
  "BrowserBack",
  "BrowserForward",
  "BrowserRefresh",
  "BrowserStop",
  "BrowserSearch",
  "BrowserFavorites",
  "BrowserHome",
  "Numpad0",
  "NumpadEnter",
  "NumpadDivide",
  "NumpadClear",
  "Clear",
  "Sleep",
  "Help",
  "KeyA",
  "Digit1",
];

describe("eventToCombo name normalization", () => {
  it("stores KeyboardEvent.code unchanged so the native map can match", () => {
    for (const code of RECORDED) {
      const next = eventToCombo(keyEvent(code));
      assert.equal(next?.code, code, code);
      assert.equal(next?.ctrl, false);
    }
  });

  it("keeps modifier flags and still stores the physical code", () => {
    const next = eventToCombo(keyEvent("AudioVolumeUp", { ctrlKey: true, shiftKey: true }));
    assert.deepEqual(next, {
      code: "AudioVolumeUp",
      ctrl: true,
      shift: true,
      alt: false,
      meta: false,
    });
  });

  it("does not record modifier keys as the main key", () => {
    for (const code of [
      "ShiftLeft",
      "ShiftRight",
      "ControlLeft",
      "ControlRight",
      "AltLeft",
      "AltRight",
      "MetaLeft",
      "MetaRight",
    ]) {
      assert.equal(isModifierCode(code), true, code);
      assert.equal(eventToCombo(keyEvent(code)), null, code);
    }
  });

  it("ignores empty codes and repeats", () => {
    assert.equal(eventToCombo(keyEvent("")), null);
    assert.equal(eventToCombo(keyEvent("CapsLock", { repeat: true })), null);
  });

  it("falls back to the raw code for media and lock labels", () => {
    assert.equal(keyLabel("CapsLock"), "CapsLock");
    assert.equal(keyLabel("MediaPlayPause"), "MediaPlayPause");
    assert.equal(keyLabel("AudioVolumeUp"), "AudioVolumeUp");
    assert.equal(keyLabel("F13"), "F13");
    assert.equal(keyLabel("NumpadEnter"), "NumEnter");
  });
});
