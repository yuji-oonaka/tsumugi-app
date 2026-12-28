import { describe, expect, it } from "vitest";
import { createPerson } from "./editPeople";
import {
  addRelations,
  findRelations,
  removeRelation,
  toNewRelation,
  updateRelationNote,
} from "./editRelations";
import { getRelatives } from "./relatives";
import { person, relation } from "./testData";
import { validateFamilyData } from "./validateFamilyData";

describe("toNewRelation", () => {
  it("親は相手から本人へ、子は本人から相手への親子関係にする", () => {
    expect(toNewRelation("me", "parent", "x", false)).toEqual({
      type: "parent_child",
      fromId: "x",
      toId: "me",
    });
    expect(toNewRelation("me", "child", "x", true)).toEqual({
      type: "adopt",
      fromId: "me",
      toId: "x",
    });
  });

  it.each(["spouse", "sibling"] as const)(
    "%s は養子の指定に左右されない",
    (role) => {
      expect(toNewRelation("me", role, "x", true)).toEqual({
        type: role,
        fromId: "me",
        toId: "x",
      });
    },
  );
});

describe("findRelations", () => {
  const relations = [
    relation("r1", "parent_child", "f", "me"),
    relation("r2", "adopt", "f", "me"),
    relation("r3", "parent_child", "f", "brother"),
    relation("r4", "spouse", "wife", "me"),
    relation("r5", "sibling", "me", "direct"),
  ];
  const find = (role: Parameters<typeof findRelations>[2], otherId: string) =>
    findRelations(relations, "me", role, otherId).map((r) => r.id);

  it("親子は向きを区別し、実親子と養親子が重なれば両方返す", () => {
    expect(find("parent", "f")).toEqual(["r1", "r2"]);
    expect(find("child", "f")).toEqual([]);
  });

  it("配偶と兄弟姉妹は、登録の向きによらず見つける", () => {
    expect(find("spouse", "wife")).toEqual(["r4"]);
    expect(find("sibling", "direct")).toEqual(["r5"]);
  });

  it("共通の親から導いた兄弟姉妹には、登録された関係がない", () => {
    expect(getRelatives(relations, "me").siblings).toContain("brother");
    expect(find("sibling", "brother")).toEqual([]);
  });
});

describe("関係の追加・編集・削除", () => {
  const data = {
    people: ["a", "b"].map(person),
    relations: [
      relation("r1", "spouse", "a", "b"),
      relation("r2", "sibling", "a", "b"),
    ],
  };

  it("新しい子と両親それぞれの関係を一度に追加し、読込時の検査を通る形にする", () => {
    const child = { ...createPerson(), name: "新しい子" };
    const added = addRelations(
      data,
      ["a", "b"].map((parentId) => ({
        ...toNewRelation(parentId, "child", child.id, false),
        note: "メモ",
      })),
      [child],
    );
    expect(added.people).toHaveLength(3);
    expect(added.relations.slice(2)).toMatchObject([
      { type: "parent_child", fromId: "a", toId: child.id, note: "メモ" },
      { type: "parent_child", fromId: "b", toId: child.id, note: "メモ" },
    ]);
    expect(validateFamilyData(added).ok).toBe(true);
  });

  it("メモの編集と削除は、ほかの関係を変えない", () => {
    expect(updateRelationNote(data, "r1", "変更").relations).toEqual([
      { ...data.relations[0], note: "変更" },
      data.relations[1],
    ]);
    const removed = removeRelation(data, "r1");
    expect(removed.relations).toEqual([data.relations[1]]);
    expect(removed.people).toBe(data.people);
  });
});
