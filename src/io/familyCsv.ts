import { getRelatives } from "../domain/relatives";
import type { FamilyData, Person } from "../domain/types";

const PERSON_COLUMNS: { label: string; value: (person: Person) => string }[] = [
  { label: "名前", value: (p) => p.name },
  { label: "姓", value: (p) => p.familyName },
  { label: "名", value: (p) => p.givenName },
  { label: "旧姓", value: (p) => p.maidenName },
  { label: "続柄・立場のメモ", value: (p) => p.role },
  { label: "性別", value: (p) => p.gender },
  { label: "生年月日", value: (p) => p.birth },
  { label: "存命/没", value: (p) => p.lifeStatus },
  { label: "没年月日", value: (p) => p.death },
  { label: "時代", value: (p) => p.era },
  { label: "職業", value: (p) => p.job },
  { label: "個性・特徴", value: (p) => p.trait },
  { label: "写真メモ", value: (p) => p.photoNote },
  { label: "写真", value: (p) => (p.photoData ? "あり" : "") },
];
const RELATIVE_COLUMNS = ["親", "配偶者", "兄弟姉妹", "子"];

function toCell(value: string): string {
  // 表計算ソフトが数式として実行しないよう、文字として扱わせる。「-」だけなら数式にならない。
  // Excelは全角の記号も数式とみなす。「−」（マイナス記号）や「ー」などの似た記号は、数式にならない
  const text = /^\s*[=+\-@＝＋－＠][^]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * 1人を1行にした一覧を作る。表計算ソフトで見るためのもので、家系図には戻せない。
 * Excelで文字化けしないよう、BOM付きのUTF-8にする。
 */
export function createFamilyCsv({ people, relations }: FamilyData): string {
  const names = new Map(people.map((p) => [p.id, p.name]));
  const join = (ids: string[]) => ids.map((id) => names.get(id)).join("、");
  const joinLinks = (
    links: { id: string; adopted: boolean }[],
    adoptedLabel: string,
  ) =>
    links
      .map(({ id, adopted }) =>
        adopted ? `${names.get(id)}（${adoptedLabel}）` : names.get(id),
      )
      .join("、");

  const rows = people.map((person) => {
    const { parents, spouses, siblings, children } = getRelatives(
      relations,
      person.id,
    );
    return [
      ...PERSON_COLUMNS.map(({ value }) => value(person)),
      joinLinks(parents, "養親"),
      join(spouses),
      join(siblings),
      joinLinks(children, "養子"),
    ];
  });
  const header = [
    ...PERSON_COLUMNS.map(({ label }) => label),
    ...RELATIVE_COLUMNS,
  ];
  return (
    "\uFEFF" +
    [header, ...rows].map((row) => row.map(toCell).join(",") + "\r\n").join("")
  );
}
