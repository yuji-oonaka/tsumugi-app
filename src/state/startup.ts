import type { FamilyData } from "../domain/types";
import type { ValidationIssue } from "../domain/validateFamilyData";
import { parseFamilyJson } from "../io/parseFamilyJson";
import { DEFAULT_SETTINGS, parseSettings, type Settings } from "./settings";
import type { Storage } from "./storage";

export type StartupResult =
  | {
      status: "ready";
      dir: string;
      data: FamilyData;
      settings: Settings;
      /** 設定を読み取れず、初期設定で起動した */
      settingsReset: boolean;
    }
  /** 読み取れたが、検査で問題が見つかった */
  | { status: "invalid"; dir: string; issues: ValidationIssue[] }
  /** ファイル自体を読み取れなかった */
  | { status: "unreadable"; message: string };

async function loadSettings(storage: Storage): Promise<Settings | null> {
  try {
    const text = await storage.loadSettings();
    return text === null ? DEFAULT_SETTINGS : parseSettings(text);
  } catch {
    return null;
  }
}

/** 保存済みデータを読み込む。問題があっても、ファイルには書き込まない */
export async function loadSavedState(storage: Storage): Promise<StartupResult> {
  try {
    const dir = await storage.dir();
    const text = await storage.loadFamily();
    const family =
      text === null
        ? { ok: true as const, data: { people: [], relations: [] } }
        : parseFamilyJson(text);
    if (!family.ok) return { status: "invalid", dir, issues: family.issues };

    const settings = await loadSettings(storage);
    return {
      status: "ready",
      dir,
      data: family.data,
      settings: settings ?? DEFAULT_SETTINGS,
      settingsReset: settings === null,
    };
  } catch (error) {
    return { status: "unreadable", message: String(error) };
  }
}
