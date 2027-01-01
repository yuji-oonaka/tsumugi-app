import { useState, useSyncExternalStore } from "react";
import {
  buildPublicFamily,
  type PublishSettings,
} from "../domain/publicFamily";
import type { FamilyData } from "../domain/types";
import { createFamilyCsv } from "../io/familyCsv";
import { serializeFamily } from "../io/familyFile";
import { loadSample } from "../io/loadSample";
import { createFamilyStore } from "../state/familyStore";
import type { Settings } from "../state/settings";
import type { StartupResult } from "../state/startup";
import type { Storage } from "../state/storage";
import { useLock } from "../state/useLock";
import { useSettings } from "../state/useSettings";
import { ExportDialog } from "./ExportDialog";
import { ExportHtmlDialog } from "./ExportHtmlDialog";
import { FamilyScreen } from "./FamilyScreen";
import { ImportDialog } from "./ImportDialog";
import { LicenseDialog } from "./LicenseDialog";
import { ChangePasswordDialog, UnlockDialog } from "./LockDialogs";
import { NewFamilyDialog } from "./NewFamilyDialog";

/** 使うときだけ読み込み、起動を遅くしない */
const loadLicenses = () =>
  import("../licenses/app.txt?raw").then((module) => module.default);

interface FamilyAppProps {
  initial: Extract<StartupResult, { status: "ready" }>;
  storage: Storage;
}

type DialogName =
  "unlock" | "changePassword" | "new" | "import" | "json" | "csv" | "licenses";

export function FamilyApp({ initial, storage }: FamilyAppProps) {
  const [store] = useState(() => createFamilyStore(initial.data, storage));
  const { data, history, undone, message } = useSyncExternalStore(
    store.subscribe,
    store.getState,
  );
  const [settings, updateSettings] = useSettings(initial.settings, storage);
  const lock = useLock(settings.password, (password) =>
    updateSettings({ password }),
  );
  const [sample, setSample] = useState<FamilyData | null>(null);
  const [replaceCount, setReplaceCount] = useState(0);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [notice, setNotice] = useState<string | null>(
    initial.settingsReset
      ? "設定ファイルを読み取れなかったため、パスワードと表示設定を初期状態に戻しました。家系図には影響ありません。"
      : null,
  );
  /** 閲覧専用HTMLの書き出し画面を開いたときの、中心の人。閉じている間は null */
  const [htmlTopId, setHtmlTopId] = useState<string | null>(null);
  const closeDialog = () => setDialog(null);

  /** 家系図を丸ごと置き換える。置き換え前の控えが残り、「元に戻す」でも戻せる */
  const replaceFamily = async (label: string, next: FamilyData) => {
    await store.apply(label, () => next, "replace");
    setReplaceCount((count) => count + 1);
    setSample(null);
  };
  const exportHtml = async (publish: PublishSettings) => {
    updateSettings({ publish }).catch((reason: unknown) =>
      setNotice(`書き出しの選択を保存できませんでした。${reason}`),
    );
    // 使うときだけ読み込み、起動を遅くしない
    const [{ createViewerHtml }, { default: assets }] = await Promise.all([
      import("../viewer/createViewerHtml"),
      import("virtual:viewer-assets"),
    ]);
    const html = createViewerHtml(buildPublicFamily(data, publish), assets);
    return storage.exportFile(html, "html");
  };
  const undo = () => {
    store
      .undo()
      .catch((reason: unknown) =>
        setNotice(`元に戻せませんでした。データは変わっていません。${reason}`),
      );
  };
  const redo = () => {
    store
      .redo()
      .catch((reason: unknown) =>
        setNotice(`やり直せませんでした。データは変わっていません。${reason}`),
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
        key={sample ? "sample" : replaceCount}
        data={sample ?? data}
        initialView={sample ? { topId: "", mode: "all" } : settings}
        isSample={sample !== null}
        locked={lock.locked}
        notice={notice}
        history={history}
        redoLabel={undone[undone.length - 1]?.label ?? null}
        message={message}
        onViewChange={sample ? undefined : saveView}
        onDismissNotice={() => setNotice(null)}
        onOpenSample={() => setSample(loadSample())}
        onCloseSample={() => setSample(null)}
        onLock={lock.lock}
        onUnlock={() => setDialog("unlock")}
        onChangePassword={() => setDialog("changePassword")}
        onNewFamily={() => setDialog("new")}
        onImport={() => setDialog("import")}
        onExport={setDialog}
        onExportHtml={setHtmlTopId}
        onUndo={undo}
        onRedo={redo}
        onShowLicenses={() => setDialog("licenses")}
        onApply={(label, change) => store.apply(label, change)}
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
      {(dialog === "json" || dialog === "csv") && (
        <ExportDialog
          kind={dialog}
          data={data}
          onExport={() =>
            storage.exportFile(
              dialog === "csv" ? createFamilyCsv(data) : serializeFamily(data),
              dialog,
            )
          }
          onClose={closeDialog}
        />
      )}
      {htmlTopId !== null && (
        <ExportHtmlDialog
          data={data}
          currentTopId={htmlTopId}
          saved={settings.publish}
          onExport={exportHtml}
          onClose={() => setHtmlTopId(null)}
        />
      )}
      {dialog === "licenses" && (
        <LicenseDialog load={loadLicenses} onClose={closeDialog} />
      )}
      {dialog === "new" && (
        <NewFamilyDialog
          data={data}
          backupDir={`${initial.dir}\\backups`}
          onCreate={() =>
            replaceFamily("新規作成", { people: [], relations: [] })
          }
          onClose={closeDialog}
        />
      )}
      {dialog === "import" && (
        <ImportDialog
          currentCount={data.people.length}
          backupDir={`${initial.dir}\\backups`}
          onImport={(imported) =>
            replaceFamily("家系図ファイルの取り込み", imported)
          }
          onClose={closeDialog}
        />
      )}
    </>
  );
}
