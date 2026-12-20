import { useState } from "react";
import {
  addPerson,
  createPerson,
  removePerson,
  updatePerson,
} from "../domain/editPeople";
import type { FamilyData, Person, Relation } from "../domain/types";
import type { Settings } from "../state/settings";
import { displayName } from "./displayName";
import { DeletePersonDialog } from "./EditDialogs";
import { FamilyView } from "./FamilyView";
import { PersonDialog } from "./PersonDialog";
import { PersonDrawer } from "./PersonDrawer";
import {
  AddRelationDialog,
  EditRelationDialog,
  type ApplyChange,
} from "./RelationDialogs";
import { Toolbar } from "./Toolbar";
import { useUndoShortcut } from "./useUndoShortcut";

type View = Pick<Settings, "topId" | "mode">;

interface FamilyScreenProps {
  data: FamilyData;
  initialView: View;
  isSample: boolean;
  locked: boolean;
  notice: string | null;
  /** 元に戻せる直近の操作の名前。なければ null */
  undoLabel: string | null;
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
  onExport: () => void;
  /** 今の中心の人を渡す */
  onExportHtml: (topId: string) => void;
  onUndo: () => void;
  onApply: ApplyChange;
}

export function FamilyScreen(props: FamilyScreenProps) {
  const { data, isSample, locked, notice } = props;
  const [view, setView] = useState<View>({
    topId: props.initialView.topId,
    mode: props.initialView.mode,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const changeView = (patch: Partial<View>) => {
    const next = { ...view, ...patch };
    setView(next);
    props.onViewChange?.(next);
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

  const savePerson = async (person: Person | null) => {
    if (person && editing?.isNew) {
      await props.onApply(`「${person.name}」の追加`, (current) =>
        addPerson(current, person),
      );
      setSelectedId(person.id);
      // 関係のない人は「全体」にしか表示されない
      if (mode !== "all") changeView({ mode: "all" });
    } else if (person) {
      await props.onApply(`「${person.name}」の編集`, (current) =>
        updatePerson(current, person),
      );
    }
    setEditing(null);
  };
  useUndoShortcut(canEdit && props.undoLabel !== null, props.onUndo);

  const selected = data.people.find((p) => p.id === selectedId);

  return (
    <div className="app">
      <Toolbar
        people={data.people}
        mode={mode}
        topId={topId}
        isSample={isSample}
        locked={locked}
        undoLabel={props.undoLabel}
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
        onAddPerson={() => setEditing({ person: createPerson(), isNew: true })}
        onUndo={props.onUndo}
      />
      {notice && (
        <div className="notice" role="status">
          <p>{notice}</p>
          <button type="button" onClick={props.onDismissNotice}>
            閉じる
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
                : "上の「人物を追加」から始めるか、「家系図ファイルを開く」で保存済みのファイルを選んでください。"}
            </p>
            <button type="button" onClick={props.onOpenSample}>
              サンプルを見る
            </button>
          </main>
        ) : (
          <FamilyView
            data={data}
            mode={mode}
            topId={topId}
            selectedId={selectedId}
            onSelect={setSelectedId}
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
        {selected && (
          <PersonDrawer
            key={selected.id}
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
            onSelect={setSelectedId}
            onSetTop={() => setTop(selected.id)}
            onClose={() => setSelectedId(null)}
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
            if (selectedId === deleting.id) setSelectedId(null);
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
