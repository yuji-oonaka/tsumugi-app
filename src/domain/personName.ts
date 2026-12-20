import type { Person } from "./types";

// name は画面に出す名前。姓か名を入力した人では、姓と名から作る

type NameParts = Pick<Person, "familyName" | "givenName">;

/** 最初の版のファイルにはない項目。ないときは空として扱う */
const ADDED_NAME_FIELDS = ["familyName", "givenName", "maidenName"] as const;

export const withoutSpaces = (text: string) => text.replace(/\s/g, "");

export function composeName({ familyName, givenName }: NameParts): string {
  return [familyName.trim(), givenName.trim()].filter(Boolean).join(" ");
}

/** 空白で2つに分かれている名前だけを、姓と名の候補に分ける */
export function splitName(name: string): NameParts | null {
  const parts = name.trim().split(/\s+/);
  return parts.length === 2
    ? { familyName: parts[0], givenName: parts[1] }
    : null;
}

/** 姓と名のどちらも入力されていない */
export const isUnsplit = (person: NameParts) => composeName(person) === "";

/** 姓・名と、画面に出す名前が食い違っている（以前の版のアプリで名前を直した場合など） */
export function hasNameMismatch(person: Person): boolean {
  return (
    !isUnsplit(person) &&
    withoutSpaces(person.name) !== withoutSpaces(composeName(person))
  );
}

/** 姓・名。分けて入力されていないか食い違っていれば、画面に出す名前から分ける */
export function namePartsOf(person: Person): NameParts | null {
  return isUnsplit(person) || hasNameMismatch(person)
    ? splitName(person.name)
    : { familyName: person.familyName, givenName: person.givenName };
}

/**
 * 姓・名の入力を反映し、画面に出す名前も作り直す。
 * 両方を空に戻したとき、もともと分けていなかった人は、元の名前に戻す。
 */
export function changeNameParts(
  person: Person,
  patch: Partial<NameParts>,
  initial: Person,
): Person {
  const next = { ...person, ...patch };
  const name =
    composeName(next) || (isUnsplit(initial) ? initial.name.trim() : "");
  return { ...next, name };
}

/**
 * 追加された姓・名・旧姓の項目がない人物に、空の項目を補う。元の値は書き換えない。
 * 形式の誤りは後の検査で報告するため、ここでは触れない。
 */
export function fillNameFields(input: unknown): unknown {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
  if (!isObject(input) || !Array.isArray(input.people)) return input;
  return {
    ...input,
    people: input.people.map((person: unknown) => {
      if (!isObject(person)) return person;
      const missing = ADDED_NAME_FIELDS.filter((field) => !(field in person));
      return missing.length === 0
        ? person
        : {
            ...person,
            ...Object.fromEntries(missing.map((field) => [field, ""])),
          };
    }),
  };
}
