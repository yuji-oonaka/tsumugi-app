import { useEffect, useRef, type MouseEvent as ReactMouseEvent } from "react";

/** 続けて押したとみなす時間（ミリ秒）と、マウスのずれ（px） */
const INTERVAL = 500;
const DISTANCE = 6;

interface FirstClick {
  id: string;
  x: number;
  y: number;
  time: number;
  /** ダブルクリックとして扱い終えた。3回目以降を、別の操作にしない */
  done: boolean;
}

/**
 * カードのダブルクリック。1回目で詳細が開いてカードが動いても、2回目は最初のカードへの操作とみなし、
 * その下に来た別のカードや右パネルのボタンは押さない。マウスだけを対象とし、タッチとキーボードは含めない。
 * 戻り値は、カードが押されたときに呼ぶ。
 */
export function useCardDoubleClick(onDoubleClick?: (id: string) => void) {
  const first = useRef<FirstClick | null>(null);
  const isMouse = useRef(false);
  const callback = useRef(onDoubleClick);
  useEffect(() => {
    callback.current = onDoubleClick;
  });

  useEffect(() => {
    const findFirst = (e: MouseEvent) => {
      const click = first.current;
      if (!click || !isMouse.current || e.detail === 0 || e.button !== 0) {
        return null;
      }
      const near =
        Math.hypot(e.clientX - click.x, e.clientY - click.y) <= DISTANCE;
      return near && e.timeStamp - click.time <= INTERVAL ? click : null;
    };
    const stop = (e: MouseEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const onPointerDown = (e: PointerEvent) => {
      isMouse.current = e.pointerType === "mouse";
    };
    // 動いてきた別の要素へ、フォーカスが移らないようにする
    const onMouseDown = (e: MouseEvent) => {
      if (findFirst(e)) stop(e);
    };
    const onClick = (e: MouseEvent) => {
      const click = findFirst(e);
      if (!click) return;
      stop(e);
      click.time = e.timeStamp;
      if (click.done) return;
      click.done = true;
      callback.current?.(click.id);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("mousedown", onMouseDown, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  return (id: string, { nativeEvent: e }: ReactMouseEvent) => {
    first.current =
      callback.current && isMouse.current && e.detail > 0
        ? { id, x: e.clientX, y: e.clientY, time: e.timeStamp, done: false }
        : null;
  };
}
