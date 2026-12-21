import { describe, expect, it } from "vitest";
import { person, relation } from "./testData";
import { validateFamilyData } from "./validateFamilyData";

/** 検査結果を「コード 位置」の一覧にする */
function summarize(input: unknown): string[] {
  const result = validateFamilyData(input);
  return result.ok ? [] : result.issues.map((i) => `${i.code} ${i.path}`);
}

describe("validateFamilyData", () => {
  it("正しいデータをそのまま返す", () => {
    const input = {
      people: [person("a"), person("b")],
      relations: [relation("r1", "parent_child", "a", "b")],
    };
    expect(validateFamilyData(input)).toEqual({ ok: true, data: input });
  });

  it("0件のデータを受け付ける", () => {
    expect(summarize({ people: [], relations: [] })).toEqual([]);
  });

  it.each([null, [], "text", 1])("オブジェクト以外を拒否する（%j）", (input) => {
    expect(summarize(input)).toEqual(["invalid_format "]);
  });

  it("people / relations が配列でなければ報告する", () => {
    expect(summarize({ people: {} })).toEqual([
      "invalid_format people",
      "invalid_format relations",
    ]);
  });

  it("項目の形式の誤りを位置つきで報告する", () => {
    const { job: _job, ...withoutJob } = person("b");
    expect(
      summarize({
        people: [{ ...person("a"), gender: "不明" }, withoutJob, null],
        relations: [{ ...relation("r1", "spouse", "a", "b"), type: "friend" }],
      }),
    ).toEqual([
      "invalid_format people[0].gender",
      "invalid_format people[1].job",
      "invalid_format people[2]",
      "invalid_format relations[0].type",
    ]);
  });

  it("存命・没の区分は、決まった値だけを受け付ける", () => {
    const people = ["", "存命", "没", "不明"].map((lifeStatus, index) => ({
      ...person(`p${index}`),
      lifeStatus,
    }));
    expect(summarize({ people, relations: [] })).toEqual([
      "invalid_format people[3].lifeStatus",
    ]);
  });

  it("区分が「没」以外で没年月日があっても、値を変えずに受け付ける", () => {
    const input = {
      people: ["", "存命"].map((lifeStatus, index) => ({
        ...person(`p${index}`),
        lifeStatus,
        death: "平成10年ごろ",
      })),
      relations: [],
    };
    const before = structuredClone(input);
    expect(validateFamilyData(input)).toEqual({ ok: true, data: before });
  });

  it("人物IDと関係IDの重複を報告する", () => {
    expect(
      summarize({
        people: [person("a"), person("b"), person("a")],
        relations: [
          relation("r1", "spouse", "a", "b"),
          relation("r1", "sibling", "a", "b"),
        ],
      }),
    ).toEqual([
      "duplicate_person_id people[2].id",
      "duplicate_relation_id relations[1].id",
    ]);
  });

  it("参照切れを報告する", () => {
    expect(
      summarize({
        people: [person("a")],
        relations: [relation("r1", "spouse", "a", "x")],
      }),
    ).toEqual(["missing_person relations[0].toId"]);
  });

  it("自己参照は循環と二重に報告しない", () => {
    expect(
      summarize({
        people: [person("a")],
        relations: [relation("r1", "parent_child", "a", "a")],
      }),
    ).toEqual(["self_reference relations[0]"]);
  });

  it("実親子と養親子をまたぐ循環を、経路つきで報告する", () => {
    const result = validateFamilyData({
      people: [person("a"), person("b"), person("c")],
      relations: [
        relation("r1", "parent_child", "a", "b"),
        relation("r2", "adopt", "b", "c"),
        relation("r3", "parent_child", "c", "a"),
      ],
    });
    expect(result).toMatchObject({
      ok: false,
      issues: [{ code: "cycle", path: "relations[2]", id: "r3" }],
    });
    expect(!result.ok && result.issues[0].message).toContain("a → b → c → a");
  });

  it("配偶・兄弟姉妹の輪は循環とみなさない", () => {
    expect(
      summarize({
        people: [person("a"), person("b"), person("c")],
        relations: [
          relation("r1", "sibling", "a", "b"),
          relation("r2", "sibling", "b", "c"),
          relation("r3", "sibling", "c", "a"),
        ],
      }),
    ).toEqual([]);
  });

  it("同じ2人に複数種の関係がある既存データは受け付ける", () => {
    expect(
      summarize({
        people: [person("a"), person("b")],
        relations: [
          relation("r1", "parent_child", "a", "b"),
          relation("r2", "adopt", "a", "b"),
        ],
      }),
    ).toEqual([]);
  });

  it("入力を書き換えない", () => {
    const input = {
      people: [person("a"), person("a")],
      relations: [relation("r1", "spouse", "a", "x")],
    };
    const before = structuredClone(input);
    validateFamilyData(input);
    expect(input).toEqual(before);
  });

  it("世代が非常に深いデータも検査できる", () => {
    const count = 20000;
    expect(
      summarize({
        people: Array.from({ length: count }, (_, i) => person(`p${i}`)),
        relations: Array.from({ length: count - 1 }, (_, i) =>
          relation(`r${i}`, "parent_child", `p${i}`, `p${i + 1}`),
        ),
      }),
    ).toEqual([]);
  });
});
