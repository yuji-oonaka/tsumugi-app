import { useState } from "react";
import { checkNewRelation } from "../domain/checkNewRelation";
import { createPerson } from "../domain/editPeople";
import {
  addRelations,
  removeRelation,
  toNewRelation,
  updateRelationNote,
  type RelativeRole,
} from "../domain/editRelations";
import { composeName } from "../domain/personName";
import { getRelatives } from "../domain/relatives";
import type { FamilyData, Person, Relation } from "../domain/types";
import { useUnsavedInput } from "../state/unsavedInput";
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
  const [newParts, setNewParts] = useState({ familyName: "", givenName: "" });
  const newName = composeName(newParts);
  /** 子を追加するとき、もう1人の親にする配偶者。空なら登録しない */
  const [chosenSpouseId, setChosenSpouseId] = useState("");
  const [note, setNote] = useState("");
  useUnsavedInput(otherId !== "" || newName !== "" || note.trim() !== "");
  const { saving, error, run } = useSaving(onClose);

  const isNew = target === "new";
  const spouses =
    role === "child"
      ? getRelatives(data.relations, person.id).spouses.flatMap((id) =>
          // 子に選んだ本人は、親の候補にしない
          others.filter((p) => p.id === id && (isNew || id !== otherId)),
        )
      : [];
  const coParent = spouses.find((p) => p.id === chosenSpouseId);
  /** 追加する関係の、相手ではない側の人。配偶者も親にするときは2人になる */
  const subjects = coParent ? [person, coParent] : [person];
  const toRelation = (subject: Person, id: string) =>
    toNewRelation(subject.id, role, id, line === "adopted");

  const checks =
    !isNew && otherId
      ? subjects.map((subject) => ({
          name: displayName(subject),
          result: checkNewRelation(data, toRelation(subject, otherId)),
        }))
      : [];
  const ready = isNew
    ? newName !== ""
    : checks.length > 0 && checks.every((c) => c.result.status !== "blocked");
  const hasWarning = checks.some((c) => c.result.status === "warning");
  /** 2人分を調べたときだけ、どちらの話かを示す */
  const prefix = (name: string) => (coParent ? `「${name}」との関係: ` : "");

  const submit = () => {
    if (!ready) return;
    const created = isNew
      ? {
          ...createPerson(),
          name: newName,
          familyName: newParts.familyName.trim(),
          givenName: newParts.givenName.trim(),
        }
      : undefined;
    const other = created ?? others.find((p) => p.id === otherId)!;
    const relations = subjects.map((subject) => ({
      ...toRelation(subject, other.id),
      note: note.trim(),
    }));
    const names = `${[...subjects, other]
      .map((p) => `「${displayName(p)}」`)
      .join("と")}の関係`;
    void run(() =>
      onApply(created ? `${names}と人物の追加` : `${names}の追加`, (current) =>
        addRelations(current, relations, created),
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
        <fieldset className="name-pair">
          <legend>新しい人の名前（姓か名だけでも可）</legend>
          <label className="field">
            姓
            <input
              value={newParts.familyName}
              onChange={(e) =>
                setNewParts({ ...newParts, familyName: e.target.value })
              }
              autoComplete="off"
            />
          </label>
          <label className="field">
            名
            <input
              value={newParts.givenName}
              onChange={(e) =>
                setNewParts({ ...newParts, givenName: e.target.value })
              }
              autoComplete="off"
            />
          </label>
        </fieldset>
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
      {spouses.length > 0 && (
        <Choice
          legend="配偶者の子としても登録する"
          options={[
            { value: "", label: "登録しない" },
            ...spouses.map((p) => ({ value: p.id, label: displayName(p) })),
          ]}
          value={coParent?.id ?? ""}
          onChange={setChosenSpouseId}
        />
      )}
      <label className="field">
        メモ（任意）
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          autoComplete="off"
        />
      </label>
      {checks.map(
        ({ name, result }) =>
          result.status === "blocked" && (
            <p key={name} className="error" role="alert">
              {prefix(name)}
              {result.message}
            </p>
          ),
      )}
      {checks.map(
        ({ name, result }) =>
          result.status === "warning" && (
            <p key={name} className="caution" role="alert">
              {prefix(name)}この2人には、すでに別の関係（
              {result.existing
                .map((r) => RELATION_TYPE_LABELS[r.type])
                .join("・")}
              ）が登録されています。間違いでなければ、そのまま追加できます。線は1本だけ表示されます。
            </p>
          ),
      )}
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={!ready || saving}>
          {hasWarning ? "それでも追加する" : "追加する"}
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
  useUnsavedInput(note.trim() !== relation.note);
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
