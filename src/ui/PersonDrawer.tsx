import { useEffect } from "react";
import type { FamilyData, Person, Relation } from "../domain/types";
import { displayName } from "./displayName";
import { hasPhoto, Portrait } from "./Portrait";
import { RelativeList } from "./RelativeList";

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
  onAddRelation: () => void;
  onEditRelation: (relation: Relation) => void;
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
  onAddRelation,
  onEditRelation,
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

  return (
    <aside className="drawer" aria-label={`${displayName(person)}の詳細`}>
      <button type="button" className="drawer-close" onClick={onClose}>
        閉じる
      </button>
      <div className={hasPhoto(person) ? "drawer-head photo" : "drawer-head"}>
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

      <RelativeList
        personId={person.id}
        data={data}
        canEdit={canEdit}
        onSelect={onSelect}
        onEditRelation={onEditRelation}
      />

      {canEdit && (
        <div className="drawer-edit">
          <button type="button" onClick={onAddRelation}>
            関係を追加
          </button>
          <button type="button" onClick={onEdit}>
            人物を編集
          </button>
          <button type="button" className="danger" onClick={onDelete}>
            人物を削除
          </button>
        </div>
      )}
    </aside>
  );
}
