import { useRef, useState } from "react";
import {
  addPerson,
  createPerson,
  removePerson,
  updatePerson,
} from "../domain/editPeople";
import type { FamilyData, Person, Relation } from "../domain/types";
import type { Settings } from "../state/settings";
import { displayName } from "./displayName";
import { DeletePersonDialog, DiscardDialog } from "./EditDialogs";
import { FamilyView } from "./FamilyView";
import { PersonDrawer } from "./PersonDrawer";
import { PersonForm } from "./PersonForm";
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
  /** 基準の人か表示範囲が変わったとき。サンプル表示中は渡さない */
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
  /** 今の基準の人を渡す */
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
  /** 入力の破棄を確認している間、確認後に行う操作 */
  const [pending, setPending] = useState<(() => void) | null>(null);
  const formDirty = useRef(false);

  const { mode } = view;
  // 基準の人が削除されたら先頭の人で代用し、元に戻せば基準も戻るようにする
  const topId = data.people.some((p) => p.id === view.topId)
    ? view.topId
    : (data.people[0]?.id ?? "");
  const canEdit = !locked && !isSample;
  const form = canEdit ? editing : null;

  const changeView = (patch: Partial<View>) => {
    const next = { ...view, ...patch };
    setView(next);
    props.onViewChange?.(next);
  };
  /** 入力欄を閉じてから操作する。保存していない変更があれば確認する */
  const leaveForm = (action: () => void) => {
    const leave = () => {
      formDirty.current = false;
      setEditing(null);
      action();
    };
    if (form && formDirty.current) setPending(() => leave);
    else leave();
  };
  const select = (id: string) => leaveForm(() => setSelectedId(id));
  const setTop = (id: string) =>
    leaveForm(() => {
      changeView({ topId: id });
      // 詳細を開いているときは、新しい基準の人の内容に切り替える
      if (selectedId !== null) setSelectedId(id);
    });
  const startEditing = (person: Person, isNew: boolean) =>
    leaveForm(() => setEditing({ person, isNew }));

  const saveForm = async (person: Person) => {
    if (editing?.isNew) {
      await props.onApply(`「${person.name}」の追加`, (current) =>
        addPerson(current, person),
      );
      setSelectedId(person.id);
      // 関係のない人は「全体」にしか表示されない
      if (mode !== "all") changeView({ mode: "all" });
    } else if (formDirty.current) {
      await props.onApply(`「${person.name}」の編集`, (current) =>
        updatePerson(current, person),
      );
    }
    formDirty.current = false;
    setEditing(null);
  };
  useUndoShortcut(
    canEdit && form === null && props.undoLabel !== null,
    props.onUndo,
  );

  const selected = data.people.find((p) => p.id === selectedId);

  return (
    <div className="app">
      <Toolbar
        people={data.people}
        mode={mode}
        topId={topId}
        isSample={isSample}
        locked={locked}
        formOpen={form !== null}
        undoLabel={props.undoLabel}
        message={props.message}
        onModeChange={(value) => changeView({ mode: value })}
        onTopChange={setTop}
        onCloseSample={props.onCloseSample}
        onUnlock={props.onUnlock}
        onLock={() => leaveForm(props.onLock)}
        onChangePassword={props.onChangePassword}
        onNewFamily={() => leaveForm(props.onNewFamily)}
        onImport={() => leaveForm(props.onImport)}
        onExport={() => leaveForm(props.onExport)}
        onExportHtml={() => leaveForm(() => props.onExportHtml(topId))}
        onAddPerson={() => startEditing(createPerson(), true)}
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
            <button type="button" onClick={() => leaveForm(props.onOpenSample)}>
              サンプルを見る
            </button>
          </main>
        ) : (
          <FamilyView
            data={data}
            mode={mode}
            topId={topId}
            selectedId={selectedId}
            onSelect={select}
            onSetTop={setTop}
          />
        )}
        {form && (
          <PersonForm
            key={form.person.id}
            title={
              form.isNew
                ? "人物を追加"
                : `「${displayName(form.person)}」を編集`
            }
            initial={form.person}
            onDirtyChange={(dirty) => {
              formDirty.current = dirty;
            }}
            onSave={saveForm}
            onCancel={() => leaveForm(() => {})}
          />
        )}
        {!form && selected && (
          <PersonDrawer
            key={selected.id}
            person={selected}
            data={data}
            isTop={selected.id === topId}
            editActions={
              canEdit
                ? {
                    onEdit: () => startEditing(selected, false),
                    onDelete: () => setDeleting(selected),
                    onAddRelation: () => setRelating(selected),
                    onEditRelation: setEditingRelation,
                  }
                : undefined
            }
            onSelect={select}
            onSetTop={() => setTop(selected.id)}
            onClose={() => setSelectedId(null)}
          />
        )}
      </div>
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
            setSelectedId(null);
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
      {pending && (
        <DiscardDialog
          onDiscard={() => {
            setPending(null);
            pending();
          }}
          onClose={() => setPending(null)}
        />
      )}
    </div>
  );
}
