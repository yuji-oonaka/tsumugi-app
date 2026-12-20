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
      p7: "本人",
      p8: "妹",
      p9: "弟",
    });
    expect(labels(sample, "p4")).toEqual({
      p1: "父",
      p2: "母",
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

  it("先祖・子孫の配偶者や、配偶者の親と連れ子、おじ・おばは含めない", () => {
    const data = family(
      { me: {}, f: {}, stepmother: {}, uncle: {}, gp: {}, c: {} },
      [
        relation("r1", "parent_child", "f", "me"),
        relation("r2", "spouse", "f", "stepmother"),
        relation("r3", "parent_child", "gp", "f"),
        relation("r4", "parent_child", "gp", "uncle"),
        relation("r5", "parent_child", "me", "c"),
        relation("r6", "spouse", "c", "childInLaw"),
        relation("r7", "spouse", "me", "wife"),
        relation("r8", "parent_child", "wifesParent", "wife"),
        relation("r9", "parent_child", "wife", "stepchild"),
      ],
    );
    expect(Object.keys(labels(data, "me")).sort()).toEqual([
      "c",
      "f",
      "gp",
      "me",
      "wife",
    ]);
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
      ...["親", "親", undefined, "本人", "配偶者"],
      ...["兄弟姉妹", "子", "子", "養子"],
    ]);
    // 名前を伏せた人（先頭）は、性別を含めても中立のままにする
    expect(withGender.slice(0, 6)).toEqual([
      ...["親", "母", undefined, "本人", "妻", "姉妹"],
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
