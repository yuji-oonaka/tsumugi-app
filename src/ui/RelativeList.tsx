import { findRelations, type RelativeRole } from "../domain/editRelations";
import { getRelatives } from "../domain/relatives";
import type { FamilyData, Relation } from "../domain/types";
import { displayName } from "./displayName";
import { RELATION_TYPE_LABELS, RELATIVE_ROLE_LABELS } from "./relationLabels";

interface RelativeListProps {
  personId: string;
  data: FamilyData;
  onSelect: (id: string) => void;
  /** 渡さなければ、見るだけの一覧になる */
  onEditRelation?: (relation: Relation) => void;
}

/** 詳細ドロワーの、親・配偶者・兄弟姉妹・子の一覧 */
export function RelativeList({
  personId,
  data,
  onSelect,
  onEditRelation,
}: RelativeListProps) {
  const { parents, children, spouses, siblings } = getRelatives(
    data.relations,
    personId,
  );
  const groups: { role: RelativeRole; ids: string[] }[] = [
    { role: "parent", ids: parents.map((p) => p.id) },
    { role: "spouse", ids: spouses },
    { role: "sibling", ids: siblings },
    { role: "child", ids: children.map((c) => c.id) },
  ];
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));

  return groups
    .filter(({ ids }) => ids.length > 0)
    .map(({ role, ids }) => (
      <section key={role}>
        <h3>{RELATIVE_ROLE_LABELS[role]}</h3>
        <ul>
          {ids.map((id) => {
            const records = findRelations(data.relations, personId, role, id);
            return (
              <li key={id} className="relative">
                <button
                  type="button"
                  className="link"
                  onClick={() => onSelect(id)}
                >
                  {nameOf(id)}
                </button>
                {records.map((record) => (
                  <div key={record.id} className="relation-record">
                    <span>
                      {[
                        // 同じ2人に複数の関係があるときは、どれかわかるようにする
                        (record.type === "adopt" || records.length > 1) &&
                          RELATION_TYPE_LABELS[record.type],
                        record.note,
                      ]
                        .filter(Boolean)
                        .join("　")}
                    </span>
                    {onEditRelation && (
                      <button
                        type="button"
                        className="link"
                        aria-label={`「${nameOf(id)}」との関係を編集`}
                        onClick={() => onEditRelation(record)}
                      >
                        関係を編集
                      </button>
                    )}
                  </div>
                ))}
                {records.length === 0 && (
                  <div className="relation-record">
                    <span>親が同じ</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    ));
}
