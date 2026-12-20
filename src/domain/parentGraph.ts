import type { Relation } from "./types";

type Edge = Pick<Relation, "type" | "fromId" | "toId">;

/** 実親子・養親子をまとめて親子ラインとして扱う */
export function isParentLine(relation: Pick<Relation, "type">): boolean {
  return relation.type === "parent_child" || relation.type === "adopt";
}

function buildChildEdges<T extends Edge>(relations: readonly T[]) {
  const edges = new Map<string, T[]>();
  for (const relation of relations) {
    if (!isParentLine(relation)) continue;
    const list = edges.get(relation.fromId);
    if (list) list.push(relation);
    else edges.set(relation.fromId, [relation]);
  }
  return edges;
}

/** id の人物から、親子ラインを一方向にたどって届く全員（本人は含めない） */
export function collectLine(
  relations: readonly Edge[],
  id: string,
  direction: "ancestors" | "descendants",
): Set<string> {
  const nextIds = new Map<string, string[]>();
  for (const relation of relations) {
    if (!isParentLine(relation)) continue;
    const [from, to] =
      direction === "descendants"
        ? [relation.fromId, relation.toId]
        : [relation.toId, relation.fromId];
    nextIds.set(from, [...(nextIds.get(from) ?? []), to]);
  }
  const line = new Set([id]);
  // Set は走査中に追加した要素もたどる
  for (const current of line) {
    nextIds.get(current)?.forEach((next) => line.add(next));
  }
  line.delete(id);
  return line;
}

/** ancestorId から親→子の向きにたどって descendantId に到達できるか */
export function isDescendant(
  relations: readonly Edge[],
  ancestorId: string,
  descendantId: string,
): boolean {
  const edges = buildChildEdges(relations);
  const visited = new Set([ancestorId]);
  const queue = [ancestorId];
  for (const id of queue) {
    for (const { toId } of edges.get(id) ?? []) {
      if (toId === descendantId) return true;
      if (!visited.has(toId)) {
        visited.add(toId);
        queue.push(toId);
      }
    }
  }
  return false;
}

export interface ParentCycle<T> {
  /** 循環を閉じている関係 */
  relation: T;
  /** 循環している人物ID（先頭と末尾が同じ） */
  path: string[];
}

/**
 * 親子グラフの循環を検出する。自己参照は対象外（別の検査で扱う）。
 * 深い家系でもスタックがあふれないよう、再帰を使わない。
 */
export function findParentCycles<T extends Edge>(
  relations: readonly T[],
): ParentCycle<T>[] {
  const edges = buildChildEdges(relations);
  const cycles: ParentCycle<T>[] = [];
  const done = new Set<string>();

  for (const startId of edges.keys()) {
    if (done.has(startId)) continue;
    const path = [startId];
    const onPath = new Set(path);
    const stack = [{ id: startId, next: 0 }];

    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const relation = edges.get(frame.id)?.[frame.next++];
      if (!relation) {
        stack.pop();
        path.pop();
        onPath.delete(frame.id);
        done.add(frame.id);
        continue;
      }
      const { toId } = relation;
      if (toId === frame.id || done.has(toId)) continue;
      if (onPath.has(toId)) {
        cycles.push({
          relation,
          path: [...path.slice(path.indexOf(toId)), toId],
        });
        continue;
      }
      path.push(toId);
      onPath.add(toId);
      stack.push({ id: toId, next: 0 });
    }
  }
  return cycles;
}
