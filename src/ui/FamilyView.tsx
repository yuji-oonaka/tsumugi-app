import { useMemo } from "react";
import { getFocusNeighbors } from "../domain/focusNeighbors";
import { getTopRelations } from "../domain/topRelations";
import type { FamilyData } from "../domain/types";
import { selectVisible, type ViewMode } from "../domain/viewScope";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import { displayName } from "./displayName";
import { RelativeChips } from "./RelativeChips";
import { TreeLegend, TreeView } from "./TreeView";

interface FamilyViewProps {
  data: FamilyData;
  mode: ViewMode;
  topId: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSetTop: (id: string) => void;
}

/** 家系図と、その上下のチップ・凡例。アプリと閲覧専用HTMLで共用する */
export function FamilyView({
  data,
  mode,
  topId,
  selectedId,
  onSelect,
  onSetTop,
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
  const topRelations = useMemo(
    () => getTopRelations(data.relations, topId),
    [data, topId],
  );
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));

  return (
    <div className="tree-area">
      {neighbors && (
        <RelativeChips
          groups={[
            {
              label: "親",
              items: neighbors.parents.map(({ id, adopted }) => ({
                id,
                name: nameOf(id),
                note: adopted ? "養親" : undefined,
              })),
            },
            {
              label: "兄弟姉妹",
              items: neighbors.siblings.map((id) => ({
                id,
                name: nameOf(id),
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
        topRelations={topRelations}
        selectedId={selectedId}
        onSelect={onSelect}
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
