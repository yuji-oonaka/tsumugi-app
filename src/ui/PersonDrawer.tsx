import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { displayName } from "./displayName";
import { PersonDetail, type PersonDetailProps } from "./PersonDetail";
import { usePanelEscape } from "./usePanelEscape";

/** この距離だけ動かすと、閉じる・広げる操作とみなす */
const SWIPE = 48;

interface PersonDrawerProps extends Omit<PersonDetailProps, "editActions"> {
  onClose: () => void;
}

/** 閲覧専用HTMLの、詳細だけのパネル。スマホでは下から出し、つまみで広げたり閉じたりできる */
export function PersonDrawer({ onClose, ...detail }: PersonDrawerProps) {
  const [expanded, setExpanded] = useState(false);
  const [offset, setOffset] = useState(0);
  const startY = useRef<number | null>(null);
  const swiped = useRef(false);
  const panel = useRef<HTMLElement>(null);
  usePanelEscape(onClose);

  // 家系図に重なる高さを CSS に渡し、選んだ人のカードを隠れない位置まで動かせるようにする
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const tree = document.querySelector(".tree-scroll");
    if (!panel.current || !tree) return;
    const over = panel.current.getBoundingClientRect();
    const under = tree.getBoundingClientRect();
    const overlap = over.left < under.right - 1 ? under.bottom - over.top : 0;
    // 広げたときは図がほとんど見えないため、動かさない
    if (!expanded) {
      style.setProperty("--sheet-overlap", `${Math.max(0, overlap)}px`);
    }
    return () => {
      style.removeProperty("--sheet-overlap");
    };
  }, [expanded]);

  const finish = (e: PointerEvent) => {
    if (startY.current === null) return;
    const moved = e.clientY - startY.current;
    startY.current = null;
    setOffset(0);
    swiped.current = Math.abs(moved) > 8;
    if (moved < -SWIPE) setExpanded(true);
    else if (moved > SWIPE && expanded) setExpanded(false);
    else if (moved > SWIPE) onClose();
  };

  return (
    <aside
      ref={panel}
      className={expanded ? "drawer expanded" : "drawer"}
      aria-label={`${displayName(detail.person)}の詳細`}
      style={offset ? { transform: `translateY(${offset}px)` } : undefined}
    >
      <div className="drawer-bar">
        <button
          type="button"
          className="drawer-grip"
          aria-label={expanded ? "詳細を小さくする" : "詳細を大きくする"}
          aria-expanded={expanded}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            startY.current = e.clientY;
            swiped.current = false;
          }}
          onPointerMove={(e) => {
            if (startY.current !== null) {
              setOffset(Math.max(0, e.clientY - startY.current));
            }
          }}
          onPointerUp={finish}
          onPointerCancel={() => {
            startY.current = null;
            setOffset(0);
          }}
          onClick={() => {
            // 引いて動かした直後の click では、もう一度切り替えない
            if (!swiped.current) setExpanded(!expanded);
            swiped.current = false;
          }}
        />
        <button type="button" className="drawer-close" onClick={onClose}>
          閉じる
        </button>
      </div>
      <PersonDetail {...detail} />
    </aside>
  );
}
