import { isParentLine } from "./parentGraph";
import type { FamilyData } from "./types";

/** all: 全体 / focus: 基準人物とその子孫 / ancestors: 基準人物とその先祖 */
export const VIEW_MODES = ["all", "focus", "ancestors"] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

/** 表示モードと基準人物から、表示対象の人物と関係だけを取り出す */
export function selectVisible(
  data: FamilyData,
  mode: ViewMode,
  topId: string,
): FamilyData {
  if (mode === "all" || !data.people.some((p) => p.id === topId)) return data;

  const nextIds = new Map<string, string[]>();
  for (const relation of data.relations) {
    if (!isParentLine(relation)) continue;
    const [from, to] =
      mode === "focus"
        ? [relation.fromId, relation.toId]
        : [relation.toId, relation.fromId];
    nextIds.set(from, [...(nextIds.get(from) ?? []), to]);
  }

  const line = new Set([topId]);
  // Set は走査中に追加した要素もたどる
  for (const id of line) nextIds.get(id)?.forEach((next) => line.add(next));

  const visible = new Set(line);
  if (mode === "focus") {
    for (const { type, fromId, toId } of data.relations) {
      if (type !== "spouse") continue;
      if (line.has(fromId)) visible.add(toId);
      if (line.has(toId)) visible.add(fromId);
    }
  }

  return {
    people: data.people.filter((p) => visible.has(p.id)),
    relations: data.relations.filter(
      (r) => visible.has(r.fromId) && visible.has(r.toId),
    ),
  };
}
