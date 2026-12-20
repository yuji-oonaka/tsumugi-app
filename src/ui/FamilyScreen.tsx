import { useMemo, useRef, useState } from "react";
import {
  addPerson,
  createPerson,
  removePerson,
  updatePerson,
} from "../domain/editPeople";
import { getFocusNeighbors } from "../domain/focusNeighbors";
import { getTopRelations } from "../domain/topRelations";
import type { FamilyData, Person, Relation } from "../domain/types";
import { selectVisible } from "../domain/viewScope";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import type { Settings } from "../state/settings";
import { displayName } from "./displayName";
import { DeletePersonDialog, DiscardDialog } from "./EditDialogs";
import { PersonDrawer } from "./PersonDrawer";
import { PersonForm } from "./PersonForm";
import {
  AddRelationDialog,
  EditRelationDialog,
  type ApplyChange,
} from "./RelationDialogs";
import { RelativeChips } from "./RelativeChips";
import { Toolbar } from "./Toolbar";
import { TreeLegend, TreeView } from "./TreeView";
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
  onImport: () => void;
  onExport: () => void;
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
  const selected = data.people.find((p) => p.id === selectedId);
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));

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
        onImport={() => leaveForm(props.onImport)}
        onExport={() => leaveForm(props.onExport)}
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
                ? "ロックを解除すると、人物の追加や、家系図のJSONファイルの読込ができます。"
                : "上の「人物を追加」から始めるか、「JSONを読み込む」で家系図のファイルを選んでください。"}
            </p>
            <button type="button" onClick={() => leaveForm(props.onOpenSample)}>
              サンプルを見る
            </button>
          </main>
        ) : (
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
                onSelect={setTop}
              />
            )}
            <TreeView
              people={visible.people}
              layout={layout}
              mode={mode}
              topId={topId}
              topRelations={topRelations}
              selectedId={selectedId}
              onSelect={select}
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
                onSelect={setTop}
              />
            )}
            <TreeLegend
              shown={visible.people.length}
              total={data.people.length}
            />
          </div>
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
            canEdit={canEdit}
            onSelect={select}
            onSetTop={() => setTop(selected.id)}
            onEdit={() => startEditing(selected, false)}
            onDelete={() => setDeleting(selected)}
            onAddRelation={() => setRelating(selected)}
            onEditRelation={setEditingRelation}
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
