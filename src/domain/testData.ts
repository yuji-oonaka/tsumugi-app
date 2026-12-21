import type { Person, Relation, RelationType } from "./types";

// テスト専用の生成関数

export function person(id: string): Person {
  return {
    id,
    name: `人物${id}`,
    familyName: "",
    givenName: "",
    maidenName: "",
    role: "",
    gender: "",
    birth: "",
    lifeStatus: "",
    death: "",
    era: "",
    photoNote: "",
    photoData: "",
    job: "",
    trait: "",
  };
}

export function relation(
  id: string,
  type: RelationType,
  fromId: string,
  toId: string,
): Relation {
  return { id, type, fromId, toId, note: "" };
}
