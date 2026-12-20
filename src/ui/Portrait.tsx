import type { Person } from "../domain/types";

/** 写真。未登録なら名前（姓名の区切りがあれば名）の1文字目で代用する */
export function Portrait({ person }: { person: Person }) {
  if (person.photoData.startsWith("data:image/")) {
    return <img className="portrait" src={person.photoData} alt="" />;
  }
  const givenName = person.name.trim().split(/\s+/).pop() ?? "";
  return (
    <span className="portrait" aria-hidden="true">
      {[...givenName][0] ?? "？"}
    </span>
  );
}
