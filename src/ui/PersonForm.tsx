import { useRef, useState, type FormEvent } from "react";
import { GENDERS, type Gender, type Person } from "../domain/types";
import { PhotoCropDialog } from "./PhotoCropDialog";
import { PhotoField } from "./PhotoField";

type TextField = Exclude<keyof Person, "id" | "gender" | "photoData">;

const SHORT_FIELDS: { key: TextField; label: string; hint?: string }[] = [
  { key: "role", label: "続柄・立場のメモ", hint: "例: 長男、本家3代目" },
  { key: "birth", label: "生年月日", hint: "例: 1960-06-15、昭和35年ごろ" },
  { key: "era", label: "時代", hint: "例: 昭和" },
  { key: "job", label: "職業" },
];

const LONG_FIELDS: { key: TextField; label: string; hint?: string }[] = [
  { key: "trait", label: "個性・特徴" },
  { key: "photoNote", label: "写真メモ", hint: "例: アルバム1冊目" },
];

interface PersonFormProps {
  title: string;
  initial: Person;
  /** 入力中の変更があるかどうかが変わったとき */
  onDirtyChange: (dirty: boolean) => void;
  /** 失敗したら例外を投げる */
  onSave: (person: Person) => Promise<void>;
  onCancel: () => void;
}

export function PersonForm({
  title,
  initial,
  onDirtyChange,
  onSave,
  onCancel,
}: PersonFormProps) {
  const [person, setPerson] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropping, setCropping] = useState<ImageBitmap | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  const change = (patch: Partial<Person>) => {
    const next = { ...person, ...patch };
    setPerson(next);
    setError(null);
    onDirtyChange(
      (Object.keys(next) as (keyof Person)[]).some(
        (key) => next[key] !== initial[key],
      ),
    );
  };
  const finishCropping = () => {
    cropping?.close();
    setCropping(null);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const name = person.name.trim();
    if (!name) {
      setError("名前を入力してください。");
      nameInput.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSave({ ...person, name });
    } catch (reason) {
      setError(
        `保存できませんでした。入力内容はそのまま残っています。${reason}`,
      );
      setSaving(false);
    }
  };

  return (
    <aside className="drawer" aria-label={title}>
      <form className="person-form" onSubmit={submit}>
        <h2>{title}</h2>
        <label className="field">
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
              value={person[key]}
              placeholder={hint}
              onChange={(e) => change({ [key]: e.target.value })}
              autoComplete="off"
            />
          </label>
        ))}
        {LONG_FIELDS.map(({ key, label, hint }) => (
          <label key={key} className="field">
            {label}
            <textarea
              rows={3}
              value={person[key]}
              placeholder={hint}
              onChange={(e) => change({ [key]: e.target.value })}
            />
          </label>
        ))}
        <div className="form-footer">
          <p className="error" role="alert">
            {error}
          </p>
          <div className="dialog-actions">
            <button type="button" onClick={onCancel}>
              キャンセル
            </button>
            <button type="submit" className="primary" disabled={saving}>
              保存
            </button>
          </div>
        </div>
      </form>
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
    </aside>
  );
}
