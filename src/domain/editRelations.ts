import type { NewRelation } from "./checkNewRelation";
import { isParentLine } from "./parentGraph";
import type { FamilyData, Person, Relation } from "./types";

/** ある人物から見た、相手の立場 */
export type RelativeRole = "parent" | "child" | "spouse" | "sibling";

/** 「personId から見て otherId は role」を、関係データの種別と向きに直す */
export function toNewRelation(
  personId: string,
  role: RelativeRole,
  otherId: string,
  adopted: boolean,
): NewRelation {
  const parentLine = adopted ? "adopt" : "parent_child";
  switch (role) {
    case "parent":
      return { type: parentLine, fromId: otherId, toId: personId };
    case "child":
      return { type: parentLine, fromId: personId, toId: otherId };
    default:
      return { type: role, fromId: personId, toId: otherId };
  }
}

/**
 * 「personId から見て otherId は role」にあたる登録済みの関係を返す。
 * 共通の親から導いただけの兄弟姉妹なら空になる。
 */
export function findRelations(
  relations: readonly Relation[],
  personId: string,
  role: RelativeRole,
  otherId: string,
): Relation[] {
  return relations.filter((relation) => {
    const { type, fromId, toId } = relation;
    const outward = fromId === personId && toId === otherId;
    const inward = fromId === otherId && toId === personId;
    switch (role) {
      case "parent":
        return isParentLine(relation) && inward;
      case "child":
        return isParentLine(relation) && outward;
      default:
        return type === role && (outward || inward);
    }
  });
}

/** 関係をまとめて追加する。相手が新しい人物なら、人物も一緒に追加する */
export function addRelations(
  data: FamilyData,
  relations: readonly (NewRelation & { note: string })[],
  newPerson?: Person,
): FamilyData {
  return {
    people: newPerson ? [...data.people, newPerson] : data.people,
    relations: [
      ...data.relations,
      ...relations.map((r) => ({ id: crypto.randomUUID(), ...r })),
    ],
  };
}

export function updateRelationNote(
  data: FamilyData,
  id: string,
  note: string,
): FamilyData {
  return {
    ...data,
    relations: data.relations.map((r) => (r.id === id ? { ...r, note } : r)),
  };
}

export function removeRelation(data: FamilyData, id: string): FamilyData {
  return { ...data, relations: data.relations.filter((r) => r.id !== id) };
}
