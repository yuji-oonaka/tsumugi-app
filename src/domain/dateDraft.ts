import {
  ERA_NAMES,
  erasOf,
  findEra,
  FIRST_CONVERTIBLE_YEAR,
  formatWestern,
  lastEraYear,
  listWareki,
  type EraName,
} from "./wareki";
import {
  isRealDate,
  parseWestern,
  toWesternText,
  type DateParts,
} from "./westernDate";

export const CALENDARS = ["西暦", ...ERA_NAMES] as const;
export type Calendar = "西暦" | EraName;

/** 年月日で入力中の日付。月日は、わからなければ空 */
export interface DateDraft {
  calendar: Calendar;
  year: string;
  month: string;
  day: string;
  /**
   * 西暦から元号に切り替えたときの、元の西暦の年。
   * 矢印キーで元号を順に選んでも、年が変わらないようにする
   */
  westernYear?: number;
}

export type DatePart = "year" | "month" | "day";

export interface DraftResult {
  /** 保存する値。error があるときは、入力中の内容を表す文字 */
  value: string;
  /** 保存できない理由 */
  error?: string;
  /** error を直す欄 */
  errorPart?: DatePart;
  /** 保存はできるが、知らせること */
  notice?: string;
  /** 西暦と和暦の両方で示した結果 */
  preview?: string;
}

export const EMPTY_DRAFT: DateDraft = {
  calendar: "西暦",
  year: "",
  month: "",
  day: "",
};

/** 「元年」「１」「35年」などの年を数にする。読めなければ null */
function readYear(text: string): number | null {
  const year = text.normalize("NFKC").trim().replace(/年$/, "");
  if (year === "元") return 1;
  return /^\d{1,4}$/.test(year) ? Number(year) : null;
}

/** テンキーで打てる区切り。かな入力では「ー」「。」「・」になる */
const SEPARATORS = /[-/.ー−。・]+$/;

/** 続きを打つ余地がなく、次の欄へ移ってよいか */
function isPartComplete({ calendar }: DateDraft, part: DatePart, text: string) {
  if (part === "day") return false;
  if (part === "month") {
    // 「1」は、10〜12月の途中かもしれない
    return /^(\d{2}|[2-9])$/.test(text) && Number(text) >= 1 && Number(text) <= 12;
  }
  // 元号の1桁は、5年か50年台かわからない。1872年までは、月日を入れられない
  return calendar === "西暦"
    ? /^\d{4}$/.test(text) && Number(text) >= FIRST_CONVERTIBLE_YEAR
    : /^\d{2}$/.test(text);
}

/**
 * 年・月・日の欄に入力された文字を反映する。全角の数字は半角に直す。
 * advance は、末尾に打ち足したときに、次の欄へ移ってよいか
 */
export function enterPart(
  draft: DateDraft,
  part: DatePart,
  typed: string,
): { draft: DateDraft; advance: boolean } {
  const normalized = typed.normalize("NFKC").trim();
  const text = normalized.replace(SEPARATORS, "");
  // 「1955/」のように、自動で移った後に打った区切りで、移った先の数字を消さない
  if (normalized && !text) return { draft, advance: false };
  const separated = text !== normalized && part !== "day";
  const next = { ...draft, [part]: text };
  if (part === "year") next.westernYear = undefined;
  return { draft: next, advance: separated || isPartComplete(draft, part, text) };
}

/** 年の欄に出す例。その元号にある年にする */
export function exampleYear(calendar: Calendar): string {
  if (calendar === "西暦") return "1955";
  return (lastEraYear(findEra(calendar)) ?? 0) >= 30 ? "30" : "5";
}

const toParts = (year: number, { month, day }: DateDraft): DateParts =>
  !month
    ? [year]
    : !day
      ? [year, Number(month)]
      : [year, Number(month), Number(day)];

/** 月か日の数字として読めるか */
const isInRange = (text: string, last: number) =>
  /^\d{1,2}$/.test(text) && Number(text) >= 1 && Number(text) <= last;

function draftText({ calendar, year, month, day }: DateDraft): string {
  const typed = year.normalize("NFKC").trim().replace(/年$/, "");
  return [
    calendar === "西暦" || !typed ? "" : calendar,
    typed && `${typed}年`,
    month && `${month}月`,
    day && `${day}日`,
  ].join("");
}

/** 入力中の日付を調べ、保存する値にする */
export function readDraft(draft: DateDraft): DraftResult {
  const { calendar, month, day } = draft;
  const value = draftText(draft);
  if (!value) return { value };
  const fail = (
    error: string,
    errorPart: DatePart = "year",
  ): DraftResult => ({ value, error, errorPart });

  if (!draft.year.trim()) return fail("年を入力してください。");
  const typed = readYear(draft.year);
  if (typed === null || typed === 0) {
    return fail("年は数字で入力してください。");
  }
  let year = typed;
  if (calendar === "西暦") {
    if (typed < 1000) return fail("西暦は4桁で入力してください。");
    if (typed < FIRST_CONVERTIBLE_YEAR && (month || day)) {
      return fail(
        "1872年（明治5年）までは旧暦のため、ここに入力できるのは年だけです。月日は「自由に書く」で入力してください。",
        month ? "month" : "day",
      );
    }
  } else {
    const era = findEra(calendar);
    const last = lastEraYear(era);
    if (last !== null && typed > last) {
      return fail(`${calendar}は${last}年までです。`);
    }
    if (typed > 99) return fail("元号の年を確かめてください。");
    if (typed < era.first) {
      return fail(
        "明治5年までは旧暦で、西暦に直せません。「自由に書く」で入力してください。",
      );
    }
    year = era.base + typed;
  }

  if (month && !isInRange(month, 12)) {
    return fail("月は1〜12の数字で入力してください。", "month");
  }
  if (day && !isInRange(day, 31)) {
    return fail("日は1〜31の数字で入力してください。", "day");
  }
  if (day && !month) {
    return fail("日を入れるときは、月も入力してください。", "month");
  }
  const parts = toParts(year, draft);
  if (!isRealDate(parts)) {
    return fail(`${formatWestern(parts)}は、カレンダーにない日付です。`, "day");
  }
  const saved = toWesternText(parts);
  const wareki = listWareki(parts).join("・");
  const inEra =
    calendar === "西暦" || erasOf(parts).some(({ name }) => name === calendar);
  return {
    value: saved,
    preview: wareki
      ? `${formatWestern(parts)}（${wareki}）`
      : formatWestern(parts),
    notice: inEra
      ? undefined
      : `${value}は、正しくは${wareki}です。このまま保存でき、${saved} と記録します。`,
  };
}

/** 西暦と元号を切り替える。西暦の年がわかれば換算し、元号の年を入力したときは数字を変えない */
export function changeCalendar(draft: DateDraft, next: Calendar): DateDraft {
  const { calendar } = draft;
  if (next === calendar) return draft;
  const typed = readYear(draft.year);

  if (calendar !== "西暦" && next === "西暦") {
    const { base, end } = findEra(calendar);
    const western =
      draft.westernYear ??
      (typed && base + typed <= Math.floor(end / 10000) ? base + typed : null);
    return {
      ...draft,
      calendar: next,
      year: western === null ? draft.year : String(western),
      westernYear: undefined,
    };
  }

  const known =
    calendar === "西暦" && typed && typed >= 1000 ? typed : draft.westernYear;
  if (known === undefined || next === "西暦") {
    return { ...draft, calendar: next };
  }
  const era = findEra(next);
  const year = known - era.base;
  const last = lastEraYear(era);
  const fits = year >= 1 && (last === null || year <= last);
  return {
    ...draft,
    calendar: next,
    // その元号にない年なら、西暦のまま残して知らせる
    year: !fits ? String(known) : year === 1 ? "元" : String(year),
    westernYear: known,
  };
}

const draftOf = (
  calendar: Calendar,
  year: string,
  month?: number,
  day?: number,
): DateDraft => ({
  calendar,
  year,
  month: month ? String(month) : "",
  day: day ? String(day) : "",
});

/** 登録済みの値を年月日の欄で開く。表せない書き方なら null（自由入力で開く） */
export function openDraft(value: string): DateDraft | null {
  if (!value.trim()) return EMPTY_DRAFT;
  const parts = parseWestern(value);
  if (!parts) return null;
  const draft = draftOf("西暦", toWesternText([parts[0]]), parts[1], parts[2]);
  return readDraft(draft).error ? null : draft;
}

/** 「昭和35年6月15日」のような、換算できる和暦を読み取る。「ごろ」などが付けば null */
export function parseWareki(text: string): DateDraft | null {
  const match = text
    .normalize("NFKC")
    .replace(/\s/g, "")
    .match(
      /^(明治|大正|昭和|平成|令和)(元|\d{1,2})年(?:(\d{1,2})月(?:(\d{1,2})日)?)?$/,
    );
  if (!match) return null;
  const [, era, year, month, day] = match;
  if (Number(month) === 0 || Number(day) === 0) return null;
  const draft = draftOf(era as EraName, year, Number(month), Number(day));
  return readDraft(draft).error ? null : draft;
}

/** 自由入力の和暦を直した西暦の値。月日が元号の期間から外れるなど、正確でなければ null */
export function convertWareki(text: string): string | null {
  const draft = parseWareki(text);
  if (!draft) return null;
  const { value, notice } = readDraft(draft);
  return notice ? null : value;
}
