import { useEffect, useRef } from "react";
import type { Kinship } from "../domain/kinship";
import { RELATION_TYPES, type Person } from "../domain/types";
import type { ViewMode } from "../domain/viewScope";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type TreeLayout,
} from "../layout/computeTreeLayout";
import { displayName } from "./displayName";
import { Portrait } from "./Portrait";
import { RELATION_TYPE_LABELS } from "./relationLabels";
import { useCardDoubleClick } from "./useCardDoubleClick";
import { ZoomFrame } from "./ZoomFrame";

/** 本人の段の帯が、カードの上下にはみ出す高さ */
const BAND_OUTSET = 20;

/** カードの色の説明 */
const KIND_LABELS = [
  ["self", "本人"],
  ["spouse", "配偶者"],
  ["ancestor", "先祖"],
  ["descendant", "子孫"],
] as const;

/** 注目しているカードが見えるようにスクロールする。戻り値はカードの登録用 */
function useFollowCards(
  mode: ViewMode,
  topId: string,
  selectedId: string | null,
) {
  const cards = useRef(new Map<string, HTMLElement>());
  const last = useRef<{ mode: ViewMode; topId: string } | null>(null);

  useEffect(() => {
    const previous = last.current;
    last.current = { mode, topId };
    const viewChanged = previous?.mode !== mode || previous.topId !== topId;

    // 中心の人か表示範囲が変わったら、その人を画面の中央へ移す。
    // 人物の編集で配置が変わっただけのときは、見ている場所を動かさない
    if (viewChanged) {
      // 配置ごと変わったときは、移動の様子を見せても意味がないためすぐに移す
      const animate =
        previous?.mode === "all" &&
        mode === "all" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      cards.current.get(topId)?.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: animate ? "smooth" : "auto",
      });
    }
    // 詳細を開くと表示が狭くなるため、その人のカードが隠れたときだけ動かす
    if (selectedId !== null && !(viewChanged && selectedId === topId)) {
      cards.current
        .get(selectedId)
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [mode, topId, selectedId]);

  return (id: string) => (element: HTMLElement | null) => {
    if (element) cards.current.set(id, element);
    else cards.current.delete(id);
  };
}

export interface CardActions {
  onEdit: (id: string) => void;
  onAddRelation: (id: string) => void;
}

interface TreeViewProps {
  people: Person[];
  layout: TreeLayout;
  mode: ViewMode;
  topId: string;
  /** 本人から見た続柄 */
  kinships: ReadonlyMap<string, Kinship>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** カードをダブルクリックしたとき */
  onSetTop?: (id: string) => void;
  /** カードに重ねて出す編集の操作。渡さなければ、見るだけの図になる */
  cardActions?: CardActions;
  /** 拡大・縮小できるようにする */
  zoomable?: boolean;
}

export function TreeView({
  people,
  layout,
  mode,
  topId,
  kinships,
  selectedId,
  onSelect,
  onSetTop,
  cardActions,
  zoomable = false,
}: TreeViewProps) {
  const personById = new Map(people.map((p) => [p.id, p]));
  const { nodes, connectors, width, height } = layout;
  const registerCard = useFollowCards(mode, topId, selectedId);
  const noteClick = useCardDoubleClick(onSetTop);
  const topY = nodes.find(({ id }) => id === topId)?.y;
  /** 本人の段より上（下）に、先祖（子孫）がいるか。つながりのない人だけの段には目印を付けない */
  const hasKin = (kind: "ancestor" | "descendant") =>
    topY !== undefined &&
    nodes.some(
      ({ id, y }) =>
        kinships.get(id)?.kind === kind &&
        (kind === "ancestor" ? y < topY : y > topY),
    );

  const content = (
    <>
      {topY !== undefined && (
        <div
          className="top-row"
          style={{
            top: topY - BAND_OUTSET,
            height: CARD_HEIGHT + BAND_OUTSET * 2,
          }}
          aria-hidden="true"
        />
      )}
      <svg width={width} height={height} aria-hidden="true">
        {connectors.map(({ key, type, path }) => (
          <path key={key} className={`line ${type}`} d={path} />
        ))}
      </svg>
      {topY !== undefined && (
        <div
          className="row-marks"
          style={{
            top: topY - BAND_OUTSET,
            height: CARD_HEIGHT + BAND_OUTSET * 2,
          }}
          aria-hidden="true"
        >
          <span>{hasKin("ancestor") && "↑ 先祖の側"}</span>
          <span>{hasKin("descendant") && "↓ 子孫の側"}</span>
        </div>
      )}
      {nodes.map(({ id, x, y }) => {
        const person = personById.get(id)!;
        const kinship = kinships.get(id);
        return (
          <div
            key={id}
            className="card-slot"
            style={{
              left: x,
              top: y,
              width: CARD_WIDTH,
              height: CARD_HEIGHT,
            }}
          >
            <button
              ref={registerCard(id)}
              type="button"
              className={kinship ? `card ${kinship.kind}` : "card"}
              title={displayName(person)}
              aria-pressed={id === selectedId}
              onClick={(e) => {
                noteClick(id, e);
                onSelect(id);
              }}
            >
              {kinship && <span className="card-mark">{kinship.label}</span>}
              <Portrait person={person} />
              <span className="card-name">{displayName(person)}</span>
            </button>
            {cardActions && (
              <div className="card-actions">
                <button
                  type="button"
                  aria-label={`「${displayName(person)}」を編集`}
                  onClick={() => cardActions.onEdit(id)}
                >
                  編集
                </button>
                <button
                  type="button"
                  aria-label={`「${displayName(person)}」の関係を追加`}
                  onClick={() => cardActions.onAddRelation(id)}
                >
                  関係を追加
                </button>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
  return zoomable ? (
    <ZoomFrame width={width} height={height}>
      {content}
    </ZoomFrame>
  ) : (
    <main className="tree-scroll">
      <div className="tree" style={{ width, height }}>
        {content}
      </div>
    </main>
  );
}

export function TreeLegend({ shown, total }: { shown: number; total: number }) {
  return (
    <footer className="legend">
      {KIND_LABELS.map(([kind, label]) => (
        <span key={kind}>
          <i className={`swatch ${kind}`} aria-hidden="true" />
          {label}
        </span>
      ))}
      {RELATION_TYPES.map((type) => (
        <span key={type}>
          <svg width="36" height="8" aria-hidden="true">
            <path className={`line ${type}`} d="M0 4H36" />
          </svg>
          {RELATION_TYPE_LABELS[type]}
        </span>
      ))}
      <span className="count">
        {total}人中 {shown}人を表示
      </span>
    </footer>
  );
}
