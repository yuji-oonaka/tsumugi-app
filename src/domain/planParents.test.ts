import { describe, expect, it } from "vitest";
import { addRelations } from "./editRelations";
import { planParents } from "./planParents";
import { getRelatives } from "./relatives";
import { person, relation } from "./testData";

const data = {
  people: ["me", "kid", "x", "y"].map(person),
  relations: [
    relation("r1", "parent_child", "me", "kid"),
    relation("r2", "spouse", "y", "x"),
  ],
};
const [father, mother] = [person("f"), person("m")];
const options = { adopted: false, marry: true };
const find = (id: string) => data.people.find((p) => p.id === id)!;

describe("planParents", () => {
  it("新しい父と母を、配偶者として結んで追加する", () => {
    const plan = planParents(data, "me", father, mother, options);
    expect(plan.people).toEqual([father, mother]);
    expect(plan.checks.map((c) => [c.target, c.result.status])).toEqual([
      ["father", "ok"],
      ["mother", "ok"],
      ["spouse", "ok"],
    ]);

    const added = addRelations(
      data,
      plan.relations.map((r) => ({ ...r, note: "" })),
      plan.people,
    );
    expect(getRelatives(added.relations, "me").parents).toEqual([
      { id: "f", adopted: false },
      { id: "m", adopted: false },
    ]);
    expect(getRelatives(added.relations, "f").spouses).toEqual(["m"]);
    expect(added.people).toHaveLength(6);
  });

  it("結ばないなら配偶の関係を作らず、養親子は2人に共通にする", () => {
    const plan = planParents(data, "me", father, mother, {
      adopted: true,
      marry: false,
    });
    expect(plan.relations).toEqual([
      { type: "adopt", fromId: "f", toId: "me" },
      { type: "adopt", fromId: "m", toId: "me" },
    ]);
  });

  it("片方だけでも追加できる", () => {
    const plan = planParents(data, "me", null, mother, options);
    expect(plan.people).toEqual([mother]);
    expect(plan.relations).toEqual([
      { type: "parent_child", fromId: "m", toId: "me" },
    ]);
  });

  it("登録済みの夫婦を選んだら、配偶の関係を重ねない", () => {
    const plan = planParents(data, "me", find("x"), find("y"), options);
    expect(plan.people).toEqual([]);
    expect(plan.alreadySpouses).toBe(true);
    expect(plan.relations).toHaveLength(2);
  });

  it("子孫を親に選ぶと、循環として登録できない", () => {
    const plan = planParents(data, "me", find("kid"), mother, options);
    expect(plan.checks[0].result).toMatchObject({
      status: "blocked",
      reason: "cycle",
    });
  });

  it("父と母に同じ人を選んだら、何も登録しない", () => {
    const plan = planParents(data, "me", find("x"), find("x"), options);
    expect(plan).toMatchObject({ samePerson: true, relations: [], people: [] });
  });
});
