import { useMemo, useState } from "react";
import type { FamilyData } from "../domain/types";
import type { ValidationIssue } from "../domain/validateFamilyData";
import { selectVisible, type ViewMode } from "../domain/viewScope";
import { loadSample } from "../io/loadSample";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import { useLock } from "../state/useLock";
import { ChangePasswordDialog, UnlockDialog } from "./LockDialogs";
import { PersonDrawer } from "./PersonDrawer";
import { Toolbar } from "./Toolbar";
import { TreeLegend, TreeView } from "./TreeView";

const loaded = loadSample();

export default function App() {
  return loaded.ok ? (
    <FamilyScreen data={loaded.data} />
  ) : (
    <IssueList issues={loaded.issues} />
  );
}

function FamilyScreen({ data }: { data: FamilyData }) {
  const lock = useLock();
  const [mode, setMode] = useState<ViewMode>("all");
  const [topId, setTopId] = useState(data.people[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"unlock" | "changePassword" | null>(
    null,
  );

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
        locked={lock.locked}
        onModeChange={setMode}
        onTopChange={setTopId}
        onUnlock={() => setDialog("unlock")}
        onLock={lock.lock}
        onChangePassword={() => setDialog("changePassword")}
      />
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
            locked={lock.locked}
            onSelect={setSelectedId}
            onSetTop={() => setTopId(selected.id)}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>
      {dialog === "unlock" && (
        <UnlockDialog
          usesInitialPassword={lock.usesInitialPassword}
          onUnlock={lock.unlock}
          onUnlocked={() =>
            setDialog(lock.usesInitialPassword ? "changePassword" : null)
          }
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "changePassword" && (
        <ChangePasswordDialog
          usesInitialPassword={lock.usesInitialPassword}
          onChange={lock.changePassword}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function IssueList({ issues }: { issues: ValidationIssue[] }) {
  return (
    <main className="issues">
      <h1>データを読み込めませんでした</h1>
      <ul>
        {issues.map((issue, i) => (
          <li key={i}>
            <code>{issue.path}</code> {issue.message}
            <br />
            {issue.fix}
          </li>
        ))}
      </ul>
    </main>
  );
}
