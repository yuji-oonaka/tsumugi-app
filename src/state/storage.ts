import { invoke } from "@tauri-apps/api/core";

/** edit: 人物や関係の編集 / replace: 別の家系図への置き換え（専用の控えを残す） */
export type SaveKind = "edit" | "replace";

/** json: 家系図データ / html: 閲覧専用の家系図 / csv: 人物の一覧 */
export type ExportKind = "json" | "html" | "csv";

/** 保存先。ファイルがないときの読込結果は null */
export interface Storage {
  dir: () => Promise<string>;
  loadFamily: () => Promise<string | null>;
  saveFamily: (contents: string, kind: SaveKind) => Promise<void>;
  /** 保存画面で選んだ場所に書き出し、その場所を返す。取り消したら null */
  exportFile: (contents: string, kind: ExportKind) => Promise<string | null>;
  loadSettings: () => Promise<string | null>;
  saveSettings: (contents: string) => Promise<void>;
}

/** アプリのデータフォルダ（src-tauri/src/storage.rs） */
export const appStorage: Storage = {
  dir: () => invoke("storage_dir"),
  loadFamily: () => invoke("load_family"),
  saveFamily: (contents, kind) => invoke("save_family", { contents, kind }),
  exportFile: (contents, kind) => invoke("export_file", { contents, kind }),
  loadSettings: () => invoke("load_settings"),
  saveSettings: (contents) => invoke("save_settings", { contents }),
};
