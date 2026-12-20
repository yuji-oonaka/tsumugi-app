import { getRelatives, type ParentLink } from "./relatives";
import type { Relation } from "./types";

export interface Grandchild {
  id: string;
  /** 間にいる、基準人物の子 */
  viaIds: string[];
}

export interface FocusNeighbors {
  parents: ParentLink[];
  siblings: string[];
  grandchildren: Grandchild[];
}

/**
 * フォーカス表示（核家族）のすぐ外側にいる、基準を移す候補を求める。
 * 核家族として表示中の人は除き、複数の立場に当てはまる人は
 * 親・兄弟姉妹・孫の順で最初の1つにだけ入れる。
 */
export function getFocusNeighbors(
  relations: readonly Relation[],
  id: string,
): FocusNeighbors {
  const { parents, siblings, spouses, children } = getRelatives(relations, id);
  const listed = new Set([id, ...spouses, ...children.map((c) => c.id)]);
  const isNew = (candidateId: string) => {
    if (listed.has(candidateId)) return false;
    listed.add(candidateId);
    return true;
  };

  const viaIds = new Map<string, string[]>();
  for (const child of children) {
    for (const grandchild of getRelatives(relations, child.id).children) {
      const via = viaIds.get(grandchild.id) ?? [];
      viaIds.set(grandchild.id, [...via, child.id]);
    }
  }

  return {
    parents: parents.filter((parent) => isNew(parent.id)),
    siblings: siblings.filter(isNew),
    grandchildren: [...viaIds]
      .filter(([grandchildId]) => isNew(grandchildId))
      .map(([grandchildId, via]) => ({ id: grandchildId, viaIds: via })),
  };
}
