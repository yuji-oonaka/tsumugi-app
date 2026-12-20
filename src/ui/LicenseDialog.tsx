import { useEffect, useState } from "react";
import { Modal } from "./Modal";

interface LicenseDialogProps {
  /** 表示する文章を読み込む */
  load: () => Promise<string>;
  onClose: () => void;
}

/** 使用しているソフトウェアのライセンス表示。アプリと閲覧専用HTMLで共用する */
export function LicenseDialog({ load, onClose }: LicenseDialogProps) {
  const [text, setText] = useState("読み込んでいます…");
  useEffect(() => {
    load().then(setText, (reason: unknown) =>
      setText(`表示できませんでした。${reason}`),
    );
  }, [load]);

  return (
    <Modal title="ライセンス" wide onClose={onClose} onSubmit={onClose}>
      <pre className="license-text" tabIndex={0}>
        {text}
      </pre>
      <div className="dialog-actions">
        <button type="submit" className="primary">
          閉じる
        </button>
      </div>
    </Modal>
  );
}
