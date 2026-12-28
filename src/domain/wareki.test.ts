import { describe, expect, it } from "vitest";
import { suggestEras, withWareki } from "./wareki";

describe("withWareki", () => {
  it.each([
    ["1960-06-15", "1960-06-15（昭和35年6月15日）"],
    ["1960年6月", "1960年6月（昭和35年6月）"],
    ["1989", "1989（昭和64年・平成元年）"],
    ["1989-01", "1989-01（昭和64年1月・平成元年1月）"],
    ["1989-01-07", "1989-01-07（昭和64年1月7日）"],
    ["1989-01-08", "1989-01-08（平成元年1月8日）"],
    ["1926-12-25", "1926-12-25（大正15年12月25日・昭和元年12月25日）"],
    ["1873", "1873（明治6年）"],
  ])("%s に和暦を添える", (text, expected) => {
    expect(withWareki(text)).toBe(expected);
  });

  it.each(["", "1872", "昭和35年ごろ", "1960-00-00", "1960-02-30"])(
    "換算できない「%s」は、そのまま返す",
    (text) => {
      expect(withWareki(text)).toBe(text);
    },
  );
});

describe("suggestEras", () => {
  const today = new Date(2026, 11, 28);

  it("生まれた年から没年までの元号を出す", () => {
    expect(suggestEras("1930", "1985", today)).toEqual(["昭和"]);
    expect(suggestEras("1870", "1930", today)).toEqual([
      "明治",
      "大正",
      "昭和",
    ]);
    expect(suggestEras("1989-02", "", today)).toEqual(["平成", "令和"]);
  });

  it("没年がわからなければ、現在か生後100年の早いほうまでにする", () => {
    expect(suggestEras("1960", "", today)).toEqual(["昭和", "平成", "令和"]);
    expect(suggestEras("1880", "没年不明", today)).toEqual([
      "明治",
      "大正",
      "昭和",
    ]);
  });

  it("年がわからないか、前後が逆なら出さない", () => {
    expect(suggestEras("", "", today)).toEqual([]);
    expect(suggestEras("昭和35年ごろ", "", today)).toEqual([]);
    expect(suggestEras("1850", "", today)).toEqual([]);
    expect(suggestEras("1960", "1950", today)).toEqual([]);
    expect(suggestEras("2030", "", today)).toEqual([]);
  });
});
