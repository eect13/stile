import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { invokePress } from "./native.ts";
import { combo } from "./keys.ts";

const copy = combo("KeyC", { ctrl: true });
const fn = combo("Fn");

describe("invokePress / sendCombo error propagation", () => {
  it("resolves true when there is no native bridge (browser preview)", async () => {
    assert.equal(await invokePress(copy, undefined), true);
  });

  it("resolves true for a null combo and does not call invoke", async () => {
    let called = false;
    const invoke = async () => {
      called = true;
    };
    assert.equal(await invokePress(null, invoke), true);
    assert.equal(called, false);
  });

  it("resolves true when press_combo fulfills, and passes the combo", async () => {
    const calls: { cmd: string; args?: Record<string, unknown> }[] = [];
    const invoke = async (cmd: string, args?: Record<string, unknown>) => {
      calls.push({ cmd, args });
    };
    assert.equal(await invokePress(copy, invoke), true);
    assert.deepEqual(calls, [{ cmd: "press_combo", args: { combo: copy } }]);
  });

  it("resolves false when press_combo rejects (unmapped or failed send)", async () => {
    const invoke = async () => {
      throw new Error("No Windows key for Fn");
    };
    assert.equal(await invokePress(fn, invoke), false);
  });
});
