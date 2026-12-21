import { withoutSpaces } from "./personName";
import {
  listOriginals,
  listPublicTexts,
  type PublicFamily,
  type PublishSettings,
} from "./publicFamily";
import type { FamilyData } from "./types";

/** 没したことや、その時期が推測できる語 */
const DEATH_WORDS = [
  "享年",
  "没年",
  "逝去",
  "他界",
  "故人",
  "死別",
  "亡くな",
  "命日",
  "戒名",
  "遺影",
];

export interface DeathHint {
  /** 見つかった語か、含めない没年月日 */
  word: string;
  /** その語が出てくる場所 */
  place: string;
}

const compact = (text: string) => withoutSpaces(text.normalize("NFKC"));

/** 時代の「昭和」などと区別できないため、数字を含む没年月日だけを探す */
const hasNumber = (text: string) => /[\d〇一二三四五六七八九十元]/.test(text);

/**
 * 存命・没の区分か没年月日を含めないとき、公開する文章から没したことや時期が推測できないかを調べる。
 * 区分だけを含める場合も、「享年80」と生年月日から没年がわかるため調べる。
 * 「昭和〜平成」や、書き方の違う日付は見つけられない。
 */
export function findDeathHints(
  data: FamilyData,
  publish: PublishSettings,
  family: PublicFamily,
): DeathHint[] {
  const showsDeath = publish.fields.includes("death");
  if (showsDeath && publish.fields.includes("lifeStatus")) return [];

  const originals = listOriginals(data, publish);
  /** 公開するデータでのIDごとの、含めない没年月日 */
  const hiddenDeaths = new Map(
    family.people.map(({ id }, index) => [
      id,
      showsDeath ? "" : originals[index].death.trim(),
    ]),
  );
  const search = (
    { place, text }: { place: string; text: string },
    ids: string[],
  ): DeathHint[] => {
    const target = compact(text);
    const deaths = ids
      .map((id) => hiddenDeaths.get(id) ?? "")
      .filter((death) => hasNumber(compact(death)));
    return [...new Set([...DEATH_WORDS, ...deaths])]
      .filter((word) => target.includes(compact(word)))
      .map((word) => ({ word, place }));
  };

  const { details, notes } = listPublicTexts({
    ...family,
    // 選んで含めた没年月日の欄は、知らせる必要がない
    people: family.people.map((p) => ({ ...p, death: "" })),
  });
  return [
    ...details.flatMap((detail, i) => search(detail, [family.people[i].id])),
    ...notes.flatMap((note, i) => {
      const { fromId, toId } = family.relations[i];
      return search(note, [fromId, toId]);
    }),
  ];
}
