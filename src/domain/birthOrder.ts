import { readWestern } from "./westernDate";

/** 西暦の年がわかる書き方かどうか */
export const isWesternBirth = (birth: string) => readWestern(birth) !== null;

/**
 * 生年月日の前後を比べる。a が先に生まれていれば負、後なら正の数を返す。
 * 「昭和35年ごろ」のような自由な書き方や、同じ日など、はっきりしないときは null を返す。
 */
export function compareBirth(a: string, b: string): number | null {
  const [partsA, partsB] = [readWestern(a) ?? [], readWestern(b) ?? []];
  for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
    if (partsA[i] !== partsB[i]) return partsA[i]! - partsB[i]!;
  }
  return null;
}
