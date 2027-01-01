import { describe, expect, it, vi } from "vitest";
import { addPerson, removePerson, updatePerson } from "../domain/editPeople";
import { person } from "../domain/testData";
import { serializeFamily } from "../io/familyFile";
import { loadSample } from "../io/loadSample";
import { createFamilyStore } from "./familyStore";
import type { Storage } from "./storage";

function setup() {
  const saveFamily = vi.fn<Storage["saveFamily"]>(async () => {});
  const initial = loadSample();
  const store = createFamilyStore(initial, {
    dir: async () => "",
    loadFamily: async () => null,
    saveFamily,
    exportFile: async () => null,
    loadSettings: async () => null,
    saveSettings: async () => {},
  });
  return { store, saveFamily, initial };
}

describe("createFamilyStore", () => {
  it("操作ごとに保存し、変更を知らせる", async () => {
    const { store, saveFamily, initial } = setup();
    const listener = vi.fn();
    store.subscribe(listener);
    await store.apply("追加", (data) => addPerson(data, person("new")));

    expect(saveFamily).toHaveBeenCalledExactlyOnceWith(
      serializeFamily(store.getState().data),
      "edit",
    );
    expect(store.getState().data.people[initial.people.length].id).toBe("new");
    expect(listener).toHaveBeenCalledOnce();
  });

  it("人物の削除を元に戻すと、一緒に消えた関係も戻り、保存される", async () => {
    const { store, saveFamily, initial } = setup();
    await store.apply("削除", (data) => removePerson(data, "p4"));
    // p4 につながる関係: 両親2件、配偶1件、子3件
    expect(store.getState().data.relations).toHaveLength(
      initial.relations.length - 6,
    );

    await store.undo();
    expect(store.getState().data).toEqual(initial);
    expect(saveFamily).toHaveBeenLastCalledWith(
      serializeFamily(initial),
      "edit",
    );
  });

  it("新規作成は置き換えとして保存し、そのあとの追加も含めて1つずつ戻せる", async () => {
    const { store, saveFamily, initial } = setup();
    const empty = { people: [], relations: [] };
    await store.apply("新規作成", () => empty, "replace");
    expect(saveFamily).toHaveBeenLastCalledWith(
      serializeFamily(empty),
      "replace",
    );
    await store.apply("追加", (data) => addPerson(data, person("new")));

    await store.undo();
    expect(store.getState().data).toEqual(empty);
    await store.undo();
    expect(store.getState().data).toEqual(initial);
  });

  it("複数の操作を、新しいものから1つずつ戻す", async () => {
    const { store, initial } = setup();
    const renamed = { ...initial.people[0], name: "変更後" };
    await store.apply("編集", (data) => updatePerson(data, renamed));
    await store.apply("削除", (data) => removePerson(data, "p2"));

    await store.undo();
    expect(store.getState().data.people[0].name).toBe("変更後");
    expect(store.getState().data.people[1].id).toBe("p2");
    await store.undo();
    expect(store.getState().data).toEqual(initial);
    expect(store.getState().history).toEqual([]);
    await store.undo();
    expect(store.getState().data).toEqual(initial);
  });

  it("履歴に操作の名前と時刻を残し、元に戻した操作は消す", async () => {
    const { store } = setup();
    const start = Date.now();
    await store.apply("追加1", (data) => addPerson(data, person("x")));
    await store.apply("追加2", (data) => addPerson(data, person("y")));
    const { history } = store.getState();
    expect(history.map((step) => step.label)).toEqual(["追加1", "追加2"]);
    expect(history[0].at).toBeGreaterThanOrEqual(start);
    expect(history[1].at).toBeGreaterThanOrEqual(history[0].at);

    await store.undo();
    expect(store.getState().history).toEqual([history[0]]);
  });

  it("保存に失敗したら、データも履歴も変えない", async () => {
    const { store, saveFamily } = setup();
    await store.apply("追加", (data) => addPerson(data, person("new")));
    const before = store.getState();

    saveFamily.mockRejectedValue("書き込めません");
    await expect(
      store.apply("削除", (data) => removePerson(data, "p1")),
    ).rejects.toBe("書き込めません");
    await expect(store.undo()).rejects.toBe("書き込めません");
    expect(store.getState()).toBe(before);
  });

  it("元に戻した操作を、戻した順と逆に1つずつやり直し、履歴も元どおりにする", async () => {
    const { store, saveFamily, initial } = setup();
    await store.apply("削除", (data) => removePerson(data, "p4"));
    const first = store.getState().data;
    await store.apply("追加", (data) => addPerson(data, person("new")));
    const { data: second, history } = store.getState();

    await store.undo();
    await store.undo();
    expect(store.getState().data).toEqual(initial);
    expect(store.getState().undone.map((step) => step.label)).toEqual([
      "追加",
      "削除",
    ]);

    await store.redo();
    expect(store.getState().data).toEqual(first);
    expect(store.getState().message).toBe("やり直しました: 削除");
    await store.redo();
    expect(store.getState().data).toEqual(second);
    expect(store.getState().history).toEqual(history);
    expect(store.getState().undone).toEqual([]);
    expect(saveFamily).toHaveBeenLastCalledWith(
      serializeFamily(second),
      "edit",
    );

    await store.undo();
    expect(store.getState().data).toEqual(first);
  });

  it("やり直せる操作がなければ、何も保存しない", async () => {
    const { store, saveFamily } = setup();
    await store.apply("追加", (data) => addPerson(data, person("new")));
    const before = store.getState();
    await store.redo();
    expect(store.getState()).toBe(before);
    expect(saveFamily).toHaveBeenCalledOnce();
  });

  it("元に戻した後に別の操作を保存すると、やり直せなくなる", async () => {
    const { store } = setup();
    await store.apply("追加1", (data) => addPerson(data, person("x")));
    await store.undo();
    await store.apply("追加2", (data) => addPerson(data, person("y")));
    const before = store.getState();
    expect(before.undone).toEqual([]);
    await store.redo();
    expect(store.getState()).toBe(before);
  });

  it("新規作成をやり直しても、置き換え前の控えを増やさない", async () => {
    const { store, saveFamily } = setup();
    const empty = { people: [], relations: [] };
    await store.apply("新規作成", () => empty, "replace");
    await store.undo();
    await store.redo();
    expect(store.getState().data).toEqual(empty);
    expect(saveFamily.mock.calls.map(([, kind]) => kind)).toEqual([
      "replace",
      "edit",
      "edit",
    ]);
  });

  it("元に戻した後の保存に失敗しても、やり直せる操作は残る", async () => {
    const { store, saveFamily } = setup();
    await store.apply("追加", (data) => addPerson(data, person("new")));
    const added = store.getState().data;
    await store.undo();
    const before = store.getState();

    saveFamily.mockRejectedValueOnce("書き込めません");
    await expect(store.redo()).rejects.toBe("書き込めません");
    saveFamily.mockRejectedValueOnce("書き込めません");
    await expect(
      store.apply("削除", (data) => removePerson(data, "p1")),
    ).rejects.toBe("書き込めません");
    expect(store.getState()).toBe(before);

    await store.redo();
    expect(store.getState().data).toEqual(added);
  });

  it("保存が終わる前の操作は受け付けない", async () => {
    const { store, saveFamily } = setup();
    const add = (id: string) =>
      store.apply("追加", (data) => addPerson(data, person(id)));
    const first = add("x");
    await expect(add("y")).rejects.toThrow("前の保存");
    await first;
    expect(saveFamily).toHaveBeenCalledOnce();
    await add("y");
    expect(saveFamily).toHaveBeenCalledTimes(2);
  });
});
