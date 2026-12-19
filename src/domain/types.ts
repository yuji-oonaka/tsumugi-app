// 仕様書 3章「データモデル仕様（v5）」

export const GENDERS = ["", "男性", "女性", "その他"] as const;
export type Gender = (typeof GENDERS)[number];

export interface Person {
  id: string;
  name: string;
  /** 表示上の続柄・立場（任意の補足ラベル） */
  role: string;
  gender: Gender;
  birth: string;
  era: string;
  /** 写真メモ・保管場所 */
  photoNote: string;
  /** 画像データ（Base64等） */
  photoData: string;
  job: string;
  trait: string;
}

export const RELATION_TYPES = [
  "parent_child",
  "adopt",
  "spouse",
  "sibling",
] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

export interface Relation {
  id: string;
  type: RelationType;
  /** parent_child / adopt では親 */
  fromId: string;
  /** parent_child / adopt では子 */
  toId: string;
  note: string;
}

export interface FamilyData {
  people: Person[];
  relations: Relation[];
}
