import { describe, expect, it } from "vitest";
import { loadSample } from "./loadSample";
import { readFamilyFile, serializeFamily } from "./familyFile";

describe("readFamilyFile / serializeFamily", () => {
  it("保存したJSONを読み戻すと、同じデータになる", async () => {
    const data = loadSample();
    const result = await readFamilyFile(new Blob([serializeFamily(data)]));
    expect(result).toEqual({ ok: true, data });
  });

  it("人物と関係以外の項目は保存しない", () => {
    const data = { ...loadSample(), passwordHash: "secret" };
    expect(Object.keys(JSON.parse(serializeFamily(data)))).toEqual([
      "people",
      "relations",
    ]);
  });

  it("UTF-8でないファイルは、文字化けさせずに問題として返す", async () => {
    // Shift_JIS の「あ」
    const result = await readFamilyFile(
      new Blob([new Uint8Array([0x82, 0xa0])]),
    );
    expect(!result.ok && result.issues[0].message).toContain("UTF-8");
  });
});
