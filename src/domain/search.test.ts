import { describe, expect, it } from "vitest";
import { matchesQuery } from "./search";

describe("matchesQuery", () => {
  it.each([
    ["", true],
    ["  ", true],
    ["架空健", true],
    ["架空 健", true],
    ["健　架空", true],
    ["健二", false],
    ["ﾒﾓ", true],
    ["a1", true],
  ])("「%s」で探す → %s", (query, expected) => {
    expect(matchesQuery(["架空 健", "メモ Ａ１"], query)).toBe(expected);
  });

  it("別々の項目の文字をつなげた言葉には一致しない", () => {
    expect(matchesQuery(["架空 健", "見本 恵"], "健見本")).toBe(false);
    expect(matchesQuery(["架空 健", "見本 恵"], "健 見本")).toBe(true);
  });
});
