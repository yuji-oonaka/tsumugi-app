import { describe, expect, it } from "vitest";
import { relation } from "./testData";
import { getTopRelations } from "./topRelations";

describe("getTopRelations", () => {
  it("本人・配偶者・先祖・子孫を、養親子を含めて何世代でも区別する", () => {
    const relations = [
      relation("r1", "parent_child", "gp", "f"),
      relation("r2", "adopt", "f", "me"),
      relation("r3", "spouse", "wife", "me"),
      relation("r4", "parent_child", "me", "c"),
      relation("r5", "adopt", "c", "g"),
    ];
    expect(Object.fromEntries(getTopRelations(relations, "me"))).toEqual({
      me: "self",
      wife: "spouse",
      f: "ancestor",
      gp: "ancestor",
      c: "descendant",
      g: "descendant",
    });
  });

  it("兄弟姉妹や、先祖・子孫の配偶者、配偶者の親と連れ子は含めない", () => {
    const relations = [
      relation("r1", "parent_child", "f", "me"),
      relation("r2", "parent_child", "f", "brother"),
      relation("r3", "spouse", "f", "stepmother"),
      relation("r4", "parent_child", "me", "c"),
      relation("r5", "spouse", "c", "childInLaw"),
      relation("r6", "spouse", "me", "wife"),
      relation("r7", "parent_child", "wifesParent", "wife"),
      relation("r8", "parent_child", "wife", "stepchild"),
    ];
    expect([...getTopRelations(relations, "me").keys()].sort()).toEqual([
      "c",
      "f",
      "me",
      "wife",
    ]);
  });

  it("配偶と親子が重なる人は、親子の関係を優先する", () => {
    const relations = [
      relation("r1", "spouse", "me", "x"),
      relation("r2", "adopt", "me", "x"),
    ];
    expect(getTopRelations(relations, "me").get("x")).toBe("descendant");
  });
});
