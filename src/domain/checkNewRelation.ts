import { isDescendant, isParentLine } from "./parentGraph";
import type { FamilyData, Relation } from "./types";

export type NewRelation = Pick<Relation, "type" | "fromId" | "toId">;

export type BlockReason =
  | "self_reference"
  | "missing_person"
  | "duplicate"
  | "cycle";

export type NewRelationCheck =
  | { status: "ok" }
  /** 登録はできるが、同じ2人に別種の関係があるため確認を求める */
  | { status: "warning"; message: string; existing: Relation[] }
  | { status: "blocked"; reason: BlockReason; message: string };

function isSamePair(a: NewRelation, b: NewRelation): boolean {
  return (
    (a.fromId === b.fromId && a.toId === b.toId) ||
    (a.fromId === b.toId && a.toId === b.fromId)
  );
}

function isDuplicate(a: NewRelation, b: NewRelation): boolean {
  if (a.type !== b.type) return false;
  // 配偶・兄弟姉妹には向きがないため、逆向きも同じ関係とみなす
  return isParentLine(a)
    ? a.fromId === b.fromId && a.toId === b.toId
    : isSamePair(a, b);
}

/** 関係追加時の検査（仕様書 4章 3・4） */
export function checkNewRelation(
  { people, relations }: FamilyData,
  candidate: NewRelation,
): NewRelationCheck {
  const { fromId, toId } = candidate;

  if (fromId === toId) {
    return {
      status: "blocked",
      reason: "self_reference",
      message: "同じ人物どうしの関係は登録できません。",
    };
  }

  const missing = [fromId, toId].filter(
    (id) => !people.some((person) => person.id === id),
  );
  if (missing.length > 0) {
    return {
      status: "blocked",
      reason: "missing_person",
      message: `存在しない人物が指定されています（ID: ${missing.join(", ")}）。`,
    };
  }

  if (relations.some((relation) => isDuplicate(relation, candidate))) {
    return {
      status: "blocked",
      reason: "duplicate",
      message: "この2人には同じ種類の関係がすでに登録されています。",
    };
  }

  if (isParentLine(candidate) && isDescendant(relations, toId, fromId)) {
    return {
      status: "blocked",
      reason: "cycle",
      message:
        "子に指定した人物が、親に指定した人物の先祖にあたるため登録できません。",
    };
  }

  const existing = relations.filter((relation) =>
    isSamePair(relation, candidate),
  );
  if (existing.length > 0) {
    return {
      status: "warning",
      message: "この2人には別の種類の関係がすでに登録されています。",
      existing,
    };
  }

  return { status: "ok" };
}
