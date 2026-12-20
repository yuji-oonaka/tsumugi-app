import { describe, expect, it, vi } from "vitest";
import { serializeFamily } from "../io/familyFile";
import { loadSample } from "../io/loadSample";
import { createCredential } from "./password";
import { DEFAULT_SETTINGS, serializeSettings } from "./settings";
import { loadSavedState } from "./startup";
import type { Storage } from "./storage";

function fakeStorage(family: string | null, settings: string | null) {
  return {
    dir: async () => "C:\\data",
    loadFamily: async () => family,
    saveFamily: vi.fn(),
    exportFile: vi.fn(),
    loadSettings: async () => settings,
    saveSettings: vi.fn(),
  } satisfies Storage;
}

describe("loadSavedState", () => {
  it("初回起動は、空の家系図と初期設定で始める", async () => {
    expect(await loadSavedState(fakeStorage(null, null))).toEqual({
      status: "ready",
      dir: "C:\\data",
      data: { people: [], relations: [] },
      settings: DEFAULT_SETTINGS,
      settingsReset: false,
    });
  });

  it("保存したデータと設定を復元する", async () => {
    const data = loadSample();
    const settings = {
      password: await createCredential("abcd"),
      topId: "p4",
      mode: "focus" as const,
      publish: {
        people: [{ id: "p1", visibility: "mask" as const, photo: false }],
        fields: ["era" as const],
        topId: "p1",
      },
    };
    const result = await loadSavedState(
      fakeStorage(serializeFamily(data), serializeSettings(settings)),
    );
    expect(result).toMatchObject({ status: "ready", data, settings });
  });

  it.each(["", ', "publish": {"people": 1}'])(
    "書き出しの選択がない・壊れている設定でも、ほかの設定は保つ（%s）",
    async (publish) => {
      const text = `{"password": null, "topId": "p4", "mode": "focus"${publish}}`;
      expect(await loadSavedState(fakeStorage(null, text))).toMatchObject({
        settings: { topId: "p4", mode: "focus", publish: null },
        settingsReset: false,
      });
    },
  );

  it("家系図に問題があれば一覧を返し、何も書き込まない", async () => {
    const storage = fakeStorage('{"people": [], "relations": 1}', null);
    expect(await loadSavedState(storage)).toMatchObject({
      status: "invalid",
      issues: [{ path: "relations" }],
    });
    expect(storage.saveFamily).not.toHaveBeenCalled();
    expect(storage.saveSettings).not.toHaveBeenCalled();
  });

  it("ファイルを読めなければ、空の家系図とはみなさない", async () => {
    const storage = {
      ...fakeStorage(null, null),
      loadFamily: () => Promise.reject("アクセスが拒否されました"),
    };
    expect(await loadSavedState(storage)).toEqual({
      status: "unreadable",
      message: "アクセスが拒否されました",
    });
  });

  it.each([
    "{",
    "null",
    '{"password": {"salt": "", "hash": ""}, "topId": "", "mode": "all"}',
    '{"password": null, "topId": "", "mode": "unknown"}',
  ])("設定が壊れていても、家系図は開く（%s）", async (text) => {
    const family = serializeFamily(loadSample());
    expect(await loadSavedState(fakeStorage(family, text))).toMatchObject({
      status: "ready",
      data: loadSample(),
      settings: DEFAULT_SETTINGS,
      settingsReset: true,
    });
  });
});
