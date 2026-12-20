import { useState } from "react";
import { checkNewRelation } from "../domain/checkNewRelation";
import { createPerson } from "../domain/editPeople";
import {
  addRelation,
  removeRelation,
  toNewRelation,
  updateRelationNote,
  type RelativeRole,
} from "../domain/editRelations";
import type { FamilyData, Person, Relation } from "../domain/types";
import { displayName } from "./displayName";
import { Modal } from "./Modal";
import { RELATION_TYPE_LABELS, RELATIVE_ROLE_LABELS } from "./relationLabels";

/** 変更を1つの操作として保存する。失敗したら例外を投げる */
export type ApplyChange = (
  label: string,
  change: (data: FamilyData) => FamilyData,
) => Promise<void>;

/** 保存中の二重操作を防ぎ、失敗したら理由を返す */
function useSaving(onSaved: () => void) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (save: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await save();
      onSaved();
    } catch (reason) {
      setError(`保存できませんでした。元のデータは残っています。${reason}`);
      setSaving(false);
    }
  };
  return { saving, error, run };
}

interface ChoiceProps<T extends string> {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: ChoiceProps<T>) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={legend}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

const ROLES: RelativeRole[] = ["parent", "child", "spouse", "sibling"];

interface AddRelationDialogProps {
  person: Person;
  data: FamilyData;
  onApply: ApplyChange;
  onClose: () => void;
}

export function AddRelationDialog({
  person,
  data,
  onApply,
  onClose,
}: AddRelationDialogProps) {
  const others = data.people.filter((p) => p.id !== person.id);
  const [role, setRole] = useState<RelativeRole>("parent");
  const [line, setLine] = useState<"birth" | "adopted">("birth");
  const [target, setTarget] = useState<"existing" | "new">(
    others.length > 0 ? "existing" : "new",
  );
  const [otherId, setOtherId] = useState("");
  const [newName, setNewName] = useState("");
  const [note, setNote] = useState("");
  const { saving, error, run } = useSaving(onClose);

  const isNew = target === "new";
  const toRelation = (id: string) =>
    toNewRelation(person.id, role, id, line === "adopted");
  const check =
    !isNew && otherId ? checkNewRelation(data, toRelation(otherId)) : null;
  const ready = isNew
    ? newName.trim() !== ""
    : check !== null && check.status !== "blocked";

  const submit = () => {
    if (!ready) return;
    const created = isNew
      ? { ...createPerson(), name: newName.trim() }
      : undefined;
    const other = created ?? others.find((p) => p.id === otherId)!;
    const relation = { ...toRelation(other.id), note: note.trim() };
    const names = `「${displayName(person)}」と「${displayName(other)}」の関係`;
    void run(() =>
      onApply(created ? `${names}と人物の追加` : `${names}の追加`, (current) =>
        addRelation(current, relation, created),
      ),
    );
  };

  return (
    <Modal
      title={`「${displayName(person)}」の関係を追加`}
      onClose={onClose}
      onSubmit={submit}
    >
      <Choice
        legend="相手はこの人の"
        options={ROLES.map((value) => ({
          value,
          label: RELATIVE_ROLE_LABELS[value],
        }))}
        value={role}
        onChange={setRole}
      />
      {(role === "parent" || role === "child") && (
        <Choice
          legend="親子の種類"
          options={[
            { value: "birth", label: "実親子" },
            { value: "adopted", label: "養親子" },
          ]}
          value={line}
          onChange={setLine}
        />
      )}
      {role === "sibling" && (
        <p className="hint">
          親が登録されていれば、同じ親の子にすると自動で兄弟姉妹になります。親がわからないときに使ってください。
        </p>
      )}
      {others.length > 0 && (
        <Choice
          legend="相手"
          options={[
            { value: "existing", label: "登録済みの人" },
            { value: "new", label: "新しい人" },
          ]}
          value={target}
          onChange={setTarget}
        />
      )}
      {isNew ? (
        <label className="field">
          新しい人の名前
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoComplete="off"
          />
        </label>
      ) : (
        <label className="field">
          登録済みの人から選ぶ
          <select value={otherId} onChange={(e) => setOtherId(e.target.value)}>
            <option value="">選んでください</option>
            {others.map((other) => (
              <option key={other.id} value={other.id}>
                {displayName(other)}
                {other.role && `（${other.role}）`}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="field">
        メモ（任意）
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          autoComplete="off"
        />
      </label>
      <p className="error" role="alert">
        {check?.status === "blocked" && check.message}
        {error}
      </p>
      {check?.status === "warning" && (
        <p className="caution" role="alert">
          この2人には、すでに別の関係（
          {check.existing.map((r) => RELATION_TYPE_LABELS[r.type]).join("・")}
          ）が登録されています。間違いでなければ、そのまま追加できます。線は1本だけ表示されます。
        </p>
      )}
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={!ready || saving}>
          {check?.status === "warning" ? "それでも追加する" : "追加する"}
        </button>
      </div>
    </Modal>
  );
}

interface EditRelationDialogProps {
  relation: Relation;
  data: FamilyData;
  onApply: ApplyChange;
  onClose: () => void;
}

export function EditRelationDialog({
  relation,
  data,
  onApply,
  onClose,
}: EditRelationDialogProps) {
  const [note, setNote] = useState(relation.note);
  const { saving, error, run } = useSaving(onClose);
  const nameOf = (id: string) =>
    displayName(data.people.find((p) => p.id === id));
  const from = nameOf(relation.fromId);
  const to = nameOf(relation.toId);
  const names = `「${from}」と「${to}」の関係`;
  const isParent =
    relation.type === "parent_child" || relation.type === "adopt";

  const submit = () => {
    const trimmed = note.trim();
    if (trimmed === relation.note) {
      onClose();
      return;
    }
    void run(() =>
      onApply(`${names}の編集`, (current) =>
        updateRelationNote(current, relation.id, trimmed),
      ),
    );
  };
  const remove = () =>
    void run(() =>
      onApply(`${names}の削除`, (current) =>
        removeRelation(current, relation.id),
      ),
    );

  return (
    <Modal title="関係を編集" onClose={onClose} onSubmit={submit}>
      <p>
        {isParent ? `${from}（親）と ${to}（子）` : `${from} と ${to}`}
        <br />
        種類: {RELATION_TYPE_LABELS[relation.type]}
      </p>
      <label className="field">
        メモ（任意）
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          autoComplete="off"
          autoFocus
        />
      </label>
      <p className="hint">
        種類や相手を変えるときは、この関係を削除してから追加し直してください。関係を削除しても、人物は残ります。
      </p>
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button
          type="button"
          className="danger push-left"
          disabled={saving}
          onClick={remove}
        >
          関係を削除
        </button>
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={saving}>
          保存
        </button>
      </div>
    </Modal>
  );
}
