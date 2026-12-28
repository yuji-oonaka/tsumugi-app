import { getKinships } from "../domain/kinship";
import { showsDeath } from "../domain/lifeStatus";
import type { FamilyData, Person, Relation } from "../domain/types";
import { displayName } from "./displayName";
import { fieldText, PERSON_FIELDS } from "./personFields";
import { hasPhoto, Portrait } from "./Portrait";
import { RelativeList } from "./RelativeList";

export interface DetailEditActions {
  onEdit: () => void;
  onAddRelation: () => void;
  onEditRelation: (relation: Relation) => void;
}

export interface PersonDetailProps {
  person: Person;
  data: FamilyData;
  /** 中心の人 */
  topId: string;
  /** 編集の操作。渡さなければ、見るだけの詳細になる */
  editActions?: DetailEditActions;
  /** 登録されていない項目を、行ごと隠す */
  hideBlank?: boolean;
  /** カードのダブルクリックでも中心の人を変えられることを示す */
  showsDoubleClickHint?: boolean;
  onSelect: (id: string) => void;
  onSetTop: () => void;
}

/** 1人の詳細。アプリの右パネルと閲覧専用HTMLで共用する */
export function PersonDetail({
  person,
  data,
  topId,
  editActions,
  hideBlank = false,
  showsDoubleClickHint = false,
  onSelect,
  onSetTop,
}: PersonDetailProps) {
  const isTop = person.id === topId;
  const topName = displayName(data.people.find((p) => p.id === topId));
  const kinship = getKinships(data, topId).get(person.id);
  const fields = PERSON_FIELDS.filter(
    ({ key }) =>
      (person[key] || !hideBlank) &&
      // 存命の人に「没年月日: 未登録」と出さない
      (key !== "death" || showsDeath(person)),
  );

  return (
    <>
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
      {showsDoubleClickHint && !isTop && (
        <p className="hint">カードのダブルクリックでも変えられます。</p>
      )}
      {editActions && (
        <div className="drawer-edit">
          <button type="button" onClick={editActions.onEdit}>
            編集
          </button>
          <button type="button" onClick={editActions.onAddRelation}>
            関係を追加
          </button>
        </div>
      )}

      <dl>
        {fields.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd className={person[key] ? undefined : "blank"}>
              {fieldText(person, key) || "未登録"}
            </dd>
          </div>
        ))}
      </dl>

      <RelativeList
        personId={person.id}
        data={data}
        onSelect={onSelect}
        onEditRelation={editActions?.onEditRelation}
      />
    </>
  );
}
