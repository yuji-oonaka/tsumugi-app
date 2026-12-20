import { collectLine } from "./parentGraph";
import { getRelatives } from "./relatives";
import type { Relation } from "./types";

/** 基準人物から見た関係。どれにも当てはまらない人は対象外 */
export type TopRelation = "self" | "spouse" | "ancestor" | "descendant";

/**
 * 基準人物との関係を人物IDごとに求める。先祖・子孫には養親子を含む。
 * 配偶者は基準人物の配偶者だけで、先祖・子孫の配偶者は含めない。
 */
export function getTopRelations(
  relations: readonly Relation[],
  topId: string,
): Map<string, TopRelation> {
  const result = new Map<string, TopRelation>();
  const assign = (ids: Iterable<string>, relation: TopRelation) => {
    for (const id of ids) result.set(id, relation);
  };
  // 複数に当てはまる場合は、線の優先順位と同じく親子の関係を配偶より優先する
  assign(getRelatives(relations, topId).spouses, "spouse");
  assign(collectLine(relations, topId, "descendants"), "descendant");
  assign(collectLine(relations, topId, "ancestors"), "ancestor");
  result.set(topId, "self");
  return result;
}
