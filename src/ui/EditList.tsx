import { useMemo, useState } from "react";
import { getKinships } from "../domain/kinship";
import { isParentLine } from "../domain/parentGraph";
import { matchesQuery } from "../domain/search";
import type { FamilyData, Person, Relation } from "../domain/types";
import { selectVisible, type ViewMode } from "../domain/viewScope";
import { displayName } from "./displayName";
import { RELATION_TYPE_LABELS } from "./relationLabels";

interface EditListProps {
  data: FamilyData;
  mode: ViewMode;
  topId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** 渡さなければ、見るだけの一覧になる */
  editActions?: {
    onEditPerson: (person: Person) => void;
    onEditRelation: (relation: Relation) => void;
  };
}

/** 人物と関係を探して、詳細や編集を開くための一覧 */
export function EditList({
  data,
  mode,
  topId,
  selectedId,
  onSelect,
  editActions,
}: EditListProps) {
  const [kind, setKind] = useState<"people" | "relations">("people");
  const [query, setQuery] = useState("");
  const kinships = useMemo(() => getKinships(data, topId), [data, topId]);
  const visibleIds = useMemo(
    () => new Set(selectVisible(data, mode, topId).people.map((p) => p.id)),
    [data, mode, topId],
  );
  const names = useMemo(
    () => new Map(data.people.map((p) => [p.id, displayName(p)])),
    [data],
  );
  const nameOf = (id: string) => names.get(id) ?? displayName(undefined);

  const people = data.people.filter((p) =>
    matchesQuery([displayName(p), p.maidenName], query),
  );
  const relations = data.relations.filter((r) =>
    matchesQuery([nameOf(r.fromId), nameOf(r.toId), r.note], query),
  );
  const count = kind === "people" ? people.length : relations.length;

  const nameLink = (id: string) => (
    <button
      type="button"
      className="link"
      aria-current={id === selectedId || undefined}
      onClick={() => onSelect(id)}
    >
      {nameOf(id)}
    </button>
  );

  return (
    <>
      <div className="segmented" role="group" aria-label="一覧の種類">
        <button
          type="button"
          aria-pressed={kind === "people"}
          onClick={() => setKind("people")}
        >
          人物 {data.people.length}
        </button>
        <button
          type="button"
          aria-pressed={kind === "relations"}
          onClick={() => setKind("relations")}
        >
          関係 {data.relations.length}
        </button>
      </div>
      <label className="field">
        {kind === "people" ? "名前か旧姓で探す" : "名前かメモで探す"}
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </label>
      {count === 0 && (
        <p className="hint" role="status">
          {query.trim() ? "見つかりませんでした。" : "まだ登録されていません。"}
        </p>
      )}
      <ul className="edit-list">
        {kind === "people" &&
          people.map((person) => (
            <li key={person.id}>
              <div>
                {nameLink(person.id)}
                <small>
                  {[
                    kinships.get(person.id)?.label,
                    !visibleIds.has(person.id) && "表示範囲外",
                    // 名前だけでは一致しないときは、見つかった理由を示す
                    !matchesQuery([displayName(person)], query) &&
                      `旧姓 ${person.maidenName}`,
                  ]
                    .filter(Boolean)
                    .join("・")}
                </small>
              </div>
              {editActions && (
                <button
                  type="button"
                  aria-label={`一覧の「${displayName(person)}」を編集`}
                  onClick={() => editActions.onEditPerson(person)}
                >
                  編集
                </button>
              )}
            </li>
          ))}
        {kind === "relations" &&
          relations.map((relation) => {
            const { id, type, fromId, toId, note } = relation;
            const isParent = isParentLine(relation);
            return (
              <li key={id}>
                <div>
                  {nameLink(fromId)}
                  {isParent && "（親）"} ― {nameLink(toId)}
                  {isParent && "（子）"}
                  <small>
                    {[RELATION_TYPE_LABELS[type], note]
                      .filter(Boolean)
                      .join("　")}
                  </small>
                </div>
                {editActions && (
                  <button
                    type="button"
                    aria-label={`「${nameOf(fromId)}」と「${nameOf(toId)}」の関係（${RELATION_TYPE_LABELS[type]}）を編集`}
                    onClick={() => editActions.onEditRelation(relation)}
                  >
                    編集
                  </button>
                )}
              </li>
            );
          })}
      </ul>
      {kind === "relations" && (
        <p className="hint">
          親が同じ兄弟姉妹は、自動でつながるため、ここには出ません。
        </p>
      )}
    </>
  );
}
