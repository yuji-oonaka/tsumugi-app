import { describe, expect, it } from "vitest";
import { loadSample } from "../io/loadSample";
import { compareBirth } from "./birthOrder";
import { getKinships } from "./kinship";
import { buildPublicFamily, type PublicField } from "./publicFamily";
import { person, relation } from "./testData";
import type { FamilyData, Gender, Person, Relation } from "./types";

function family(
  people: Record<string, Partial<Person>>,
  relations: Relation[],
): FamilyData {
  return {
    people: Object.entries(people).map(([id, patch]) => ({
      ...person(id),
      ...patch,
    })),
    relations,
  };
}

const labels = (data: FamilyData, topId: string) =>
  Object.fromEntries(
    [...getKinships(data, topId)].map(([id, { label }]) => [id, label]),
  );
const male = { gender: "男性" as Gender };
const female = { gender: "女性" as Gender };

describe("getKinships", () => {
  it("中心の人を変えると、続柄も変わる", () => {
    const sample = loadSample();
    expect(labels(sample, "p7")).toEqual({
      p1: "祖父",
      p2: "祖母",
      p4: "父",
      p5: "母",
      p6: "おば",
      p7: "本人",
      p8: "妹",
      p9: "弟",
    });
    expect(labels(sample, "p4")).toEqual({
      p1: "父",
      p2: "母",
      p3: "おじ",
      p4: "本人",
      p5: "妻",
      p6: "妹",
      p7: "子",
      p8: "娘",
      p9: "養子",
    });
  });

  it("遠い世代は、先祖・子孫とまとめる", () => {
    const ids = ["a4", "a3", "a2", "a1", "me", "d1", "d2", "d3", "d4"];
    const data = family(
      Object.fromEntries(ids.map((id) => [id, female])),
      ids
        .slice(1)
        .map((id, i) => relation(`r${i}`, "parent_child", ids[i], id)),
    );
    expect(labels(data, "me")).toEqual({
      a4: "先祖",
      a3: "曽祖母",
      a2: "祖母",
      a1: "母",
      me: "本人",
      d1: "娘",
      d2: "孫",
      d3: "ひ孫",
      d4: "子孫",
    });
  });

  it("性別が未登録・その他なら、性別を含まない呼び方にする", () => {
    const data = family(
      { me: {}, gp: {}, f: { gender: "その他" }, a: {}, s: {}, b: {}, c: {} },
      [
        relation("r1", "parent_child", "gp", "f"),
        relation("r2", "parent_child", "f", "me"),
        relation("r3", "adopt", "a", "me"),
        relation("r4", "spouse", "me", "s"),
        relation("r5", "sibling", "b", "me"),
        relation("r6", "parent_child", "me", "c"),
      ],
    );
    expect(labels(data, "me")).toEqual({
      gp: "祖父母",
      f: "親",
      a: "養親",
      me: "本人",
      s: "配偶者",
      b: "兄弟姉妹",
      c: "子",
    });
  });

  it("兄弟姉妹の上下は、生年月日ではっきりするときだけ付ける", () => {
    const data = family(
      {
        me: { birth: "1990-07" },
        older: { ...male, birth: "1988" },
        younger: { ...female, birth: "1993-03-12" },
        sameMonth: { ...male, birth: "1990-07-20" },
        vague: { ...female, birth: "平成のはじめ" },
      },
      ["older", "younger", "sameMonth", "vague"].map((id) =>
        relation(id, "sibling", "me", id),
      ),
    );
    expect(labels(data, "me")).toEqual({
      me: "本人",
      older: "兄",
      younger: "妹",
      sameMonth: "兄弟",
      vague: "姉妹",
    });
  });

  it("複数に当てはまる人は、線と同じく親子・配偶・兄弟姉妹の順に優先する", () => {
    const data = family({ me: {}, x: male, y: male, z: male }, [
      relation("r1", "spouse", "me", "x"),
      relation("r2", "adopt", "me", "x"),
      relation("r3", "sibling", "me", "y"),
      relation("r4", "spouse", "me", "y"),
      // 実親子と養親子が重なる場合は実親子
      relation("r5", "adopt", "z", "me"),
      relation("r6", "parent_child", "z", "me"),
    ]);
    expect(labels(data, "me")).toEqual({
      me: "本人",
      x: "養子",
      y: "夫",
      z: "父",
    });
  });

  it.each([
    [male, ["おじ", "甥", "いとこ", "義父", "子の夫"]],
    [female, ["おば", "姪", "いとこ", "義母", "子の妻"]],
    [{}, ["おじ・おば", "甥・姪", "いとこ", "義父母", "子の配偶者"]],
  ])("おじ・おばから子の配偶者までを、性別で呼び分ける: %o", (gender, names) => {
    const ids = ["uncle", "nephew", "cousin", "spousesParent", "childsSpouse"];
    const data = family(
      {
        ...Object.fromEntries(
          ["me", "gp", "f", "b", "s", "c"].map((id) => [id, {}]),
        ),
        ...Object.fromEntries(ids.map((id) => [id, gender])),
      },
      [
        relation("r1", "parent_child", "gp", "f"),
        relation("r2", "parent_child", "gp", "uncle"),
        relation("r3", "parent_child", "f", "me"),
        relation("r4", "parent_child", "f", "b"),
        relation("r5", "parent_child", "b", "nephew"),
        relation("r6", "parent_child", "uncle", "cousin"),
        relation("r7", "spouse", "me", "s"),
        relation("r8", "parent_child", "spousesParent", "s"),
        relation("r9", "parent_child", "me", "c"),
        relation("r10", "spouse", "childsSpouse", "c"),
      ],
    );
    const result = labels(data, "me");
    expect(ids.map((id) => result[id])).toEqual(names);
    expect(getKinships(data, "me").get("uncle")?.kind).toBe("extended");
  });

  it("養親子や、片方の親だけが同じ兄弟姉妹、直接登録した兄弟姉妹を通しても区別しない", () => {
    const data = family(
      {
        ...Object.fromEntries(
          ["me", "gp", "gm", "f", "b", "s", "c"].map((id) => [id, {}]),
        ),
        half: male,
        direct: female,
        cousin: {},
        nephew: male,
        spousesParent: female,
        childsSpouse: male,
      },
      [
        relation("r1", "adopt", "f", "me"),
        relation("r2", "parent_child", "gp", "f"),
        relation("r3", "parent_child", "gm", "f"),
        relation("r4", "parent_child", "gp", "half"),
        relation("r5", "sibling", "direct", "f"),
        relation("r6", "adopt", "direct", "cousin"),
        relation("r7", "sibling", "me", "b"),
        relation("r8", "adopt", "b", "nephew"),
        relation("r9", "spouse", "me", "s"),
        relation("r10", "adopt", "spousesParent", "s"),
        relation("r11", "adopt", "me", "c"),
        relation("r12", "spouse", "c", "childsSpouse"),
      ],
    );
    expect(labels(data, "me")).toMatchObject({
      half: "おじ",
      direct: "おば",
      cousin: "いとこ",
      nephew: "甥",
      spousesParent: "義母",
      childsSpouse: "子の夫",
    });
  });

  it("いとこと結婚していれば、相手は配偶者、その親はおじ・おばを優先する", () => {
    const data = family({ me: {}, gp: {}, f: {}, uncle: male, wife: female }, [
      relation("r1", "parent_child", "gp", "f"),
      relation("r2", "parent_child", "gp", "uncle"),
      relation("r3", "parent_child", "f", "me"),
      relation("r4", "parent_child", "uncle", "wife"),
      relation("r5", "spouse", "me", "wife"),
    ]);
    expect(labels(data, "me")).toMatchObject({ uncle: "おじ", wife: "妻" });
  });

  it("婿養子から見て、妻の連れ子は甥・姪にせず、妻のきょうだいの子は甥・姪にする", () => {
    const data = family(
      {
        me: male,
        wife: female,
        wifesFather: male,
        stepchild: female,
        brother: male,
        niece: female,
      },
      [
        relation("r1", "spouse", "me", "wife"),
        relation("r2", "parent_child", "wifesFather", "wife"),
        relation("r3", "adopt", "wifesFather", "me"),
        relation("r4", "parent_child", "wife", "stepchild"),
        relation("r5", "parent_child", "wifesFather", "brother"),
        relation("r6", "parent_child", "brother", "niece"),
      ],
    );
    expect(labels(data, "me")).toEqual({
      me: "本人",
      wife: "妻",
      wifesFather: "養父",
      brother: "兄弟",
      niece: "姪",
    });
    // 妻の父から見た婿養子は、子の夫ではなく養子
    expect(labels(data, "wifesFather").me).toBe("養子");
  });

  it("祖父の養子になった人から見て、父は父のまま、父のきょうだいは兄弟姉妹にする", () => {
    const data = family(
      { me: {}, gp: male, f: male, aunt: female, child: {}, sister: female },
      [
        relation("r1", "parent_child", "gp", "f"),
        relation("r2", "parent_child", "gp", "aunt"),
        relation("r3", "parent_child", "f", "me"),
        relation("r4", "adopt", "gp", "me"),
        relation("r5", "parent_child", "aunt", "child"),
        relation("r6", "parent_child", "f", "sister"),
      ],
    );
    expect(labels(data, "me")).toEqual({
      me: "本人",
      gp: "養父",
      f: "父",
      aunt: "姉妹",
      child: "甥・姪",
      sister: "姉妹",
    });
  });

  it("大おじ、はとこ、おじ・兄弟姉妹・孫の配偶者、配偶者の兄弟姉妹、継親、連れ子は含めない", () => {
    const pairs: [Relation["type"], string, string][] = [
      ["parent_child", "ggp", "gp"],
      ["parent_child", "ggp", "greatUncle"],
      ["parent_child", "greatUncle", "parentsCousin"],
      ["parent_child", "parentsCousin", "secondCousin"],
      ["parent_child", "gp", "f"],
      ["parent_child", "gp", "uncle"],
      ["spouse", "uncle", "unclesWife"],
      ["parent_child", "uncle", "cousin"],
      ["parent_child", "cousin", "cousinsChild"],
      ["parent_child", "f", "me"],
      ["spouse", "f", "stepmother"],
      ["parent_child", "f", "b"],
      ["spouse", "b", "brothersWife"],
      ["parent_child", "b", "nephew"],
      ["parent_child", "nephew", "grandNephew"],
      ["spouse", "me", "wife"],
      ["parent_child", "wifesGrandparent", "wifesParent"],
      ["parent_child", "wifesParent", "wife"],
      ["parent_child", "wifesParent", "wifesSibling"],
      ["parent_child", "wife", "stepchild"],
      ["parent_child", "me", "c"],
      ["spouse", "c", "childsSpouse"],
      ["parent_child", "childsSpouse", "childsStepchild"],
      ["parent_child", "c", "grandchild"],
      ["spouse", "grandchild", "grandchildsSpouse"],
    ];
    const data = family(
      Object.fromEntries(pairs.flat().map((id) => [id, {}])),
      pairs.map(([type, from, to], i) => relation(`r${i}`, type, from, to)),
    );
    expect(Object.keys(labels(data, "me")).sort()).toEqual(
      [
        ...["me", "f", "gp", "ggp", "c", "grandchild", "wife", "b"],
        ...["uncle", "nephew", "cousin", "wifesParent", "childsSpouse"],
      ].sort(),
    );
  });

  it("中心の人がいなければ、続柄を付けない", () => {
    expect(getKinships(loadSample(), "").size).toBe(0);
  });

  it("閲覧専用HTMLでは、選ばなかった性別と生年月日が続柄から伝わらない", () => {
    const sample = loadSample();
    const published = (fields: PublicField[]) => {
      const data = buildPublicFamily(sample, {
        people: sample.people.map(({ id }) => ({
          id,
          visibility: id === "p1" ? "mask" : "include",
          photo: false,
        })),
        fields,
        topId: "p4",
      });
      return data.people.map((p) => labels(data, data.topId)[p.id]);
    };
    const [neutral, withGender, withBoth] = [
      published([]),
      published(["gender"]),
      published(["gender", "birth"]),
    ];
    expect(neutral).toEqual([
      ...["親", "親", "おじ・おば", "本人", "配偶者"],
      ...["兄弟姉妹", "子", "子", "養子"],
    ]);
    // 名前を伏せた人（先頭）は、性別を含めても中立のままにする
    expect(withGender.slice(0, 6)).toEqual([
      ...["親", "母", "おじ", "本人", "妻", "姉妹"],
    ]);
    expect(withBoth[5]).toBe("妹");
  });
});

describe("compareBirth", () => {
  it.each([
    ["1960-06-15", "1960-06-16"],
    ["1960", "1961-01-01"],
    ["1960/5/1", "1960年6月"],
    ["１９６０年", "1961年"],
  ])("%s は %s より前", (a, b) => {
    expect(compareBirth(a, b)).toBeLessThan(0);
    expect(compareBirth(b, a)).toBeGreaterThan(0);
  });

  it.each([
    ["1960-06-15", "1960-06-15"],
    ["1960", "1960-06-15"],
    ["1960-00-00", "1960-06-15"],
    ["昭和35年ごろ", "1990-01-01"],
    ["1960年ごろ", "1990-01-01"],
    ["", "1990-01-01"],
  ])("%s と %s は、前後を決めない", (a, b) => {
    expect(compareBirth(a, b)).toBeNull();
  });
});
