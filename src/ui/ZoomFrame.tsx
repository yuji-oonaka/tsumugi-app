import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { clampScale, fitScale, initialScale, type Size } from "./treeZoom";

/** ボタン1回で変える割合 */
const STEP = 1.25;

/** auto: 操作していない / fit: 全体を収める / 数値: 選んだ倍率 */
type Zoom = "auto" | "fit" | number;

interface Point {
  x: number;
  y: number;
}

interface ZoomFrameProps extends Size {
  children: ReactNode;
}

const centerOf = (touches: TouchList): Point => ({
  x: (touches[0].clientX + touches[1].clientX) / 2,
  y: (touches[0].clientY + touches[1].clientY) / 2,
});
const distanceOf = (touches: TouchList) =>
  Math.hypot(
    touches[0].clientX - touches[1].clientX,
    touches[0].clientY - touches[1].clientY,
  );

/** 中身を拡大・縮小できる、スクロールする枠。閲覧専用HTMLの家系図に使う */
export function ZoomFrame({ width, height, children }: ZoomFrameProps) {
  const frame = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom>("auto");
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = frame.current!;
    const measure = () =>
      setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (!window.ResizeObserver) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fit = fitScale({ width, height }, size);
  const isNarrow = size.width <= 760;
  const scale =
    zoom === "fit"
      ? fit
      : zoom === "auto"
        ? isNarrow
          ? initialScale({ width, height }, size)
          : 1
        : clampScale(zoom, fit);

  /** 画面上の点が、家系図のどこを指しているか（等倍での座標） */
  const toContent = ({ x, y }: Point): Point => {
    const rect = sheet.current!.getBoundingClientRect();
    return { x: (x - rect.left) / scale, y: (y - rect.top) / scale };
  };
  /** 倍率を変え、家系図の content の点が、画面の point に来るようにする */
  const zoomTo = (next: number, content: Point, point: Point) => {
    const value = clampScale(next, fit);
    flushSync(() => setZoom(value));
    const rect = sheet.current!.getBoundingClientRect();
    frame.current!.scrollLeft += rect.left + content.x * value - point.x;
    frame.current!.scrollTop += rect.top + content.y * value - point.y;
  };
  const zoomAt = (next: number, point: Point) =>
    zoomTo(next, toContent(point), point);
  const zoomAtCenter = (next: number) => {
    const rect = frame.current!.getBoundingClientRect();
    zoomAt(next, {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
  };

  // ブラウザによるページ全体の拡大を止める必要があり、React の onTouchMove などでは止められない
  const latest = useRef({ scale, toContent, zoomTo, zoomAt });
  useLayoutEffect(() => {
    latest.current = { scale, toContent, zoomTo, zoomAt };
  });
  useEffect(() => {
    const element = frame.current!;
    let pinch: { distance: number; scale: number; content: Point } | null =
      null;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      pinch = {
        distance: distanceOf(e.touches),
        scale: latest.current.scale,
        content: latest.current.toContent(centerOf(e.touches)),
      };
    };
    const move = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      latest.current.zoomTo(
        (pinch.scale * distanceOf(e.touches)) / pinch.distance,
        pinch.content,
        centerOf(e.touches),
      );
    };
    const end = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    // パソコンでは、Ctrl＋ホイールとタッチパッドでの拡大がここに来る
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      latest.current.zoomAt(latest.current.scale * Math.exp(-e.deltaY / 300), {
        x: e.clientX,
        y: e.clientY,
      });
    };
    const stop = (e: Event) => e.preventDefault();
    const active = { passive: false };
    element.addEventListener("touchstart", start, active);
    element.addEventListener("touchmove", move, active);
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    element.addEventListener("wheel", wheel, active);
    // Safari だけにある、ページ全体を拡大する操作
    element.addEventListener("gesturestart", stop, active);
    return () => {
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", end);
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("gesturestart", stop);
    };
  }, []);

  return (
    <div className="zoom-frame">
      <main className="tree-scroll zoomable" ref={frame}>
        <div
          ref={sheet}
          className={scale === 1 ? "tree" : "tree scaled"}
          style={{ width: width * scale, height: height * scale }}
        >
          <div
            className="tree-canvas"
            style={{ width, height, transform: `scale(${scale})` }}
          >
            {children}
          </div>
        </div>
      </main>
      <div className="zoom-controls" role="group" aria-label="家系図の大きさ">
        <button
          type="button"
          aria-label="縮小"
          disabled={scale <= clampScale(0, fit)}
          onClick={() => zoomAtCenter(scale / STEP)}
        >
          −
        </button>
        <button
          type="button"
          title="元の大きさに戻す"
          onClick={() => zoomAtCenter(1)}
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          aria-label="拡大"
          disabled={scale >= clampScale(Infinity, fit)}
          onClick={() => zoomAtCenter(scale * STEP)}
        >
          ＋
        </button>
        <button type="button" onClick={() => setZoom("fit")}>
          全体を収める
        </button>
      </div>
    </div>
  );
}
