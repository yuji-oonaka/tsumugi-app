import { useEffect } from "react";
import { getKinships } from "../domain/kinship";
import type { FamilyData, Person, Relation } from "../domain/types";
import { displayName } from "./displayName";
import { PERSON_FIELDS } from "./personFields";
import { hasPhoto, Portrait } from "./Portrait";
import { RelativeList } from "./RelativeList";

interface EditActions {
  onEdit: () => void;
  onDelete: () => void;
  onAddRelation: () => void;
  onEditRelation: (relation: Relation) => void;
}

interface PersonDrawerProps {
  person: Person;
  data: FamilyData;
  /** 中心の人 */
  topId: string;
  /** 編集の操作。渡さなければ、見るだけの詳細になる */
  editActions?: EditActions;
  /** 登録されていない項目を、行ごと隠す */
  hideBlank?: boolean;
  onSelect: (id: string) => void;
  onSetTop: () => void;
  onClose: () => void;
}

export function PersonDrawer({
  person,
  data,
  topId,
  editActions,
  hideBlank = false,
  onSelect,
  onSetTop,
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

  const isTop = person.id === topId;
  const topName = displayName(data.people.find((p) => p.id === topId));
  const kinship = getKinships(data, topId).get(person.id);

  return (
    <aside className="drawer" aria-label={`${displayName(person)}の詳細`}>
      <button type="button" className="drawer-close" onClick={onClose}>
        閉じる
      </button>
      <div className={hasPhoto(person) ? "drawer-head photo" : "drawer-head"}>
        <Portrait person={person} />
        <div>
          <h2>{displayName(person)}</h2>
          {kinship && (
            <p>{isTop ? "本人" : `${topName}から見て: ${kinship.label}`}</p>
          )}
        </div>
      </div>

      <button type="button" disabled={isTop} onClick={onSetTop}>
        {isTop ? "この人が中心です" : "この人を中心にする"}
      </button>

      <dl>
        {PERSON_FIELDS.filter(({ key }) => person[key] || !hideBlank).map(
          ({ key, label }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd className={person[key] ? undefined : "blank"}>
                {person[key] || "未登録"}
              </dd>
            </div>
          ),
        )}
      </dl>

      <RelativeList
        personId={person.id}
        data={data}
        onSelect={onSelect}
        onEditRelation={editActions?.onEditRelation}
      />

      {editActions && (
        <div className="drawer-edit">
          <button type="button" onClick={editActions.onAddRelation}>
            関係を追加
          </button>
          <button type="button" onClick={editActions.onEdit}>
            人物を編集
          </button>
          <button
            type="button"
            className="danger"
            onClick={editActions.onDelete}
          >
            人物を削除
          </button>
        </div>
      )}
    </aside>
  );
}
