import { findParentCycles } from "./parentGraph";
import {
  GENDERS,
  LIFE_STATUSES,
  RELATION_TYPES,
  type FamilyData,
  type Relation,
} from "./types";

export type IssueCode =
  | "invalid_format"
  | "duplicate_person_id"
  | "duplicate_relation_id"
  | "missing_person"
  | "self_reference"
  | "cycle";

export interface ValidationIssue {
  code: IssueCode;
  /** 問題箇所（例: relations[2].fromId） */
  path: string;
  /** 該当する人物または関係のID（読み取れた場合のみ） */
  id?: string;
  message: string;
  /** 修正方法 */
  fix: string;
}

export type ValidationResult =
  { ok: true; data: FamilyData } | { ok: false; issues: ValidationIssue[] };

type JsonObject = Record<string, unknown>;

const PERSON_TEXT_FIELDS = [
  "name",
  "familyName",
  "givenName",
  "maidenName",
  "role",
  "birth",
  "death",
  "era",
  "photoNote",
  "photoData",
  "job",
  "trait",
] as const;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/**
 * 読み込んだデータの事前検査（仕様書 4章 5）。
 * 入力は変更せず、見つかった問題をすべて返す。
 */
export function validateFamilyData(input: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  const formatIssue = (
    path: string,
    id: unknown,
    message: string,
    fix: string,
  ) => {
    issues.push({
      code: "invalid_format",
      path,
      ...(isId(id) ? { id } : {}),
      message,
      fix,
    });
  };

  if (!isObject(input)) {
    formatIssue(
      "",
      undefined,
      "データの形式が正しくありません。",
      "people と relations を持つオブジェクトにしてください。",
    );
    return { ok: false, issues };
  }

  const readList = (key: "people" | "relations"): unknown[] => {
    const value = input[key];
    if (Array.isArray(value)) return value;
    formatIssue(
      key,
      undefined,
      `${key} が配列ではありません。`,
      `${key} を配列にしてください（0件の場合は []）。`,
    );
    return [];
  };

  const checkText = (
    item: JsonObject,
    fields: readonly string[],
    path: string,
  ) => {
    for (const field of fields) {
      if (typeof item[field] === "string") continue;
      formatIssue(
        `${path}.${field}`,
        item.id,
        `${field} が文字列ではありません。`,
        `${field} を文字列にしてください（未入力の場合は ""）。`,
      );
    }
  };

  const checkChoice = (
    item: JsonObject,
    field: string,
    choices: readonly string[],
    path: string,
  ) => {
    if (choices.some((choice) => choice === item[field])) return;
    formatIssue(
      `${path}.${field}`,
      item.id,
      `${field} の値が正しくありません。`,
      `次のいずれかにしてください: ${choices.map((c) => `"${c}"`).join(", ")}`,
    );
  };

  /** IDの形式と重複を検査し、最初に出てきた位置を記録する */
  const checkId = (
    item: JsonObject,
    path: string,
    seen: Map<string, string>,
    code: "duplicate_person_id" | "duplicate_relation_id",
  ) => {
    const { id } = item;
    if (!isId(id)) {
      formatIssue(
        `${path}.id`,
        undefined,
        "id が空か、文字列ではありません。",
        "重複しない文字列を設定してください。",
      );
      return;
    }
    const firstPath = seen.get(id);
    if (firstPath === undefined) {
      seen.set(id, path);
      return;
    }
    issues.push({
      code,
      path: `${path}.id`,
      id,
      message: `ID「${id}」が ${firstPath} と重複しています。`,
      fix: "どちらかのIDを、重複しない値に変更してください。",
    });
  };

  const people = readList("people");
  const relations = readList("relations");

  const personIds = new Map<string, string>();
  people.forEach((person, index) => {
    const path = `people[${index}]`;
    if (!isObject(person)) {
      formatIssue(
        path,
        undefined,
        "人物データの形式が正しくありません。",
        "人物の項目を持つオブジェクトにしてください。",
      );
      return;
    }
    checkId(person, path, personIds, "duplicate_person_id");
    checkText(person, PERSON_TEXT_FIELDS, path);
    checkChoice(person, "gender", GENDERS, path);
    checkChoice(person, "lifeStatus", LIFE_STATUSES, path);
  });

  const relationIds = new Map<string, string>();
  const linked: (Pick<Relation, "type" | "fromId" | "toId"> & {
    id: unknown;
    path: string;
  })[] = [];
  relations.forEach((relation, index) => {
    const path = `relations[${index}]`;
    if (!isObject(relation)) {
      formatIssue(
        path,
        undefined,
        "関係データの形式が正しくありません。",
        "関係の項目を持つオブジェクトにしてください。",
      );
      return;
    }
    checkId(relation, path, relationIds, "duplicate_relation_id");
    checkText(relation, ["note"], path);
    checkChoice(relation, "type", RELATION_TYPES, path);

    for (const field of ["fromId", "toId"] as const) {
      const personId = relation[field];
      if (!isId(personId)) {
        formatIssue(
          `${path}.${field}`,
          relation.id,
          `${field} が空か、文字列ではありません。`,
          "登録済みの人物IDを設定してください。",
        );
      } else if (!personIds.has(personId)) {
        issues.push({
          code: "missing_person",
          path: `${path}.${field}`,
          ...(isId(relation.id) ? { id: relation.id } : {}),
          message: `${field} の人物ID「${personId}」が people にありません。`,
          fix: "正しい人物IDに直すか、人物を追加するか、この関係を削除してください。",
        });
      }
    }

    const { id, type, fromId, toId } = relation;
    if (!isId(fromId) || !isId(toId)) return;
    if (fromId === toId) {
      issues.push({
        code: "self_reference",
        path,
        ...(isId(id) ? { id } : {}),
        message: `人物「${fromId}」が自分自身と関係づけられています。`,
        fix: "fromId か toId を別の人物IDに直すか、この関係を削除してください。",
      });
      return;
    }
    linked.push({ id, type: type as Relation["type"], fromId, toId, path });
  });

  for (const { relation, path } of findParentCycles(linked)) {
    issues.push({
      code: "cycle",
      path: relation.path,
      ...(isId(relation.id) ? { id: relation.id } : {}),
      message: `親子関係が循環しています（${path.join(" → ")}）。`,
      fix: "この流れのうち、誤っている親子関係の向きを直すか削除してください。",
    });
  }

  return issues.length > 0
    ? { ok: false, issues }
    : { ok: true, data: input as unknown as FamilyData };
}
