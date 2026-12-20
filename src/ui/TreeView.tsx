import type { Person, RelationType } from "../domain/types";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type TreeLayout,
} from "../layout/computeTreeLayout";
import { Portrait } from "./Portrait";

interface TreeViewProps {
  people: Person[];
  layout: TreeLayout;
  topId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function TreeView({
  people,
  layout,
  topId,
  selectedId,
  onSelect,
}: TreeViewProps) {
  const personById = new Map(people.map((p) => [p.id, p]));
  const { nodes, connectors, width, height } = layout;

  if (nodes.length === 0) {
    return <p className="empty">人物がまだ登録されていません。</p>;
  }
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
          const isTop = id === topId;
          return (
            <button
              key={id}
              type="button"
              className={isTop ? "card top" : "card"}
              style={{ left: x, top: y, width: CARD_WIDTH, height: CARD_HEIGHT }}
              title={person.name}
              aria-pressed={id === selectedId}
              onClick={() => onSelect(id)}
            >
              {isTop && <span className="top-mark">基準</span>}
              <Portrait person={person} />
              <span className="card-name">{person.name || "名前未登録"}</span>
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
