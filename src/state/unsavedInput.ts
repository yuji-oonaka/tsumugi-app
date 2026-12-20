import { invoke } from "@tauri-apps/api/core";
import { useEffect } from "react";

/** 保存していない入力がある画面の数を数え、あるかないかが変わったときだけ知らせる */
export function createUnsavedCounter(notify: (unsaved: boolean) => void) {
  let count = 0;
  /** 入力があることを登録する。戻り値を呼ぶと取り消す */
  return () => {
    if (++count === 1) notify(true);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (--count === 0) notify(false);
    };
  };
}

// 再読み込み（F5など）でも、入力が消える前に確認する
const confirmReload = (e: BeforeUnloadEvent) => e.preventDefault();

const register = createUnsavedCounter((unsaved) => {
  // 伝わらなくても入力と保存はできるため、失敗は知らせない（src-tauri/src/close_guard.rs）
  invoke("set_unsaved", { unsaved }).catch(() => {});
  if (unsaved) window.addEventListener("beforeunload", confirmReload);
  else window.removeEventListener("beforeunload", confirmReload);
});

/** 保存していない入力がある間、ウィンドウを閉じる前に確認するようにする */
export function useUnsavedInput(unsaved: boolean) {
  useEffect(() => (unsaved ? register() : undefined), [unsaved]);
}
