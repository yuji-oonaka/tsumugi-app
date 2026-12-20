import { useEffect, useRef } from "react";
import type { TopRelation } from "../domain/topRelations";
import type { Person, RelationType } from "../domain/types";
import type { ViewMode } from "../domain/viewScope";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type TreeLayout,
} from "../layout/computeTreeLayout";
import { displayName } from "./displayName";
import { Portrait } from "./Portrait";

const TOP_RELATION_LABELS: Record<TopRelation, string> = {
  self: "基準",
  spouse: "配偶者",
  ancestor: "先祖",
  descendant: "子孫",
};

/** 注目しているカードが見えるようにスクロールする。戻り値はカードの登録用 */
function useFollowCards(
  mode: ViewMode,
  topId: string,
  selectedId: string | null,
) {
  const cards = useRef(new Map<string, HTMLElement>());
  const last = useRef<{ mode: ViewMode; topId: string } | null>(null);

  useEffect(() => {
    const previous = last.current;
    last.current = { mode, topId };
    const viewChanged = previous?.mode !== mode || previous.topId !== topId;

    // 基準の人か表示範囲が変わったら、基準の人を中央へ移す。
    // 人物の編集で配置が変わっただけのときは、見ている場所を動かさない
    if (viewChanged) {
      // 配置ごと変わったときは、移動の様子を見せても意味がないためすぐに移す
      const animate =
        previous?.mode === "all" &&
        mode === "all" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      cards.current.get(topId)?.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: animate ? "smooth" : "auto",
      });
    }
    // 詳細を開くと表示が狭くなるため、その人のカードが隠れたときだけ動かす
    if (selectedId !== null && !(viewChanged && selectedId === topId)) {
      cards.current
        .get(selectedId)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [mode, topId, selectedId]);

  return (id: string) => (element: HTMLElement | null) => {
    if (element) cards.current.set(id, element);
    else cards.current.delete(id);
  };
}

interface TreeViewProps {
  people: Person[];
  layout: TreeLayout;
  mode: ViewMode;
  topId: string;
  topRelations: ReadonlyMap<string, TopRelation>;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function TreeView({
  people,
  layout,
  mode,
  topId,
  topRelations,
  selectedId,
  onSelect,
}: TreeViewProps) {
  const personById = new Map(people.map((p) => [p.id, p]));
  const { nodes, connectors, width, height } = layout;
  const registerCard = useFollowCards(mode, topId, selectedId);

  return (
    <main className="tree-scroll">
      <div className="tree" style={{ width, height }}>
        <svg width={width} height={height} aria-hidden="true">
          {connectors.map(({ key, type, path }) => (
            <path key={key} className={`line ${type}`} d={path} />
          ))}
        </svg>
        {nodes.map(({ id, x, y }) => {
          const person = personById.get(id)!;
          const relation = topRelations.get(id);
          return (
            <button
              key={id}
              ref={registerCard(id)}
              type="button"
              className={relation ? `card ${relation}` : "card"}
              style={{ left: x, top: y, width: CARD_WIDTH, height: CARD_HEIGHT }}
              title={displayName(person)}
              aria-pressed={id === selectedId}
              onClick={() => onSelect(id)}
            >
              {relation && (
                <span className="card-mark">
                  {TOP_RELATION_LABELS[relation]}
                </span>
              )}
              <Portrait person={person} />
              <span className="card-name">{displayName(person)}</span>
              <span className="card-role">{person.role}</span>
            </button>
          );
        })}
      </div>
    </main>
  );
}

const LEGEND: { type: RelationType; label: string }[] = [
  { type: "parent_child", label: "実親子" },
  { type: "adopt", label: "養親子" },
  { type: "spouse", label: "配偶" },
  { type: "sibling", label: "兄弟姉妹" },
];

export function TreeLegend({ shown, total }: { shown: number; total: number }) {
  return (
    <footer className="legend">
      {LEGEND.map(({ type, label }) => (
        <span key={type}>
          <svg width="36" height="8" aria-hidden="true">
            <path className={`line ${type}`} d="M0 4H36" />
          </svg>
          {label}
        </span>
      ))}
      <span className="count">
        {total}人中 {shown}人を表示
      </span>
    </footer>
  );
}
