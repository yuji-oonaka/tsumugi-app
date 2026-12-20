import { useEffect } from "react";

/** Esc で右パネルを閉じる。ダイアログや検索欄で使う Esc は、そちらを優先する */
export function usePanelEscape(onClose: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      if (document.querySelector("dialog[open]")) return;
      // 検索欄に文字があれば、ブラウザが文字を消すだけにする
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
}
