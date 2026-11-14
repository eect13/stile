import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { eventToCombo, formatCombo, isModifierCode, keyLabel } from "./keys.ts";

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

  it("falls back to the raw code only when no display label exists", () => {
    assert.equal(keyLabel("F13"), "F13");
    assert.equal(keyLabel("NumpadEnter"), "NumEnter");
    assert.equal(keyLabel("NotAKey"), "NotAKey");
  });

  it("uses a display label for media, volume, and browser keys", () => {
    assert.equal(keyLabel("CapsLock"), "Caps Lock");
    assert.equal(keyLabel("MediaPlayPause"), "Play/Pause");
    assert.equal(keyLabel("MediaTrackNext"), "Next Track");
    assert.equal(keyLabel("AudioVolumeMute"), "Volume Mute");
    assert.equal(keyLabel("AudioVolumeUp"), "Volume Up");
    assert.equal(keyLabel("VolumeDown"), "Volume Down");
    assert.equal(keyLabel("BrowserBack"), "Back");
    assert.equal(keyLabel("BrowserHome"), "Browser Home");
    assert.equal(keyLabel("Sleep"), "Sleep");
    assert.equal(keyLabel("NumpadClear"), "Num Clear");
  });

  it("formats combos with the display label and keeps the stored code", () => {
    const value = eventToCombo(keyEvent("AudioVolumeMute"));
    assert.equal(value?.code, "AudioVolumeMute");
    assert.equal(formatCombo(value), "Volume Mute");
    assert.equal(
      formatCombo({ code: "BrowserBack", ctrl: true, shift: false, alt: false, meta: false }),
      "Ctrl+Back",
    );
  });
});
