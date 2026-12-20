import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

export function Modal({ title, onClose, onSubmit, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <dialog
      ref={ref}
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
