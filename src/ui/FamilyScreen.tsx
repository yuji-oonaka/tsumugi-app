import { useState } from "react";
import {
  addPerson,
  createPerson,
  removePerson,
  updatePerson,
} from "../domain/editPeople";
import type { FamilyData, Person, Relation } from "../domain/types";
import type { Step } from "../state/familyStore";
import type { Settings } from "../state/settings";
import { displayName } from "./displayName";
import { DeletePersonDialog } from "./EditDialogs";
import { EditList } from "./EditList";
import { FamilyView } from "./FamilyView";
import { HistoryList } from "./HistoryList";
import { PersonDetail } from "./PersonDetail";
import { PersonDialog } from "./PersonDialog";
import {
  AddRelationDialog,
  EditRelationDialog,
  type ApplyChange,
} from "./RelationDialogs";
import { SidePanel, type PanelTab } from "./SidePanel";
import { Toolbar } from "./Toolbar";
import { useUndoShortcut } from "./useUndoShortcut";

type View = Pick<Settings, "topId" | "mode">;

interface FamilyScreenProps {
  data: FamilyData;
  initialView: View;
  isSample: boolean;
  locked: boolean;
  notice: string | null;
  /** 元に戻せる操作。最後が直近 */
  history: readonly Step[];
  /** 次にやり直す操作の名前。なければ null */
  redoLabel: string | null;
  /** 直近に保存した内容の説明 */
  message: string;
  /** 中心の人か表示範囲が変わったとき。サンプル表示中は渡さない */
  onViewChange?: (view: View) => void;
  onDismissNotice: () => void;
  onOpenSample: () => void;
  onCloseSample: () => void;
  onLock: () => void;
  onUnlock: () => void;
  onChangePassword: () => void;
  onNewFamily: () => void;
  onImport: () => void;
  onExport: (kind: "json" | "csv") => void;
  /** 今の中心の人を渡す */
  onExportHtml: (topId: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onShowLicenses: () => void;
  onApply: ApplyChange;
}

export function FamilyScreen(props: FamilyScreenProps) {
  const { data, isSample, locked, notice, history, redoLabel } = props;
  const [view, setView] = useState<View>({
    topId: props.initialView.topId,
    mode: props.initialView.mode,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** 右パネルで開いているタブ。閉じていれば null */
  const [openTab, setOpenTab] = useState<PanelTab | null>(null);
  const [editing, setEditing] = useState<{
    person: Person;
    isNew: boolean;
  } | null>(null);
  const [deleting, setDeleting] = useState<Person | null>(null);
  const [relating, setRelating] = useState<Person | null>(null);
  const [editingRelation, setEditingRelation] = useState<Relation | null>(null);

  const { mode } = view;
  // 中心の人が削除されたら先頭の人で代用し、元に戻せば中心も戻るようにする
  const topId = data.people.some((p) => p.id === view.topId)
    ? view.topId
    : (data.people[0]?.id ?? "");
  const canEdit = !locked && !isSample;
  const undoLabel = history[history.length - 1]?.label ?? null;
  // 履歴には人の名前が出るため、編集できないときは見せない
  const tab = openTab === "history" && !canEdit ? "list" : openTab;

  const changeView = (patch: Partial<View>) => {
    const next = { ...view, ...patch };
    setView(next);
    props.onViewChange?.(next);
  };
  /** 人を選んだら、どこから選んでも詳細を見せる */
  const select = (id: string) => {
    setSelectedId(id);
    setOpenTab("detail");
  };
  const closePanel = () => {
    setSelectedId(null);
    setOpenTab(null);
  };
  const setTop = (id: string) => {
    changeView({ topId: id });
    // 詳細を開いているときは、新しい中心の人の内容に切り替える
    if (selectedId !== null) setSelectedId(id);
  };
  /** カードからの操作の対象を、IDから求める */
  const withPerson = (action: (person: Person) => void) => (id: string) => {
    const person = data.people.find((p) => p.id === id);
    if (person) action(person);
  };
  const edit = (person: Person) => setEditing({ person, isNew: false });
  const addNewPerson = () =>
    setEditing({ person: createPerson(), isNew: true });

  const savePerson = async (person: Person | null) => {
    if (person && editing?.isNew) {
      await props.onApply(`「${displayName(person)}」の追加`, (current) =>
        addPerson(current, person),
      );
      select(person.id);
      // 関係のない人は「全体」にしか表示されない
      if (mode !== "all") changeView({ mode: "all" });
    } else if (person) {
      await props.onApply(`「${displayName(person)}」の編集`, (current) =>
        updatePerson(current, person),
      );
    }
    setEditing(null);
  };
  useUndoShortcut(
    canEdit && undoLabel !== null ? props.onUndo : null,
    canEdit && redoLabel !== null ? props.onRedo : null,
  );

  const selected = data.people.find((p) => p.id === selectedId);
  /** 1人だけで関係がない間、次の操作を案内する相手 */
  const onlyPerson =
    canEdit && data.people.length === 1 && data.relations.length === 0
      ? data.people[0]
      : undefined;

  return (
    <div className="app">
      <Toolbar
        people={data.people}
        mode={mode}
        topId={topId}
        isSample={isSample}
        locked={locked}
        undoLabel={undoLabel}
        redoLabel={redoLabel}
        listOpen={tab === "list"}
        message={props.message}
        onModeChange={(value) => changeView({ mode: value })}
        onTopChange={setTop}
        onCloseSample={props.onCloseSample}
        onUnlock={props.onUnlock}
        onLock={props.onLock}
        onChangePassword={props.onChangePassword}
        onNewFamily={props.onNewFamily}
        onImport={props.onImport}
        onExport={props.onExport}
        onExportHtml={() => props.onExportHtml(topId)}
        onAddPerson={addNewPerson}
        onUndo={props.onUndo}
        onRedo={props.onRedo}
        onShowLicenses={props.onShowLicenses}
        onToggleList={() =>
          tab === "list" ? closePanel() : setOpenTab("list")
        }
      />
      {notice && (
        <div className="notice" role="status">
          <p>{notice}</p>
          <button type="button" onClick={props.onDismissNotice}>
            閉じる
          </button>
        </div>
      )}
      {onlyPerson && (
        <div className="next-step" role="status">
          <p>
            次は、「{displayName(onlyPerson)}
            」の家族をつなげましょう。親・子・配偶者などを追加できます。
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => setRelating(onlyPerson)}
          >
            関係を追加
          </button>
        </div>
      )}
      <div className="workspace">
        {data.people.length === 0 ? (
          <main className="empty">
            <h2>人物がまだ登録されていません</h2>
            <p>
              {locked
                ? "ロックを解除すると、人物を追加したり、家系図ファイルを開いたりできます。"
                : "1人ずつ追加するか、保存済みの家系図ファイルを開いてください。"}
            </p>
            <div className="empty-actions">
              {locked ? (
                <button
                  type="button"
                  className="primary"
                  onClick={props.onUnlock}
                >
                  ロックを解除して始める
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="primary"
                    onClick={addNewPerson}
                  >
                    最初の人物を追加
                  </button>
                  <button type="button" onClick={props.onImport}>
                    家系図ファイルを開く
                  </button>
                </>
              )}
              <button type="button" onClick={props.onOpenSample}>
                サンプルを見る
              </button>
            </div>
          </main>
        ) : (
          <FamilyView
            data={data}
            mode={mode}
            topId={topId}
            selectedId={selectedId}
            onSelect={select}
            onSetTop={setTop}
            cardActions={
              canEdit
                ? {
                    onEdit: withPerson(edit),
                    onAddRelation: withPerson(setRelating),
                  }
                : undefined
            }
          />
        )}
        {tab && (
          <SidePanel
            active={tab}
            onChange={setOpenTab}
            onClose={closePanel}
            tabs={[
              {
                id: "detail",
                label: "詳細",
                contentKey: selected?.id,
                content: selected ? (
                  <PersonDetail
                    person={selected}
                    data={data}
                    topId={topId}
                    editActions={
                      canEdit
                        ? {
                            onEdit: () => edit(selected),
                            onAddRelation: () => setRelating(selected),
                            onEditRelation: setEditingRelation,
                          }
                        : undefined
                    }
                    onSelect={select}
                    onSetTop={() => setTop(selected.id)}
                    showsDoubleClickHint
                  />
                ) : (
                  <p className="hint">
                    家系図のカードか「編集一覧」の名前を選ぶと、ここに詳細が出ます。
                  </p>
                ),
              },
              {
                id: "list",
                label: "編集一覧",
                content: (
                  <EditList
                    data={data}
                    mode={mode}
                    topId={topId}
                    selectedId={selectedId}
                    onSelect={select}
                    editActions={
                      canEdit
                        ? {
                            onEditPerson: edit,
                            onEditRelation: setEditingRelation,
                          }
                        : undefined
                    }
                  />
                ),
              },
              ...(canEdit
                ? [
                    {
                      id: "history" as const,
                      label: "履歴",
                      content: (
                        <HistoryList history={history} onUndo={props.onUndo} />
                      ),
                    },
                  ]
                : []),
            ]}
          />
        )}
      </div>
      {editing && (
        <PersonDialog
          key={editing.person.id}
          initial={editing.person}
          isNew={editing.isNew}
          data={data}
          onSave={savePerson}
          onDelete={
            editing.isNew ? undefined : () => setDeleting(editing.person)
          }
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeletePersonDialog
          name={displayName(deleting)}
          relationCount={
            data.relations.filter(
              (r) => r.fromId === deleting.id || r.toId === deleting.id,
            ).length
          }
          onDelete={async () => {
            await props.onApply(
              `「${displayName(deleting)}」の削除`,
              (current) => removePerson(current, deleting.id),
            );
            if (selectedId === deleting.id) {
              setSelectedId(null);
              // 一覧から続けて編集しているときは、一覧を開いたままにする
              if (tab === "detail") setOpenTab(null);
            }
            setEditing(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
      {relating && (
        <AddRelationDialog
          person={relating}
          data={data}
          onApply={props.onApply}
          onClose={() => setRelating(null)}
        />
      )}
      {editingRelation && (
        <EditRelationDialog
          relation={editingRelation}
          data={data}
          onApply={props.onApply}
          onClose={() => setEditingRelation(null)}
        />
      )}
    </div>
  );
}
