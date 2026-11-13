import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PAD_OFF_CUE, unsentCue } from "./denied-cue.ts";

describe("denied cue wording", () => {
  it("keeps the disarmed announcement", () => {
    assert.equal(PAD_OFF_CUE, "Pad is off");
  });

  it("announces a failed send with the key's face, and no extra copy", () => {
    assert.equal(unsentCue("Copy"), "Copy couldn't be sent");
    assert.equal(unsentCue("Ctrl+X"), "Ctrl+X couldn't be sent");
    assert.equal(unsentCue("Sleep"), "Sleep couldn't be sent");
  });
});
