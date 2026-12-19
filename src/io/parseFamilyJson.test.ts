import { describe, expect, it } from "vitest";
import sampleText from "../../samples/sample-family-v5.json?raw";
import { RELATION_TYPES } from "../domain/types";
import { parseFamilyJson } from "./parseFamilyJson";

describe("parseFamilyJson", () => {
  it("サンプルデータが検査を通り、全種類の関係を含む", () => {
    const result = parseFamilyJson(sampleText);
    if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 2));
    const types = new Set(result.data.relations.map((r) => r.type));
    expect([...types].sort()).toEqual([...RELATION_TYPES].sort());
  });

  it("BOM付きのJSONを読み取れる", () => {
    expect(parseFamilyJson("\uFEFF" + sampleText).ok).toBe(true);
  });

  it("壊れたJSONは例外を投げず、問題として返す", () => {
    expect(parseFamilyJson("{ people: ")).toMatchObject({
      ok: false,
      issues: [{ code: "invalid_format" }],
    });
  });
});
