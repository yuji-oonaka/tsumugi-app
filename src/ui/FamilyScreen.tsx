import { useMemo, useState } from "react";
import type { FamilyData } from "../domain/types";
import { selectVisible } from "../domain/viewScope";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import type { Settings } from "../state/settings";
import { PersonDrawer } from "./PersonDrawer";
import { Toolbar } from "./Toolbar";
import { TreeLegend, TreeView } from "./TreeView";

type View = Pick<Settings, "topId" | "mode">;

interface FamilyScreenProps {
  data: FamilyData;
  initialView: View;
  isSample: boolean;
  locked: boolean;
  notice: string | null;
  /** 基準の人か表示範囲が変わったとき。サンプル表示中は渡さない */
  onViewChange?: (view: View) => void;
  onDismissNotice: () => void;
  onOpenSample: () => void;
  onCloseSample: () => void;
  onLock: () => void;
  onUnlock: () => void;
  onChangePassword: () => void;
  onImport: () => void;
}

export function FamilyScreen(props: FamilyScreenProps) {
  const { data, initialView, isSample, locked, notice } = props;
  const [view, setView] = useState<View>(() => ({
    mode: initialView.mode,
    topId: data.people.some((p) => p.id === initialView.topId)
      ? initialView.topId
      : (data.people[0]?.id ?? ""),
  }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { topId, mode } = view;

  const changeView = (patch: Partial<View>) => {
    const next = { ...view, ...patch };
    setView(next);
    props.onViewChange?.(next);
  };
  const visible = useMemo(
    () => selectVisible(data, mode, topId),
    [data, mode, topId],
  );
  const layout = useMemo(() => computeTreeLayout(visible), [visible]);
  const selected = data.people.find((p) => p.id === selectedId);

  return (
    <div className="app">
      <Toolbar
        people={data.people}
        mode={mode}
        topId={topId}
        isSample={isSample}
        locked={locked}
        onModeChange={(value) => changeView({ mode: value })}
        onTopChange={(id) => changeView({ topId: id })}
        onCloseSample={props.onCloseSample}
        onUnlock={props.onUnlock}
        onLock={props.onLock}
        onChangePassword={props.onChangePassword}
        onImport={props.onImport}
      />
      {notice && (
        <div className="notice" role="status">
          <p>{notice}</p>
          <button type="button" onClick={props.onDismissNotice}>
            閉じる
          </button>
        </div>
      )}
      {data.people.length === 0 ? (
        <main className="empty">
          <h2>人物がまだ登録されていません</h2>
          <p>
            {locked
              ? "ロックを解除すると、家系図のJSONファイルを読み込めます。"
              : "上の「JSONを読み込む」から、家系図のファイルを選んでください。"}
          </p>
          <button type="button" onClick={props.onOpenSample}>
            サンプルを見る
          </button>
        </main>
      ) : (
        <div className="workspace">
          <div className="tree-area">
            <TreeView
              people={visible.people}
              layout={layout}
              topId={topId}
              selectedId={selectedId}
              onSelect={setSelectedId}
            />
            <TreeLegend
              shown={visible.people.length}
              total={data.people.length}
            />
          </div>
          {selected && (
            <PersonDrawer
              key={selected.id}
              person={selected}
              data={data}
              isTop={selected.id === topId}
              locked={locked}
              onSelect={setSelectedId}
              onSetTop={() => changeView({ topId: selected.id })}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      )}
    </div>
  );
}
