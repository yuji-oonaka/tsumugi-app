import { describe, expect, it } from "vitest";
import { hasLeftoverDeath, isDeathBeforeBirth, showsDeath } from "./lifeStatus";

describe("showsDeath / hasLeftoverDeath", () => {
  it.each([
    ["没", "", true, false],
    ["没", "1998", true, false],
    ["存命", "", false, false],
    ["存命", "1998", true, true],
    ["", "", false, false],
    ["", "平成10年ごろ", true, true],
    // 空白だけなら、入力がないとみなす
    ["存命", " 　", false, false],
  ] as const)(
    "区分「%s」・没年月日「%s」",
    (lifeStatus, death, shown, leftover) => {
      expect(showsDeath({ lifeStatus, death })).toBe(shown);
      expect(hasLeftoverDeath({ lifeStatus, death })).toBe(leftover);
    },
  );
});

describe("isDeathBeforeBirth", () => {
  it.each([
    ["1960-06-15", "1959"],
    ["1960年6月", "1960-05-31"],
    ["1960-06-15", "1960-06-14"],
  ])("明らかに前なら知らせる（%s 生、%s 没）", (birth, death) => {
    expect(isDeathBeforeBirth({ birth, death })).toBe(true);
  });

  it.each([
    ["1932-04-10", "1998-11-23"],
    ["1960-06-15", "1960-06-15"],
    ["1960-06-15", "1960"],
    ["昭和35年ごろ", "1950"],
    ["1960", "昭和20年"],
    ["", "1950"],
    ["1960", ""],
  ])("正しい順番か、はっきりしなければ知らせない（%s 生、%s 没）", (birth, death) => {
    expect(isDeathBeforeBirth({ birth, death })).toBe(false);
  });
});
