import { useState } from "react";
import type { FamilyData } from "../domain/types";
import { Modal } from "./Modal";

interface NewFamilyDialogProps {
  /** 現在保存されている家系図 */
  data: FamilyData;
  backupDir: string;
  /** 失敗したら例外を投げる */
  onCreate: () => Promise<void>;
  onClose: () => void;
}

export function NewFamilyDialog({
  data,
  backupDir,
  onCreate,
  onClose,
}: NewFamilyDialogProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setCreating(true);
    setError(null);
    try {
      await onCreate();
      onClose();
    } catch (reason) {
      setError(
        `新しい家系図を始められませんでした。元のデータは残っています。${reason}`,
      );
      setCreating(false);
    }
  };
  return (
    <Modal title="新しい家系図を始める" onClose={onClose} onSubmit={submit}>
      <p>
        現在の家系図（{data.people.length}人、{data.relations.length}
        件の関係）を閉じて、何も登録されていない状態から始めます。
      </p>
      <p>
        アプリを閉じるまでは「元に戻す」で取り消せます。そのあとは、「家系図ファイルを開く」で次のフォルダの控えを選ぶと戻せます。
        <br />
        <span className="path">{backupDir}</span>
      </p>
      <p className="caution">
        今までの人物の情報と写真は、控えに残ります。長く残したい場合は、先に「バックアップを保存」で別の場所に保存してください。控えは新しいものから5つまでです。
      </p>
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose} disabled={creating}>
          キャンセル
        </button>
        <button type="submit" className="danger" disabled={creating}>
          新しく始める
        </button>
      </div>
    </Modal>
  );
}
