import {
  checkNewRelation,
  type NewRelation,
  type NewRelationCheck,
} from "./checkNewRelation";
import { findRelations, toNewRelation } from "./editRelations";
import type { FamilyData, Person } from "./types";

export interface ParentsPlan {
  /** 新しく登録する人 */
  people: Person[];
  relations: NewRelation[];
  /** 追加する関係の検査の結果。どれかが登録できなければ、全体を追加しない */
  checks: { target: "father" | "mother" | "spouse"; result: NewRelationCheck }[];
  /** 2人がすでに配偶者として登録されている */
  alreadySpouses: boolean;
  samePerson: boolean;
}

/**
 * 父と母をまとめて追加するときに、登録する人物と関係を求める。
 * 父か母がいなければ、もう1人だけを親にする。データにいない人は、新しい人とみなす。
 */
export function planParents(
  data: FamilyData,
  childId: string,
  father: Person | null,
  mother: Person | null,
  { adopted, marry }: { adopted: boolean; marry: boolean },
): ParentsPlan {
  const plan: ParentsPlan = {
    people: [],
    relations: [],
    checks: [],
    alreadySpouses: false,
    samePerson: father !== null && father.id === mother?.id,
  };
  if (plan.samePerson) return plan;

  for (const parent of [father, mother]) {
    if (parent && !data.people.some((p) => p.id === parent.id)) {
      plan.people.push(parent);
    }
  }
  const people = [...data.people, ...plan.people];
  const add = (
    target: ParentsPlan["checks"][number]["target"],
    relation: NewRelation,
  ) => {
    plan.relations.push(relation);
    plan.checks.push({
      target,
      result: checkNewRelation({ ...data, people }, relation),
    });
  };

  if (father) add("father", toNewRelation(childId, "parent", father.id, adopted));
  if (mother) add("mother", toNewRelation(childId, "parent", mother.id, adopted));
  if (father && mother) {
    plan.alreadySpouses =
      findRelations(data.relations, father.id, "spouse", mother.id).length > 0;
    if (marry && !plan.alreadySpouses) {
      add("spouse", toNewRelation(father.id, "spouse", mother.id, false));
    }
  }
  return plan;
}
