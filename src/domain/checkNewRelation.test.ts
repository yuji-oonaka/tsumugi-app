import { describe, expect, it } from "vitest";
import { checkNewRelation } from "./checkNewRelation";
import { person, relation } from "./testData";
import type { Relation } from "./types";

const data = (...relations: Relation[]) => ({
  people: ["a", "b", "c", "d"].map(person),
  relations,
});

describe("checkNewRelation", () => {
  it("問題のない関係は ok", () => {
    const result = checkNewRelation(data(), {
      type: "parent_child",
      fromId: "a",
      toId: "b",
    });
    expect(result).toEqual({ status: "ok" });
  });

  it("自己参照を拒否する", () => {
    const result = checkNewRelation(data(), {
      type: "spouse",
      fromId: "a",
      toId: "a",
    });
    expect(result).toMatchObject({
      status: "blocked",
      reason: "self_reference",
    });
  });

  it("存在しない人物を拒否する", () => {
    const result = checkNewRelation(data(), {
      type: "spouse",
      fromId: "a",
      toId: "x",
    });
    expect(result).toMatchObject({
      status: "blocked",
      reason: "missing_person",
    });
  });

  it.each(["parent_child", "adopt", "spouse", "sibling"] as const)(
    "同じ向き・同じ種別の重複を拒否する（%s）",
    (type) => {
      const result = checkNewRelation(data(relation("r1", type, "a", "b")), {
        type,
        fromId: "a",
        toId: "b",
      });
      expect(result).toMatchObject({ status: "blocked", reason: "duplicate" });
    },
  );

  it.each(["spouse", "sibling"] as const)(
    "逆向きの重複を拒否する（%s）",
    (type) => {
      const result = checkNewRelation(data(relation("r1", type, "a", "b")), {
        type,
        fromId: "b",
        toId: "a",
      });
      expect(result).toMatchObject({ status: "blocked", reason: "duplicate" });
    },
  );

  it("実親子と養親子をまたぐ循環を拒否する", () => {
    const result = checkNewRelation(
      data(
        relation("r1", "parent_child", "a", "b"),
        relation("r2", "adopt", "b", "c"),
      ),
      { type: "parent_child", fromId: "c", toId: "a" },
    );
    expect(result).toMatchObject({ status: "blocked", reason: "cycle" });
  });

  it("両親が同じ子を持つ形は循環とみなさない", () => {
    const result = checkNewRelation(
      data(
        relation("r1", "parent_child", "a", "c"),
        relation("r2", "parent_child", "a", "d"),
        relation("r3", "parent_child", "b", "c"),
      ),
      { type: "parent_child", fromId: "b", toId: "d" },
    );
    expect(result).toEqual({ status: "ok" });
  });

  it("同じ2人に別種の関係があれば警告する（逆向きも対象）", () => {
    const existing = relation("r1", "parent_child", "a", "b");
    const result = checkNewRelation(data(existing), {
      type: "spouse",
      fromId: "b",
      toId: "a",
    });
    expect(result).toMatchObject({ status: "warning", existing: [existing] });
  });
});
