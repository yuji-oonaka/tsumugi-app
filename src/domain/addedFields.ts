import type { Person } from "./types";

/** 最初の版のファイルにはない項目。ないときは空として扱う */
const ADDED_FIELDS = [
  "familyName",
  "givenName",
  "maidenName",
  "lifeStatus",
  "death",
] as const satisfies readonly (keyof Person)[];

/**
 * 後から加えた項目がない人物に、空の項目を補う。元の値は書き換えない。
 * 形式の誤りは後の検査で報告するため、ここでは触れない。
 */
export function fillAddedFields(input: unknown): unknown {
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);
  if (!isObject(input) || !Array.isArray(input.people)) return input;
  return {
    ...input,
    people: input.people.map((person: unknown) => {
      if (!isObject(person)) return person;
      const missing = ADDED_FIELDS.filter((field) => !(field in person));
      return missing.length === 0
        ? person
        : {
            ...person,
            ...Object.fromEntries(missing.map((field) => [field, ""])),
          };
    }),
  };
}
