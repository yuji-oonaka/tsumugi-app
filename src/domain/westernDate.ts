/** 西暦の年・月・日。わからない月日は含めない */
export type DateParts = readonly [year: number, month?: number, day?: number];

/** 西暦の書き方なら、書かれている数字を返す。不明を表す0や、存在しない日付も含む */
function matchWestern(text: string): number[] | null {
  const match = text
    .normalize("NFKC")
    .trim()
    .match(/^(\d{4})(?:[-/年](\d{1,2})(?:[-/月](\d{1,2})日?|月)?|年)?$/);
  return (
    match &&
    match
      .slice(1)
      .filter((part) => part !== undefined)
      .map(Number)
  );
}

/** 西暦の日付を、わかるところまで読み取る。「1960-00-00」の0は不明とみなす */
export function readWestern(text: string): DateParts | null {
  const parts = matchWestern(text);
  if (!parts) return null;
  const unknown = parts.findIndex((part) => !part);
  const known = unknown < 0 ? parts : parts.slice(0, unknown);
  return known.length > 0 ? (known as unknown as DateParts) : null;
}

/** 実際にある日付か */
export function isRealDate([year, month, day]: DateParts): boolean {
  if (year < 1) return false;
  if (month === undefined) return true;
  if (month < 1 || month > 12) return false;
  if (day === undefined) return true;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= days[month - 1];
}

/** 実際にある西暦の日付だけを、正確に読み取る */
export function parseWestern(text: string): DateParts | null {
  const parts = matchWestern(text) as DateParts | null;
  return parts && isRealDate(parts) ? parts : null;
}

/** 保存する形（1960、1960-06、1960-06-15）にする */
export const toWesternText = ([year, ...rest]: DateParts) =>
  [
    String(year).padStart(4, "0"),
    ...rest
      .filter((part) => part !== undefined)
      .map((part) => String(part).padStart(2, "0")),
  ].join("-");
