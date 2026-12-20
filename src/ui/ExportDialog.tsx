import { useState } from "react";
import type { FamilyData } from "../domain/types";
import { Modal } from "./Modal";

const TEXTS = {
  json: {
    title: "バックアップを保存",
    done: "バックアップを保存しました",
    description:
      "を、1つのファイルに保存します。「家系図ファイルを開く」で、この時点の内容に戻せます。",
    caution: "名前や生年月日などの個人情報と写真",
  },
  csv: {
    title: "CSVを書き出す",
    done: "CSVを書き出しました",
    description:
      "を、Excelなどで開ける1人1行の一覧にします。写真と関係のメモは入りません。CSVから家系図には戻せないため、控えには「バックアップを保存」を使ってください。",
    caution: "旧姓や生年月日を含む、全員の個人情報",
  },
};

interface ExportDialogProps {
  kind: keyof typeof TEXTS;
  data: FamilyData;
  /** 保存した場所を返す。保存画面で取り消したら null。失敗したら例外を投げる */
  onExport: () => Promise<string | null>;
  onClose: () => void;
}

export function ExportDialog({
  kind,
  data,
  onExport,
  onClose,
}: ExportDialogProps) {
  const texts = TEXTS[kind];
  const [exporting, setExporting] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (savedPath !== null) {
    return (
      <Modal title={texts.done} onClose={onClose} onSubmit={onClose}>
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
    <Modal title={texts.title} onClose={onClose} onSubmit={submit}>
      <p>
        {data.people.length}人と{data.relations.length}
        件の関係{texts.description}
      </p>
      <p className="caution">
        {texts.caution}
        が、誰でも読める形で入ります。渡す相手と保管場所に気をつけてください。OneDriveなどの同期フォルダに保存すると、クラウドにもコピーされます。アプリのパスワードは含まれません。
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
