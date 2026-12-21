import { describe, expect, it } from "vitest";
import { person } from "../domain/testData";
import type { Person } from "../domain/types";
import { createFamilyCsv } from "./familyCsv";
import { loadSample } from "./loadSample";

const lines = (csv: string) => csv.slice(1).split("\r\n");
/** 1人だけのCSVから、その人の行を取り出す */
const rowOf = (patch: Partial<Person>) =>
  createFamilyCsv({ people: [{ ...person("a"), ...patch }], relations: [] })
    .split("\r\n")
    .slice(1)
    .join("\r\n");

describe("createFamilyCsv", () => {
  it("見出しと、1人1行の一覧を作る", () => {
    const csv = createFamilyCsv(loadSample());
    expect(csv.startsWith("\uFEFF名前,")).toBe(true);
    const rows = lines(csv);
    expect(rows).toHaveLength(1 + 9 + 1);
    expect(rows[0]).toBe(
      "名前,姓,名,旧姓,続柄・立場のメモ,性別,生年月日,存命/没,没年月日,時代,職業,個性・特徴,写真メモ,写真,親,配偶者,兄弟姉妹,子",
    );
    expect(rows[4]).toBe(
      "架空 健,架空,健,,父,男性,1960-06-15,存命,,昭和,教師,読書家,,,架空 一郎、架空 花,架空 優子,見本 恵,架空 空、架空 海、架空 陸（養子）",
    );
    expect(rows[9]).toContain("架空 健（養親）、架空 優子（養親）");
  });

  it("存命・没の区分と没年月日を、生年月日の次に、書かれたとおりに入れる", () => {
    const row = (patch: Partial<Person>) =>
      rowOf({ birth: "1932", era: "昭和", ...patch });
    expect(row({ lifeStatus: "没", death: "平成10年ごろ" })).toContain(
      ",1932,没,平成10年ごろ,昭和,",
    );
    expect(row({ lifeStatus: "存命" })).toContain(",1932,存命,,昭和,");
    expect(row({ death: "=1+1" })).toContain(",1932,,'=1+1,昭和,");
  });

  it("カンマ・引用符・改行を含む内容を、1つのセルに収める", () => {
    expect(rowOf({ job: "大工,左官", trait: '1行目\n"2"行目' })).toContain(
      ',"大工,左官","1行目\n""2""行目",',
    );
  });

  it.each([
    "=1+1",
    "+1",
    "-1+2",
    "@SUM(A1)",
    " =1",
    "\t=1",
    "＝1+1",
    "＋1",
    "－1+2",
    "＠SUM(A1)",
    "　＝1",
    "－（不明）",
  ])(
    "数式になる内容は、文字として扱わせる（%j）",
    (job) => {
      expect(rowOf({ job })).toContain(`,'${job},`);
    },
  );

  it("記号だけの内容や、途中の記号は変えない", () => {
    expect(rowOf({ job: "-", era: "昭和-平成" })).toContain(",昭和-平成,-,");
    expect(rowOf({ job: "－", era: "昭和－平成" })).toContain(
      ",昭和－平成,－,",
    );
  });

  // Excelで数式にならないことを確かめた記号
  it.each(["−", "‐", "–", "—", "―", "ー", "ｰ", "〜"])(
    "似ていても数式にならない記号は変えない（%s）",
    (mark) => {
      expect(rowOf({ job: `${mark}1+1` })).toContain(`,${mark}1+1,`);
    },
  );

  it("写真そのものは入れず、あることだけを示す", () => {
    const row = rowOf({ photoData: "data:image/jpeg;base64,PHOTO" });
    expect(row).toContain(",あり,");
    expect(row).not.toContain("PHOTO");
  });
});
