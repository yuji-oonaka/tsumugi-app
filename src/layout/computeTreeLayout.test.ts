import { describe, expect, it } from "vitest";
import sampleText from "../../samples/sample-family-v5.json?raw";
import { person, relation } from "../domain/testData";
import { selectVisible } from "../domain/viewScope";
import type { FamilyData, Relation } from "../domain/types";
import { parseFamilyJson } from "../io/parseFamilyJson";
import {
  CARD_WIDTH,
  computeTreeLayout,
  type TreeLayout,
} from "./computeTreeLayout";

const build = (ids: string[], ...relations: Relation[]): FamilyData => ({
  people: ids.map(person),
  relations,
});
const generationsOf = (layout: TreeLayout) =>
  Object.fromEntries(layout.nodes.map((n) => [n.id, n.generation]));
const xOf = (layout: TreeLayout) =>
  Object.fromEntries(layout.nodes.map((n) => [n.id, n.x]));

function expectNoOverlap({ nodes }: TreeLayout) {
  for (const generation of new Set(nodes.map((n) => n.generation))) {
    const xs = nodes
      .filter((n) => n.generation === generation)
      .map((n) => n.x)
      .sort((a, b) => a - b);
    const gaps = xs.slice(1).map((x, i) => x - xs[i]);
    expect(Math.min(Infinity, ...gaps)).toBeGreaterThan(CARD_WIDTH);
  }
}

function expectOneLinePerPair({ connectors }: TreeLayout) {
  const pairs = connectors.flatMap((c) =>
    c.pairs.map((pair) => [...pair].sort().join("-")),
  );
  expect(new Set(pairs).size).toBe(pairs.length);
}

describe("computeTreeLayout", () => {
  it("人物がいなければ空の配置を返す", () => {
    expect(computeTreeLayout(build([]))).toMatchObject({
      nodes: [],
      connectors: [],
    });
  });

  it("サンプルを3世代に並べ、2人につき1本の線で結ぶ", () => {
    const result = parseFamilyJson(sampleText);
    if (!result.ok) throw new Error("サンプルが不正です");
    const layout = computeTreeLayout(result.data);

    expect(generationsOf(layout)).toEqual({
      ...{ p1: 0, p2: 0, p3: 0 },
      ...{ p4: 1, p5: 1, p6: 1 },
      ...{ p7: 2, p8: 2, p9: 2 },
    });
    expectNoOverlap(layout);
    expectOneLinePerPair(layout);
    expect(layout.connectors.flatMap((c) => c.pairs)).toHaveLength(13);
  });

  it("同じ親の実子と養子を同じ段に置き、線は種別ごとに別の高さにする", () => {
    const layout = computeTreeLayout(
      build(
        ["f", "m", "a", "b"],
        relation("r1", "spouse", "f", "m"),
        relation("r2", "parent_child", "f", "a"),
        relation("r3", "parent_child", "m", "a"),
        relation("r4", "adopt", "f", "b"),
        relation("r5", "adopt", "m", "b"),
      ),
    );
    const laneOf = (type: string) =>
      layout.connectors
        .find((c) => c.type === type)!
        .path.match(/V([\d.]+)/)![1];
    expect(laneOf("parent_child")).not.toBe(laneOf("adopt"));
    expect(generationsOf(layout)).toEqual({ f: 0, m: 0, a: 1, b: 1 });
  });

  it("配偶者を同じ段にそろえ、配偶者の親もすぐ上の段に置く", () => {
    const layout = computeTreeLayout(
      build(
        ["gp", "f", "me", "partner", "pf"],
        relation("r1", "parent_child", "gp", "f"),
        relation("r2", "parent_child", "f", "me"),
        relation("r3", "spouse", "me", "partner"),
        relation("r4", "parent_child", "pf", "partner"),
      ),
    );
    expect(generationsOf(layout)).toEqual({
      gp: 0,
      f: 1,
      me: 2,
      partner: 2,
      pf: 1,
    });
  });

  it("親と子の両方に配偶関係を持つ人物がいても、親子の上下を保つ", () => {
    const layout = computeTreeLayout(
      build(
        ["a", "b", "c"],
        relation("r1", "parent_child", "a", "b"),
        relation("r2", "spouse", "a", "c"),
        relation("r3", "spouse", "b", "c"),
      ),
    );
    const generation = generationsOf(layout);
    expect(generation.a).toBeLessThan(generation.b);
    expect(layout.connectors).toHaveLength(3);
  });

  it("配偶者が3人いても、カードは重ならず全員に線を引く", () => {
    const layout = computeTreeLayout(
      build(
        ["a", "b", "c", "d"],
        relation("r1", "spouse", "a", "b"),
        relation("r2", "spouse", "a", "c"),
        relation("r3", "spouse", "a", "d"),
      ),
    );
    expectNoOverlap(layout);
    expect(layout.connectors).toHaveLength(3);
  });

  it("フォーカス表示でも、再婚と養子を含む核家族を2段に並べる", () => {
    const data = build(
      ["gp", "me", "w1", "w2", "c1", "c2", "c3", "g"],
      relation("r1", "parent_child", "gp", "me"),
      relation("r2", "spouse", "me", "w1"),
      relation("r3", "spouse", "me", "w2"),
      relation("r4", "parent_child", "me", "c1"),
      relation("r5", "parent_child", "w1", "c1"),
      relation("r6", "parent_child", "me", "c2"),
      relation("r7", "parent_child", "w2", "c2"),
      relation("r8", "adopt", "me", "c3"),
      relation("r9", "parent_child", "c1", "g"),
    );
    const layout = computeTreeLayout(selectVisible(data, "focus", "me"));
    expect(generationsOf(layout)).toEqual({
      ...{ me: 0, w1: 0, w2: 0 },
      ...{ c1: 1, c2: 1, c3: 1 },
    });
    expectNoOverlap(layout);
    expectOneLinePerPair(layout);
    expect(layout.connectors.flatMap((c) => c.pairs)).toHaveLength(7);
  });

  it("夫婦の左右を、それぞれの親の左右に合わせる", () => {
    const x = xOf(
      computeTreeLayout(
        build(
          ["xp", "yp", "y", "x"],
          relation("r1", "parent_child", "xp", "x"),
          relation("r2", "parent_child", "yp", "y"),
          relation("r3", "spouse", "y", "x"),
        ),
      ),
    );
    expect(Math.sign(x.xp - x.yp)).toBe(Math.sign(x.x - x.y));
  });

  it("数百人の家系でも、重なりなく配置できる", () => {
    const ids = ["p"];
    const relations: Relation[] = [];
    let parents = ["p"];
    for (let depth = 0; depth < 5; depth++) {
      const next: string[] = [];
      for (const parent of parents) {
        const spouse = `${parent}s`;
        ids.push(spouse);
        relations.push(relation(`s-${parent}`, "spouse", parent, spouse));
        for (const child of [`${parent}0`, `${parent}1`, `${parent}2`]) {
          ids.push(child);
          next.push(child);
          relations.push(
            relation(`f-${child}`, "parent_child", parent, child),
            relation(`m-${child}`, "parent_child", spouse, child),
          );
        }
      }
      parents = next;
    }
    const layout = computeTreeLayout(build(ids, ...relations));
    expect(layout.nodes).toHaveLength(485);
    expectNoOverlap(layout);
    expectOneLinePerPair(layout);
  });
});
