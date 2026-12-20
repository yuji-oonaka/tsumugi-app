import type { FamilyData } from "../domain/types";
import { serializeFamily } from "../io/familyFile";
import type { SaveKind, Storage } from "./storage";

export interface Step {
  /** 操作の名前（例: 「架空 花」の削除） */
  label: string;
  /** 操作した時刻（ミリ秒） */
  at: number;
  /** 操作の直前のデータ。人物と関係を丸ごと持つため、まとめて消えた関係も戻せる */
  before: FamilyData;
}

export interface FamilyState {
  data: FamilyData;
  /** 元に戻せる操作。最後が直近。アプリを閉じると消える */
  history: readonly Step[];
  /** 直近に保存した内容の説明 */
  message: string;
}

/** 家系図データの保持と保存。ファイルに書けてから、画面に反映する */
export function createFamilyStore(initial: FamilyData, storage: Storage) {
  let state: FamilyState = { data: initial, history: [], message: "" };
  let saving = false;
  const listeners = new Set<() => void>();

  const save = async (next: FamilyState, kind: SaveKind) => {
    // 保存中の操作を重ねると、どちらかの変更が失われるため受け付けない
    if (saving) throw new Error("前の保存が終わっていません。");
    saving = true;
    try {
      await storage.saveFamily(serializeFamily(next.data), kind);
      state = next;
    } finally {
      saving = false;
    }
    listeners.forEach((listener) => listener());
  };

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** 変更を1つの操作として保存する。保存できなければ何も変えず、例外を投げる */
    apply: (
      label: string,
      change: (data: FamilyData) => FamilyData,
      kind: SaveKind = "edit",
    ) =>
      save(
        {
          data: change(state.data),
          history: [
            ...state.history,
            { label, at: Date.now(), before: state.data },
          ],
          message: `保存しました: ${label}`,
        },
        kind,
      ),
    /** 直近の操作を取り消し、その結果も保存する */
    undo: async () => {
      const last = state.history[state.history.length - 1];
      if (!last) return;
      await save(
        {
          data: last.before,
          history: state.history.slice(0, -1),
          message: `元に戻しました: ${last.label}`,
        },
        "edit",
      );
    },
  };
}
