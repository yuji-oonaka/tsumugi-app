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

  it("後から加えた項目がない以前のファイルも、名前を変えずに開ける", () => {
    const old = JSON.parse(sampleText);
    for (const person of old.people) {
      delete person.familyName;
      delete person.givenName;
      delete person.maidenName;
      delete person.lifeStatus;
      delete person.death;
    }
    const result = parseFamilyJson(JSON.stringify(old));
    if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 2));
    expect(result.data.people[0]).toEqual({
      ...old.people[0],
      familyName: "",
      givenName: "",
      maidenName: "",
      lifeStatus: "",
      death: "",
    });
  });

  it("0.1.0 のファイルは、存命・没の区分と没年月日だけを空で補う", () => {
    const old = JSON.parse(sampleText);
    for (const person of old.people) {
      delete person.lifeStatus;
      delete person.death;
    }
    const result = parseFamilyJson(JSON.stringify(old));
    if (!result.ok) throw new Error(JSON.stringify(result.issues, null, 2));
    expect(result.data).toEqual({
      ...old,
      people: old.people.map((p: object) => ({
        ...p,
        lifeStatus: "",
        death: "",
      })),
    });
  });

  it("最初の版からある項目がなければ、これまでどおり問題として返す", () => {
    const broken = JSON.parse(sampleText);
    delete broken.people[0].job;
    broken.people[1].maidenName = null;
    broken.people[2].lifeStatus = null;
    broken.people[3].death = null;
    const result = parseFamilyJson(JSON.stringify(broken));
    expect(result.ok ? [] : result.issues.map((issue) => issue.path)).toEqual([
      "people[0].job",
      "people[1].maidenName",
      "people[2].lifeStatus",
      "people[3].death",
    ]);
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
