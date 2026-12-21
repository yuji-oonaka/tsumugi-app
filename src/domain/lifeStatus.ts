import { compareBirth } from "./birthOrder";
import type { Person } from "./types";

type Life = Pick<Person, "lifeStatus" | "death">;

/** 没年月日の欄や行を出すか。区分と食い違う値も、隠さずに見せる */
export const showsDeath = ({ lifeStatus, death }: Life) =>
  lifeStatus === "没" || death.trim() !== "";

/** 区分が「没」ではないのに、没年月日が残っている */
export const hasLeftoverDeath = ({ lifeStatus, death }: Life) =>
  lifeStatus !== "没" && death.trim() !== "";

/** 没年月日が生年月日より明らかに前か。どちらかがはっきりしなければ false */
export function isDeathBeforeBirth({
  birth,
  death,
}: Pick<Person, "birth" | "death">): boolean {
  const order = compareBirth(death, birth);
  return order !== null && order < 0;
}
