import { useState } from "react";
import { checkNewRelation } from "../domain/checkNewRelation";
import {
  addRelations,
  removeRelation,
  toNewRelation,
  updateRelationNote,
  type RelativeRole,
} from "../domain/editRelations";
import { planParents } from "../domain/planParents";
import { getRelatives } from "../domain/relatives";
import type { FamilyData, Gender, Person, Relation } from "../domain/types";
import { useUnsavedInput } from "../state/unsavedInput";
import { Choice } from "./Choice";
import { displayName } from "./displayName";
import { Modal } from "./Modal";
import {
  emptyPick,
  findPickProblem,
  isPickDirty,
  PersonPicker,
  readPick,
  type PersonPick,
} from "./PersonPicker";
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

/** 相手の立場。「父と母」は2人をまとめて追加する */
type AddRole = RelativeRole | "parents";
const ROLES: RelativeRole[] = ["parent", "child", "spouse", "sibling"];

const CHECK_LABELS = { father: "父", mother: "母", spouse: "父と母の関係" };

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
  const canAddParents =
    getRelatives(data.relations, person.id).parents.length === 0;
  const [role, setRole] = useState<AddRole>(
    canAddParents ? "parents" : "parent",
  );
  const [line, setLine] = useState<"birth" | "adopted">("birth");
  const [other, setOther] = useState(() =>
    emptyPick(others.length > 0 ? "existing" : "new"),
  );
  const [father, setFather] = useState(() => emptyPick("new"));
  const [mother, setMother] = useState(() => emptyPick("new"));
  /** 父と母を配偶者として結ぶ */
  const [marry, setMarry] = useState<"yes" | "no">("yes");
  /** 子を追加するとき、もう1人の親にする配偶者。空なら登録しない */
  const [chosenSpouseId, setChosenSpouseId] = useState("");
  const [note, setNote] = useState("");
  /** 入力を直さないと追加できない理由。直し始めたら消す */
  const [problem, setProblem] = useState<string | null>(null);
  useUnsavedInput(
    [other, father, mother].some(isPickDirty) || note.trim() !== "",
  );
  const { saving, error, run } = useSaving(onClose);

  const adopted = line === "adopted";
  const isParents = role === "parents";
  /** 直すところがあれば、理由を示してその欄へ移す */
  const showProblem = (picks: [id: string, name: string, pick: PersonPick][]) => {
    for (const [id, name, pick] of picks) {
      const found = findPickProblem(pick);
      if (!found) continue;
      setProblem(`${name}${found.message}`);
      document.getElementById(`${id}-${found.field}`)?.focus();
      return true;
    }
    return false;
  };
  const changePick = (set: (pick: PersonPick) => void) => (pick: PersonPick) => {
    set(pick);
    setProblem(null);
  };

  // 父と母をまとめて追加するとき
  const newParent = (pick: PersonPick, gender: Gender) => {
    const parent = readPick(pick, others);
    return parent && pick.target === "new" ? { ...parent, gender } : parent;
  };
  const fatherPerson = newParent(father, "男性");
  const motherPerson = newParent(mother, "女性");
  const plan = planParents(data, person.id, fatherPerson, motherPerson, {
    adopted,
    marry: marry === "yes",
  });
  /** もう片方で選んだ人は、候補に出さない */
  const optionsExcept = (pick: PersonPick) =>
    others.filter((p) => pick.target === "new" || p.id !== pick.otherId);

  // 1人だけ追加するとき
  const singleRole: RelativeRole = isParents ? "parent" : role;
  const isNew = other.target === "new";
  const spouses =
    singleRole === "child"
      ? getRelatives(data.relations, person.id).spouses.flatMap((id) =>
          // 子に選んだ本人は、親の候補にしない
          others.filter((p) => p.id === id && (isNew || id !== other.otherId)),
        )
      : [];
  const coParent = spouses.find((p) => p.id === chosenSpouseId);
  /** 追加する関係の、相手ではない側の人。配偶者も親にするときは2人になる */
  const subjects = coParent ? [person, coParent] : [person];
  const toRelation = (subject: Person, id: string) =>
    toNewRelation(subject.id, singleRole, id, adopted);
  const otherPerson = readPick(other, others);

  const checks = isParents
    ? plan.checks.map(({ target, result }) => ({
        prefix: `${CHECK_LABELS[target]}: `,
        result,
      }))
    : !isNew && otherPerson
      ? subjects.map((subject) => ({
          // 2人分を調べたときだけ、どちらの話かを示す
          prefix: coParent ? `「${displayName(subject)}」との関係: ` : "",
          result: checkNewRelation(data, toRelation(subject, otherPerson.id)),
        }))
      : [];
  const hasInput = isParents
    ? // 生年月日だけのときも、足りないものを知らせられるようにする
      [fatherPerson, motherPerson].some(Boolean) ||
      [father, mother].some((pick) => findPickProblem(pick) !== null)
    : otherPerson !== null;
  const ready =
    hasInput &&
    !(isParents && plan.samePerson) &&
    checks.every((c) => c.result.status !== "blocked");
  const hasWarning = checks.some((c) => c.result.status === "warning");

  const submitParents = () => {
    if (
      showProblem([
        ["father", "父の", father],
        ["mother", "母の", mother],
      ])
    ) {
      return;
    }
    const added = [fatherPerson && "父", motherPerson && "母"]
      .filter(Boolean)
      .join("・");
    void run(() =>
      onApply(`「${displayName(person)}」の${added}の追加`, (current) =>
        addRelations(
          current,
          plan.relations.map((relation) => ({ ...relation, note: "" })),
          plan.people,
        ),
      ),
    );
  };
  const submitOne = (selected: Person) => {
    if (showProblem([["other", "", other]])) return;
    const relations = subjects.map((subject) => ({
      ...toRelation(subject, selected.id),
      note: note.trim(),
    }));
    const names = `${[...subjects, selected]
      .map((p) => `「${displayName(p)}」`)
      .join("と")}の関係`;
    void run(() =>
      onApply(isNew ? `${names}と人物の追加` : `${names}の追加`, (current) =>
        addRelations(current, relations, isNew ? [selected] : []),
      ),
    );
  };
  const submit = () => {
    if (!ready || saving) return;
    if (isParents) submitParents();
    else if (otherPerson) submitOne(otherPerson);
  };

  return (
    <Modal
      title={`「${displayName(person)}」の関係を追加`}
      wide={isParents}
      onClose={onClose}
      onSubmit={submit}
    >
      <Choice<AddRole>
        legend="相手はこの人の"
        options={[
          ...(canAddParents
            ? [{ value: "parents" as const, label: "父と母" }]
            : []),
          ...ROLES.map((value) => ({
            value,
            label: RELATIVE_ROLE_LABELS[value],
          })),
        ]}
        value={role}
        onChange={(next) => {
          setRole(next);
          setProblem(null);
        }}
      />
      {(isParents || role === "parent" || role === "child") && (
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

      {/* 立場を選び直しても入力が残るよう、消さずに隠す */}
      <div className="form-part" hidden={!isParents}>
        <p className="hint">片方だけでも追加できます。</p>
        <div className="parent-pair">
          <section className="form-part" aria-label="父">
            <h3>父</h3>
            <PersonPicker
              id="father"
              pick={father}
              others={optionsExcept(mother)}
              onChange={changePick(setFather)}
            />
          </section>
          <section className="form-part" aria-label="母">
            <h3>母</h3>
            <PersonPicker
              id="mother"
              pick={mother}
              others={optionsExcept(father)}
              onChange={changePick(setMother)}
            />
          </section>
        </div>
        {plan.samePerson && (
          <p className="error" role="alert">
            父と母に、同じ人は選べません。
          </p>
        )}
        {plan.alreadySpouses ? (
          <p className="hint">2人は、すでに配偶者として登録されています。</p>
        ) : (
          fatherPerson &&
          motherPerson &&
          !plan.samePerson && (
            <Choice
              legend="2人を配偶者として"
              options={[
                { value: "yes", label: "結ぶ" },
                { value: "no", label: "結ばない" },
              ]}
              value={marry}
              onChange={setMarry}
            />
          )
        )}
      </div>

      <div className="form-part" hidden={isParents}>
        <PersonPicker
          id="other"
          pick={other}
          others={others}
          onChange={changePick(setOther)}
        />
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
      </div>

      {checks.map(
        ({ prefix, result }) =>
          result.status === "blocked" && (
            <p key={prefix} className="error" role="alert">
              {prefix}
              {result.message}
            </p>
          ),
      )}
      {checks.map(
        ({ prefix, result }) =>
          result.status === "warning" && (
            <p key={prefix} className="caution" role="alert">
              {prefix}この2人には、すでに別の関係（
              {result.existing
                .map((r) => RELATION_TYPE_LABELS[r.type])
                .join("・")}
              ）が登録されています。間違いでなければ、そのまま追加できます。線は1本だけ表示されます。
            </p>
          ),
      )}
      <div className="form-footer">
        <p className="error" role="alert">
          {problem ?? error}
        </p>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            キャンセル
          </button>
          <button type="submit" className="primary" disabled={!ready || saving}>
            {hasWarning ? "それでも追加する" : "追加する"}
          </button>
        </div>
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
