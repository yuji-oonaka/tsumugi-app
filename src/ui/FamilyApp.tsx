import { useState, useSyncExternalStore } from "react";
import { addPerson, removePerson, updatePerson } from "../domain/editPeople";
import type { FamilyData } from "../domain/types";
import { loadSample } from "../io/loadSample";
import { createFamilyStore } from "../state/familyStore";
import type { Settings } from "../state/settings";
import type { StartupResult } from "../state/startup";
import type { Storage } from "../state/storage";
import { useLock } from "../state/useLock";
import { useSettings } from "../state/useSettings";
import { displayName } from "./displayName";
import { FamilyScreen } from "./FamilyScreen";
import { ImportDialog } from "./ImportDialog";
import { ChangePasswordDialog, UnlockDialog } from "./LockDialogs";

interface FamilyAppProps {
  initial: Extract<StartupResult, { status: "ready" }>;
  storage: Storage;
}

type DialogName = "unlock" | "changePassword" | "import";

export function FamilyApp({ initial, storage }: FamilyAppProps) {
  const [store] = useState(() => createFamilyStore(initial.data, storage));
  const { data, history, message } = useSyncExternalStore(
    store.subscribe,
    store.getState,
  );
  const [settings, updateSettings] = useSettings(initial.settings, storage);
  const lock = useLock(settings.password, (password) =>
    updateSettings({ password }),
  );
  const [sample, setSample] = useState<FamilyData | null>(null);
  const [importCount, setImportCount] = useState(0);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [notice, setNotice] = useState<string | null>(
    initial.settingsReset
      ? "設定ファイルを読み取れなかったため、パスワードと表示設定を初期状態に戻しました。家系図には影響ありません。"
      : null,
  );
  const closeDialog = () => setDialog(null);

  const importFamily = async (imported: FamilyData) => {
    await store.apply("JSONの読込", () => imported, "replace");
    setImportCount((count) => count + 1);
    setSample(null);
  };
  const undo = () => {
    store
      .undo()
      .catch((reason: unknown) =>
        setNotice(`元に戻せませんでした。データは変わっていません。${reason}`),
      );
  };
  const saveView = (view: Pick<Settings, "topId" | "mode">) => {
    updateSettings(view).catch((reason: unknown) =>
      setNotice(`表示設定を保存できませんでした。${reason}`),
    );
  };

  return (
    <>
      <FamilyScreen
        // 家系図ごと切り替えたら、表示の状態も作り直す
        key={sample ? "sample" : importCount}
        data={sample ?? data}
        initialView={sample ? { topId: "", mode: "all" } : settings}
        isSample={sample !== null}
        locked={lock.locked}
        notice={notice}
        undoLabel={history[history.length - 1]?.label ?? null}
        message={message}
        onViewChange={sample ? undefined : saveView}
        onDismissNotice={() => setNotice(null)}
        onOpenSample={() => setSample(loadSample())}
        onCloseSample={() => setSample(null)}
        onLock={lock.lock}
        onUnlock={() => setDialog("unlock")}
        onChangePassword={() => setDialog("changePassword")}
        onImport={() => setDialog("import")}
        onUndo={undo}
        onAddPerson={(person) =>
          store.apply(`「${displayName(person)}」の追加`, (current) =>
            addPerson(current, person),
          )
        }
        onUpdatePerson={(person) =>
          store.apply(`「${displayName(person)}」の編集`, (current) =>
            updatePerson(current, person),
          )
        }
        onRemovePerson={(person) =>
          store.apply(`「${displayName(person)}」の削除`, (current) =>
            removePerson(current, person.id),
          )
        }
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
