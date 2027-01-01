import { useEffect } from "react";

/**
 * Ctrl+Z で元に戻し、Ctrl+Y か Ctrl+Shift+Z でやり直す。使えない操作には null を渡す。
 * 入力欄では文字入力の操作を優先する
 */
export function useUndoShortcut(
  onUndo: (() => void) | null,
  onRedo: (() => void) | null,
) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey) return;
      const key = `${e.shiftKey ? "Shift+" : ""}${e.key.toLowerCase()}`;
      const action =
        key === "z"
          ? onUndo
          : key === "y" || key === "Shift+z"
            ? onRedo
            : null;
      if (!action) return;
      const inField =
        e.target instanceof Element && e.target.closest("input, textarea");
      if (inField || e.repeat || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onUndo, onRedo]);
}
