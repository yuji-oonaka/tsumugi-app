import { describe, expect, it } from "vitest";
import { getRelatives } from "./relatives";
import { relation } from "./testData";

describe("getRelatives", () => {
  const relations = [
    relation("r1", "parent_child", "f", "a"),
    relation("r2", "parent_child", "m", "a"),
    relation("r3", "parent_child", "f", "b"),
    relation("r4", "adopt", "m", "c"),
    relation("r5", "sibling", "d", "a"),
    relation("r6", "sibling", "a", "b"),
    relation("r7", "spouse", "s", "a"),
  ];

  it("共通の親（養親・片親を含む）と直接登録から、兄弟姉妹を重複なく導く", () => {
    expect(getRelatives(relations, "a").siblings).toEqual(["b", "c", "d"]);
  });

  it("養親を区別し、向きのない関係は両側からたどる", () => {
    expect(getRelatives(relations, "c").parents).toEqual([
      { id: "m", adopted: true },
    ]);
    expect(getRelatives(relations, "s").spouses).toEqual(["a"]);
    expect(getRelatives(relations, "a").spouses).toEqual(["s"]);
  });

  it("実親子と養親子が重なる場合は実親子とする", () => {
    const both = [
      relation("r1", "adopt", "f", "a"),
      relation("r2", "parent_child", "f", "a"),
    ];
    expect(getRelatives(both, "a").parents).toEqual([
      { id: "f", adopted: false },
    ]);
  });
});
