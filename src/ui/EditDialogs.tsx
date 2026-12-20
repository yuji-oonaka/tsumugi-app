import { useState } from "react";
import { Modal } from "./Modal";

interface DeletePersonDialogProps {
  name: string;
  /** 一緒に削除される関係の件数 */
  relationCount: number;
  /** 失敗したら例外を投げる */
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function DeletePersonDialog({
  name,
  relationCount,
  onDelete,
  onClose,
}: DeletePersonDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setDeleting(true);
    try {
      await onDelete();
      onClose();
    } catch (reason) {
      setError(`削除できませんでした。元のデータは残っています。${reason}`);
      setDeleting(false);
    }
  };
  return (
    <Modal title={`「${name}」を削除`} onClose={onClose} onSubmit={submit}>
      <p>
        {relationCount > 0
          ? `この人につながる関係${relationCount}件も一緒に削除されます。`
          : "この人につながる関係はありません。"}
      </p>
      <p className="hint">
        アプリを閉じるまでは「元に戻す」で、関係も含めて取り消せます。
      </p>
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="danger" disabled={deleting}>
          削除する
        </button>
      </div>
    </Modal>
  );
}

interface DiscardDialogProps {
  onDiscard: () => void;
  onClose: () => void;
}

export function DiscardDialog({ onDiscard, onClose }: DiscardDialogProps) {
  return (
    <Modal
      title="入力中の内容を破棄しますか？"
      onClose={onClose}
      onSubmit={onDiscard}
    >
      <p>まだ保存していない変更があります。</p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          入力に戻る
        </button>
        <button type="submit" className="danger">
          破棄する
        </button>
      </div>
    </Modal>
  );
}
