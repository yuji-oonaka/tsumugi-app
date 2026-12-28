import type { PublicField } from "../domain/publicFamily";
import type { Person } from "../domain/types";
import { withWareki } from "../domain/wareki";

type PersonFieldKey = Exclude<PublicField, "relationNote">;

/** 詳細に表示する項目 */
export const PERSON_FIELDS: {
  key: PersonFieldKey;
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

/** 詳細に出す内容。西暦の日付には和暦を添える */
export const fieldText = (person: Person, key: PersonFieldKey) =>
  key === "birth" || key === "death" ? withWareki(person[key]) : person[key];
