import { useEffect } from "react";

/** Ctrl+Z で元に戻す。入力欄では文字入力の取り消しを優先する */
export function useUndoShortcut(enabled: boolean, onUndo: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.shiftKey || e.altKey || e.key.toLowerCase() !== "z") {
        return;
      }
      const inField =
        e.target instanceof Element && e.target.closest("input, textarea");
      if (inField || e.repeat || document.querySelector("dialog[open]")) return;
      e.preventDefault();
      onUndo();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, onUndo]);
}
