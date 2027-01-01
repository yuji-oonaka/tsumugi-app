import { useRef, useState } from "react";
import { suggestBirthOrderRole } from "../domain/birthOrderRole";
import {
  hasLeftoverDeath,
  isDeathBeforeBirth,
  showsDeath,
} from "../domain/lifeStatus";
import { hasMoreFields } from "../domain/moreFields";
import {
  changeNameParts,
  composeName,
  hasNameMismatch,
  isUnsplit,
  splitName,
} from "../domain/personName";
import {
  GENDERS,
  LIFE_STATUSES,
  type FamilyData,
  type Gender,
  type LifeStatus,
  type Person,
} from "../domain/types";
import { suggestEras } from "../domain/wareki";
import { useUnsavedInput } from "../state/unsavedInput";
import { DateField } from "./DateField";
import { displayName } from "./displayName";
import { DiscardDialog, LeftoverDeathDialog } from "./EditDialogs";
import { Modal } from "./Modal";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { PhotoField } from "./PhotoField";

type TextField = Exclude<
  keyof Person,
  | "id"
  | "name"
  | "familyName"
  | "givenName"
  | "gender"
  | "birth"
  | "death"
  | "lifeStatus"
  | "photoData"
>;

interface Field {
  key: TextField;
  label: string;
  hint?: string;
}

const DATE_FIELDS = {
  birth: { label: "生年月日", hint: "例: 昭和35年ごろ、明治3年4月" },
  death: { label: "没年月日", hint: "例: 平成10年ごろ、明治3年4月" },
};
type DateKey = keyof typeof DATE_FIELDS;
const SHORT_FIELDS: Field[] = [
  { key: "era", label: "時代", hint: "例: 昭和（主に生きた時代）" },
  { key: "job", label: "職業", hint: "例: 大工" },
  { key: "role", label: "続柄・立場のメモ", hint: "例: 長男、本家3代目" },
];

const LONG_FIELDS: Field[] = [
  { key: "trait", label: "個性・特徴", hint: "例: 手先が器用" },
  { key: "photoNote", label: "写真メモ", hint: "例: アルバム1冊目" },
];

interface PersonDialogProps {
  initial: Person;
  isNew: boolean;
  data: FamilyData;
  /** 変更がなければ null を渡す。失敗したら例外を投げる */
  onSave: (person: Person | null) => Promise<void>;
  /** 渡さなければ、削除のボタンを出さない */
  onDelete?: () => void;
  onClose: () => void;
}

/** 人物の追加と編集。保存していない変更があれば、閉じる前に確認する */
export function PersonDialog({
  initial,
  isNew,
  data,
  onSave,
  onDelete,
  onClose,
}: PersonDialogProps) {
  const [person, setPerson] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropping, setCropping] = useState<ImageBitmap | null>(null);
  const [discarding, setDiscarding] = useState(false);
  const [confirmingDeath, setConfirmingDeath] = useState(false);
  /** 没年月日の欄を出すか。入力中に欄が消えないよう、区分を変えたときだけ決め直す */
  const [deathShown, setDeathShown] = useState(() => showsDeath(initial));
  /** 「詳しく入力」を開いているか。入力の途中で勝手に開閉しないよう、開いたときにだけ決める */
  const [moreShown, setMoreShown] = useState(() => hasMoreFields(initial));
  /** 日付が、このままでは保存できない理由 */
  const [dateErrors, setDateErrors] = useState<Record<DateKey, string | null>>({
    birth: null,
    death: null,
  });
  const nameInput = useRef<HTMLInputElement>(null);
  const roleInput = useRef<HTMLInputElement>(null);
  const eraInput = useRef<HTMLInputElement>(null);

  const dirty = (Object.keys(person) as (keyof Person)[]).some(
    (key) => person[key] !== initial[key],
  );
  useUnsavedInput(dirty || cropping !== null);
  const suggestion = suggestBirthOrderRole(data, person);
  const eras = person.era.trim()
    ? []
    : suggestEras(person.birth, person.death, new Date());
  const mismatched = hasNameMismatch(person);
  /** 分けて入力されていない名前か、食い違っている名前を、姓と名に分けた候補 */
  const split = mismatched || isUnsplit(person) ? splitName(person.name) : null;

  const change = (patch: Partial<Person>) => {
    setPerson({ ...person, ...patch });
    setError(null);
  };
  const changeName = (patch: Partial<Person>) => {
    setPerson(changeNameParts(person, patch, initial));
    setError(null);
  };
  const changeLifeStatus = (lifeStatus: LifeStatus) => {
    change({ lifeStatus });
    setDeathShown(showsDeath({ lifeStatus, death: person.death }));
  };
  const finishCropping = () => {
    cropping?.close();
    setCropping(null);
  };
  const close = () => {
    if (saving) return;
    if (dirty) setDiscarding(true);
    else onClose();
  };
  const submit = () => {
    if (saving) return;
    if (!person.name.trim()) {
      setError("姓か名を入力してください。");
      nameInput.current?.focus();
      return;
    }
    for (const key of ["birth", "death"] as const) {
      if (!dateErrors[key]) continue;
      setError(`${DATE_FIELDS[key].label}: ${dateErrors[key]}`);
      document.getElementById(`person-${key}-year`)?.focus();
      return;
    }
    // 変更がなければ、もともと食い違っているデータでも、そのまま閉じる
    if (dirty && hasLeftoverDeath(person)) {
      setConfirmingDeath(true);
      return;
    }
    void save(person.death);
  };
  /** 没年月日は、保存に失敗しても入力が残るよう、画面の値を変えずに渡す */
  const save = async (death: string) => {
    setSaving(true);
    try {
      await onSave(
        dirty
          ? {
              ...person,
              name: person.name.trim(),
              familyName: person.familyName.trim(),
              givenName: person.givenName.trim(),
              maidenName: person.maidenName.trim(),
              death: death.trim(),
            }
          : null,
      );
    } catch (reason) {
      setError(
        `保存できませんでした。入力内容はそのまま残っています。${reason}`,
      );
      setSaving(false);
    }
  };

  /** 没年月日の欄がどこにあるか、未登録のうちに伝える */
  const showsDeathGuide = person.lifeStatus === "" && !deathShown;

  const shortField = ({ key, label, hint }: Field) => (
    <label key={key} className={key === "role" ? "field full" : "field"}>
      {label}
      <input
        ref={
          key === "role" ? roleInput : key === "era" ? eraInput : undefined
        }
        value={person[key]}
        placeholder={hint}
        onChange={(e) => change({ [key]: e.target.value })}
        autoComplete="off"
      />
    </label>
  );

  const dateField = (key: DateKey) => (
    <DateField
      key={key}
      label={DATE_FIELDS[key].label}
      yearId={`person-${key}-year`}
      initial={person[key]}
      freeHint={DATE_FIELDS[key].hint}
      onChange={(value, reason) => {
        change({ [key]: value });
        setDateErrors({ ...dateErrors, [key]: reason });
      }}
    />
  );

  return (
    <>
      <Modal
        title={isNew ? "人物を追加" : `「${displayName(initial)}」を編集`}
        wide
        onClose={close}
        onSubmit={submit}
      >
        <div className="person-fields">
          <label className="field">
            姓
            <input
              ref={nameInput}
              value={person.familyName}
              placeholder="例: 山田"
              onChange={(e) => changeName({ familyName: e.target.value })}
              autoComplete="off"
              autoFocus
            />
          </label>
          <label className="field">
            名
            <input
              value={person.givenName}
              placeholder="例: 太郎"
              onChange={(e) => changeName({ givenName: e.target.value })}
              autoComplete="off"
            />
          </label>
          {person.name && (mismatched || isUnsplit(person)) ? (
            <div className="name-notice full">
              <p>
                {mismatched
                  ? `画面に出ている名前「${person.name}」が、姓・名と違っています。`
                  : `今の名前「${person.name}」は、姓と名に分かれていません。このままでも保存できます。`}
              </p>
              {split && (
                <button
                  type="button"
                  onClick={() => {
                    changeName(split);
                    nameInput.current?.focus();
                  }}
                >
                  姓「{split.familyName}」・名「{split.givenName}」に分ける
                </button>
              )}
              {mismatched && (
                <button
                  type="button"
                  onClick={() => {
                    changeName({});
                    nameInput.current?.focus();
                  }}
                >
                  名前を「{composeName(person)}」にする
                </button>
              )}
            </div>
          ) : (
            <p className="hint full">
              姓か名のどちらかは必要です。
            </p>
          )}
          {dateField("birth")}
          <label className="field">
            性別
            <select
              value={person.gender}
              onChange={(e) => change({ gender: e.target.value as Gender })}
            >
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {gender || "未登録"}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            存命・没
            <select
              aria-describedby={showsDeathGuide ? "death-guide" : undefined}
              value={person.lifeStatus}
              onChange={(e) => changeLifeStatus(e.target.value as LifeStatus)}
            >
              {LIFE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status || "未登録"}
                </option>
              ))}
            </select>
          </label>
          {showsDeathGuide && (
            <p className="hint full" id="death-guide">
              「没」を選ぶと、没年月日を入力できます。
            </p>
          )}
          {deathShown && dateField("death")}
          {hasLeftoverDeath(person) && (
            <p className="caution full" role="status">
              存命・没の区分が「没」ではありませんが、没年月日が入力されています。
            </p>
          )}
          {isDeathBeforeBirth(person) && (
            <p className="caution full" role="status">
              没年月日が、生年月日より前になっています。間違いでなければ、このまま保存できます。
            </p>
          )}
          <div className="more-toggle full">
            <button
              type="button"
              aria-expanded={moreShown}
              onClick={() => setMoreShown(!moreShown)}
            >
              詳しく入力
            </button>
            {!moreShown && hasMoreFields(person) && (
              <span className="more-filled">入力あり</span>
            )}
            <span className="hint">旧姓・写真・時代・職業・メモなど</span>
          </div>
          {moreShown && (
            <>
              <label className="field">
                旧姓
                <input
                  value={person.maidenName}
                  placeholder="例: 佐藤"
                  onChange={(e) => change({ maidenName: e.target.value })}
                  autoComplete="off"
                />
              </label>
              <p className="hint">旧姓は、カードには出ず、詳細だけに出ます。</p>
              <PhotoField
                person={person}
                onOpen={setCropping}
                onRemove={() => change({ photoData: "" })}
              />
              {SHORT_FIELDS.map(shortField)}
              {eras.length > 0 && (
                <p className="suggestion full">
                  {eras.map((era) => (
                    <button
                      key={era}
                      type="button"
                      onClick={() => {
                        change({ era });
                        // このボタンは消えるため、入った先へ移す
                        eraInput.current?.focus();
                      }}
                    >
                      時代に「{era}」を入れる
                    </button>
                  ))}
                  <span className="hint">
                    生年月日などから出した候補です。主に生きた時代を選んでください。
                  </span>
                </p>
              )}
              {suggestion && !person.role.includes(suggestion) && (
                <p className="suggestion full">
                  <button
                    type="button"
                    onClick={() => {
                      // 書いてある内容は消さずに、後ろへ足す
                      change({
                        role: [person.role.trim(), suggestion]
                          .filter(Boolean)
                          .join("、"),
                      });
                      // このボタンは消えるため、入った先へ移す
                      roleInput.current?.focus();
                    }}
                  >
                    メモに「{suggestion}」を入れる
                  </button>
                  <span className="hint">
                    登録済みの兄弟姉妹の生年月日から数えた候補です。登録していない人がいれば、違うことがあります。
                  </span>
                </p>
              )}
              {LONG_FIELDS.map(({ key, label, hint }) => (
                <label key={key} className="field full">
                  {label}
                  <textarea
                    rows={2}
                    value={person[key]}
                    placeholder={hint}
                    onChange={(e) => change({ [key]: e.target.value })}
                  />
                </label>
              ))}
            </>
          )}
        </div>
        <div className="form-footer">
          <p className="error" role="alert">
            {error}
          </p>
          <div className="dialog-actions">
            {onDelete && (
              <button
                type="button"
                className="danger push-left"
                disabled={saving}
                onClick={onDelete}
              >
                人物を削除
              </button>
            )}
            <button type="button" disabled={saving} onClick={close}>
              キャンセル
            </button>
            <button type="submit" className="primary" disabled={saving}>
              保存
            </button>
          </div>
        </div>
      </Modal>
      {/* 中のフォームの確定が人物の保存にならないよう、Modal の外に置く */}
      {cropping && (
        <PhotoCropDialog
          image={cropping}
          onCrop={(photoData) => {
            change({ photoData });
            finishCropping();
          }}
          onClose={finishCropping}
        />
      )}
      {confirmingDeath && (
        <LeftoverDeathDialog
          death={person.death.trim()}
          onRestore={() => {
            changeLifeStatus("没");
            setConfirmingDeath(false);
          }}
          onClear={() => {
            setConfirmingDeath(false);
            void save("");
          }}
          onClose={() => setConfirmingDeath(false)}
        />
      )}
      {discarding && (
        <DiscardDialog
          onDiscard={onClose}
          onClose={() => setDiscarding(false)}
        />
      )}
    </>
  );
}
