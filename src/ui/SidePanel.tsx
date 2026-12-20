import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { usePanelEscape } from "./usePanelEscape";

export type PanelTab = "detail" | "list" | "history";

interface SidePanelProps {
  tabs: {
    id: PanelTab;
    label: string;
    /** 変わったら、中身を先頭から表示し直す */
    contentKey?: string;
    content: ReactNode;
  }[];
  active: PanelTab;
  onChange: (tab: PanelTab) => void;
  onClose: () => void;
}

/** アプリの右パネル。見る・選ぶためだけに使い、入力はダイアログで行う */
export function SidePanel({ tabs, active, onChange, onClose }: SidePanelProps) {
  const tabList = useRef<HTMLDivElement>(null);
  usePanelEscape(onClose);

  const moveByKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const current = tabs.findIndex((tab) => tab.id === active);
    const next = (current + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    tabList.current?.querySelectorAll("button")[next].focus();
  };

  return (
    <aside className="drawer side-panel" aria-label="詳細と一覧">
      <div className="panel-head">
        <div
          ref={tabList}
          className="segmented"
          role="tablist"
          onKeyDown={moveByKey}
        >
          {tabs.map(({ id, label }) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={id === active}
              aria-controls={`panel-${id}`}
              tabIndex={id === active ? 0 : -1}
              onClick={() => onChange(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose}>
          閉じる
        </button>
      </div>
      {/* 検索の言葉と見ていた位置を保つため、選んでいないタブも隠すだけにする */}
      {tabs.map(({ id, contentKey, content }) => (
        <div
          key={`${id}-${contentKey ?? ""}`}
          id={`panel-${id}`}
          className="tab-panel"
          role="tabpanel"
          aria-labelledby={`tab-${id}`}
          hidden={id !== active}
        >
          {content}
        </div>
      ))}
    </aside>
  );
}
