import { describe, expect, it } from "vitest";
import { findDeathHints } from "./deathHints";
import {
  buildPublicFamily,
  type PublicField,
  type Visibility,
} from "./publicFamily";
import { person, relation } from "./testData";
import type { Person } from "./types";

/** 「架空 花」と「架空 健」の2人で調べ、「語 @ 場所」の一覧にする */
function find(
  hana: Partial<Person>,
  fields: PublicField[],
  { visibility = "include" as Visibility, ken = {}, note = "" } = {},
): string[] {
  const data = {
    people: [
      { ...person("x"), name: "見本 陸", trait: "享年80", death: "1970" },
      { ...person("a"), name: "架空 花", ...hana },
      { ...person("b"), name: "架空 健", ...ken },
    ],
    relations: [{ ...relation("r", "spouse", "a", "b"), note }],
  };
  const publish = {
    people: [
      { id: "x", visibility: "exclude" as const, photo: false },
      { id: "a", visibility, photo: false },
      { id: "b", visibility: "include" as const, photo: false },
    ],
    fields,
    topId: "b",
  };
  return findDeathHints(data, publish, buildPublicFamily(data, publish)).map(
    ({ word, place }) => `${word} @ ${place}`,
  );
}

const HANA = "「架空 花」の詳細";
const NOTE = "「架空 花」と「架空 健」の関係のメモ";

describe("findDeathHints", () => {
  it.each([
    ["享年80", "享年"],
    ["没年は不明", "没年"],
    ["春に逝去", "逝去"],
    ["若くして他界", "他界"],
    ["故人", "故人"],
    ["夫と死別", "死別"],
    ["父が亡くなった後に上京", "亡くな"],
    ["命日は5月", "命日"],
    ["戒名あり", "戒名"],
    ["遺影に使った写真", "遺影"],
  ])("推測できる語を、場所とともに知らせる（%s）", (trait, word) => {
    expect(find({ trait }, ["trait"])).toEqual([`${word} @ ${HANA}`]);
  });

  it("「没頭」などの、関係のない語では知らせない", () => {
    expect(find({ trait: "研究に没頭。故郷は海沿い" }, ["trait"])).toEqual([]);
  });

  it("文章を含めないか、名前を伏せた人なら知らせない", () => {
    expect(find({ trait: "享年80" }, ["era"])).toEqual([]);
    expect(
      find({ trait: "享年80" }, ["trait", "relationNote"], {
        visibility: "mask",
        note: "死別",
      }),
    ).toEqual([]);
  });

  it("区分と没年月日の両方を含めるときだけ、調べない", () => {
    const hana = { trait: "享年80", death: "1998", lifeStatus: "没" as const };
    const found = [`享年 @ ${HANA}`];
    expect(find(hana, ["trait", "lifeStatus"])).toEqual(found);
    expect(find(hana, ["trait", "death"])).toEqual(found);
    expect(find(hana, ["trait", "lifeStatus", "death"])).toEqual([]);
  });

  it("含めない没年月日と同じ内容を、空白と全角・半角の違いを除いて見つける", () => {
    const hana = { death: "平成10年 5月", era: "昭和から平成１０年５月まで" };
    expect(find(hana, ["era"])).toEqual([`平成10年 5月 @ ${HANA}`]);
    expect(find(hana, ["era", "death"])).toEqual([]);
    expect(find({ ...hana, death: "平成元年", era: "平成元年" }, ["era"])).toEqual(
      [`平成元年 @ ${HANA}`],
    );
  });

  it.each([
    ["1998-11-23", "平成10年11月23日まで在職", "平成10年11月23日"],
    ["1998-11-23", "1998/11/23まで在職", "1998/11/23"],
    ["1998-04-02", "1998年4月2日まで在職", "1998年4月2日"],
    ["平成10年11月23日", "1998-11-23まで在職", "1998-11-23"],
    ["1989", "平成元年まで在職", "平成元年"],
  ])("含めない没年月日 %s を、違う書き方でも見つける", (death, trait, word) => {
    expect(find({ death, trait }, ["trait"])).toEqual([`${word} @ ${HANA}`]);
  });

  it("日の数字が続く、別の日付とは取り違えない", () => {
    expect(
      find({ death: "1998-04-02", trait: "1998/4/23に入社" }, ["trait"]),
    ).toEqual([]);
  });

  it("数字のない没年月日は、時代と区別できないため照合しない", () => {
    expect(find({ death: "昭和", era: "昭和" }, ["era"])).toEqual([]);
  });

  it("没年月日は、本人の詳細と本人の関係のメモでだけ探す", () => {
    const fields: PublicField[] = ["trait", "relationNote"];
    expect(
      find({ death: "1998" }, fields, {
        ken: { trait: "1998年に独立" },
        note: "1998年まで同居。死別",
      }),
    ).toEqual([`死別 @ ${NOTE}`, `1998 @ ${NOTE}`]);
  });

  it("選んで含めた没年月日の欄に書かれた語は、知らせない", () => {
    expect(find({ death: "1998年に逝去" }, ["death"])).toEqual([]);
  });
});
