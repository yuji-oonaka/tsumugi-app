import { useRef, useState, type ChangeEvent } from "react";
import type { Person } from "../domain/types";
import { openPhoto, PHOTO_TYPES } from "../io/photoFile";
import { hasPhoto, Portrait } from "./Portrait";

interface PhotoFieldProps {
  person: Person;
  /** 写真を開けたとき。範囲を決める画面を出す */
  onOpen: (image: ImageBitmap) => void;
  onRemove: () => void;
}

/** 人物の入力欄の、写真の部分 */
export function PhotoField({ person, onOpen, onRemove }: PhotoFieldProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 同じファイルをもう一度選んでも反応するようにする
    e.target.value = "";
    setError(null);
    if (!file) return;
    try {
      onOpen(await openPhoto(file));
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  return (
    <div className="photo-field">
      <Portrait person={person} />
      <div className="photo-actions">
        <button type="button" onClick={() => fileInput.current?.click()}>
          {hasPhoto(person) ? "写真を変更" : "写真を選ぶ"}
        </button>
        {hasPhoto(person) && (
          <button type="button" onClick={onRemove}>
            写真を外す
          </button>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          hidden
          onChange={choose}
        />
      </div>
      <p className="error" role="alert">
        {error}
      </p>
    </div>
  );
}
