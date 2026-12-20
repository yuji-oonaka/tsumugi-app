import { describe, expect, it, vi } from "vitest";
import { createUnsavedCounter } from "./unsavedInput";

describe("createUnsavedCounter", () => {
  it("入力のある画面が重なっても、最初と最後にだけ知らせる", () => {
    const notify = vi.fn();
    const register = createUnsavedCounter(notify);
    const first = register();
    const second = register();
    first();
    expect(notify.mock.calls).toEqual([[true]]);
    second();
    expect(notify.mock.calls).toEqual([[true], [false]]);
  });

  it("同じ登録を2回取り消しても、数がずれない", () => {
    const notify = vi.fn();
    const register = createUnsavedCounter(notify);
    const first = register();
    register();
    first();
    first();
    expect(notify.mock.calls).toEqual([[true]]);
  });
});
