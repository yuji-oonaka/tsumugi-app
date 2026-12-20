import { isParentLine } from "../domain/parentGraph";
import type { FamilyData, Relation, RelationType } from "../domain/types";

/** 値が小さいほど優先して描く */
const PRIORITY: Record<RelationType, number> = {
  parent_child: 0,
  adopt: 1,
  spouse: 2,
  sibling: 3,
};

/**
 * 線を引く関係を、同じ2人につき1件に絞る（仕様書 4章 2・3）。
 * 共通の親がいる兄弟姉妹は親からの線で表せるため、直接登録があっても線を引かない。
 */
export function resolveConnections({
  people,
  relations,
}: FamilyData): Relation[] {
  const ids = new Set(people.map((p) => p.id));
  const byPair = new Map<string, Relation>();
  const parentsOf = new Map<string, Set<string>>();

  for (const relation of relations) {
    const { type, fromId, toId } = relation;
    if (fromId === toId || !ids.has(fromId) || !ids.has(toId)) continue;

    const pair = JSON.stringify([fromId, toId].sort());
    const current = byPair.get(pair);
    if (!current || PRIORITY[type] < PRIORITY[current.type]) {
      byPair.set(pair, relation);
    }
    if (isParentLine(relation)) {
      const parents = parentsOf.get(toId) ?? new Set<string>();
      parentsOf.set(toId, parents.add(fromId));
    }
  }

  return [...byPair.values()].filter(({ type, fromId, toId }) => {
    if (type !== "sibling") return true;
    const others = parentsOf.get(toId);
    return ![...(parentsOf.get(fromId) ?? [])].some((id) => others?.has(id));
  });
}
