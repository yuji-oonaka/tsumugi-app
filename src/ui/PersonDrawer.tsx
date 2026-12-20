import { useEffect } from "react";
import { getRelatives } from "../domain/relatives";
import type { FamilyData, Person } from "../domain/types";
import { displayName } from "./displayName";
import { Portrait } from "./Portrait";

const FIELDS: { key: keyof Person; label: string }[] = [
  { key: "gender", label: "性別" },
  { key: "birth", label: "生年月日" },
  { key: "era", label: "時代" },
  { key: "job", label: "職業" },
  { key: "trait", label: "個性・特徴" },
  { key: "photoNote", label: "写真メモ" },
];

interface PersonDrawerProps {
  person: Person;
  data: FamilyData;
  isTop: boolean;
  canEdit: boolean;
  onSelect: (id: string) => void;
  onSetTop: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function PersonDrawer({
  person,
  data,
  isTop,
  canEdit,
  onSelect,
  onSetTop,
  onEdit,
  onDelete,
  onClose,
}: PersonDrawerProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // ダイアログを開いているときの Esc は、ダイアログだけを閉じる
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const { parents, children, spouses, siblings } = getRelatives(
    data.relations,
    person.id,
  );
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));
  const groups = [
    { label: "親", links: parents, adoptedLabel: "養親" },
    { label: "配偶者", links: spouses.map((id) => ({ id, adopted: false })) },
    { label: "兄弟姉妹", links: siblings.map((id) => ({ id, adopted: false })) },
    { label: "子", links: children, adoptedLabel: "養子" },
  ].filter((group) => group.links.length > 0);

  return (
    <aside className="drawer" aria-label={`${displayName(person)}の詳細`}>
      <button type="button" className="drawer-close" onClick={onClose}>
        閉じる
      </button>
      <div className="drawer-head">
        <Portrait person={person} />
        <div>
          <h2>{displayName(person)}</h2>
          <p>{person.role}</p>
        </div>
      </div>

      <button type="button" disabled={isTop} onClick={onSetTop}>
        {isTop ? "この人が基準です" : "この人を基準にする"}
      </button>

      <dl>
        {FIELDS.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd className={person[key] ? undefined : "blank"}>
              {person[key] || "未登録"}
            </dd>
          </div>
        ))}
      </dl>

      {groups.map(({ label, links, adoptedLabel }) => (
        <section key={label}>
          <h3>{label}</h3>
          <ul>
            {links.map(({ id, adopted }) => (
              <li key={id}>
                <button
                  type="button"
                  className="link"
                  onClick={() => onSelect(id)}
                >
                  {nameOf(id)}
                </button>
                {adopted && <span className="adopted">{adoptedLabel}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {canEdit && (
        <div className="drawer-edit">
          <button type="button" onClick={onEdit}>
            編集
          </button>
          <button type="button" className="danger" onClick={onDelete}>
            削除
          </button>
        </div>
      )}
    </aside>
  );
}
