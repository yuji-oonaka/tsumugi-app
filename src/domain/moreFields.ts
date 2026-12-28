import type { Person } from "./types";

/** 人物の編集で「詳しく入力」の中に置く項目 */
const MORE_FIELDS = [
  "maidenName",
  "photoData",
  "era",
  "job",
  "role",
  "trait",
  "photoNote",
] as const satisfies (keyof Person)[];

/** 「詳しく入力」の中に、入力済みの項目があるか */
export const hasMoreFields = (person: Person) =>
  MORE_FIELDS.some((key) => person[key].trim() !== "");
