import { invoke } from "@tauri-apps/api/core";

/** 保存先。ファイルがないときの読込結果は null */
export interface Storage {
  dir: () => Promise<string>;
  loadFamily: () => Promise<string | null>;
  saveFamily: (contents: string) => Promise<void>;
  loadSettings: () => Promise<string | null>;
  saveSettings: (contents: string) => Promise<void>;
}

/** アプリのデータフォルダ（src-tauri/src/storage.rs） */
export const appStorage: Storage = {
  dir: () => invoke("storage_dir"),
  loadFamily: () => invoke("load_family"),
  saveFamily: (contents) => invoke("save_family", { contents }),
  loadSettings: () => invoke("load_settings"),
  saveSettings: (contents) => invoke("save_settings", { contents }),
};
