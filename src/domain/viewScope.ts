import { collectLine } from "./parentGraph";
import { getRelatives } from "./relatives";
import type { FamilyData, Relation } from "./types";

/** all: 全体 / focus: 基準人物の核家族 / ancestors: 基準人物とその先祖 */
export const VIEW_MODES = ["all", "focus", "ancestors"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

/** 本人・配偶者・本人の子（養子を含む） */
function nuclearFamily(relations: readonly Relation[], id: string) {
  const { spouses, children } = getRelatives(relations, id);
  return new Set([id, ...spouses, ...children.map((child) => child.id)]);
}

/** 表示モードと基準人物から、表示対象の人物と関係だけを取り出す */
export function selectVisible(
  data: FamilyData,
  mode: ViewMode,
  topId: string,
): FamilyData {
  if (mode === "all" || !data.people.some((p) => p.id === topId)) return data;

  const visible =
    mode === "focus"
      ? nuclearFamily(data.relations, topId)
      : collectLine(data.relations, topId, "ancestors").add(topId);
  return {
    people: data.people.filter((p) => visible.has(p.id)),
    relations: data.relations.filter(
      (r) => visible.has(r.fromId) && visible.has(r.toId),
    ),
  };
}
