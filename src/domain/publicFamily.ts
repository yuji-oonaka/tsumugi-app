import { namePartsOf, withoutSpaces } from "./personName";
import { getRelatives } from "./relatives";
import type { FamilyData, Person, Relation } from "./types";

/** include: 含める / mask: 名前を伏せてつながりだけ残す / exclude: 含めない */
export const VISIBILITIES = ["include", "mask", "exclude"] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** 含めるかどうかを選べる項目。名前は常に含める */
export const PUBLIC_FIELDS = [
  "maidenName",
  "role",
  "gender",
  "birth",
  "lifeStatus",
  "death",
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

    const pick = (
      field: Exclude<PublicField, "gender" | "lifeStatus" | "relationNote">,
    ) =>
      !masked && fields.includes(field) ? person[field] : "";
    // 項目が増えたときに意図せず公開しないよう、1つずつ書き出す
    people.push({
      id,
      name: masked ? MASKED_NAME : person.name,
      // 画面に出す名前だけで足りるため、分けた姓と名は入れない
      familyName: "",
      givenName: "",
      maidenName: pick("maidenName"),
      role: pick("role"),
      gender: !masked && fields.includes("gender") ? person.gender : "",
      birth: pick("birth"),
      lifeStatus:
        !masked && fields.includes("lifeStatus") ? person.lifeStatus : "",
      death: pick("death"),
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

/** 公開するデータの人物の、元のデータ。公開するデータと同じ順に並ぶ */
export function listOriginals(
  data: FamilyData,
  { people: choices }: PublishSettings,
): Person[] {
  const shown = new Set(
    choices.filter((c) => c.visibility !== "exclude").map((c) => c.id),
  );
  return data.people.filter((p) => shown.has(p.id));
}

/** 公開する文章。詳細は人物と、関係のメモは関係と、同じ順に並ぶ */
export function listPublicTexts({ people, relations }: PublicFamily) {
  const nameOf = new Map(people.map((p) => [p.id, p.name]));
  return {
    details: people.map((p) => ({
      place: `「${p.name}」の詳細`,
      text: [
        p.role,
        p.birth,
        p.death,
        p.era,
        p.job,
        p.trait,
        p.photoNote,
      ].join("\n"),
    })),
    notes: relations.map((r) => ({
      place: `「${nameOf.get(r.fromId)}」と「${nameOf.get(r.toId)}」の関係のメモ`,
      text: r.note,
    })),
  };
}

export interface NameMention {
  /** 含めない、または伏せた人の名前か、含めない旧姓 */
  name: string;
  /** その名前が出てくる場所 */
  place: string;
}

/**
 * 含めない人や伏せた人の名前と、含めない旧姓が、公開する文章に書かれていないかを調べる。
 * 名前は姓名（旧姓と名を含む）がそろっている場合だけ見つけられる。空白の有無は問わない。
 * 旧姓だけの書き方は、ほかの家の姓と区別できないため、本人の詳細の中でだけ探す。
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
  const hidesMaidenName = !publish.fields.includes("maidenName");
  /** 旧姓と名をつなげた、以前の名前 */
  const formerNames = (p: Person) => {
    const givenName = namePartsOf(p)?.givenName;
    return p.maidenName.trim() && givenName
      ? [`${p.maidenName.trim()} ${givenName}`]
      : [];
  };
  const hiddenNames = data.people
    .flatMap((p) =>
      included.has(p.id)
        ? hidesMaidenName
          ? formerNames(p)
          : []
        : [p.name, ...formerNames(p)],
    )
    .filter((name) => {
      const compact = withoutSpaces(name);
      // 1文字の名前はほかの語と区別できない。同姓同名が公開されていれば問題ない
      return compact.length > 1 && !shownNames.has(compact);
    });
  const originals = listOriginals(data, publish);
  /** 本人の詳細の中でだけ探す旧姓 */
  const ownMaidenNames = (index: number) => {
    const { id, maidenName } = originals[index];
    const name = maidenName.trim();
    return hidesMaidenName && included.has(id) && name.length > 1 ? [name] : [];
  };

  const { details, notes } = listPublicTexts(family);
  const texts = [
    ...details.map((detail, index) => ({
      ...detail,
      names: [...hiddenNames, ...ownMaidenNames(index)],
    })),
    ...notes.map((note) => ({ ...note, names: hiddenNames })),
  ];
  return texts.flatMap(({ names, place, text }) => {
    const compact = withoutSpaces(text);
    const found = names.filter((name) => compact.includes(withoutSpaces(name)));
    // 「見本 恵」が見つかれば、その一部の「見本」は繰り返さない
    return found
      .filter(
        (name) =>
          !found.some(
            (other) =>
              other !== name &&
              withoutSpaces(other).includes(withoutSpaces(name)),
          ),
      )
      .map((name) => ({ name, place }));
  });
}

/**
 * 旧姓を含めない設定でも、名前を含める親や兄弟姉妹の姓から旧姓がわかる人を返す。
 */
export function findGuessableMaidenNames(
  data: FamilyData,
  { people: choices, fields }: PublishSettings,
): Person[] {
  if (fields.includes("maidenName")) return [];
  const visibility = new Map(choices.map((c) => [c.id, c.visibility]));
  const isPublished = (id: string) =>
    (visibility.get(id) ?? "exclude") !== "exclude";
  const relations = data.relations.filter(
    (r) => isPublished(r.fromId) && isPublished(r.toId),
  );
  const personById = new Map(data.people.map((p) => [p.id, p]));
  return data.people.filter((person) => {
    const maidenName = withoutSpaces(person.maidenName);
    if (!maidenName || visibility.get(person.id) !== "include") return false;
    const { parents, siblings } = getRelatives(relations, person.id);
    return [...parents.map((p) => p.id), ...siblings].some((id) => {
      const relative = personById.get(id);
      return (
        relative !== undefined &&
        visibility.get(id) === "include" &&
        withoutSpaces(namePartsOf(relative)?.familyName ?? "") === maidenName
      );
    });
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
