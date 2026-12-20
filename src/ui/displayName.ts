import type { Person } from "../domain/types";

export function displayName(person: Person | undefined): string {
  return person?.name || "名前未登録";
}
