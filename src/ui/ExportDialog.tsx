import { useState } from "react";
import type { FamilyData } from "../domain/types";
import { Modal } from "./Modal";

interface ExportDialogProps {
  data: FamilyData;
  /** 保存した場所を返す。保存画面で取り消したら null。失敗したら例外を投げる */
  onExport: () => Promise<string | null>;
  onClose: () => void;
}

export function ExportDialog({ data, onExport, onClose }: ExportDialogProps) {
  const [exporting, setExporting] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (savedPath !== null) {
    return (
      <Modal
        title="バックアップを保存しました"
        onClose={onClose}
        onSubmit={onClose}
      >
        <p className="path">{savedPath}</p>
        <div className="dialog-actions">
          <button type="submit" className="primary">
            閉じる
          </button>
        </div>
      </Modal>
    );
  }

  const submit = async () => {
    setExporting(true);
    setError(null);
    try {
      setSavedPath(await onExport());
    } catch (reason) {
      setError(`保存できませんでした。${reason}`);
    }
    setExporting(false);
  };
  return (
    <Modal title="バックアップを保存" onClose={onClose} onSubmit={submit}>
      <p>
        {data.people.length}人と{data.relations.length}
        件の関係を、1つのファイルに保存します。「家系図ファイルを開く」で、この時点の内容に戻せます。
      </p>
      <p className="caution">
        名前や生年月日などの個人情報と写真が、誰でも読める形で入ります。渡す相手と保管場所に気をつけてください。OneDriveなどの同期フォルダに保存すると、クラウドにもコピーされます。アプリのパスワードは含まれません。
      </p>
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose} disabled={exporting}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={exporting}>
          保存場所を選ぶ
        </button>
      </div>
    </Modal>
  );
}
