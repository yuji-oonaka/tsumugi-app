import type { FamilyData, Person, Relation } from "./types";

/** include: 含める / mask: 名前を伏せてつながりだけ残す / exclude: 含めない */
export const VISIBILITIES = ["include", "mask", "exclude"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** 含めるかどうかを選べる項目。名前と続柄は常に含める */
export const PUBLIC_FIELDS = [
  "gender",
  "birth",
  "era",
  "job",
  "trait",
  "photoNote",
  "relationNote",
] as const;
export type PublicField = (typeof PUBLIC_FIELDS)[number];

export interface PersonChoice {
  id: string;
  visibility: Visibility;
  photo: boolean;
}

/** 閲覧専用HTMLに何を含めるか */
export interface PublishSettings {
  people: PersonChoice[];
  fields: PublicField[];
  /** 最初に基準にする人 */
  topId: string;
}

/** 閲覧専用HTMLに入れるデータ。選ばなかった情報は、ここに一切含まれない */
export interface PublicFamily extends FamilyData {
  topId: string;
  /** 名前を伏せた人のID */
  maskedIds: string[];
}

export const MASKED_NAME = "非公開";

/**
 * 選択に従って、公開してよい情報だけのデータを新しく作る。
 * 選択にない人は含めない。元のIDも残さず、新しく番号を振り直す。
 */
export function buildPublicFamily(
  data: FamilyData,
  { people: choices, fields, topId }: PublishSettings,
): PublicFamily {
  const choiceById = new Map(choices.map((choice) => [choice.id, choice]));
  const newIds = new Map<string, string>();
  const maskedIds: string[] = [];
  const people: Person[] = [];

  for (const person of data.people) {
    const choice = choiceById.get(person.id);
    if (!choice || choice.visibility === "exclude") continue;
    const id = `p${newIds.size + 1}`;
    newIds.set(person.id, id);
    const masked = choice.visibility === "mask";
    if (masked) maskedIds.push(id);

    const pick = (field: Exclude<PublicField, "gender" | "relationNote">) =>
      !masked && fields.includes(field) ? person[field] : "";
    // 項目が増えたときに意図せず公開しないよう、1つずつ書き出す
    people.push({
      id,
      name: masked ? MASKED_NAME : person.name,
      role: masked ? "" : person.role,
      gender: !masked && fields.includes("gender") ? person.gender : "",
      birth: pick("birth"),
      era: pick("era"),
      photoNote: pick("photoNote"),
      photoData:
        !masked && choice.photo && person.photoData.startsWith("data:image/")
          ? person.photoData
          : "",
      job: pick("job"),
      trait: pick("trait"),
    });
  }

  const masked = new Set(maskedIds);
  const relations: Relation[] = [];
  for (const relation of data.relations) {
    const fromId = newIds.get(relation.fromId);
    const toId = newIds.get(relation.toId);
    if (!fromId || !toId) continue;
    // 伏せた人とのメモには、本人のことが書かれている可能性がある
    const showNote =
      fields.includes("relationNote") &&
      !masked.has(fromId) &&
      !masked.has(toId);
    relations.push({
      id: `r${relations.length + 1}`,
      type: relation.type,
      fromId,
      toId,
      note: showNote ? relation.note : "",
    });
  }

  return {
    people,
    relations,
    topId: newIds.get(topId) ?? people[0]?.id ?? "",
    maskedIds,
  };
}

export interface NameMention {
  /** 含めない、または伏せた人の名前 */
  name: string;
  /** その名前が出てくる場所 */
  place: string;
}

const withoutSpaces = (text: string) => text.replace(/\s/g, "");

/**
 * 含めない人や伏せた人の名前が、公開する文章に書かれていないかを調べる。
 * 姓名がそろって書かれている場合だけ見つけられる（空白の有無は問わない）。
 */
export function findHiddenNames(
  data: FamilyData,
  publish: PublishSettings,
  family: PublicFamily,
): NameMention[] {
  const included = new Set(
    publish.people.filter((c) => c.visibility === "include").map((c) => c.id),
  );
  const shownNames = new Set(family.people.map((p) => withoutSpaces(p.name)));
  const hiddenNames = data.people
    .filter((p) => !included.has(p.id))
    .map((p) => p.name)
    .filter((name) => {
      const compact = withoutSpaces(name);
      // 1文字の名前はほかの語と区別できない。同姓同名が公開されていれば問題ない
      return compact.length > 1 && !shownNames.has(compact);
    });

  const nameOf = new Map(family.people.map((p) => [p.id, p.name]));
  const texts = [
    ...family.people.map((p) => ({
      place: `「${p.name}」の詳細`,
      text: [p.role, p.birth, p.era, p.job, p.trait, p.photoNote].join("\n"),
    })),
    ...family.relations.map((r) => ({
      place: `「${nameOf.get(r.fromId)}」と「${nameOf.get(r.toId)}」の関係のメモ`,
      text: r.note,
    })),
  ];
  return texts.flatMap(({ place, text }) => {
    const compact = withoutSpaces(text);
    return hiddenNames
      .filter((name) => compact.includes(withoutSpaces(name)))
      .map((name) => ({ name, place }));
  });
}

/** 保存済みの選択を読み取る。正しくなければ null を返す */
export function parsePublishSettings(value: unknown): PublishSettings | null {
  const { people, fields, topId } = (value ?? {}) as Partial<PublishSettings>;
  const valid =
    typeof topId === "string" &&
    Array.isArray(fields) &&
    fields.every((field) => PUBLIC_FIELDS.includes(field)) &&
    Array.isArray(people) &&
    people.every(
      (choice) =>
        typeof choice?.id === "string" &&
        VISIBILITIES.includes(choice.visibility) &&
        typeof choice.photo === "boolean",
    );
  return valid ? { people, fields, topId } : null;
}
