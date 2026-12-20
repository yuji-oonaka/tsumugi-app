import { describe, expect, it } from "vitest";
import { person, relation } from "../domain/testData";
import type { Relation } from "../domain/types";
import { resolveConnections } from "./resolveConnections";

const resolve = (...relations: Relation[]) =>
  resolveConnections({
    people: ["a", "b", "c", "d"].map(person),
    relations,
  }).map((r) => r.id);

describe("resolveConnections", () => {
  it("同じ2人の関係を、登録順や向きによらず優先順位で1件に絞る", () => {
    const sibling = relation("sibling", "sibling", "b", "a");
    const spouse = relation("spouse", "spouse", "a", "b");
    const adopt = relation("adopt", "adopt", "a", "b");
    const birth = relation("birth", "parent_child", "a", "b");
    expect(resolve(sibling, spouse, adopt, birth)).toEqual(["birth"]);
    expect(resolve(adopt, spouse, sibling)).toEqual(["adopt"]);
    expect(resolve(sibling, spouse)).toEqual(["spouse"]);
  });

  it("共通の親がいる兄弟姉妹の直接登録には線を引かない", () => {
    expect(
      resolve(
        relation("r1", "parent_child", "a", "b"),
        relation("r2", "adopt", "a", "c"),
        relation("r3", "sibling", "b", "c"),
      ),
    ).toEqual(["r1", "r2"]);
  });

  it("共通の親がいない兄弟姉妹には線を引く", () => {
    expect(
      resolve(
        relation("r1", "parent_child", "a", "b"),
        relation("r2", "sibling", "b", "c"),
      ),
    ).toEqual(["r1", "r2"]);
  });
});
