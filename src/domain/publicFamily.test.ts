import { describe, expect, it } from "vitest";
import {
  buildPublicFamily,
  findHiddenNames,
  parsePublishSettings,
  PUBLIC_FIELDS,
  type PublishSettings,
  type Visibility,
} from "./publicFamily";
import { relation } from "./testData";
import type { FamilyData, Person } from "./types";
import { validateFamilyData } from "./validateFamilyData";

/** どの項目が漏れたかわかるよう、全項目に「ID-項目名」を入れた人物 */
const marked = (id: string): Person => ({
  id,
  name: `${id}-name`,
  role: `${id}-role`,
  gender: "その他",
  birth: `${id}-birth`,
  era: `${id}-era`,
  photoNote: `${id}-photoNote`,
  photoData: `data:image/jpeg;base64,${id}-photo`,
  job: `${id}-job`,
  trait: `${id}-trait`,
});

const data: FamilyData = {
  people: ["grand", "parent", "child", "other"].map(marked),
  relations: [
    { ...relation("x1", "parent_child", "grand", "parent"), note: "note-1" },
    { ...relation("x2", "parent_child", "parent", "child"), note: "note-2" },
    { ...relation("x3", "spouse", "parent", "other"), note: "note-3" },
  ],
};

function publish(
  choices: Record<string, Visibility>,
  rest: Partial<PublishSettings> & { photos?: string[] } = {},
): PublishSettings {
  return {
    people: Object.entries(choices).map(([id, visibility]) => ({
      id,
      visibility,
      photo: rest.photos?.includes(id) ?? false,
    })),
    fields: rest.fields ?? [],
    topId: rest.topId ?? "",
  };
}

describe("buildPublicFamily", () => {
  it("項目と写真を選ばなければ、名前と続柄だけを含める", () => {
    const text = JSON.stringify(
      buildPublicFamily(data, publish({ grand: "include" })),
    );
    expect(text).toContain("grand-name");
    expect(text).toContain("grand-role");
    expect(text).not.toMatch(/-birth|-era|-job|-trait|-photo|その他/);
  });

  it.each(PUBLIC_FIELDS)("選んだ項目だけを含める（%s）", (field) => {
    const family = buildPublicFamily(
      data,
      publish({ grand: "include", parent: "include" }, { fields: [field] }),
    );
    const text = JSON.stringify(family);
    const marks: Record<string, string> = {
      gender: "その他",
      relationNote: "note-1",
    };
    for (const other of PUBLIC_FIELDS) {
      const mark = marks[other] ?? `grand-${other}`;
      expect(text.includes(mark), other).toBe(other === field);
    }
  });

  it("含めない人と選択にない人は、名前・写真・関係・IDのどれも残さない", () => {
    const text = JSON.stringify(
      buildPublicFamily(
        data,
        publish(
          { grand: "include", parent: "include", child: "exclude" },
          { fields: [...PUBLIC_FIELDS], photos: ["grand", "child", "other"] },
        ),
      ),
    );
    expect(text).not.toMatch(/child-|other-|"child"|"other"|note-2|note-3|x1/);
    expect(text).toContain("grand-photo");
  });

  it("伏せた人はつながりだけを残し、その人とのメモも含めない", () => {
    const family = buildPublicFamily(
      data,
      publish(
        { grand: "include", parent: "mask", child: "include" },
        { fields: [...PUBLIC_FIELDS], photos: ["parent"] },
      ),
    );
    expect(JSON.stringify(family)).not.toMatch(/parent-|"parent"|note-/);
    expect(family.people[1]).toMatchObject({ id: "p2", name: "非公開" });
    expect(family.maskedIds).toEqual(["p2"]);
    expect(family.relations.map((r) => [r.fromId, r.toId])).toEqual([
      ["p1", "p2"],
      ["p2", "p3"],
    ]);
  });

  it("画像ではない写真データ（外部のURLなど）は含めない", () => {
    const person = { ...marked("a"), photoData: "https://example.com/a.jpg" };
    const family = buildPublicFamily(
      { people: [person], relations: [] },
      publish({ a: "include" }, { photos: ["a"] }),
    );
    expect(family.people[0].photoData).toBe("");
  });

  it("基準の人を新しいIDに直し、含まれていなければ先頭の人にする", () => {
    const choices = { parent: "include", child: "include" } as const;
    const build = (topId: string) =>
      buildPublicFamily(data, publish(choices, { topId })).topId;
    expect(build("child")).toBe("p2");
    expect(build("grand")).toBe("p1");
    expect(buildPublicFamily(data, publish({})).topId).toBe("");
  });

  it("作ったデータは、読込時の検査を通る形になっている", () => {
    const family = buildPublicFamily(
      data,
      publish({ grand: "include", parent: "mask", other: "include" }),
    );
    expect(validateFamilyData(family).ok).toBe(true);
  });
});

describe("findHiddenNames", () => {
  const people = [
    { ...marked("a"), name: "架空 花", trait: "夫は架空一郎" },
    { ...marked("b"), name: "架空 一郎" },
  ];
  const family = { people, relations: [] };
  const find = (b: Visibility, fields: PublishSettings["fields"]) => {
    const settings = publish({ a: "include", b }, { fields });
    return findHiddenNames(
      family,
      settings,
      buildPublicFamily(family, settings),
    );
  };

  it("含めない人・伏せた人の名前が文章に残っていれば、場所を知らせる", () => {
    const found = [{ name: "架空 一郎", place: "「架空 花」の詳細" }];
    expect(find("exclude", ["trait"])).toEqual(found);
    expect(find("mask", ["trait"])).toEqual(found);
  });

  it("その項目を含めないか、本人を含めるなら知らせない", () => {
    expect(find("exclude", [])).toEqual([]);
    expect(find("include", ["trait"])).toEqual([]);
  });
});

describe("parsePublishSettings", () => {
  it("正しい選択は読み取り、壊れていれば null を返す", () => {
    const valid = publish({ a: "mask" }, { fields: ["era"], topId: "a" });
    expect(parsePublishSettings(JSON.parse(JSON.stringify(valid)))).toEqual(
      valid,
    );
    expect(parsePublishSettings(undefined)).toBeNull();
    expect(parsePublishSettings({ ...valid, fields: ["name"] })).toBeNull();
    expect(parsePublishSettings({ ...valid, people: [null] })).toBeNull();
  });
});
