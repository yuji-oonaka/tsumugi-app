import type { Person } from "./types";

// name は画面に出す名前。姓か名を入力した人では、姓と名から作る

type NameParts = Pick<Person, "familyName" | "givenName">;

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
