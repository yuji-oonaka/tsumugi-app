// 仕様書 3章「データモデル仕様（v5）」

export const GENDERS = ["", "男性", "女性", "その他"] as const;
export type Gender = (typeof GENDERS)[number];

/** 存命・没の区分。"" は未登録 */
export const LIFE_STATUSES = ["", "存命", "没"] as const;
export type LifeStatus = (typeof LIFE_STATUSES)[number];

export interface Person {
  id: string;
  /** 画面に出す名前。姓か名があれば「姓 名」。分けていない人や、以前のファイルの名前はそのまま残す */
  name: string;
  familyName: string;
  givenName: string;
  /** 旧姓。詳細だけに表示する */
  maidenName: string;
  /** 表示上の続柄・立場（任意の補足ラベル） */
  role: string;
  gender: Gender;
  birth: string;
  lifeStatus: LifeStatus;
  /** 没年月日（自由記述）。区分が「没」以外でも、値があれば残す */
  death: string;
  /** 主に生きた時代 */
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
