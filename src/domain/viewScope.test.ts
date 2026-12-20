import { describe, expect, it } from "vitest";
import { person, relation } from "./testData";
import { selectVisible, type ViewMode } from "./viewScope";

// 祖父母(gp, gm) → 父(f)と叔母(aunt)。父と母(m)の養子が本人(me)。mp は母の親
const data = {
  people: ["gp", "gm", "f", "aunt", "m", "mp", "me"].map(person),
  relations: [
    relation("r1", "spouse", "gp", "gm"),
    relation("r2", "parent_child", "gp", "f"),
    relation("r3", "parent_child", "gm", "f"),
    relation("r4", "parent_child", "gp", "aunt"),
    relation("r5", "spouse", "f", "m"),
    relation("r6", "parent_child", "mp", "m"),
    relation("r7", "adopt", "f", "me"),
    relation("r8", "adopt", "m", "me"),
  ],
};
const visibleIds = (mode: ViewMode, topId: string) =>
  selectVisible(data, mode, topId)
    .people.map((p) => p.id)
    .join(" ");

describe("selectVisible", () => {
  it("全体は全員を表示する", () => {
    expect(selectVisible(data, "all", "me")).toBe(data);
  });

  it("フォーカスは、基準人物と子孫、その配偶者を表示する", () => {
    expect(visibleIds("focus", "gp")).toBe("gp gm f aunt m me");
    expect(visibleIds("focus", "f")).toBe("f m me");
  });

  it("上へさかのぼるは、養親を含む直系の先祖だけを表示する", () => {
    expect(visibleIds("ancestors", "me")).toBe("gp gm f m mp me");
  });

  it("表示しない人物への関係は除く", () => {
    const ids = selectVisible(data, "focus", "f").relations.map((r) => r.id);
    expect(ids).toEqual(["r5", "r7", "r8"]);
  });

  it("基準人物が見つからなければ全体を表示する", () => {
    expect(selectVisible(data, "focus", "x")).toBe(data);
  });
});
