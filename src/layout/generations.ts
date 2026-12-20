import { isDescendant, isParentLine } from "../domain/parentGraph";
import type { Relation } from "../domain/types";

/**
 * 各人物の段（0が最上段）を求める。
 * 子は必ず親より下に置き、配偶・兄弟姉妹は矛盾しない限り同じ段にそろえる。
 */
export function computeGenerations(
  ids: readonly string[],
  connections: readonly Relation[],
): Map<string, number> {
  const groupOf = new Map(ids.map((id) => [id, id]));
  let edges = connections.filter(isParentLine);

  const merge = (a: string, b: string) => {
    for (const [id, group] of groupOf) if (group === b) groupOf.set(id, a);
    edges = edges.map((edge) => ({
      ...edge,
      fromId: edge.fromId === b ? a : edge.fromId,
      toId: edge.toId === b ? a : edge.toId,
    }));
  };
  for (const type of ["spouse", "sibling"] as const) {
    for (const connection of connections) {
      if (connection.type !== type) continue;
      const a = groupOf.get(connection.fromId)!;
      const b = groupOf.get(connection.toId)!;
      // 先祖と子孫にあたる2人を同じ段にすると親子の上下が崩れるため、そろえない
      if (a === b || isDescendant(edges, a, b) || isDescendant(edges, b, a)) {
        continue;
      }
      merge(a, b);
    }
  }

  const children = new Map<string, string[]>();
  const pending = new Map<string, number>();
  for (const { fromId, toId } of edges) {
    children.set(fromId, [...(children.get(fromId) ?? []), toId]);
    pending.set(toId, (pending.get(toId) ?? 0) + 1);
  }

  const groups = [...new Set(groupOf.values())];
  const level = new Map(groups.map((group) => [group, 0]));
  const order = groups.filter((group) => !pending.has(group));
  for (const group of order) {
    for (const child of children.get(group) ?? []) {
      level.set(child, Math.max(level.get(child)!, level.get(group)! + 1));
      pending.set(child, pending.get(child)! - 1);
      if (pending.get(child) === 0) order.push(child);
    }
  }

  // 子との間が空いている親を、子のすぐ上の段まで下ろす
  for (const group of order.reverse()) {
    const below = children.get(group);
    if (below) {
      level.set(group, Math.min(...below.map((c) => level.get(c)!)) - 1);
    }
  }

  return new Map(ids.map((id) => [id, level.get(groupOf.get(id)!)!]));
}
