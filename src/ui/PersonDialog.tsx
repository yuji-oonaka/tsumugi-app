import { useRef, useState } from "react";
import { suggestBirthOrderRole } from "../domain/birthOrderRole";
import {
  GENDERS,
  type FamilyData,
  type Gender,
  type Person,
} from "../domain/types";
import { displayName } from "./displayName";
import { DiscardDialog } from "./EditDialogs";
import { Modal } from "./Modal";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { PhotoField } from "./PhotoField";

type TextField = Exclude<keyof Person, "id" | "gender" | "photoData">;

const SHORT_FIELDS: { key: TextField; label: string; hint?: string }[] = [
  { key: "birth", label: "生年月日", hint: "例: 1960-06-15、昭和35年ごろ" },
  { key: "era", label: "時代", hint: "例: 昭和" },
  { key: "job", label: "職業" },
  { key: "role", label: "続柄・立場のメモ", hint: "例: 長男、本家3代目" },
];

const LONG_FIELDS: { key: TextField; label: string; hint?: string }[] = [
  { key: "trait", label: "個性・特徴" },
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
  const nameInput = useRef<HTMLInputElement>(null);
  const roleInput = useRef<HTMLInputElement>(null);

  const dirty = (Object.keys(person) as (keyof Person)[]).some(
    (key) => person[key] !== initial[key],
  );
  const suggestion = suggestBirthOrderRole(data, person);

  const change = (patch: Partial<Person>) => {
    setPerson({ ...person, ...patch });
    setError(null);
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
  const submit = async () => {
    if (saving) return;
    const name = person.name.trim();
    if (!name) {
      setError("名前を入力してください。");
      nameInput.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSave(dirty ? { ...person, name } : null);
    } catch (reason) {
      setError(
        `保存できませんでした。入力内容はそのまま残っています。${reason}`,
      );
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        title={isNew ? "人物を追加" : `「${displayName(initial)}」を編集`}
        wide
        onClose={close}
        onSubmit={submit}
      >
        <div className="person-fields">
          <label className="field full">
            名前（必須）
            <input
              ref={nameInput}
              value={person.name}
              onChange={(e) => change({ name: e.target.value })}
              autoComplete="off"
              autoFocus
            />
          </label>
          <PhotoField
            person={person}
            onOpen={setCropping}
            onRemove={() => change({ photoData: "" })}
          />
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
          {SHORT_FIELDS.map(({ key, label, hint }) => (
            <label key={key} className="field">
              {label}
              <input
                ref={key === "role" ? roleInput : undefined}
                value={person[key]}
                placeholder={hint}
                onChange={(e) => change({ [key]: e.target.value })}
                autoComplete="off"
              />
            </label>
          ))}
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
      {discarding && (
        <DiscardDialog
          onDiscard={onClose}
          onClose={() => setDiscarding(false)}
        />
      )}
    </>
  );
}
