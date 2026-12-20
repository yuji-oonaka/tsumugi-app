import { describe, expect, it } from "vitest";
import {
  addPerson,
  createPerson,
  removePerson,
  updatePerson,
} from "./editPeople";
import { person, relation } from "./testData";
import { validateFamilyData } from "./validateFamilyData";

const data = {
  people: ["a", "b", "c"].map(person),
  relations: [
    relation("r1", "spouse", "a", "b"),
    relation("r2", "parent_child", "b", "c"),
    relation("r3", "parent_child", "a", "c"),
  ],
};

describe("editPeople", () => {
  it("追加した人物は、読込時の検査を通る形になっている", () => {
    const added = addPerson(addPerson(data, createPerson()), createPerson());
    expect(added.people).toHaveLength(5);
    expect(validateFamilyData(added).ok).toBe(true);
  });

  it("編集は、並び順とほかの人物を変えない", () => {
    const renamed = { ...data.people[1], name: "変更後" };
    const { people, relations } = updatePerson(data, renamed);
    expect(people).toEqual([data.people[0], renamed, data.people[2]]);
    expect(relations).toBe(data.relations);
  });

  it("削除は、つながる関係だけを一緒に消し、元のデータは変えない", () => {
    const before = structuredClone(data);
    const removed = removePerson(data, "b");
    expect(removed.people.map((p) => p.id)).toEqual(["a", "c"]);
    expect(removed.relations.map((r) => r.id)).toEqual(["r3"]);
    expect(validateFamilyData(removed).ok).toBe(true);
    expect(data).toEqual(before);
  });
});
