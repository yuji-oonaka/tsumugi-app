import { describe, expect, it } from "vitest";
import { getFocusNeighbors } from "./focusNeighbors";
import { relation } from "./testData";

describe("getFocusNeighbors", () => {
  it("親（養親を区別）・異父母を含む兄弟姉妹・孫を返す", () => {
    const relations = [
      relation("r1", "parent_child", "f", "me"),
      relation("r2", "adopt", "m", "me"),
      relation("r3", "parent_child", "f", "half"),
      relation("r4", "sibling", "direct", "me"),
      relation("r5", "parent_child", "me", "c1"),
      relation("r6", "adopt", "c1", "g1"),
    ];
    expect(getFocusNeighbors(relations, "me")).toEqual({
      parents: [
        { id: "f", adopted: false },
        { id: "m", adopted: true },
      ],
      siblings: ["half", "direct"],
      grandchildren: [{ id: "g1", viaIds: ["c1"] }],
    });
  });

  it("両親とも自分の子である孫は、1件にまとめる", () => {
    const relations = [
      relation("r1", "adopt", "me", "c1"),
      relation("r2", "parent_child", "me", "c2"),
      relation("r3", "parent_child", "c1", "g1"),
      relation("r4", "parent_child", "c2", "g1"),
    ];
    expect(getFocusNeighbors(relations, "me").grandchildren).toEqual([
      { id: "g1", viaIds: ["c1", "c2"] },
    ]);
  });

  it("孫を養子にした場合など、カードに出ている人は含めない", () => {
    const relations = [
      relation("r1", "parent_child", "me", "c1"),
      relation("r2", "parent_child", "c1", "g1"),
      relation("r3", "adopt", "me", "g1"),
    ];
    expect(getFocusNeighbors(relations, "me").grandchildren).toEqual([]);
    // c1 から見た me は親であり、兄弟姉妹の親としては二重に出ない
    expect(getFocusNeighbors(relations, "g1")).toEqual({
      parents: [
        { id: "c1", adopted: false },
        { id: "me", adopted: true },
      ],
      siblings: [],
      grandchildren: [],
    });
  });

  it("該当者がいなければ空を返す", () => {
    expect(getFocusNeighbors([], "me")).toEqual({
      parents: [],
      siblings: [],
      grandchildren: [],
    });
  });
});
