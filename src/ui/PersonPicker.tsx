import { createPerson } from "../domain/editPeople";
import { composeName } from "../domain/personName";
import type { Person } from "../domain/types";
import { Choice } from "./Choice";
import { DateField } from "./DateField";
import { displayName } from "./displayName";

/** 関係の相手。登録済みの人から選ぶか、新しい人を入力する */
export interface PersonPick {
  target: "existing" | "new";
  otherId: string;
  familyName: string;
  givenName: string;
  birth: string;
  /** 生年月日が、このままでは保存できない理由 */
  birthError: string | null;
}

export const emptyPick = (target: PersonPick["target"]): PersonPick => ({
  target,
  otherId: "",
  familyName: "",
  givenName: "",
  birth: "",
  birthError: null,
});

const newNameOf = (pick: PersonPick) => composeName(pick);

/** 今は見えていない側も含めて、入力があるか */
export const isPickDirty = (pick: PersonPick) =>
  pick.otherId !== "" || newNameOf(pick) !== "" || pick.birth.trim() !== "";

/** 選んだ人か、入力した新しい人。まだ決まっていなければ null */
export function readPick(
  pick: PersonPick,
  people: readonly Person[],
): Person | null {
  if (pick.target === "existing") {
    return people.find((p) => p.id === pick.otherId) ?? null;
  }
  const name = newNameOf(pick);
  if (!name) return null;
  return {
    ...createPerson(),
    name,
    familyName: pick.familyName.trim(),
    givenName: pick.givenName.trim(),
    birth: pick.birth.trim(),
  };
}

/** 新しい人の入力で、直さないと追加できない点 */
export function findPickProblem(
  pick: PersonPick,
): { message: string; field: "name" | "year" } | null {
  if (pick.target === "existing") return null;
  if (pick.birthError) {
    return { message: `生年月日: ${pick.birthError}`, field: "year" };
  }
  return pick.birth.trim() && !newNameOf(pick)
    ? { message: "姓か名を入力してください。", field: "name" }
    : null;
}

interface PersonPickerProps {
  /** 入力欄のIDの先頭。「-name」「-year」を付けて使う */
  id: string;
  pick: PersonPick;
  /** 登録済みの人の候補 */
  others: readonly Person[];
  onChange: (pick: PersonPick) => void;
}

export function PersonPicker({
  id,
  pick,
  others,
  onChange,
}: PersonPickerProps) {
  const change = (patch: Partial<PersonPick>) => onChange({ ...pick, ...patch });
  const isNew = pick.target === "new";
  return (
    <>
      {others.length > 0 && (
        <Choice
          legend="相手"
          options={[
            { value: "existing", label: "登録済みの人" },
            { value: "new", label: "新しい人" },
          ]}
          value={pick.target}
          onChange={(target) => change({ target })}
        />
      )}
      {/* 切り替えても入力が残るよう、消さずに隠す */}
      <div className="form-part" hidden={!isNew}>
        <fieldset className="name-pair">
          <legend>新しい人の名前（姓か名だけでも可）</legend>
          <label className="field">
            姓
            <input
              id={`${id}-name`}
              value={pick.familyName}
              placeholder="例: 山田"
              onChange={(e) => change({ familyName: e.target.value })}
              autoComplete="off"
            />
          </label>
          <label className="field">
            名
            <input
              value={pick.givenName}
              placeholder="例: 太郎"
              onChange={(e) => change({ givenName: e.target.value })}
              autoComplete="off"
            />
          </label>
        </fieldset>
        <DateField
          label="生年月日"
          yearId={`${id}-year`}
          initial=""
          freeHint="例: 昭和35年ごろ、明治3年4月"
          onChange={(birth, birthError) => change({ birth, birthError })}
        />
      </div>
      {!isNew && (
        <label className="field">
          登録済みの人から選ぶ
          <select
            value={pick.otherId}
            onChange={(e) => change({ otherId: e.target.value })}
          >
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
    </>
  );
}
