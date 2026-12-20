/** 西暦の年・月・日。わからない部分は含めない */
function parseBirth(birth: string): number[] {
  const match = birth
    .normalize("NFKC")
    .trim()
    .match(/^(\d{4})(?:[-/年](\d{1,2})(?:[-/月](\d{1,2})日?|月)?|年)?$/);
  if (!match) return [];
  const parts = match.slice(1).map(Number);
  // 「1960-00-00」のような、不明を0で表した部分も除く
  const unknown = parts.findIndex((part) => !part);
  return unknown < 0 ? parts : parts.slice(0, unknown);
}

/** 西暦の年がわかる書き方かどうか */
export const isWesternBirth = (birth: string) => parseBirth(birth).length > 0;

/**
 * 生年月日の前後を比べる。a が先に生まれていれば負、後なら正の数を返す。
 * 「昭和35年ごろ」のような自由な書き方や、同じ日など、はっきりしないときは null を返す。
 */
export function compareBirth(a: string, b: string): number | null {
  const [partsA, partsB] = [parseBirth(a), parseBirth(b)];
  for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
    if (partsA[i] !== partsB[i]) return partsA[i] - partsB[i];
  }
  return null;
}
