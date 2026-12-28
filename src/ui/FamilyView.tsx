import { useMemo } from "react";
import { getFocusNeighbors } from "../domain/focusNeighbors";
import { getKinships } from "../domain/kinship";
import type { FamilyData } from "../domain/types";
import { selectVisible, type ViewMode } from "../domain/viewScope";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import { displayName } from "./displayName";
import { RelativeChips } from "./RelativeChips";
import { TreeLegend, TreeView, type CardActions } from "./TreeView";

interface FamilyViewProps {
  data: FamilyData;
  mode: ViewMode;
  topId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSetTop: (id: string) => void;
  cardActions?: CardActions;
  zoomable?: boolean;
}

/** 家系図と、その上下のチップ・凡例。アプリと閲覧専用HTMLで共用する */
export function FamilyView({
  data,
  mode,
  topId,
  selectedId,
  onSelect,
  onSetTop,
  cardActions,
  zoomable,
}: FamilyViewProps) {
  const visible = useMemo(
    () => selectVisible(data, mode, topId),
    [data, mode, topId],
  );
  const layout = useMemo(() => computeTreeLayout(visible), [visible]);
  const neighbors = useMemo(
    () => (mode === "focus" ? getFocusNeighbors(data.relations, topId) : null),
    [data, mode, topId],
  );
  const kinships = useMemo(() => getKinships(data, topId), [data, topId]);
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));
  /** 「父」「兄」など。見出しと同じで添える意味がなければ付けない */
  const kinshipNote = (id: string, heading: string) => {
    const label = kinships.get(id)?.label;
    return label === heading ? undefined : label;
  };

  return (
    <div className="tree-area">
      {neighbors && (
        <RelativeChips
          groups={[
            {
              label: "親",
              items: neighbors.parents.map(({ id }) => ({
                id,
                name: nameOf(id),
                note: kinshipNote(id, "親"),
              })),
            },
            {
              label: "兄弟姉妹",
              items: neighbors.siblings.map((id) => ({
                id,
                name: nameOf(id),
                note: kinshipNote(id, "兄弟姉妹"),
              })),
            },
          ]}
          onSelect={onSetTop}
        />
      )}
      <TreeView
        people={visible.people}
        layout={layout}
        mode={mode}
        topId={topId}
        kinships={kinships}
        selectedId={selectedId}
        onSelect={onSelect}
        onSetTop={(id) => {
          if (id !== topId) onSetTop(id);
        }}
        cardActions={cardActions}
        zoomable={zoomable}
      />
      {neighbors && (
        <RelativeChips
          groups={[
            {
              label: "孫",
              items: neighbors.grandchildren.map(({ id, viaIds }) => ({
                id,
                name: nameOf(id),
                note: `${viaIds.map(nameOf).join("・")}の子`,
              })),
            },
          ]}
          onSelect={onSetTop}
        />
      )}
      <TreeLegend shown={visible.people.length} total={data.people.length} />
    </div>
  );
}
