import { describe, expect, it } from "vitest";
import { suggestBirthOrderRole } from "./birthOrderRole";
import { person, relation } from "./testData";
import type { FamilyData, Person, Relation } from "./types";

/** f と m の子として、性別と生年月日を指定した人を並べる */
function family(
  children: Record<string, [Person["gender"], string]>,
  extra: Relation[] = [],
): FamilyData {
  const entries = Object.entries(children);
  return {
    people: [
      ...["f", "m", "x"].map(person),
      ...entries.map(([id, [gender, birth]]) => ({
        ...person(id),
        gender,
        birth,
      })),
    ],
    relations: [
      ...entries.flatMap(([id]) => [
        relation(`f-${id}`, "parent_child", "f", id),
        relation(`m-${id}`, "parent_child", "m", id),
      ]),
      ...extra,
    ],
  };
}

const suggest = (data: FamilyData, id: string, patch: Partial<Person> = {}) =>
  suggestBirthOrderRole(data, {
    ...data.people.find((p) => p.id === id)!,
    ...patch,
  });

describe("suggestBirthOrderRole", () => {
  const children = {
    c: ["男性", "1965-01-01"],
    a: ["男性", "1960-06-15"],
    b: ["女性", "1962"],
    d: ["男性", "1970年3月"],
    e: ["女性", "1971-01-01"],
  } satisfies Record<string, [Person["gender"], string]>;

  it("登録順ではなく生年月日の順に、男女を分けて数える", () => {
    const data = family(children);
    expect(
      ["a", "b", "c", "d", "e"].map((id) => [id, suggest(data, id)]),
    ).toEqual([
      ["a", "長男"],
      ["b", "長女"],
      ["c", "次男"],
      ["d", "三男"],
      ["e", "次女"],
    ]);
  });

  it("まだ保存していない、入力中の内容で判断する", () => {
    const data = family({ a: ["", ""], b: ["男性", "1962-01-01"] });
    expect(suggest(data, "a")).toBeNull();
    expect(suggest(data, "a", { gender: "男性", birth: "1960-01-01" })).toBe(
      "長男",
    );
    expect(suggest(data, "a", { gender: "男性", birth: "1963-01-01" })).toBe(
      "次男",
    );
  });

  it.each<[string, Person["gender"], string]>([
    ["性別がわからない", "", "1962-01-01"],
    ["性別がその他", "その他", "1962-01-01"],
    ["生年月日がない", "女性", ""],
    ["生年月日が西暦の形ではない", "女性", "昭和37年ごろ"],
    ["同じ日に生まれた", "男性", "1960-06-15"],
  ])("%s兄弟姉妹がいれば、候補を出さない", (_, gender, birth) => {
    const data = family({ a: ["男性", "1960-06-15"], b: [gender, birth] });
    expect(suggest(data, "a")).toBeNull();
  });

  it("養子や、親が1人しか登録されていない子がいれば、候補を出さない", () => {
    const base: Parameters<typeof family>[0] = { a: ["男性", "1960-06-15"] };
    expect(suggest(family(base), "a")).toBe("長男");
    expect(
      suggest(family(base, [relation("r", "adopt", "f", "x")]), "a"),
    ).toBeNull();
    expect(
      suggest(family(base, [relation("r", "parent_child", "m", "x")]), "a"),
    ).toBeNull();
    // 本人に養親がいる場合
    expect(
      suggest(family(base, [relation("r", "adopt", "x", "a")]), "a"),
    ).toBeNull();
  });

  it("もう1人の親が違う子は、数に入れない", () => {
    const data = family({ a: ["男性", "1960-06-15"] }, [
      relation("r1", "parent_child", "f", "half"),
      relation("r2", "parent_child", "x", "half"),
    ]);
    data.people.push({ ...person("half"), gender: "男性", birth: "1950" });
    expect(suggest(data, "a")).toBe("長男");
  });

  it("両親がそろっていなければ、候補を出さない", () => {
    const data = family({ a: ["男性", "1960-06-15"] });
    data.relations.pop();
    expect(suggest(data, "a")).toBeNull();
    expect(suggest(data, "f")).toBeNull();
  });
});
