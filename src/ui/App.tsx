import { useCallback, useEffect, useState } from "react";
import { appStorage } from "../state/storage";
import { loadSavedState, type StartupResult } from "../state/startup";
import { FamilyApp } from "./FamilyApp";
import { IssueList } from "./IssueList";

export default function App() {
  const [startup, setStartup] = useState<StartupResult | null>(null);
  const load = useCallback(() => {
    void loadSavedState(appStorage).then(setStartup);
  }, []);
  useEffect(load, [load]);

  if (!startup) return null;
  if (startup.status === "ready") {
    return <FamilyApp initial={startup} storage={appStorage} />;
  }
  return (
    <main className="startup-error">
      <h1>保存済みの家系図を開けませんでした</h1>
      <p>
        ファイルは変更していません。内容を直してから、もう一度読み込んでください。
      </p>
      {startup.status === "invalid" ? (
        <>
          <p className="path">{startup.dir}\family.json</p>
          <IssueList issues={startup.issues} />
          <p className="hint">
            直せないときは、控えから戻せます。同じフォルダの family.backup.json
            が1つ前の版で、backups フォルダには日ごとの控えがあります。family.json
            を別の場所に移してから、控えをコピーして family.json
            という名前にしてください。
          </p>
        </>
      ) : (
        <p className="error">{startup.message}</p>
      )}
      <button type="button" className="primary" onClick={load}>
        もう一度読み込む
      </button>
    </main>
  );
}
