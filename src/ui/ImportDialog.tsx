import { useState, type ChangeEvent } from "react";
import type { FamilyData } from "../domain/types";
import type { ValidationResult } from "../domain/validateFamilyData";
import { readFamilyFile } from "../io/familyFile";
import { IssueList } from "./IssueList";
import { Modal } from "./Modal";

interface ImportDialogProps {
  /** 現在保存されている人数 */
  currentCount: number;
  backupDir: string;
  onImport: (data: FamilyData) => Promise<void>;
  onClose: () => void;
}

export function ImportDialog({
  currentCount,
  backupDir,
  onImport,
  onClose,
}: ImportDialogProps) {
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setResult(null);
    setError(null);
    if (!file) return;
    try {
      setResult(await readFamilyFile(file));
    } catch (reason) {
      setError(`ファイルを開けませんでした。${reason}`);
    }
  };
  const submit = async () => {
    if (!result?.ok) return;
    try {
      await onImport(result.data);
      onClose();
    } catch (reason) {
      setError(`保存できませんでした。元のデータは残っています。${reason}`);
    }
  };

  return (
    <Modal title="家系図ファイルを開く" onClose={onClose} onSubmit={submit}>
      <p>
        選んだファイルの内容をアプリに取り込みます。元のファイルは変わりません。
      </p>
      <label className="field">
        家系図ファイル（.json）
        <input type="file" accept=".json,application/json" onChange={choose} />
      </label>
      {result?.ok && (
        <p>
          {result.data.people.length}人、{result.data.relations.length}
          件の関係が見つかりました。
          {currentCount > 0 &&
            `現在の家系図（${currentCount}人）と置き換えます。現在の内容は控えに残ります。`}
        </p>
      )}
      {result && !result.ok && (
        <>
          <p className="error" role="alert">
            {result.issues.length}
            件の問題があるため開けません。現在の家系図は変更していません。
          </p>
          <IssueList issues={result.issues} />
        </>
      )}
      <p className="hint">
        以前の家系図に戻すときは、次のフォルダにある控えを選んでください。
        <br />
        <span className="path">{backupDir}</span>
      </p>
      <p className="error" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={!result?.ok}>
          {currentCount > 0 ? "置き換える" : "取り込む"}
        </button>
      </div>
    </Modal>
  );
}
