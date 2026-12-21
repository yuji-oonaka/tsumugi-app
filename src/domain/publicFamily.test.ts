import { describe, expect, it } from "vitest";
import {
  buildPublicFamily,
  findGuessableMaidenNames,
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
  familyName: `${id}-familyName`,
  givenName: `${id}-givenName`,
  maidenName: `${id}-maidenName`,
  role: `${id}-role`,
  gender: "その他",
  birth: `${id}-birth`,
  lifeStatus: "没",
  death: `${id}-death`,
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
  it("項目と写真を選ばなければ、名前だけを含める", () => {
    const text = JSON.stringify(
      buildPublicFamily(data, publish({ grand: "include" })),
    );
    expect(text).toContain("grand-name");
    expect(text).not.toMatch(
      /-familyName|-givenName|-maidenName|-role|-birth|-death|没|-era|-job|-trait|-photo|その他/,
    );
  });

  it.each(PUBLIC_FIELDS)("選んだ項目だけを含める（%s）", (field) => {
    const family = buildPublicFamily(
      data,
      publish({ grand: "include", parent: "include" }, { fields: [field] }),
    );
    const text = JSON.stringify(family);
    const marks: Record<string, string> = {
      gender: "その他",
      lifeStatus: "没",
      relationNote: "note-1",
    };
    for (const other of PUBLIC_FIELDS) {
      const mark = marks[other] ?? `grand-${other}`;
      expect(text.includes(mark), other).toBe(other === field);
    }
  });

  it("存命・没の区分と没年月日は、別々に選べる", () => {
    const build = (fields: PublishSettings["fields"]) =>
      buildPublicFamily(data, publish({ grand: "include" }, { fields }))
        .people[0];
    expect(build(["lifeStatus"])).toMatchObject({ lifeStatus: "没", death: "" });
    expect(build(["death"])).toMatchObject({
      lifeStatus: "",
      death: "grand-death",
    });
  });

  it("2項目がなかった以前の選択では、存命・没の区分と没年月日を含めない", () => {
    const saved = parsePublishSettings({
      people: [{ id: "grand", visibility: "include", photo: false }],
      fields: PUBLIC_FIELDS.filter((f) => f !== "lifeStatus" && f !== "death"),
      topId: "grand",
    });
    const text = JSON.stringify(buildPublicFamily(data, saved!));
    expect(text).toContain("grand-birth");
    expect(text).not.toMatch(/-death|没/);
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
    expect(family.people[1]).toMatchObject({
      id: "p2",
      name: "非公開",
      lifeStatus: "",
      death: "",
    });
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

  it("公開する没年月日の欄に書かれた名前も知らせる", () => {
    const data = {
      people: [
        { ...people[0], trait: "", death: "架空一郎の翌年" },
        people[1],
      ],
      relations: [],
    };
    const find = (fields: PublishSettings["fields"]) => {
      const settings = publish({ a: "include", b: "exclude" }, { fields });
      return findHiddenNames(data, settings, buildPublicFamily(data, settings));
    };
    expect(find(["death"])).toEqual([
      { name: "架空 一郎", place: "「架空 花」の詳細" },
    ]);
    expect(find(["trait"])).toEqual([]);
  });

  it("その項目を含めないか、本人を含めるなら知らせない", () => {
    expect(find("exclude", [])).toEqual([]);
    expect(find("include", ["trait"])).toEqual([]);
  });

  describe("旧姓", () => {
    const bride = {
      ...marked("a"),
      name: "架空 花",
      familyName: "架空",
      givenName: "花",
      maidenName: "試作",
    };
    const other = { ...marked("b"), name: "試作 次郎", trait: "" };
    const find = (
      visibility: Visibility,
      texts: [own: string, other: string],
      fields: PublishSettings["fields"] = ["trait"],
    ) => {
      const data = {
        people: [
          { ...bride, trait: texts[0] },
          { ...other, trait: texts[1] },
        ],
        relations: [],
      };
      const settings = publish({ a: visibility, b: "include" }, { fields });
      return findHiddenNames(
        data,
        settings,
        buildPublicFamily(data, settings),
      ).map(({ name, place }) => [name, place]);
    };

    it("含めない旧姓は、本人の詳細では旧姓だけでも、ほかでは名とそろっていれば知らせる", () => {
      expect(find("include", ["旧姓は試作", "試作花の弟。試作家の人"])).toEqual(
        [
          ["試作", "「架空 花」の詳細"],
          ["試作 花", "「試作 次郎」の詳細"],
        ],
      );
      expect(find("include", ["", "試作家の人"])).toEqual([]);
      expect(find("include", ["もとは試作 花", ""])).toEqual([
        ["試作 花", "「架空 花」の詳細"],
      ]);
    });

    it("旧姓を含めるなら、本人のものは知らせない", () => {
      const fields: PublishSettings["fields"] = ["trait", "maidenName"];
      expect(find("include", ["旧姓は試作", "試作花の弟"], fields)).toEqual([]);
    });

    it("含めない人や伏せた人は、旧姓と名のつながりも知らせる", () => {
      const found = [["試作 花", "「試作 次郎」の詳細"]];
      const fields: PublishSettings["fields"] = ["trait", "maidenName"];
      expect(find("exclude", ["", "試作花の弟"], fields)).toEqual(found);
      expect(find("mask", ["", "試作花の弟"], fields)).toEqual(found);
    });
  });
});

describe("findGuessableMaidenNames", () => {
  const named = (id: string, name: string, maidenName = ""): Person => ({
    ...marked(id),
    name,
    familyName: "",
    givenName: "",
    maidenName,
  });
  const family: FamilyData = {
    people: [
      named("father", "試作 太郎"),
      named("bride", "架空 花", "試作"),
      named("brother", "試作 次郎"),
    ],
    relations: [
      relation("r1", "parent_child", "father", "bride"),
      relation("r2", "parent_child", "father", "brother"),
    ],
  };
  const find = (
    father: Visibility,
    brother: Visibility,
    fields: PublishSettings["fields"] = [],
  ) =>
    findGuessableMaidenNames(
      family,
      publish({ father, bride: "include", brother }, { fields }),
    ).map((p) => p.id);

  it("名前を含める親や兄弟姉妹の姓が旧姓と同じなら知らせる", () => {
    expect(find("include", "exclude")).toEqual(["bride"]);
    expect(find("mask", "include")).toEqual(["bride"]);
  });

  it("つながりがわからないか、名前を伏せるか、旧姓を含めるなら知らせない", () => {
    expect(find("exclude", "include")).toEqual([]);
    expect(find("mask", "mask")).toEqual([]);
    expect(find("include", "include", ["maidenName"])).toEqual([]);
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
