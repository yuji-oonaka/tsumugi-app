import { parseWestern, readWestern, type DateParts } from "./westernDate";

/** 仕様書 4章21「日付の入力」の元号の期間 */
const ERAS = [
  // 明治5年までは旧暦で、月日が西暦とずれるため、換算は6年から
  { name: "明治", base: 1867, first: 6, start: 18730101, end: 19120730 },
  { name: "大正", base: 1911, first: 1, start: 19120730, end: 19261225 },
  { name: "昭和", base: 1925, first: 1, start: 19261225, end: 19890107 },
  { name: "平成", base: 1988, first: 1, start: 19890108, end: 20190430 },
  { name: "令和", base: 2018, first: 1, start: 20190501, end: 99991231 },
] as const;
type Era = (typeof ERAS)[number];
export type EraName = Era["name"];
export const ERA_NAMES = ERAS.map(({ name }) => name);

/** 月日まで西暦に換算できる最初の年（明治6年） */
export const FIRST_CONVERTIBLE_YEAR = 1873;

export const findEra = (name: EraName): Era =>
  ERAS.find((era) => era.name === name)!;

/** 元号の最後の年（昭和なら64）。続いている元号は null */
export const lastEraYear = ({ base, end }: Era) =>
  end === 99991231 ? null : Math.floor(end / 10000) - base;

const toNumber = (year: number, month: number, day: number) =>
  year * 10000 + month * 100 + day;
/** わからない月日を、いちばん早い日か遅い日とみなした値 */
const earliest = ([y, m = 1, d = 1]: DateParts) => toNumber(y, m, d);
const latest = ([y, m = 12, d = 31]: DateParts) => toNumber(y, m, d);

/** その日付が入りうる元号。改元の年は2つになることがある */
export const erasOf = (parts: DateParts): Era[] =>
  ERAS.filter(
    ({ start, end }) => start <= latest(parts) && earliest(parts) <= end,
  );

const monthDay = ([, month, day]: DateParts) =>
  `${month ? `${month}月` : ""}${day ? `${day}日` : ""}`;

export const formatWestern = (parts: DateParts) =>
  `${parts[0]}年${monthDay(parts)}`;

/** 和暦の書き方。改元の年で1つに決まらなければ、すべて返す。換算できない年なら空になる */
export const listWareki = (parts: DateParts): string[] =>
  erasOf(parts).map(({ name, base }) => {
    const year = parts[0] - base;
    return `${name}${year === 1 ? "元" : year}年${monthDay(parts)}`;
  });

/** 詳細に出す日付。西暦の値には和暦を添え、それ以外は書かれたとおりに返す */
export function withWareki(text: string): string {
  const parts = parseWestern(text);
  const wareki = parts ? listWareki(parts) : [];
  return wareki.length > 0 ? `${text}（${wareki.join("・")}）` : text;
}

/**
 * 「時代」の候補にする元号。生まれた年から没年までに重なるものを古い順に返す。
 * 没年がわからなければ、現在か生後100年の早いほうまでとする。存命かどうかの推定には使わない。
 */
export function suggestEras(
  birth: string,
  death: string,
  today: Date,
): EraName[] {
  const from = readWestern(birth);
  if (!from || from[0] < 1868) return [];
  const until = readWestern(death);
  const now = toNumber(
    today.getFullYear(),
    today.getMonth() + 1,
    today.getDate(),
  );
  const last = until
    ? latest(until)
    : Math.min(now, latest([from[0] + 100]));
  const first = earliest(from);
  if (last < first) return [];
  return ERAS.filter(
    ({ name, start, end }) =>
      (name === "明治" ? 18680101 : start) <= last && first <= end,
  ).map(({ name }) => name);
}
