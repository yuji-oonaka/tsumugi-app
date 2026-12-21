import type { PublicField } from "../domain/publicFamily";

/** 詳細に表示する項目 */
export const PERSON_FIELDS: {
  key: Exclude<PublicField, "relationNote"> | "lifeStatus" | "death";
  label: string;
}[] = [
  { key: "maidenName", label: "旧姓" },
  { key: "role", label: "続柄・立場のメモ" },
  { key: "gender", label: "性別" },
  { key: "birth", label: "生年月日" },
  { key: "lifeStatus", label: "存命・没" },
  { key: "death", label: "没年月日" },
  { key: "era", label: "時代" },
  { key: "job", label: "職業" },
  { key: "trait", label: "個性・特徴" },
  { key: "photoNote", label: "写真メモ" },
];
