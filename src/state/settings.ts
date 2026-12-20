import { VIEW_MODES, type ViewMode } from "../domain/viewScope";
import type { Credential } from "./password";

/** 家系図データとは別に保存する、このPCでの設定 */
export interface Settings {
  /** null は初期パスワードのまま */
  password: Credential | null;
  topId: string;
  mode: ViewMode;
}

export const DEFAULT_SETTINGS: Settings = {
  password: null,
  topId: "",
  mode: "all",
};

function isCredential(value: unknown): value is Credential {
  const { salt, hash } = (value ?? {}) as Partial<Credential>;
  return [salt, hash].every(
    (text) => typeof text === "string" && /^[A-Za-z0-9+/]+=*$/.test(text),
  );
}

/** 設定として正しくなければ null を返す */
export function parseSettings(text: string): Settings | null {
  let input: Partial<Settings> | null;
  try {
    input = JSON.parse(text);
  } catch {
    return null;
  }
  const { password, topId, mode } = input ?? {};
  if (password !== null && !isCredential(password)) return null;
  if (typeof topId !== "string") return null;
  if (!VIEW_MODES.some((value) => value === mode)) return null;
  return { password, topId, mode: mode as ViewMode };
}

export function serializeSettings(settings: Settings): string {
  return JSON.stringify(settings, null, 2) + "\n";
}
