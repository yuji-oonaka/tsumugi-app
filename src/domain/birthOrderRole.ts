import { compareBirth, isWesternBirth } from "./birthOrder";
import { getRelatives } from "./relatives";
import type { FamilyData, Person } from "./types";

const ORDER = [..."長次三四五六七八九十"];

/**
 * 「長男」「次女」などの候補を、登録済みの兄弟姉妹から求める。
 * 登録していない兄弟姉妹がいるかもしれないため、候補として示すだけにする。
 * 次のすべてを満たし、順番がはっきりするときだけ返す。
 * - 実の両親が2人とも登録され、両親どちらの子にも、養子や親が1人だけの人がいない
 * - 同じ両親の子全員に、性別（男性か女性）と西暦の生年月日がある
 * @param person 入力中の内容を含む、対象の人物
 */
export function suggestBirthOrderRole(
  { people, relations }: FamilyData,
  person: Person,
): string | null {
  const { parents } = getRelatives(relations, person.id);
  if (parents.length !== 2 || parents.some((p) => p.adopted)) return null;

  const parentIds = new Set(parents.map((p) => p.id));
  const siblings: Person[] = [];
  const childIds = new Set(
    parents.flatMap(({ id }) =>
      getRelatives(relations, id).children.map((child) => child.id),
    ),
  );
  for (const id of childIds) {
    const own = getRelatives(relations, id).parents;
    if (own.length !== 2 || own.some((p) => p.adopted)) return null;
    // もう1人の親が違う子は、数に入れない
    if (!own.every((p) => parentIds.has(p.id))) continue;
    const child = id === person.id ? person : people.find((p) => p.id === id);
    if (!child) return null;
    siblings.push(child);
  }

  const isKnown = ({ gender, birth }: Person) =>
    (gender === "男性" || gender === "女性") && isWesternBirth(birth);
  if (!siblings.every(isKnown)) return null;

  let older = 0;
  for (const sibling of siblings) {
    if (sibling === person || sibling.gender !== person.gender) continue;
    const order = compareBirth(sibling.birth, person.birth);
    if (order === null) return null;
    if (order < 0) older++;
  }
  return older < ORDER.length
    ? `${ORDER[older]}${person.gender === "男性" ? "男" : "女"}`
    : null;
}
