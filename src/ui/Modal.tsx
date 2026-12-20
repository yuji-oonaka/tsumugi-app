import {
  useEffect,
  useLayoutEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";

interface ModalProps {
  title: string;
  /** 一覧などを置くため、幅を広げる */
  wide?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

export function Modal({
  title,
  wide,
  onClose,
  onSubmit,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  // 画面から消える前に閉じ、開く前に選んでいたボタンへフォーカスを戻す
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  // Esc をブラウザ任せにすると、続けて押したときに、確認なしで下のダイアログまで閉じてしまう。
  // フォーカスが外れていても受け取れるよう、document で一番上のダイアログだけが処理する
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      const open = document.querySelectorAll("dialog[open]");
      if (open[open.length - 1] !== ref.current) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      className={wide ? "wide" : undefined}
      aria-label={title}
      onCancel={(e) => {
        // ファイル選択の取り消しも cancel として伝わるため、対象を確かめる
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
    >
      <form onSubmit={handleSubmit}>
        <h2>{title}</h2>
        {children}
      </form>
    </dialog>
  );
}
