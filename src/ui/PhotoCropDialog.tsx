import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  cropRect,
  initialCrop,
  MAX_ZOOM,
  moveCrop,
  zoomCrop,
} from "../domain/photoCrop";
import { drawCrop, toPhotoData } from "../io/photoFile";
import { Modal } from "./Modal";

/** 矢印キー1回で動かす量（範囲の1辺に対する割合） */
const KEY_STEP = 0.02;

const KEY_MOVES: Record<string, [number, number]> = {
  ArrowLeft: [KEY_STEP, 0],
  ArrowRight: [-KEY_STEP, 0],
  ArrowUp: [0, KEY_STEP],
  ArrowDown: [0, -KEY_STEP],
};

interface PhotoCropDialogProps {
  image: ImageBitmap;
  onCrop: (photoData: string) => void;
  onClose: () => void;
}

export function PhotoCropDialog({
  image,
  onCrop,
  onClose,
}: PhotoCropDialogProps) {
  const [crop, setCrop] = useState(() => initialCrop(image));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (canvasRef.current) {
      drawCrop(canvasRef.current, image, cropRect(image, crop));
    }
  }, [image, crop]);

  const move = (dx: number, dy: number) =>
    setCrop((current) => moveCrop(image, current, dx, dy));

  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    const last = lastPoint.current;
    if (!last) return;
    lastPoint.current = { x: e.clientX, y: e.clientY };
    const { width } = e.currentTarget.getBoundingClientRect();
    // 写真を右へ引くと、切り抜く範囲は左へ動く
    move((last.x - e.clientX) / width, (last.y - e.clientY) / width);
  };
  const pressKey = (e: KeyboardEvent) => {
    const step = KEY_MOVES[e.key];
    if (!step) return;
    e.preventDefault();
    move(...step);
  };

  return (
    <Modal
      title="写真の範囲を決める"
      onClose={onClose}
      onSubmit={() => onCrop(toPhotoData(image, cropRect(image, crop)))}
    >
      <p>写真をドラッグして、丸の中に顔を合わせてください。</p>
      <div className="crop">
        <canvas
          ref={canvasRef}
          width={560}
          height={560}
          tabIndex={0}
          role="img"
          aria-label="切り抜く範囲。矢印キーで写真を動かせます"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            lastPoint.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={drag}
          onPointerUp={() => {
            lastPoint.current = null;
          }}
          onPointerCancel={() => {
            lastPoint.current = null;
          }}
          onKeyDown={pressKey}
        />
      </div>
      <label className="field">
        拡大
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.05}
          value={crop.zoom}
          onChange={(e) =>
            setCrop(zoomCrop(image, crop, Number(e.target.value)))
          }
        />
      </label>
      <p className="hint">
        四角の外側は保存されません。元の写真は変わらないので、そのまま保管してください。
      </p>
      <div className="dialog-actions">
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary">
          この範囲を使う
        </button>
      </div>
    </Modal>
  );
}
