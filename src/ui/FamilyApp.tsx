import { useState } from "react";
import type { FamilyData } from "../domain/types";
import { serializeFamily } from "../io/familyFile";
import { loadSample } from "../io/loadSample";
import type { Settings } from "../state/settings";
import type { StartupResult } from "../state/startup";
import type { Storage } from "../state/storage";
import { useLock } from "../state/useLock";
import { useSettings } from "../state/useSettings";
import { FamilyScreen } from "./FamilyScreen";
import { ImportDialog } from "./ImportDialog";
import { ChangePasswordDialog, UnlockDialog } from "./LockDialogs";

interface FamilyAppProps {
  initial: Extract<StartupResult, { status: "ready" }>;
  storage: Storage;
}

type DialogName = "unlock" | "changePassword" | "import";

export function FamilyApp({ initial, storage }: FamilyAppProps) {
  const [data, setData] = useState(initial.data);
  const [settings, updateSettings] = useSettings(initial.settings, storage);
  const lock = useLock(settings.password, (password) =>
    updateSettings({ password }),
  );
  const [sample, setSample] = useState<FamilyData | null>(null);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [notice, setNotice] = useState<string | null>(
    initial.settingsReset
      ? "設定ファイルを読み取れなかったため、パスワードと表示設定を初期状態に戻しました。家系図には影響ありません。"
      : null,
  );
  const closeDialog = () => setDialog(null);

  const importFamily = async (imported: FamilyData) => {
    await storage.saveFamily(serializeFamily(imported), "replace");
    setData(imported);
    setSample(null);
  };
  const saveView = (view: Pick<Settings, "topId" | "mode">) => {
    updateSettings(view).catch((reason: unknown) =>
      setNotice(`表示設定を保存できませんでした。${reason}`),
    );
  };

  return (
    <>
      <FamilyScreen
        // データを切り替えたら、表示の状態も作り直す
        key={sample ? "sample" : data.people.map((p) => p.id).join()}
        data={sample ?? data}
        initialView={sample ? { topId: "", mode: "all" } : settings}
        isSample={sample !== null}
        locked={lock.locked}
        notice={notice}
        onViewChange={sample ? undefined : saveView}
        onDismissNotice={() => setNotice(null)}
        onOpenSample={() => setSample(loadSample())}
        onCloseSample={() => setSample(null)}
        onLock={lock.lock}
        onUnlock={() => setDialog("unlock")}
        onChangePassword={() => setDialog("changePassword")}
        onImport={() => setDialog("import")}
      />
      {dialog === "unlock" && (
        <UnlockDialog
          usesInitialPassword={lock.usesInitialPassword}
          onUnlock={lock.unlock}
          onUnlocked={() =>
            setDialog(lock.usesInitialPassword ? "changePassword" : null)
          }
          onClose={closeDialog}
        />
      )}
      {dialog === "changePassword" && (
        <ChangePasswordDialog
          usesInitialPassword={lock.usesInitialPassword}
          settingsPath={`${initial.dir}\\settings.json`}
          onChange={lock.changePassword}
          onClose={closeDialog}
        />
      )}
      {dialog === "import" && (
        <ImportDialog
          currentCount={data.people.length}
          backupDir={`${initial.dir}\\backups`}
          onImport={importFamily}
          onClose={closeDialog}
        />
      )}
    </>
  );
}
