import { namePartsOf } from "../domain/personName";
import type { Person } from "../domain/types";

export function hasPhoto(person: Person): boolean {
  return person.photoData.startsWith("data:image/");
}

/** 写真。未登録なら名の1文字目で代用する。姓と名がわからなければ、名前の最後の区切りを使う */
export function Portrait({ person }: { person: Person }) {
  if (hasPhoto(person)) {
    return <img className="portrait" src={person.photoData} alt="" />;
  }
  const givenName =
    namePartsOf(person)?.givenName.trim() ||
    (person.name.trim().split(/\s+/).pop() ?? "");
  return (
    <span className="portrait" aria-hidden="true">
      {[...givenName][0] ?? "？"}
    </span>
  );
}
